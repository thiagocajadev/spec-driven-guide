/**
 * Agent Hook Wiring: the hooks of Claude Code a project turns on by choice, two
 * guards, the greeting and the plan reminder, and the entry each one gains in
 * the settings file.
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
const GREETING_EVENT = "SessionStart";
const REMINDER_EVENT = "PostToolUse";

const AGENT_HOOKS = [
  ...[
    { name: "git-guard", matcher: "Bash|PowerShell" },
    { name: "approval-guard", matcher: "Edit|Write|NotebookEdit" },
  ].map(({ name, matcher }) => ({
    name,
    event: GUARD_EVENT,
    script: `${KIT_GUARDS_FOLDER}/${name}.mjs`,
    signature: `${name}.mjs`,
    entry: buildGuardEntry({ name, matcher }),
  })),
  {
    name: "greeting",
    event: GREETING_EVENT,
    script: `${KIT_SCRIPTS_FOLDER}greet.mjs`,
    // why: a project may have a greeting script of its own.
    signature: "tooling/scripts/greet.mjs",
    entry: buildGreetingEntry(),
  },
  {
    name: "plan-reminder",
    event: REMINDER_EVENT,
    script: `${KIT_GUARDS_FOLDER}/plan-reminder.mjs`,
    signature: "plan-reminder.mjs",
    entry: buildReminderEntry(),
  },
];

/**
 * why: the path goes through the variable Claude Code fills in, since a
 * relative one stops resolving once the agent enters a subfolder. `onFailure`
 * refuses the call when the guard cannot run, which otherwise lets it pass.
 */
function buildGuardEntry({ name, matcher }) {
  const guardEntry = {
    matcher,
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${KIT_GUARDS_FOLDER}/${name}.mjs`],
        onFailure: "block",
      },
    ],
  };

  return guardEntry;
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
  writeAgentHooks,
};
