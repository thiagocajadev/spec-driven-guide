/**
 * Settings File: where the settings of Claude Code and the kit they call are,
 * and what the wiring modules share to touch them safely: whether a path is on
 * disk and inside the project, and a write of JSON that says when it failed.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { FsUtils } from "../core/fs-utils.mjs";

const { writeJsonAtomic } = FsUtils;

const SETTINGS_FILE = ".claude/settings.json";
const LOCAL_SETTINGS_FILE = ".claude/settings.local.json";
const KIT_FOLDER = ".ai/kit/";
const KIT_SCRIPTS_FOLDER = `${KIT_FOLDER}tooling/scripts/`;

function isPlainObject(value) {
  const isPlain =
    typeof value === "object" && value !== null && !Array.isArray(value);

  return isPlain;
}

/**
 * why: a link at `.claude` or at the hooks folder would send the write out of
 * the repository. The nearest part of the path that exists is resolved, and a
 * link that resolves to nothing counts as outside.
 */
function isInsideProject(projectDirectory, relativePath) {
  const projectRoot = resolveRealPath(projectDirectory);
  let currentPath = path.resolve(projectDirectory, relativePath);

  while (!isOnDisk(currentPath) && currentPath !== path.dirname(currentPath)) {
    currentPath = path.dirname(currentPath);
  }

  const realPath = resolveRealPath(currentPath);
  const isInside =
    realPath !== null &&
    projectRoot !== null &&
    isWithin(projectRoot, realPath);

  return isInside;
}

function isOnDisk(filePath) {
  const entry = fileSystem.lstatSync(filePath, { throwIfNoEntry: false });
  const isPresent = entry !== undefined;
  return isPresent;
}

function resolveRealPath(filePath) {
  try {
    const realPath = fileSystem.realpathSync.native(filePath);
    return realPath;
  } catch {
    return null;
  }
}

function isWithin(parentPath, childPath) {
  const relativePath = path.relative(parentPath, childPath);

  const isWithinParent =
    relativePath !== ".." &&
    !relativePath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativePath);

  return isWithinParent;
}

/**
 * why: `writeJsonAtomic` reports a failed write by returning false, and a guard
 * the developer believes is on has to say so when it is not.
 */
function writeCheckedJson(filePath, content, originalText) {
  const isWritten = writeJsonAtomic(filePath, content, originalText);

  if (!isWritten) {
    throw new Error(`could not write ${filePath}`);
  }
}

export const SettingsFile = {
  SETTINGS_FILE,
  LOCAL_SETTINGS_FILE,
  KIT_FOLDER,
  KIT_SCRIPTS_FOLDER,
  isPlainObject,
  isInsideProject,
  isOnDisk,
  resolveRealPath,
  writeCheckedJson,
};
