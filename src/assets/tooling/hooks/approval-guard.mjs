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
 * As a turn starts with a cycle on record, the agent also gets one line: the
 * phase the record holds and the rule of that phase. The rules read when the
 * cycle opened are far behind after a long turn, and this puts them next to
 * the message. It is the only thing the turn events print.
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
import { GuardProject } from "./git-guard-project.mjs";

const { readPhysicalPath } = GuardProject;

const REFUSED_EXIT_CODE = 2;
const TURN_FLAG = "--turn";
const TURN_START_EVENT = "UserPromptSubmit";
const TURN_END_EVENT = "Stop";
const TOOL_ANSWER_EVENT = "PostToolUse";
// why: the message that starts the turn may be the ok itself, so the rule of a
// cycle that waits says what to do in both cases. `land:` waits with no plan.
const CYCLE_RULES = {
  [SessionMode.CYCLE_STATES.unplanned]:
    "No plan is approved yet: change nothing, in the repository or outside it, and ask for an ok only at the gate, with the SPEC or the plan in view.",
  [SessionMode.CYCLE_STATES.pending]:
    "Its approval is still to come. If this message gives it, move the task to the approved phase and go on. If not, change nothing, in the repository or outside it.",
  [SessionMode.CYCLE_STATES.approved]:
    "Keep to the approved plan: a change it does not name, in the repository or outside it, goes to the developer first.",
};
const BACKLOG_FOLDER = path.join(".ai", "backlog");
// why: Git Bash writes `C:\` as `/c/`, and Windows reads that as a folder `c`.
const MSYS_DRIVE = /^\/([A-Za-z])(?=\/|$)/;

async function run() {
  await answerEvent();
}

async function answerEvent() {
  const isTurnEvent = process.argv.includes(TURN_FLAG);
  await (isTurnEvent ? noteTurn() : guardEdit());
}

/**
 * why: what this event prints reaches the agent, and a failure here would hold
 * the developer's own message, so the note prints the reminder of an open cycle
 * alone and never fails.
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
        projectDirectory,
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

    remindOfCycle(projectDirectory);
  } catch {
    return;
  }
}

function remindOfCycle(projectDirectory) {
  const reminder = buildCycleReminder({
    cycleState: SessionMode.readCycleState(projectDirectory),
    phase: SessionMode.readActivePhase(projectDirectory),
  });

  if (reminder === null) {
    return;
  }

  const hookAnswer = {
    hookSpecificOutput: {
      hookEventName: TURN_START_EVENT,
      additionalContext: reminder,
    },
  };

  process.stdout.write(JSON.stringify(hookAnswer));
}

function buildCycleReminder({ cycleState, phase }) {
  const cycleRule = CYCLE_RULES[cycleState];

  if (cycleRule === undefined) {
    const noCycle = null;
    return noCycle;
  }

  const phaseNote = phase === "" ? "" : ` at phase ${phase}`;

  const reminder = `A cycle is open on record${phaseNote} (turn reminder of the guide). Open your reply with its banner. ${cycleRule}`;
  return reminder;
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

  const workingDirectory = resolveNativePath(payload.cwd ?? process.cwd());
  const absolutePath = resolveNativePath(filePath, workingDirectory);
  const noteFolder = readPhysicalPath(ApprovalTurn.STATE_DIRECTORY);

  // why: the agent that writes the note would open its own edits.
  if (isInside(path.relative(noteFolder, readPhysicalPath(absolutePath)))) {
    const guardedNote = {
      filePath: absolutePath,
      isSelfApproved: false,
      isOwnNote: true,
    };

    return guardedNote;
  }

  const places = locateInProject(absolutePath, workingDirectory);

  if (places.length === 0) {
    const outsideFile = null;
    return outsideFile;
  }

  const [{ projectRoot, projectPath }] = places;
  const isProjectRecord = places.some((place) => isRecord(place.projectPath));

  const isApproved = SessionMode.isCycleApproved(projectRoot);
  const isFree =
    isProjectRecord ||
    (isApproved && ApprovalTurn.isOpenForEdits(payload.session_id));

  if (isFree) {
    noteEdit({ isProjectRecord, sessionId: payload.session_id });

    const freeFile = null;
    return freeFile;
  }

  const refusal = {
    filePath: projectPath.replaceAll(path.sep, "/"),
    isSelfApproved: isApproved,
  };

  return refusal;
}

function resolveNativePath(rawPath, directory = process.cwd()) {
  const nativePath =
    process.platform === "win32"
      ? rawPath.replace(MSYS_DRIVE, "$1:/")
      : rawPath;

  const absolutePath = path.resolve(directory, nativePath);
  return absolutePath;
}

/**
 * why: a link gives one file two paths, the one typed and the one it leads to,
 * and either may be the one inside the project. So the file is looked for by
 * both, and counts as the project's when one of them is.
 */
function locateInProject(absolutePath, workingDirectory) {
  const typedRoots = findProjectRoots(workingDirectory);
  const readings = [
    { roots: typedRoots, file: absolutePath },
    {
      roots: typedRoots.map(readPhysicalPath),
      file: readPhysicalPath(absolutePath),
    },
  ];

  const places = readings.flatMap(({ roots, file }) =>
    roots
      .map((projectRoot) => ({
        projectRoot,
        projectPath: path.relative(projectRoot, file),
      }))
      .filter(({ projectPath }) => isInside(projectPath)),
  );

  return places;
}

function noteEdit({ isProjectRecord, sessionId }) {
  if (isProjectRecord) {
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
    .map((directory) => findProjectRoot(resolveNativePath(directory)))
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
