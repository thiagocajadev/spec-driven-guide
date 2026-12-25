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
const KIT_MENTION =
  /((?:\$\([^)]*\)|[^\s"'`;|&<>()=])*)\.ai\/kit(?![^\s"'`;|&<>()\]/])/g;
// why: a hook asks whether the kit is there with `[ -f`, `[[ -d` or `test -e`.
const KIT_CHECK =
  /(?:\[\[?|\btest)\s+(!\s+)?-[defrsx]\s+["']?(?:\$\([^)]*\)|[^\s"';|&])*\.ai\/kit[^\s"';|&\]]*["']?(?:\s*\]\]?)?\s*(\|\||&&)?/;
const IGNORED_FAILURE = /\|\|\s*(?:true|:|exit 0)\s*$/;
const SUCCESSFUL_EXIT = /\bexit(?: 0)?\s*(?:;|$)/;
// What a stretch of a hook knows about the kit.
const KIT_STATES = { present: "present", absent: "absent", unknown: "unknown" };
const OPPOSITE_STATES = {
  present: KIT_STATES.absent,
  absent: KIT_STATES.present,
  unknown: KIT_STATES.unknown,
};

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
      lines: listUncheckedLines(readTextOrEmpty(hookPath)).filter((line) =>
        callsOwnKit(line, { projectDirectory, repositoryRoot }),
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
 * The lines that reach the kit where nothing says it is there. It follows the
 * `if` blocks and an early `exit 0`. A form it does not know counts as
 * unchecked: the developer reads one line too many, and no commit breaks.
 */
function listUncheckedLines(hookText) {
  const lines = hookText
    .replace(LINE_CONTINUATION, " ")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));

  const uncheckedLines = [];
  const openBlocks = [];

  for (const line of lines) {
    if (leavesWithoutKit(line, openBlocks)) {
      break;
    }

    if (namesKit(line) && !isCheckedLine(line, openBlocks)) {
      uncheckedLines.push(line);
    }

    followBlocks(line, openBlocks);
  }

  return uncheckedLines;
}

// why: past `[ -f <kit> ] || exit 0`, in any of its forms, the kit is there.
function leavesWithoutKit(line, openBlocks) {
  const { state, operator } = readKitCheck(line);
  const isExit = SUCCESSFUL_EXIT.test(line);

  const isShortForm =
    (state === KIT_STATES.present && operator === "||") ||
    (state === KIT_STATES.absent && operator === "&&");

  const isOneLineBlock = opensBlock(line) && state === KIT_STATES.absent;
  const isInAbsentBlock =
    /^exit\b/.test(line) && openBlocks.at(-1) === KIT_STATES.absent;

  const isLeaving =
    isExit && (isShortForm || isOneLineBlock || isInAbsentBlock);

  return isLeaving;
}

function readKitCheck(line) {
  const [check, negation, operator] = line.match(KIT_CHECK) ?? [];
  const checkedState = negation ? KIT_STATES.absent : KIT_STATES.present;

  const kitCheck = {
    state: check === undefined ? KIT_STATES.unknown : checkedState,
    operator,
  };

  return kitCheck;
}

function opensBlock(line) {
  const isOpening = /^if\b/.test(line);
  return isOpening;
}

function followBlocks(line, openBlocks) {
  if (opensBlock(line) && !closesBlock(line)) {
    openBlocks.push(readBlockState(line));
    return;
  }

  if (/^elif\b/.test(line)) {
    openBlocks.splice(-1, 1, readBlockState(line));
    return;
  }

  if (/^else\b/.test(line)) {
    openBlocks.push(OPPOSITE_STATES[openBlocks.pop() ?? KIT_STATES.unknown]);
    return;
  }

  if (/^fi\b/.test(line)) {
    openBlocks.pop();
  }
}

function closesBlock(line) {
  const isClosing = /[;\s]fi\s*;?$/.test(line);
  return isClosing;
}

// why: with `||` or `&&` in the condition, the check no longer decides alone.
function readBlockState(line) {
  const { state, operator } = readKitCheck(line);
  const isUndecided = operator === "||";

  const blockState = isUndecided ? KIT_STATES.unknown : state;
  return blockState;
}

function isCheckedLine(line, openBlocks) {
  const { state, operator } = readKitCheck(line);
  const isElseIf = /^elif\b/.test(line);
  const isCondition = opensBlock(line) || isElseIf;
  const outerBlocks = isElseIf ? openBlocks.slice(0, -1) : openBlocks;

  const isChecked =
    outerBlocks.includes(KIT_STATES.present) ||
    (isCondition && readBlockState(line) !== KIT_STATES.unknown) ||
    (state === KIT_STATES.absent && operator === "||") ||
    IGNORED_FAILURE.test(line);

  return isChecked;
}

/**
 * why: in a repository with a kit in more than one folder, a hook may call the
 * kit of a neighbor, which stays. A folder the shell only knows when it runs,
 * such as `$ROOT`, counts as this project's.
 */
function callsOwnKit(line, { projectDirectory, repositoryRoot }) {
  const startFolders = [repositoryRoot, projectDirectory];

  const isOwn = [...line.matchAll(KIT_MENTION)].some(([, folder]) => {
    if (folder.includes("$")) {
      return true;
    }

    const kitFolder = startFolders
      .map((startFolder) => path.resolve(startFolder, folder, KIT_FOLDER))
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
