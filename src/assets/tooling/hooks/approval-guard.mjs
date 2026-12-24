#!/usr/bin/env node
/**
 * approval-guard: blocking PreToolUse hook for the tools that write a file.
 *
 * Reads Claude Code's hook JSON from stdin and refuses an edit to a project
 * file while no approved cycle is open. `session-mode.mjs` says whether one is,
 * from the task and the phase the agent records in `.ai/backlog/session.md`
 * after the developer's ok. The backlog, where that task is written, stays open.
 *
 * The agent writes that record, so it could approve itself in one step. With
 * `--turn`, on the UserPromptSubmit and Stop events and after a question answered
 * by button, the hook notes how each turn went (`approval-turn.mjs`), and the record then opens the edits
 * only in a turn that found a plan waiting: a message has to come between the
 * plan and the edit.
 * With no such note, the record alone decides.
 *
 * It stops the slip, not the intent. It knows that a message came, not what it
 * says, and it reads the path of a file tool, never a command: what a shell
 * command writes is for `shell-watch.mjs`, which warns after it.
 *
 * A refusal exits 2 with the reason on stderr, which the harness hands back to
 * the agent. A project without the guide, a file outside the project and a
 * payload this hook cannot read all exit 0, as in `git-guard.mjs`.
 *
 * The approval gates of `workflow.md` and `fast-lane.md` ask for the same thing
 * in text. This is the enforced half, for harnesses that run hooks.
 */

import process from "node:process";
import path from "node:path";
import fileSystem from "node:fs";
import { fileURLToPath } from "node:url";

import { SessionMode } from "../scripts/session-mode.mjs";
import { ApprovalTurn } from "./approval-turn.mjs";

const REFUSED_EXIT_CODE = 2;
const TURN_FLAG = "--turn";
const TURN_END_EVENT = "Stop";
const TOOL_ANSWER_EVENT = "PostToolUse";
const BACKLOG_FOLDER = path.join(".ai", "backlog");

async function run() {
  await answerEvent();
}

async function answerEvent() {
  const isTurnEvent = process.argv.includes(TURN_FLAG);
  await (isTurnEvent ? noteTurn() : guardEdit());
}

/**
 * why: what this event prints reaches the agent, and a failure here would hold
 * the developer's own message, so the note is silent and never fails.
 */
async function noteTurn() {
  const payload = await readPayload();
  const workingDirectory = path.resolve(payload?.cwd ?? process.cwd());
  const [projectDirectory] = findProjectRoots(workingDirectory);

  if (!payload?.session_id || projectDirectory === undefined) {
    return;
  }

  try {
    if (payload.hook_event_name === TURN_END_EVENT) {
      ApprovalTurn.endTurn({
        sessionId: payload.session_id,
        lastMessage: payload.last_assistant_message,
      });

      return;
    }

    if (payload.hook_event_name === TOOL_ANSWER_EVENT) {
      ApprovalTurn.answerPlan({
        sessionId: payload.session_id,
        toolName: payload.tool_name,
        projectDirectory,
      });

      return;
    }

    ApprovalTurn.startTurn({
      sessionId: payload.session_id,
      projectDirectory,
    });
  } catch {
    return;
  }
}

async function guardEdit() {
  const payload = await readPayload();
  const refusal = findRefusal(payload);

  if (refusal === null) {
    return;
  }

  // why: with no cycle marked approved nobody was asked for an ok, so the next
  // message answers no plan.
  if (refusal.isSelfApproved) {
    markRefusal(payload.session_id);
  }

  process.stderr.write(formatRefusal(refusal));
  process.exitCode = REFUSED_EXIT_CODE;
}

async function readPayload() {
  let rawText = "";

  for await (const chunk of process.stdin) {
    rawText += chunk;
  }

  try {
    const payload = JSON.parse(rawText);
    return payload;
  } catch {
    const unreadablePayload = null;
    return unreadablePayload;
  }
}

function markRefusal(sessionId) {
  try {
    ApprovalTurn.markRefusal(sessionId);
  } catch {
    return;
  }
}

function findRefusal(payload) {
  const filePath =
    payload?.tool_input?.file_path ?? payload?.tool_input?.notebook_path;

  if (typeof filePath !== "string") {
    const noFile = null;
    return noFile;
  }

  const workingDirectory = path.resolve(payload.cwd ?? process.cwd());
  const absolutePath = path.resolve(workingDirectory, filePath);

  // why: the agent that writes the note would open its own edits.
  if (isInside(path.relative(ApprovalTurn.STATE_DIRECTORY, absolutePath))) {
    const guardedNote = {
      filePath: absolutePath,
      isSelfApproved: false,
      isOwnNote: true,
    };

    return guardedNote;
  }

  const projectRoot = findProjectRoots(workingDirectory).find((root) =>
    isInside(path.relative(root, absolutePath)),
  );

  if (projectRoot === undefined) {
    const outsideFile = null;
    return outsideFile;
  }

  const projectPath = path.relative(projectRoot, absolutePath);

  const isApproved = SessionMode.isCycleApproved(projectRoot);
  const isFree =
    isRecord(projectPath) ||
    (isApproved && ApprovalTurn.isOpenForEdits(payload.session_id));

  if (isFree) {
    noteEdit({ projectPath, sessionId: payload.session_id });

    const freeFile = null;
    return freeFile;
  }

  const refusal = {
    filePath: projectPath.replaceAll(path.sep, "/"),
    isSelfApproved: isApproved,
  };

  return refusal;
}

function noteEdit({ projectPath, sessionId }) {
  if (isRecord(projectPath)) {
    return;
  }

  try {
    ApprovalTurn.markEdit(sessionId);
  } catch {
    return;
  }
}

/**
 * why: the agent can walk out of the project, or into a folder with a guide of
 * its own, so the project the session opened in comes first. Another harness
 * sets no such variable, and a worktree is a project the agent walked into.
 */
function findProjectRoots(workingDirectory) {
  const projectRoots = [process.env.CLAUDE_PROJECT_DIR, workingDirectory]
    .filter(Boolean)
    .map((directory) => findProjectRoot(path.resolve(directory)))
    .filter((root) => root !== null);

  return projectRoots;
}

function findProjectRoot(directory) {
  if (fileSystem.existsSync(path.join(directory, BACKLOG_FOLDER))) {
    return directory;
  }

  const parentDirectory = path.dirname(directory);

  if (parentDirectory === directory) {
    const notFound = null;
    return notFound;
  }

  const projectRoot = findProjectRoot(parentDirectory);
  return projectRoot;
}

function isInside(projectPath) {
  const isInProject =
    projectPath !== ".." &&
    !projectPath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(projectPath);

  return isInProject;
}

function isRecord(projectPath) {
  const isCycleRecord = projectPath.startsWith(`${BACKLOG_FOLDER}${path.sep}`);
  return isCycleRecord;
}

function formatRefusal({ filePath, isSelfApproved, isOwnNote = false }) {
  if (isOwnNote) {
    const noteRefusal = `approval-guard: ${filePath} was not changed, because it is the guard's own note of the conversation.\n`;
    return noteRefusal;
  }

  const reasonLines = isSelfApproved
    ? [
        `approval-guard: ${filePath} was not changed, because the cycle was opened and marked approved with no message of the developer in between.`,
        "If they already said ok to a plan you did not record, say so in one line and ask them to reply once more.",
        "Otherwise show the BRIEF or the SPEC and stop for their ok. Their next message opens the edits.",
      ]
    : [
        `approval-guard: ${filePath} was not changed, because no approved cycle is open.`,
        "Show the developer the BRIEF or the SPEC, with its task as [IN_PROGRESS] and phase: BRIEF or phase: PLAN under ## Active in .ai/backlog/session.md, and stop for their ok.",
        "After their ok, move that task to phase: MAKE or phase: CODE and edit again.",
      ];

  const refusal = [
    ...reasonLines,
    "Never record an ok the developer did not give, and do not write the file by another tool.",
    "",
  ].join("\n");

  return refusal;
}

export const ApprovalGuard = {
  findProjectRoots,
  isInside,
  findRefusal,
  formatRefusal,
  run,
};

function isDirectInvocation() {
  if (!process.argv[1]) {
    const noEntry = false;
    return noEntry;
  }

  const currentFile = fileURLToPath(import.meta.url);
  const entryFile = fileSystem.realpathSync(path.resolve(process.argv[1]));

  const isEntry = currentFile === entryFile;
  return isEntry;
}

if (isDirectInvocation()) {
  await run();
}
