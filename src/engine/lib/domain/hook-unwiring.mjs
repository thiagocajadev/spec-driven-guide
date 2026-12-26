/**
 * Hook Unwiring: takes the Claude Code hooks of the kit back out of the
 * settings files, for the `clear` command, and leaves the project's own.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { FsUtils } from "../core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { SettingsFile } from "./settings-file.mjs";

const { safeReadJson, readTextOrEmpty } = FsUtils;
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

/**
 * why: `onFailure` makes Claude Code refuse the call when a guard cannot run, so
 * a kit removed under its hooks locks the agent.
 * Any hook that calls the kit counts, one wired by hand from a recipe too. The
 * git hooks stay: the ones the guide writes check for the kit and skip without
 * it, and `clear` stops at one that does not (`kit-bound-hooks.mjs`).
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

  const blockedBy = findSettingsBlock(projectDirectory, file);

  const isFileRemoved =
    blockedBy === null &&
    Object.keys(dropKitSettings(settings)).length === 0 &&
    !isLinked(settingsPath);

  const settingsPlan = { file, commands, blockedBy, isFileRemoved };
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

export const HookUnwiring = {
  planUnwiring,
  applyUnwiring,
};
