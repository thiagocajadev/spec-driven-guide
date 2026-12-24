/**
 * Permissions Bundle: prints the permission rules of Claude Code in force for a
 * project, and the ones its own commands miss. It never writes a file: a rule
 * widens what an agent may do, and only the developer decides that.
 */

import os from "node:os";
import path from "node:path";

import { PermissionRules } from "../../lib/domain/permission-rules.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { SettingsFile } from "../../lib/domain/settings-file.mjs";

const { success, fail } = ResultUtils;
const { SETTINGS_FILE, LOCAL_SETTINGS_FILE } = SettingsFile;
const {
  CONTEXT_FILE,
  COMMAND_LABELS,
  inspectPermissions,
  isDroppedInAutoMode,
  holdsCredential,
} = PermissionRules;

const SCOPES = {
  "project-local": () => `${LOCAL_SETTINGS_FILE} (this project, you alone)`,
  project: () => `${SETTINGS_FILE} (this project, everyone)`,
  user: (filePath) => `${shortenHome(filePath)} (every project of yours)`,
};

const PACKAGE_RUN = /^(?:npm|pnpm|yarn|bun) run /;

function show(targetDirectory, options = {}) {
  const inspection = inspectPermissions({
    projectDirectory: path.resolve(targetDirectory ?? process.cwd()),
    userFolder: options.userFolder ?? findUserFolder(),
    platform: options.platform ?? process.platform,
  });

  console.log(describeInspection(inspection).join("\n"));

  const outcome = reportOutcome(inspection);
  return outcome;
}

function findUserFolder() {
  const userFolder =
    process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");

  return userFolder;
}

function describeInspection({ settingsFiles, commands }) {
  const lines = [
    "",
    "  🔑 Permission rules of Claude Code in this project",
    "",
    ...settingsFiles.flatMap(describeSettingsFile),
    ...(settingsFiles.some(isUnreadable)
      ? ["  No command is judged until the file above can be read.", ""]
      : [...describeCommands(commands), ...describeNextStep(commands)]),
    "  Not read here: the rules a company enforces. In a terminal, /permissions lists every rule.",
    "  This command wrote nothing.",
    "",
  ];

  return lines;
}

function describeSettingsFile({ scope, filePath, status, rules }) {
  const DESCRIPTIONS = {
    absent: () => ["      no such file"],
    unreadable: () => [
      "      ❌ not read: it is not JSON with lists of rules. Fix it first, since a rule in it may refuse a command.",
    ],
    read: () =>
      rules.length === 0 ? ["      no rules"] : rules.map(describeRule),
  };

  const heading = `  ${SCOPES[scope](filePath)}`;

  const fileLines = [heading, ...DESCRIPTIONS[status](), ""];
  return fileLines;
}

function shortenHome(filePath) {
  const homeFolder = os.homedir();

  const shownPath = filePath.startsWith(homeFolder)
    ? `~${filePath.slice(homeFolder.length)}`
    : filePath;

  return shownPath;
}

function describeRule(rule) {
  const note = isDroppedInAutoMode(rule)
    ? "  ⚠️  auto mode ignores it: too broad"
    : "";

  const ruleLine = `      ${rule.kind.padEnd(5)}  ${maskRule(rule.text)}${note}`;
  return ruleLine;
}

function maskRule(ruleText) {
  const toolName = ruleText.split("(").at(0);

  const shownRule = holdsCredential(ruleText)
    ? `${toolName}(hidden: it looks like it holds a credential)`
    : ruleText;

  return shownRule;
}

function describeCommands(commands) {
  if (commands.length === 0) {
    const noCommandLines = [
      `  ${CONTEXT_FILE} declares no command for ${COMMAND_LABELS.join(", ")}, so nothing is suggested.`,
      "",
    ];

    return noCommandLines;
  }

  const commandLines = [
    `  Commands of ${CONTEXT_FILE}`,
    ...commands.flatMap(describeCommand),
    ...describePackageRun(commands),
    "",
  ];

  return commandLines;
}

function describeCommand({ label, commandLine, status, tools }) {
  if (status === "inexact") {
    const inexactLines = [
      `      ⚠️  ${label}: no exact rule can name it. It has a wildcard, a redirect, a joined part in quotes or a credential. A script with one name can have a rule.`,
    ];

    return inexactLines;
  }

  const toolLines = tools.map(
    ({ tool, rule }) =>
      `      ${describeDecision(rule)}  ${label}, in ${tool}: ${commandLine}${describeSource(rule)}`,
  );

  return toolLines;
}

function describeDecision(rule) {
  const DECISIONS = {
    allow: "✅ allowed",
    ask: "⚠️  asks you",
    deny: "⛔ refused",
  };

  const decision = rule === null ? "➕ no rule" : DECISIONS[rule.kind];
  return decision;
}

function describeSource(rule) {
  const source = rule === null ? "" : `, by ${maskRule(rule.text)}`;
  return source;
}

function describeNextStep(commands) {
  const missingRules = listMissingRules(commands);

  if (missingRules.length === 0) {
    const noMissingLines = [];
    return noMissingLines;
  }

  const suggestionLines = [
    `  To run them without a question, add these to permissions.allow in ${SETTINGS_FILE} yourself.`,
    "  An agent does not add them for you: what it may do is your decision.",
    ...missingRules.map((rule) => `      ${JSON.stringify(rule)}`),
    "",
  ];

  return suggestionLines;
}

function isUnreadable({ status }) {
  const isBroken = status === "unreadable";
  return isBroken;
}

function listMissingRules(commands) {
  const missingRules = commands.flatMap(({ commandLine, tools }) =>
    tools
      .filter(({ rule }) => rule === null)
      .map(({ tool }) => `${tool}(${commandLine})`),
  );

  const distinctRules = [...new Set(missingRules)];
  return distinctRules;
}

function describePackageRun(commands) {
  const hasPackageRun = commands.some(({ commandLine }) =>
    PACKAGE_RUN.test(commandLine),
  );

  const packageRunLines = hasPackageRun
    ? [
        "      Auto mode may still judge a `run` command: its documentation does not say whether it keeps an exact rule for one.",
      ]
    : [];

  return packageRunLines;
}

function reportOutcome(inspection) {
  if (inspection.settingsFiles.some(isUnreadable)) {
    process.exitCode = 1;

    const unreadableOutcome = fail(
      "a settings file could not be read",
      "PERMISSIONS_UNREADABLE",
    );

    return unreadableOutcome;
  }

  const readOutcome = success(inspection);
  return readOutcome;
}

export const PermissionsRunner = { show };
