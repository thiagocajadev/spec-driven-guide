#!/usr/bin/env node
/**
 * plan-reminder: advisory PostToolUse hook for the task list of an app.
 *
 * An app such as the Claude Code desktop app asks the agent for the whole plan
 * in its first action, and the agent lists the change right after the plan, as
 * if the developer's approval were not a stop. This hook answers a list posted
 * while no approved cycle is open: the list ends at the approval, and the
 * conversation gets its title with the BRIEF or the SPEC.
 *
 * It stays quiet in the turn that answers a plan, on record or shown in the
 * reply before: that list is the one of the approved change, posted before the
 * record moves. `approval-guard`
 * keeps how the turn began, and with no note of it the record alone decides.
 *
 * It speaks once per conversation. Any task call in an approved cycle arms it
 * again, so the next cycle of the same conversation gets its own reminder. A
 * call that only moves a list along, such as the one that completes the last
 * step after the cycle closed, is never answered.
 * `session-mode.mjs` says whether a cycle is approved, as for `approval-guard`.
 *
 * It never blocks. A subagent, a project without the guide, a payload it cannot
 * read and a state file it cannot write all mean no reminder.
 *
 * The recipe is in `tooling/recipes/plan-reminder.md`.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { SessionMode } from "../scripts/session-mode.mjs";
import { ApprovalTurn } from "./approval-turn.mjs";

const BACKLOG_FOLDER = path.join(".ai", "backlog");
// why: on a shared machine the first user would own the folder.
const STATE_DIRECTORY = path.join(
  os.tmpdir(),
  `sdg-plan-reminder${process.getuid?.() ?? ""}`,
);
const UNSAFE_FILE_CHARACTER = /[^\w-]/g;
const TASK_CREATION_TOOL = "TaskCreate";
const DONE_STATUS = "completed";

const REMINDER = [
  "This task list was posted while no approved cycle is open (plan-reminder hook of the guide). If the request changes a file:",
  "1. The list ends at the developer's approval. Its last step is to show the BRIEF or the SPEC and wait for their ok, with no step for the change before or after it. If yours goes further, take those steps out now. After the ok, the change gets a list of its own.",
  "2. Title the conversation when you show the BRIEF or the SPEC, as `AGENTS.md` says.",
  "The rest of the cycle stays as it is: open the file of the route, and keep the greeting and the banner. If the request changes no file, ignore this.",
].join("\n");

async function run() {
  await remindOfApproval();
}

async function remindOfApproval() {
  const payload = await readPayload();

  if (!isReminderDue({ payload })) {
    return;
  }

  const hookAnswer = {
    hookSpecificOutput: {
      hookEventName: payload.hook_event_name,
      additionalContext: REMINDER,
    },
  };

  process.stdout.write(JSON.stringify(hookAnswer));
}

async function readPayload() {
  let rawText = "";
  process.stdin.setEncoding("utf8");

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

/**
 * why: the hook runs after a tool call that already worked, so whatever it
 * fails to read or write ends as no reminder, never as an error on the screen.
 */
function isReminderDue({ payload, stateDirectory = STATE_DIRECTORY }) {
  const isMainConversation = Boolean(payload?.session_id) && !payload.agent_id;

  if (!isMainConversation) {
    const noConversation = false;
    return noConversation;
  }

  try {
    const isDue = recordReminder({
      projectDirectory: findProjectDirectory(payload),
      isListPosted: isListPosted(payload),
      statePath: resolveStatePath(stateDirectory, payload.session_id),
      isAnsweringPlan: ApprovalTurn.isAnsweringPlan(payload.session_id),
    });

    return isDue;
  } catch {
    const unreadableState = false;
    return unreadableState;
  }
}

/**
 * why: the matcher also brings the calls that move a list along, since one of
 * them may be the only call of an approved cycle. `TodoWrite` sends the whole
 * list at every step, so a list with nothing left to do is not a new one.
 */
function isListPosted({ tool_name: toolName, tool_input: toolInput }) {
  if (toolName === TASK_CREATION_TOOL) {
    const isNewTask = true;
    return isNewTask;
  }

  const listedTasks = toolInput?.todos ?? toolInput?.items ?? [];

  const hasOpenTask = listedTasks.some(({ status }) => status !== DONE_STATUS);
  return hasOpenTask;
}

/**
 * why: the agent can walk into another folder, so the project the session
 * opened in comes first. A harness that sets no such variable sends `cwd`.
 */
function findProjectDirectory({ cwd }) {
  const projectDirectory = path.resolve(
    process.env.CLAUDE_PROJECT_DIR ?? cwd ?? process.cwd(),
  );

  return projectDirectory;
}

function resolveStatePath(stateDirectory, sessionId) {
  const fileName = `${String(sessionId).replace(UNSAFE_FILE_CHARACTER, "")}.txt`;

  const statePath = path.join(stateDirectory, fileName);
  return statePath;
}

function recordReminder({
  projectDirectory,
  isListPosted,
  statePath,
  isAnsweringPlan,
}) {
  const hasGuide = fileSystem.existsSync(
    path.join(projectDirectory, BACKLOG_FOLDER),
  );

  if (!hasGuide) {
    const noGuide = false;
    return noGuide;
  }

  if (SessionMode.isCycleApproved(projectDirectory)) {
    fileSystem.rmSync(statePath, { force: true });

    const approvedCycle = false;
    return approvedCycle;
  }

  if (isAnsweringPlan) {
    const answeredPlan = false;
    return answeredPlan;
  }

  const isFirstList = isListPosted && markReminded(statePath);
  return isFirstList;
}

/**
 * why: an agent creates several tasks at once, and each call runs its own hook.
 * `wx` lets only one of them write the mark; the others throw, and the caller
 * reads that as no reminder.
 */
function markReminded(statePath) {
  fileSystem.mkdirSync(path.dirname(statePath), { recursive: true });
  fileSystem.writeFileSync(statePath, "reminded\n", { flag: "wx" });

  const isMarked = true;
  return isMarked;
}

export const PlanReminder = {
  REMINDER,
  isReminderDue,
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
