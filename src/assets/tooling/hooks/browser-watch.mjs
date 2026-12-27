#!/usr/bin/env node
/**
 * browser-watch: advisory PostToolUse hook for the browser tools of Claude Code.
 *
 * `approval-guard` reads the path of a file tool, and `shell-watch` the files a
 * command leaves changed. Neither sees a setting changed in a dashboard, a form
 * sent or a message posted, and no commit undoes one. While no approved cycle is
 * open, this hook answers the first call of a turn that acts in a browser: a
 * click, a key, a text typed, a form filled, a file sent or a script run. The
 * agent is told that reading is free and that a change there goes in the plan
 * and waits for the developer's ok.
 *
 * It never blocks, and it cannot tell a click that opens a menu from one that
 * saves a setting, so it speaks once per turn, to each agent that acts. The
 * turn is the one `approval-guard` counts; with no such note it speaks once per
 * conversation, and an action in an approved cycle arms it again.
 * `session-mode.mjs` says whether a cycle is approved, as for `approval-guard`.
 *
 * A project without the guide, a payload it cannot read and a state file it
 * cannot write all mean no warning.
 *
 * The recipe is in `tooling/recipes/browser-watch.md`.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { SessionMode } from "../scripts/session-mode.mjs";
import { TextFile } from "../scripts/text-file.mjs";
import { ApprovalTurn } from "./approval-turn.mjs";

const BACKLOG_FOLDER = path.join(".ai", "backlog");
// why: on a shared machine the first user would own the folder.
const STATE_DIRECTORY = path.join(
  os.tmpdir(),
  `sdg-browser-watch${process.getuid?.() ?? ""}`,
);
const UNSAFE_FILE_CHARACTER = /[^\w-]/g;
// why: the built-in browser and the Chrome extension, also through a linked
// computer, whose server name comes before theirs.
const BROWSER_TOOL = /^mcp__(?:.+__)?(?:Claude_Browser|claude-in-chrome)__/;
const TOOL_NAME_SEPARATOR = "__";
const BATCH_TOOL = "browser_batch";
const POINTER_TOOL = "computer";
const ACTING_TOOLS = new Set([
  "form_input",
  "file_upload",
  "upload_image",
  "javascript_tool",
]);
// why: a screenshot, a scroll, a zoom, a hover and a wait change nothing.
const ACTING_ACTIONS = new Set([
  "left_click",
  "right_click",
  "double_click",
  "triple_click",
  "left_click_drag",
  "type",
  "key",
]);
const NO_TURN = "conversation";

const WARNING = [
  "browser-watch: this call acts in a browser while no approved cycle is open (advisory hook of the guide).",
  "Reading there is free: opening a page, a tab or a menu changes nothing.",
  "A click or a form that changes a setting, sends or posts something is a change outside the repository. Name it in the plan, with how to undo it, and stop for the developer's ok.",
  "If this call only read, go on. This warning is not repeated at each call.",
].join("\n");

async function run() {
  await warnOfBrowserAction();
}

async function warnOfBrowserAction() {
  const payload = await readPayload();

  if (!isWarningDue({ payload })) {
    return;
  }

  const hookAnswer = {
    hookSpecificOutput: {
      hookEventName: payload.hook_event_name,
      additionalContext: WARNING,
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
 * fails to read or write ends as no warning, never as an error on the screen.
 */
function isWarningDue({ payload, stateDirectory = STATE_DIRECTORY }) {
  const isBrowserAction =
    Boolean(payload?.session_id) &&
    BROWSER_TOOL.test(payload.tool_name ?? "") &&
    isActing({ toolName: payload.tool_name, toolInput: payload.tool_input });

  if (!isBrowserAction) {
    const noAction = false;
    return noAction;
  }

  try {
    const isDue = recordWarning({
      projectDirectory: findProjectDirectory(payload),
      turnMark: readTurnMark(payload.session_id),
      statePath: resolveStatePath(stateDirectory, payload),
    });

    return isDue;
  } catch {
    const unreadableState = false;
    return unreadableState;
  }
}

/**
 * why: a batch runs several calls in one, and each of its steps is named as a
 * tool of its own, with or without the name of the server before it.
 */
function isActing({ toolName, toolInput }) {
  const tool = String(toolName).split(TOOL_NAME_SEPARATOR).at(-1);

  if (tool === BATCH_TOOL) {
    const steps = Array.isArray(toolInput?.actions) ? toolInput.actions : [];

    const hasActingStep = steps.some((step) =>
      isActing({ toolName: step?.name, toolInput: step?.input }),
    );

    return hasActingStep;
  }

  if (tool === POINTER_TOOL) {
    const isActingPointer = ACTING_ACTIONS.has(toolInput?.action);
    return isActingPointer;
  }

  const isActingTool = ACTING_TOOLS.has(tool);
  return isActingTool;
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

// why: `approval-guard` numbers the turns of a conversation in a note of its own.
function readTurnMark(sessionId) {
  try {
    const { turn } = JSON.parse(
      TextFile.read(ApprovalTurn.resolveStatePath(sessionId)),
    );

    const turnMark = Number.isInteger(turn) ? `turn ${turn}` : NO_TURN;
    return turnMark;
  } catch {
    return NO_TURN;
  }
}

// why: a subagent reads its own context, so a warning it got tells the main
// agent nothing, and each keeps a mark of its own.
function resolveStatePath(
  stateDirectory,
  { session_id: sessionId, agent_id: agentId = "" },
) {
  const reader = `${sessionId}-${agentId}`.replace(UNSAFE_FILE_CHARACTER, "");
  const fileName = `${reader}.txt`;

  const statePath = path.join(stateDirectory, fileName);
  return statePath;
}

function recordWarning({ projectDirectory, turnMark, statePath }) {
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

  const isFirstOfTurn = readWarnedMark(statePath) !== turnMark;

  if (isFirstOfTurn) {
    fileSystem.mkdirSync(path.dirname(statePath), { recursive: true });
    fileSystem.writeFileSync(statePath, turnMark);
  }

  return isFirstOfTurn;
}

function readWarnedMark(statePath) {
  try {
    const warnedMark = TextFile.read(statePath);
    return warnedMark;
  } catch {
    const noMark = null;
    return noMark;
  }
}

export const BrowserWatch = {
  WARNING,
  isWarningDue,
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
