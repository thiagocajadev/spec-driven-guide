/**
 * Permission Rules: the permission rules of Claude Code in force for a project,
 * the file each one comes from, and which commands of `context.md` have none.
 *
 * It only reads. A rule widens what an agent may do, so writing one is the
 * developer's act, and no function here writes a file.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { CheckSecrets } from "../../../assets/tooling/scripts/check-secrets.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { SettingsFile } from "./settings-file.mjs";

const { SETTINGS_FILE, LOCAL_SETTINGS_FILE, isPlainObject } = SettingsFile;

const CONTEXT_FILE = ".ai/backlog/context.md";
const USER_SETTINGS_NAME = "settings.json";
// why: Claude Code reads them in this order, and the first match decides.
const RULE_KINDS = ["deny", "ask", "allow"];
const COMMAND_LABELS = ["test", "lint", "build", "gate"];
// why: people write `none, no suite yet` and `npm run build (tsc)`, and the
// words around the command would become part of the rule.
const NO_COMMAND = /^none(?![\w-])/i;
const TRAILING_NOTE = /(?<![&|;\s])\s+\([^()]*\)$/;

const RULE_SHAPE = /^([\w-]+)(?:\(([\s\S]*)\))?$/;
const COLON_WILDCARD = /:\*$/;
const REGEX_CHARACTER = /[.+?^${}()|[\]\\]/g;
const QUOTED_COMMANDS = /^`[^`]+`(?:\s*(?:&&|\|\||[;|])\s*`[^`]+`)*/;
const TEMPLATE_VALUE = /^\[|<\w[^>]*>/;
const COMMAND_JOINT = /\s*(?:&&|\|\||[;|&])\s*/;
const QUOTE_OR_ESCAPE = /["'\\]/;
// why: a `*` inside a rule is a wildcard, and Claude Code judges a redirect and
// a command inside another apart, so no exact rule can stand for one of these.
const NO_EXACT_RULE = /[*<>\n]|\$\(/;

const SHELL_TOOLS = ["Bash", "PowerShell"];
const DROPPED_TOOLS = ["Agent", "Monitor"];
const EVERY_COMMAND = "*";
const WILDCARD_INTERPRETER =
  /^(?:node|deno|bun|python[\d.]*|ruby|perl|php|bash|sh|zsh|pwsh|powershell)(?: |:)?\*$/i;
const WILDCARD_PACKAGE_RUN = /^(?:npm|pnpm|yarn|bun) run(?: |:)?\*$/i;

const CREDENTIAL_SHAPES = [
  /(?:password|passwd|secret|token|credential|authorization|bearer)[\w-]*["']?\s*[:=\s]\s*\S/i,
  /(?:api|access|private)[_-]?key[\w-]*["']?\s*[:=\s]\s*\S/i,
  /[A-Z0-9_]*(?:KEY|PASS|PWD|AUTH)[A-Z0-9_]*=\S/,
  /:\/\/[^\s/@]+@/,
  /(?:^|[\s(])(?:-u|--user)[\s=]*[^\s:]+:\S/,
  /\bmysql\w*\b.*\s-p\S/,
  /\bsshpass\b/,
];

function inspectPermissions({ projectDirectory, userFolder, platform }) {
  const settingsFiles = listSettingsFiles({ projectDirectory, userFolder }).map(
    readSettingsFile,
  );

  const rules = settingsFiles.flatMap((settingsFile) => settingsFile.rules);
  const shellTools = platform === "win32" ? SHELL_TOOLS : ["Bash"];

  const commands = readProjectCommands(projectDirectory).flatMap((command) =>
    judgeCommand(command, { rules, shellTools }),
  );

  const inspection = { settingsFiles, commands };
  return inspection;
}

function listSettingsFiles({ projectDirectory, userFolder }) {
  const settingsFiles = [
    {
      scope: "project-local",
      filePath: path.join(projectDirectory, LOCAL_SETTINGS_FILE),
    },
    {
      scope: "project",
      filePath: path.join(projectDirectory, SETTINGS_FILE),
    },
    { scope: "user", filePath: path.join(userFolder, USER_SETTINGS_NAME) },
  ];

  return settingsFiles;
}

/**
 * why: a file that does not parse is not a file with no rules. Read as empty, a
 * `deny` inside it would vanish and its command would be suggested as missing.
 */
function readSettingsFile({ scope, filePath }) {
  if (!fileSystem.existsSync(filePath)) {
    const absentFile = { scope, filePath, status: "absent", rules: [] };
    return absentFile;
  }

  const permissions = readPermissions(filePath);

  if (permissions === null) {
    const unreadableFile = { scope, filePath, status: "unreadable", rules: [] };
    return unreadableFile;
  }

  const rules = RULE_KINDS.flatMap((kind) =>
    (permissions[kind] ?? []).map((text) => ({ kind, text, scope })),
  );

  const readFile = { scope, filePath, status: "read", rules };
  return readFile;
}

function readPermissions(filePath) {
  try {
    const settings = JSON.parse(TextFile.read(filePath));
    const permissions = settings?.permissions ?? {};

    const isReadable =
      isPlainObject(settings) &&
      isPlainObject(permissions) &&
      RULE_KINDS.every((kind) => isRuleList(permissions[kind] ?? []));

    const readablePermissions = isReadable ? permissions : null;
    return readablePermissions;
  } catch {
    return null;
  }
}

function isRuleList(rules) {
  const isList =
    Array.isArray(rules) && rules.every((rule) => typeof rule === "string");

  return isList;
}

function readProjectCommands(projectDirectory) {
  const contextPath = path.join(projectDirectory, CONTEXT_FILE);

  if (!fileSystem.existsSync(contextPath)) {
    const noCommands = [];
    return noCommands;
  }

  const contextLines = TextFile.read(contextPath).split("\n");

  const commands = COMMAND_LABELS.map((label) => ({
    label,
    commandLine: readCommandLine(contextLines, label),
  })).filter(({ commandLine }) => commandLine !== null);

  return commands;
}

function readCommandLine(contextLines, label) {
  const prefix = `${label}:`;
  const contextLine = contextLines.find((line) => line.startsWith(prefix));
  const declared = contextLine?.slice(prefix.length).trim() ?? "";
  const quotedCommands = declared.match(QUOTED_COMMANDS)?.[0];
  const commandLine =
    quotedCommands?.replaceAll("`", "") ?? declared.replace(TRAILING_NOTE, "");

  const isDeclared =
    commandLine !== "" &&
    !NO_COMMAND.test(commandLine) &&
    !TEMPLATE_VALUE.test(commandLine);

  const declaredCommand = isDeclared ? commandLine : null;
  return declaredCommand;
}

/**
 * why: Claude Code judges each part of a joined command apart, so `a && b` runs
 * without a question only when a rule allows each one, and is refused when a
 * rule refuses either.
 */
function judgeCommand({ label, commandLine }, { rules, shellTools }) {
  const commandParts = splitCommand(commandLine);

  if (commandParts === null) {
    const inexactCommands = [
      { label, commandLine, status: "inexact", tools: [] },
    ];

    return inexactCommands;
  }

  const judgedParts = commandParts.map((commandPart) => ({
    label,
    commandLine: commandPart,
    status: "judged",
    tools: shellTools.map((tool) => ({
      tool,
      rule: findDecidingRule(rules, { tool, commandLine: commandPart }),
    })),
  }));

  return judgedParts;
}

/**
 * why: an operator inside quotes joins nothing, and telling the two apart takes
 * a shell parser. A joined command with quotes gets no rule instead of a guess.
 */
function splitCommand(commandLine) {
  const isJoined = COMMAND_JOINT.test(commandLine);

  const isUnclear =
    NO_EXACT_RULE.test(commandLine) ||
    holdsCredential(commandLine) ||
    (isJoined && QUOTE_OR_ESCAPE.test(commandLine));

  if (isUnclear) {
    return null;
  }

  const commandParts = commandLine
    .split(COMMAND_JOINT)
    .filter((commandPart) => commandPart !== "");

  return commandParts;
}

function findDecidingRule(rules, { tool, commandLine }) {
  const matchingRules = rules.filter(({ text }) =>
    isRuleMatch(text, { tool, commandLine }),
  );

  const decidingRule = RULE_KINDS.map((kind) =>
    matchingRules.find((rule) => rule.kind === kind),
  ).find((rule) => rule !== undefined);

  const ruleOrNone = decidingRule ?? null;
  return ruleOrNone;
}

function isRuleMatch(ruleText, { tool, commandLine }) {
  const { tool: ruleTool, pattern } = parseRule(ruleText);

  if (ruleTool !== tool) {
    const otherTool = false;
    return otherTool;
  }

  const isMatch = buildCommandPattern(pattern, tool).test(commandLine);
  return isMatch;
}

function parseRule(ruleText) {
  const [, tool = "", pattern = EVERY_COMMAND] =
    ruleText.trim().match(RULE_SHAPE) ?? [];

  const parsedRule = { tool, pattern };
  return parsedRule;
}

/**
 * why: a wildcard after a space also covers the command with nothing after it,
 * so `Bash(ls *)` covers `ls`, while `Bash(ls*)` covers `lsof` too.
 */
function buildCommandPattern(pattern, tool) {
  const spacedPattern = pattern.replace(COLON_WILDCARD, " *");
  const hasTail = spacedPattern.endsWith(" *");
  const fixedPattern = hasTail ? spacedPattern.slice(0, -2) : spacedPattern;

  const source = fixedPattern
    .replace(REGEX_CHARACTER, "\\$&")
    .replaceAll("*", "[\\s\\S]*");

  const tail = hasTail ? "(?: [\\s\\S]*)?" : "";
  const flags = tool === "PowerShell" ? "i" : "";

  const commandPattern = new RegExp(`^${source}${tail}$`, flags);
  return commandPattern;
}

/**
 * why: Claude Code sets these allow rules aside while auto mode is on, so a
 * developer who wrote one still sees the commands it names refused.
 */
function isDroppedInAutoMode({ kind, text }) {
  const { tool, pattern } = parseRule(text);

  if (kind !== "allow") {
    const keptRule = false;
    return keptRule;
  }

  const isBroadShellRule =
    SHELL_TOOLS.includes(tool) &&
    (pattern.startsWith(EVERY_COMMAND) ||
      WILDCARD_INTERPRETER.test(pattern) ||
      WILDCARD_PACKAGE_RUN.test(pattern));

  const isDropped = isBroadShellRule || DROPPED_TOOLS.includes(tool);
  return isDropped;
}

/**
 * why: "do not ask again" saves the command as it was typed, a token in it
 * included, and an agent reads whatever this command prints.
 */
function holdsCredential(text) {
  const hasCredential =
    CREDENTIAL_SHAPES.some((credentialShape) => credentialShape.test(text)) ||
    CheckSecrets.TOKEN_SHAPES.some(({ pattern }) => pattern.test(text));

  return hasCredential;
}

export const PermissionRules = {
  CONTEXT_FILE,
  COMMAND_LABELS,
  inspectPermissions,
  isDroppedInAutoMode,
  holdsCredential,
};
