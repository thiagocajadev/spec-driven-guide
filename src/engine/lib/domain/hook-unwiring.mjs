/**
 * Hook Unwiring: takes the Claude Code hooks of the kit back out of the
 * settings files, for the `clear` command, and leaves the project's own. A git
 * hook of the project that would fail without the kit is found, never edited.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { FsUtils } from "../core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { CommitHookWiring } from "./commit-hook-wiring.mjs";
import { SettingsFile } from "./settings-file.mjs";

const { safeReadJson } = FsUtils;
const { readRepositoryRoot, listHookFiles } = CommitHookWiring;
const {
  SETTINGS_FILE,
  LOCAL_SETTINGS_FILE,
  KIT_FOLDER,
  isPlainObject,
  isInsideProject,
  isOnDisk,
  resolveRealPath,
  writeCheckedJson,
} = SettingsFile;

const LINE_CONTINUATION = /\\\r?\n\s*/g;
const TRAILING_COMMENT =
  /^((?:"(?:\\.|[^"\\])*"|'[^']*'|[^"'#]|(?<=\S)#)*)(?<=^|\s)#.*$/;
const STATEMENT = /(?:"(?:\\.|[^"\\])*"|'[^']*'|[^;])+/g;
const KIT_MENTION =
  /((?:\$\([^)]*\)|[^\s"'`;|&<>()=])*)\.ai\/kit(?![^\s"'`;|&<>()\]/])/g;
const KIT_PATH = String.raw`["']?(?:\$\([^)]*\)|[^\s"';|&])*\.ai/kit[^\s"';|&\]]*["']?`;
// why: a hook asks whether the kit is there with `[ -f`, `[[ -d` or `test -e`.
const KIT_CHECK = new RegExp(
  String.raw`(?:^|\s)(!\s+)?(?:\[\[?\s+(!\s+)?-[defrsx]\s+${KIT_PATH}\s+\]\]?|test\s+(!\s+)?-[defrsx]\s+${KIT_PATH}(?=\s*(?:$|&&|\|\|)))\s*(\|\||&&)?\s*(.*)$`,
);
const KIT_VARIABLE =
  /^(?:(?:export|readonly|local)\s+)?(\w+)=["']?((?:\$\([^)]*\)|[^\s"'])*\.ai\/kit[^\s"']*)["']?$/;
const IGNORED_FAILURE = /\|\|\s*(?:true|:|exit 0)$/;
const SUCCESSFUL_EXIT = /^(?:exit|return) 0$/;
const FAILED_EXIT = /^(?:exit|return)\b(?! 0$)/;
const BLOCK_OPENING = /^(?:for|while|until|case|select)\b|[{(]$/;
const BLOCK_CLOSING = /^(?:fi|done|esac|\}|\))(?:\s|$)/;
// What a stretch of a hook knows about the kit.
const KIT_STATES = { present: "present", absent: "absent", unknown: "unknown" };

/**
 * why: `onFailure` makes Claude Code refuse the call when a guard cannot run, so
 * a kit removed under its hooks locks the agent.
 * Any hook that calls the kit counts, one wired by hand from a recipe too. The
 * git hooks stay: the ones the guide writes check for the kit and skip without
 * it, and `clear` stops at one that does not (`findKitBoundHooks`).
 */
function planUnwiring(projectDirectory, folders = [""]) {
  const settingsFiles = folders
    .flatMap((folder) =>
      [SETTINGS_FILE, LOCAL_SETTINGS_FILE].map((file) => `${folder}${file}`),
    )
    .filter((file) => isOnDisk(path.join(projectDirectory, file)));

  const plans = dropLinkedTwins(projectDirectory, settingsFiles)
    .map((file) => planSettingsUnwiring(projectDirectory, file))
    .filter((plan) => plan !== null);

  return plans;
}

// why: two names of one file would be edited twice, the second time from a
// plan the first edit made untrue.
function dropLinkedTwins(projectDirectory, files) {
  const filesByRealPath = new Map();

  for (const file of files) {
    const filePath = path.join(projectDirectory, file);
    const realPath = resolveRealPath(filePath) ?? filePath;

    if (!filesByRealPath.has(realPath)) {
      filesByRealPath.set(realPath, file);
    }
  }

  const distinctFiles = [...filesByRealPath.values()];
  return distinctFiles;
}

function planSettingsUnwiring(projectDirectory, file) {
  const settingsPath = path.join(projectDirectory, file);
  const settings = safeReadJson(settingsPath);

  if (!hasReadableHooks(settings)) {
    const unreadablePlan = namesKit(readTextOrEmpty(settingsPath))
      ? { file, commands: [], blockedBy: "is not JSON this command can edit" }
      : null;

    return unreadablePlan;
  }

  const commands = listKitCommands(settings.hooks ?? {});

  if (commands.length === 0) {
    return null;
  }

  const blockedBy = isInsideProject(projectDirectory, file)
    ? null
    : "leads outside the project";

  const isFileRemoved =
    blockedBy === null &&
    Object.keys(dropKitSettings(settings)).length === 0 &&
    !isLinked(settingsPath);

  const settingsPlan = { file, commands, blockedBy, isFileRemoved };
  return settingsPlan;
}

function hasReadableHooks(settings) {
  const hooks = settings?.hooks ?? {};
  const isReadable =
    isPlainObject(settings) &&
    isPlainObject(hooks) &&
    Object.values(hooks).every(Array.isArray);

  return isReadable;
}

function readTextOrEmpty(filePath) {
  try {
    const text = TextFile.read(filePath);
    return text;
  } catch {
    return "";
  }
}

function listKitCommands(hooks) {
  const commands = Object.values(hooks)
    .flat()
    .flatMap(listEntryHooks)
    .filter(isKitHook)
    .map(spellCommand);

  return commands;
}

// why: the file is the developer's, so an entry may have any shape.
function listEntryHooks(entry) {
  const entryHooks = Array.isArray(entry?.hooks) ? entry.hooks : [];
  return entryHooks;
}

// why: a prompt or a status message may name the kit and still be the
// project's own, so only what the hook runs is read.
function isKitHook(hook) {
  const isKit = namesKit(spellCommand(hook));
  return isKit;
}

function spellCommand(hook) {
  const commandArguments = Array.isArray(hook?.args) ? hook.args : [];
  const commandText = [hook?.command ?? "", ...commandArguments].join(" ");
  return commandText;
}

// why: a command typed on Windows may hold backslashes, doubled inside JSON.
function namesKit(text) {
  const isNamed = text.replace(/\\+/g, "/").includes(KIT_FOLDER);
  return isNamed;
}

function applyUnwiring(projectDirectory, { file, isFileRemoved }) {
  const settingsPath = path.join(projectDirectory, file);

  if (isFileRemoved) {
    removeEmptySettings(settingsPath);
    return;
  }

  const originalText = TextFile.read(settingsPath);
  const keptSettings = dropKitSettings(JSON.parse(originalText));
  writeCheckedJson(settingsPath, keptSettings, originalText);
}

function dropKitSettings({ hooks, ...otherSettings }) {
  const keptEvents = Object.entries(hooks)
    .map(([event, entries]) => [event, dropKitHooks(entries)])
    .filter(([event, entries]) => entries.length > 0 || !hooks[event].length);

  const keptSettings =
    keptEvents.length === 0
      ? otherSettings
      : { ...otherSettings, hooks: Object.fromEntries(keptEvents) };

  return keptSettings;
}

// why: removing a link would leave the hooks in the file it leads to.
function isLinked(settingsPath) {
  const isLink = [settingsPath, path.dirname(settingsPath)].some((linkPath) =>
    fileSystem.lstatSync(linkPath).isSymbolicLink(),
  );

  return isLink;
}

// why: the install creates the file for its hooks, so with nothing else in it,
// it goes with them, and so does a folder that held nothing more.
function removeEmptySettings(settingsPath) {
  const settingsFolder = path.dirname(settingsPath);
  fileSystem.rmSync(settingsPath);

  if (fileSystem.readdirSync(settingsFolder).length === 0) {
    fileSystem.rmdirSync(settingsFolder);
  }
}

// why: an entry may hold a hook of the project beside one of the kit, and it
// leaves whole only when nothing else is in it.
function dropKitHooks(entries) {
  const keptEntries = entries.flatMap((entry) => {
    const entryHooks = listEntryHooks(entry);
    const keptHooks = entryHooks.filter((hook) => !isKitHook(hook));

    if (keptHooks.length === entryHooks.length) {
      const untouchedEntry = [entry];
      return untouchedEntry;
    }

    const trimmedEntry =
      keptHooks.length === 0 ? [] : [{ ...entry, hooks: keptHooks }];

    return trimmedEntry;
  });

  return keptEntries;
}

/**
 * The git hooks that would fail once the kit leaves: the ones that call it with
 * no check that it exists. Each comes with its lines, for the developer to fix,
 * since a hook file is the project's.
 */
function findKitBoundHooks(projectDirectory) {
  const repositoryRoot = readRepositoryRoot(projectDirectory);

  if (repositoryRoot === null) {
    const noHooks = [];
    return noHooks;
  }

  const boundHooks = listHookFiles(repositoryRoot)
    .map((hookPath) => ({
      file: nameHookFile(repositoryRoot, hookPath),
      lines: listUncheckedLines(readTextOrEmpty(hookPath), (statement) =>
        callsOwnKit(statement, { projectDirectory, repositoryRoot }),
      ),
    }))
    .filter(({ lines }) => lines.length > 0);

  return boundHooks;
}

function nameHookFile(repositoryRoot, hookPath) {
  const relativePath = path.relative(repositoryRoot, hookPath);
  const isOutside =
    relativePath.startsWith("..") || path.isAbsolute(relativePath);

  const fileName = (isOutside ? hookPath : relativePath).replaceAll("\\", "/");
  return fileName;
}

/**
 * The lines that reach the kit where nothing says it is there. A form this
 * reading does not know counts as unchecked: the developer looks at one line
 * too many, and no commit breaks.
 */
function listUncheckedLines(hookText, isOwnCall) {
  const uncheckedLines = new Set();
  const kitVariables = new Map();
  const openBlocks = [{ state: KIT_STATES.unknown }];

  for (const { line, statement } of listStatements(hookText)) {
    const spelledStatement = spellVariables(statement, kitVariables);
    const variable = spelledStatement.match(KIT_VARIABLE);

    if (variable) {
      kitVariables.set(variable[1], variable[2]);
      continue;
    }

    const isOwn = isOwnCall(spelledStatement);
    // why: the check of a neighbor's kit says nothing about this one.
    const readStatement = isOwn
      ? spelledStatement
      : spelledStatement.replaceAll(".ai/kit", "");

    const isUnchecked = isOwn && !isChecked(readStatement, openBlocks);

    if (isUnchecked || refusesWithoutKit(readStatement, openBlocks)) {
      uncheckedLines.add(line);
    }

    followBlocks(readStatement, openBlocks);
  }

  const lines = [...uncheckedLines];
  return lines;
}

// why: one line may hold a whole `if ...; then ...; fi`, so each command is read
// alone and keeps the line it came from, which is what the developer sees.
function listStatements(hookText) {
  const statements = hookText
    .replace(LINE_CONTINUATION, " ")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .flatMap((line) =>
      splitCommands(line).map((statement) => ({ line, statement })),
    );

  return statements;
}

function splitCommands(line) {
  const commands = (line.replace(TRAILING_COMMENT, "$1").match(STATEMENT) ?? [])
    .flatMap((command) => command.split(/(?<=(?:^|\s)[{(])\s/))
    .flatMap((command) => command.split(/(?<=^\s*(?:then|do|else))\s/))
    .map((command) => command.trim())
    .filter((command) => !["", "then", "do"].includes(command));

  return commands;
}

function spellVariables(statement, kitVariables) {
  const spelledStatement = statement.replace(
    /\$\{?(\w+)\}?/g,
    (reference, name) => kitVariables.get(name) ?? reference,
  );

  return spelledStatement;
}

// why: `[ ! -f <kit> ] || a && b` still runs b with no kit.
function isChecked(statement, openBlocks) {
  const { state, operator, isFirst, rest } = readKitCheck(statement);
  const isGuarded =
    isFirst &&
    state === KIT_STATES.absent &&
    operator === "||" &&
    !rest.includes("&&");

  const isCondition =
    /^(?:if|elif)\b/.test(statement) &&
    countKitMentions(statement) === 1 &&
    state !== KIT_STATES.unknown;

  const isExitWithoutKit =
    countKitMentions(statement) === 1 &&
    readShortBranch(statement) === KIT_STATES.absent &&
    (SUCCESSFUL_EXIT.test(rest) || rest === "{");

  const isSafe =
    isGuarded ||
    isExitWithoutKit ||
    isCondition ||
    IGNORED_FAILURE.test(statement) ||
    openBlocks.some((block) => block.state === KIT_STATES.present);

  return isSafe;
}

// why: `if [ ! -f <kit> ]; then exit 1; fi` fails every commit with no call at all.
function refusesWithoutKit(statement, openBlocks) {
  const knownStates = openBlocks.map(({ state }) => state);
  const isRefusal =
    FAILED_EXIT.test(statement) &&
    knownStates.includes(KIT_STATES.absent) &&
    !knownStates.includes(KIT_STATES.present);

  return isRefusal;
}

function countKitMentions(statement) {
  const mentions = [...statement.matchAll(KIT_MENTION)];
  return mentions.length;
}

function readKitCheck(statement) {
  const check = statement.match(KIT_CHECK);

  if (check === null) {
    const noCheck = { state: KIT_STATES.unknown, isFirst: false, rest: "" };
    return noCheck;
  }

  const [, outerNegation, innerNegation, testNegation, operator, rest] = check;
  const isNegated =
    Boolean(outerNegation) !== Boolean(innerNegation ?? testNegation);

  const kitCheck = {
    state: isNegated ? KIT_STATES.absent : KIT_STATES.present,
    isFirst: check.index === 0,
    operator,
    rest,
  };

  return kitCheck;
}

/**
 * why: the first block stands for the whole file. Leaving without the kit, as
 * in `[ -f <kit> ] || exit 0`, proves it present only for the rest of the block
 * the exit is in, since an outer branch may not have run.
 */
function followBlocks(statement, openBlocks) {
  const block = openBlocks.at(-1);

  if (/^if\b/.test(statement)) {
    openBlocks.push(readBranches(statement));
  } else if (/^elif\b/.test(statement)) {
    openBlocks.splice(-1, 1, followElif(block, readBranches(statement)));
  } else if (/^else$/.test(statement)) {
    block.state = block.elseState ?? KIT_STATES.unknown;
  } else if (BLOCK_CLOSING.test(statement) && openBlocks.length > 1) {
    openBlocks.pop();
  } else if (BLOCK_OPENING.test(statement)) {
    openBlocks.push({ state: readShortBranch(statement) });
  } else if (
    SUCCESSFUL_EXIT.test(statement) &&
    block.state === KIT_STATES.absent
  ) {
    openBlocks.at(-2).state = KIT_STATES.present;
  } else if (leavesWithoutKit(statement)) {
    block.state = KIT_STATES.present;
  }
}

// why: with `&&` or `||` in the condition, only one branch still knows.
function readBranches(statement) {
  const { state } = readKitCheck(statement);
  const hasAnd = statement.includes("&&");
  const hasOr = statement.includes("||");

  const branches = {
    state: hasOr ? KIT_STATES.unknown : state,
    elseState: hasAnd ? KIT_STATES.unknown : oppose(state),
  };

  return branches;
}

function oppose(state) {
  const opposites = {
    present: KIT_STATES.absent,
    absent: KIT_STATES.present,
    unknown: KIT_STATES.unknown,
  };

  return opposites[state];
}

function followElif(block, branches) {
  const isKnownPresent = block.elseState === KIT_STATES.present;
  const present = { state: block.elseState, elseState: block.elseState };

  const followedBranches = isKnownPresent ? present : branches;
  return followedBranches;
}

// What the right side of `[ -f <kit> ] || ...` knows when it runs.
function readShortBranch(statement) {
  const { state, operator, isFirst, rest } = readKitCheck(statement);
  const isSimple = isFirst && !/&&|\|\|/.test(rest);
  const branchState = operator === "||" ? oppose(state) : state;

  const shortState =
    isSimple && operator !== undefined ? branchState : KIT_STATES.unknown;

  return shortState;
}

function leavesWithoutKit(statement) {
  const isLeaving =
    readShortBranch(statement) === KIT_STATES.absent &&
    SUCCESSFUL_EXIT.test(readKitCheck(statement).rest);

  return isLeaving;
}

/**
 * why: in a repository with a kit in more than one folder, a hook may call the
 * kit of a neighbor, which stays. A folder the shell only knows when it runs,
 * such as `$ROOT`, counts as this project's.
 */
function callsOwnKit(statement, { projectDirectory, repositoryRoot }) {
  const startFolders = [repositoryRoot, projectDirectory];

  const isOwn = [...statement.matchAll(KIT_MENTION)].some(([, folder]) => {
    if (folder.includes("$")) {
      return true;
    }

    const kitFolder = startFolders
      .map((startFolder) =>
        path.resolve(startFolder, folder || ".", KIT_FOLDER),
      )
      .find((candidate) => fileSystem.existsSync(candidate));

    const isInProject =
      kitFolder === undefined || isInsideProject(projectDirectory, kitFolder);

    return isInProject;
  });

  return isOwn;
}

export const HookUnwiring = {
  findKitBoundHooks,
  planUnwiring,
  applyUnwiring,
};
