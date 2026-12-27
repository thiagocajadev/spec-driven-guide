/**
 * Agent Hook Wiring: the hooks of Claude Code and the entry each one gains in
 * the settings file. The install turns on the ones that keep the cycle:
 * `approval-guard`, `shell-watch`, `browser-watch`, the greeting, `guide-first`
 * and the plan reminder.
 * `git-guard` refuses a push the developer asked for, so it waits for the
 * `hooks` command.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { FsUtils } from "../core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { SettingsFile } from "./settings-file.mjs";

const { safeReadJson } = FsUtils;
const {
  SETTINGS_FILE,
  LOCAL_SETTINGS_FILE,
  KIT_FOLDER,
  KIT_SCRIPTS_FOLDER,
  isPlainObject,
  isInsideProject,
  writeCheckedJson,
} = SettingsFile;

const KIT_GUARDS_FOLDER = `${KIT_FOLDER}tooling/hooks`;
const GUARD_EVENT = "PreToolUse";
const TURN_START_EVENT = "UserPromptSubmit";
const TURN_END_EVENT = "Stop";
const CONVERSATION_EVENT = "SessionStart";
const AFTER_TOOL_EVENT = "PostToolUse";
const FAILED_TOOL_EVENT = "PostToolUseFailure";
const APPROVAL_GUARD_SCRIPT = `${KIT_GUARDS_FOLDER}/approval-guard.mjs`;
const BROWSER_ACTION_MATCHER =
  "mcp__(.+__)?(Claude_Browser|claude-in-chrome)__(computer|form_input|file_upload|upload_image|javascript_tool|browser_batch)$";

const AGENT_HOOKS = [
  {
    name: "git-guard",
    event: GUARD_EVENT,
    isDefault: false,
    script: `${KIT_GUARDS_FOLDER}/git-guard.mjs`,
    signature: "git-guard.mjs",
    entry: buildGitGuardEntry(),
  },
  {
    name: "approval-guard",
    event: GUARD_EVENT,
    isDefault: true,
    script: APPROVAL_GUARD_SCRIPT,
    signature: "approval-guard.mjs",
    entry: buildApprovalGuardEntry(),
  },
  ...[
    { name: "approval-guard (turn start)", event: TURN_START_EVENT },
    { name: "approval-guard (turn end)", event: TURN_END_EVENT },
    {
      name: "approval-guard (answer by button)",
      event: AFTER_TOOL_EVENT,
      matcher: "AskUserQuestion|ExitPlanMode",
    },
  ].map(({ name, event, matcher }) => ({
    name,
    event,
    isDefault: true,
    script: APPROVAL_GUARD_SCRIPT,
    signature: "approval-guard.mjs",
    entry: buildTurnEntry(matcher),
  })),
  // why: a command that ends in an error, as a failing test after a write, is
  // reported by an event of its own.
  ...[
    { name: "shell-watch (before a command)", event: GUARD_EVENT },
    { name: "shell-watch (after a command)", event: AFTER_TOOL_EVENT },
    { name: "shell-watch (after a failed one)", event: FAILED_TOOL_EVENT },
  ].map(({ name, event }) => ({
    name,
    event,
    isDefault: true,
    script: `${KIT_GUARDS_FOLDER}/shell-watch.mjs`,
    signature: "shell-watch.mjs",
    entry: buildShellWatchEntry(),
  })),
  {
    name: "browser-watch",
    event: AFTER_TOOL_EVENT,
    isDefault: true,
    script: `${KIT_GUARDS_FOLDER}/browser-watch.mjs`,
    signature: "browser-watch.mjs",
    entry: buildBrowserWatchEntry(),
  },
  {
    name: "greeting",
    event: CONVERSATION_EVENT,
    isDefault: true,
    script: `${KIT_SCRIPTS_FOLDER}greet.mjs`,
    // why: a project may have a greeting script of its own.
    signature: "tooling/scripts/greet.mjs",
    entry: buildGreetingEntry(),
  },
  {
    name: "guide-first",
    event: CONVERSATION_EVENT,
    isDefault: true,
    script: `${KIT_GUARDS_FOLDER}/guide-first.mjs`,
    signature: "guide-first.mjs",
    entry: buildGuideFirstEntry(),
  },
  {
    name: "plan-reminder",
    event: AFTER_TOOL_EVENT,
    isDefault: true,
    script: `${KIT_GUARDS_FOLDER}/plan-reminder.mjs`,
    signature: "plan-reminder.mjs",
    entry: buildReminderEntry(),
  },
];

/**
 * why: the path goes through the variable Claude Code fills in, since a
 * relative one stops resolving once the agent enters a subfolder. `onFailure`
 * refuses the command when the guard cannot run, which otherwise lets it pass.
 */
function buildGitGuardEntry() {
  const guardEntry = {
    matcher: "Bash|PowerShell",
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${KIT_GUARDS_FOLDER}/git-guard.mjs`],
        onFailure: "block",
      },
    ],
  };

  return guardEntry;
}

/**
 * why: this one comes on by itself, so with no `onFailure` a guard that cannot
 * run, as where the kit is missing, holds no work.
 */
function buildApprovalGuardEntry() {
  const guardEntry = {
    matcher: "Edit|Write|NotebookEdit",
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${APPROVAL_GUARD_SCRIPT}`],
      },
    ],
  };

  return guardEntry;
}

// why: an answer by button sends no message, so the tool that asked says it.
function buildTurnEntry(matcher) {
  const turnEntry = {
    ...(matcher ? { matcher } : {}),
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${APPROVAL_GUARD_SCRIPT}`, "--turn"],
      },
    ],
  };

  return turnEntry;
}

/**
 * why: it runs around every command, and only advises. With no `onFailure` and
 * a short `timeout`, a slow disk or a missing kit costs the warning alone.
 */
function buildShellWatchEntry() {
  const watchEntry = {
    matcher: "Bash|PowerShell",
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${KIT_GUARDS_FOLDER}/shell-watch.mjs`],
        timeout: 10,
      },
    ],
  };

  return watchEntry;
}

/**
 * why: the matcher names the calls of a browser that may act, in the built-in
 * one and in the Chrome extension, so a page read starts no process. It only
 * advises: with no `onFailure`, one that cannot run costs the warning alone.
 */
function buildBrowserWatchEntry() {
  const watchEntry = {
    matcher: BROWSER_ACTION_MATCHER,
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${KIT_GUARDS_FOLDER}/browser-watch.mjs`],
        timeout: 10,
      },
    ],
  };

  return watchEntry;
}

/**
 * why: a resumed or compacted conversation was already greeted, so only a new
 * one matches. With no `onFailure`, a greeting that cannot run costs its line
 * and never the conversation.
 */
function buildGreetingEntry() {
  const greetingEntry = {
    matcher: "startup|clear",
    hooks: [
      {
        type: "command",
        command: "node",
        args: [
          `\${CLAUDE_PROJECT_DIR}/${KIT_SCRIPTS_FOLDER}greet.mjs`,
          "--session-start",
        ],
      },
    ],
  };

  return greetingEntry;
}

/**
 * why: a compaction can drop the rules read at the start, and a resume can find
 * them changed, so this one runs each time a conversation opens. With no
 * `onFailure`, a pointer that cannot run holds nothing.
 */
function buildGuideFirstEntry() {
  const guideFirstEntry = {
    matcher: "startup|resume|clear|compact|fork",
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${KIT_GUARDS_FOLDER}/guide-first.mjs`],
        timeout: 10,
      },
    ],
  };

  return guideFirstEntry;
}

/**
 * why: the matcher names the tools that post a task list, in the terminal and
 * in the desktop app, whose tool comes from a server of its own. The reminder
 * only advises, so with no `onFailure` one that cannot run costs nothing else.
 */
function buildReminderEntry() {
  const reminderEntry = {
    matcher: "TaskCreate|TaskUpdate|TodoWrite|mcp__ccd_turn__update_plan",
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${KIT_GUARDS_FOLDER}/plan-reminder.mjs`],
      },
    ],
  };

  return reminderEntry;
}

function planAgentHook(projectDirectory, { name, event, signature, entry }) {
  const isWired = [SETTINGS_FILE, LOCAL_SETTINGS_FILE].some((relativePath) =>
    hasHook(safeReadJson(path.join(projectDirectory, relativePath)), {
      event,
      signature,
    }),
  );

  if (isWired) {
    const wiredHook = { name, event, status: "wired" };
    return wiredHook;
  }

  if (!isInsideProject(projectDirectory, SETTINGS_FILE)) {
    const linkedHook = {
      name,
      event,
      status: "blocked",
      reason: `${SETTINGS_FILE} leads outside the project`,
      entry,
    };

    return linkedHook;
  }

  const settingsPath = path.join(projectDirectory, SETTINGS_FILE);
  const isPresent = fileSystem.existsSync(settingsPath);
  const settings = isPresent ? safeReadJson(settingsPath) : {};

  if (!isMergeable(settings, event)) {
    const unreadableHook = {
      name,
      event,
      status: "blocked",
      reason: `${SETTINGS_FILE} is not JSON this command can add to`,
      entry,
    };

    return unreadableHook;
  }

  const addedHook = {
    name,
    event,
    status: "add",
    file: SETTINGS_FILE,
    entry,
  };

  return addedHook;
}

function hasHook(settings, { event, signature }) {
  const entries = settings?.hooks?.[event];

  const isRegistered =
    Array.isArray(entries) && JSON.stringify(entries).includes(signature);

  return isRegistered;
}

function isMergeable(settings, event) {
  const hooks = settings?.hooks ?? {};
  const entries = hooks[event] ?? [];

  const canMerge =
    isPlainObject(settings) && isPlainObject(hooks) && Array.isArray(entries);

  return canMerge;
}

/**
 * why: the guardrails are never a reason for an install to fail, so a settings
 * file that takes no entry is reported and the rest of the install stands.
 */
function turnOnDefaultHooks(projectDirectory) {
  const plannedHooks = AGENT_HOOKS.filter(({ isDefault }) => isDefault).map(
    (agentHook) => planAgentHook(projectDirectory, agentHook),
  );

  const newHooks = plannedHooks.filter(({ status }) => status === "add");
  const blockedHook = plannedHooks.find(({ status }) => status === "blocked");

  const isGuardOn = plannedHooks.some(
    ({ name, status }) => name === "approval-guard" && status !== "blocked",
  );

  const outcome = {
    isTurnedOn: isGuardOn && newHooks.length > 0,
    problem: blockedHook?.reason ?? null,
  };

  if (newHooks.length === 0) {
    return outcome;
  }

  try {
    writeAgentHooks(projectDirectory, newHooks);
    return outcome;
  } catch (error) {
    const failedOutcome = { isTurnedOn: false, problem: error.message };
    return failedOutcome;
  }
}

function writeAgentHooks(projectDirectory, newHooks) {
  const settingsPath = path.join(projectDirectory, SETTINGS_FILE);
  const isPresent = fileSystem.existsSync(settingsPath);
  const originalText = isPresent ? TextFile.read(settingsPath) : null;
  const settings = isPresent ? JSON.parse(originalText) : {};

  const mergedHooks = newHooks.reduce(
    (hooks, { event, entry }) => ({
      ...hooks,
      [event]: [...(hooks[event] ?? []), entry],
    }),
    settings.hooks ?? {},
  );

  const mergedSettings = { ...settings, hooks: mergedHooks };

  fileSystem.mkdirSync(path.dirname(settingsPath), { recursive: true });
  writeCheckedJson(settingsPath, mergedSettings, originalText);
}

export const AgentHookWiring = {
  AGENT_HOOKS,
  planAgentHook,
  turnOnDefaultHooks,
  writeAgentHooks,
};
