/**
 * Hook Unwiring: takes the hooks of the kit back out of the settings files of
 * the apps, and leaves the project's own. `clear` takes them all, an install the
 * ones of an older release, and `hooks --off` the one it names.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { FsUtils } from "../core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { SettingsFile } from "./settings-file.mjs";

const { safeReadJson, readTextOrEmpty } = FsUtils;
const {
  SETTINGS_FILES,
  KIT_FOLDER,
  KIT_SCRIPTS_FOLDER,
  GUARDRAIL_FOLDER,
  isPlainObject,
  isInsideProject,
  isOnDisk,
  resolveRealPath,
  writeCheckedJson,
} = SettingsFile;

// why: an app reads its settings again some seconds after they change, and until
// then it still calls the old hooks. Measured in an open conversation.
const RELOAD_WAIT_MS = 5000;
const CHAIN = /&&|\|\||(?<!>)&|[;|\n]/;
const SHELL_FILLER = /^\s*(?:(?:cd|exit|true|test|fi)\b|[:[]\s)/;
// why: up to v14 the install wired these by itself, and v15 ships none of them.
const RETIRED_PATHS = [
  `${KIT_FOLDER}tooling/hooks/`,
  `${KIT_SCRIPTS_FOLDER}greet.mjs`,
];

/**
 * why: `onFailure` makes the app refuse the call when a guard cannot run, so
 * a kit removed under its hooks locks the agent.
 * Any hook that calls the kit counts, one wired by hand from a recipe too. The
 * git hooks stay: the ones the guide writes check for the kit and skip without
 * it, and `clear` stops at one that does not (`kit-bound-hooks.mjs`).
 */
function planUnwiring(projectDirectory, folders = [""]) {
  const files = folders.flatMap((folder) =>
    SETTINGS_FILES.map((file) => `${folder}${file}`),
  );

  const plans = planRemovals(projectDirectory, { files, paths: [KIT_FOLDER] });
  return plans;
}

/** The hooks an older release wired, whose scripts this one no longer ships. */
function planRetiredRemoval(projectDirectory) {
  const plans = planRemovals(projectDirectory, {
    files: SETTINGS_FILES,
    paths: RETIRED_PATHS,
  });

  return plans;
}

function planGuardrailRemoval(
  projectDirectory,
  { settingsFile, personalFiles },
) {
  const plans = planRemovals(projectDirectory, {
    files: [settingsFile, ...personalFiles],
    paths: [GUARDRAIL_FOLDER],
  });

  return plans;
}

function planRemovals(projectDirectory, { files, paths }) {
  const settingsFiles = files.filter((file) =>
    isOnDisk(path.join(projectDirectory, file)),
  );

  const plans = dropLinkedTwins(projectDirectory, settingsFiles)
    .map((file) => planSettingsUnwiring(projectDirectory, { file, paths }))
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

function planSettingsUnwiring(projectDirectory, { file, paths }) {
  const settingsPath = path.join(projectDirectory, file);
  const settings = safeReadJson(settingsPath);

  if (!hasReadableHooks(settings)) {
    const unreadablePlan = namesPath(readTextOrEmpty(settingsPath), paths)
      ? { file, commands: [], blockedBy: "is not JSON this command can edit" }
      : null;

    return unreadablePlan;
  }

  const commands = listHooks(settings)
    .filter((hook) => isKitHook(hook, paths))
    .map(spellCommand);

  if (commands.length === 0) {
    return null;
  }

  const kitHooks = listHooks(settings).filter((hook) => isKitHook(hook, paths));
  const isLocking = kitHooks.some(({ onFailure }) => onFailure === "block");
  const blockedBy =
    findSettingsBlock(projectDirectory, file) ?? findChain(commands, paths);

  const isFileRemoved =
    blockedBy === null &&
    Object.keys(dropKitSettings(settings, paths)).length === 0 &&
    !isLinked(settingsPath);

  const settingsPlan = {
    file,
    commands,
    blockedBy,
    isFileRemoved,
    isLocking,
    paths,
  };

  return settingsPlan;
}

function findSettingsBlock(projectDirectory, file) {
  if (!isInsideProject(projectDirectory, file)) {
    const outsideReason = "leads outside the project";
    return outsideReason;
  }

  const encodingReason = TextFile.isRewritable(
    path.join(projectDirectory, file),
  )
    ? null
    : "is not saved as UTF-8";

  return encodingReason;
}

function hasReadableHooks(settings) {
  const hooks = settings?.hooks ?? {};
  const isReadable =
    isPlainObject(settings) &&
    isPlainObject(hooks) &&
    Object.values(hooks).every(Array.isArray);

  return isReadable;
}

function listHooks(settings) {
  const settingsHooks = Object.values(settings.hooks ?? {})
    .flat()
    .flatMap(listEntryHooks);

  return settingsHooks;
}

/**
 * why: one line may run a hook of the kit and then a script of the developer.
 * To take it out would lose the script, and to leave it would call a file that is
 * gone, so the developer parts them.
 */
function findChain(commands, paths) {
  const isShared = commands.some((command) => {
    const parts = command.split(CHAIN).filter((part) => part.trim() !== "");

    const hasOwnPart = parts.some(
      (part) => !namesPath(part, paths) && !SHELL_FILLER.test(part),
    );

    return hasOwnPart;
  });

  const chainReason = isShared
    ? "runs a command of yours in the same line as a hook of the guide"
    : null;

  return chainReason;
}

// why: the file is the developer's, so an entry may have any shape.
function listEntryHooks(entry) {
  const entryHooks = Array.isArray(entry?.hooks) ? entry.hooks : [];
  return entryHooks;
}

// why: a prompt or a status message may name the kit and still be the
// project's own, so only what the hook runs is read.
function isKitHook(hook, paths) {
  const isKit = namesPath(spellCommand(hook), paths);
  return isKit;
}

function spellCommand(hook) {
  const commandArguments = Array.isArray(hook?.args) ? hook.args : [];
  const commandText = [hook?.command ?? "", ...commandArguments].join(" ");
  return commandText;
}

// why: a command typed on Windows may hold backslashes, doubled inside JSON.
function namesPath(text, paths) {
  const slashText = text.replace(/\\+/g, "/");
  const isNamed = paths.some((kitPath) => slashText.includes(kitPath));
  return isNamed;
}

function applyUnwiring(projectDirectory, { file, isFileRemoved, paths }) {
  const settingsPath = path.join(projectDirectory, file);

  if (isFileRemoved) {
    removeEmptySettings(settingsPath);
    return;
  }

  const originalText = TextFile.read(settingsPath);
  const keptSettings = dropKitSettings(JSON.parse(originalText), paths);
  writeCheckedJson(settingsPath, keptSettings, originalText);
}

/**
 * why: an app told to refuse a call whose hook cannot run (`onFailure`) refused
 * the next command of an open conversation, in the seconds before it read its
 * settings again. So the kit stays in place until then.
 */
function waitForReload(plans) {
  if (!plans.some(({ isLocking }) => isLocking)) {
    return;
  }

  console.log("  Waiting for the app to notice that the old hooks left...");
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RELOAD_WAIT_MS);
}

function dropKitSettings({ hooks, ...otherSettings }, paths) {
  const keptEvents = Object.entries(hooks)
    .map(([event, entries]) => [event, dropKitHooks(entries, paths)])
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
function dropKitHooks(entries, paths) {
  const keptEntries = entries.flatMap((entry) => {
    const entryHooks = listEntryHooks(entry);
    const keptHooks = entryHooks.filter((hook) => !isKitHook(hook, paths));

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

export const HookUnwiring = {
  planUnwiring,
  planRetiredRemoval,
  waitForReload,
  planGuardrailRemoval,
  applyUnwiring,
};
