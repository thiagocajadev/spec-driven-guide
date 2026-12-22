/**
 * Install Target: which folder a first install writes to, and what in it the
 * guide did not write and an install would destroy.
 */

import { execFileSync } from "node:child_process";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";

import { FsUtils } from "../core/fs-utils.mjs";
import { InstructionAssembler } from "./instruction-assembler.mjs";
import { KitEmission } from "./kit-emission.mjs";

const { isSamePath } = FsUtils;
const { AGENTS_SIDECAR_NAME, findManagedRootFiles } = InstructionAssembler;
const { LEGACY_DIRECTORY_NAMES } = KitEmission;

const KIT_MARKER = "instructions/templates/workflow.md";

// why: git, Claude Code and file managers leave these in a folder nobody has
// written in yet.
const IGNORED_ENTRIES = new Set([
  ".git",
  ".claude",
  ".DS_Store",
  "Thumbs.db",
  "desktop.ini",
]);

/**
 * why: an agent reads `AGENTS.md` from the root of the repository, so a first
 * install in a folder below it would govern that folder alone. A home folder
 * kept in git (dotfiles) is the top level of every folder below it that has no
 * repository of its own, and is the project of none.
 */
function findProjectRoot(directory) {
  const topLevel = readTopLevel(directory);

  const isOwnProject =
    topLevel === null ||
    isSharedFolder(topLevel) ||
    isSamePath(topLevel, directory);

  const projectRoot = isOwnProject ? directory : path.resolve(topLevel);
  return projectRoot;
}

function readTopLevel(directory) {
  const answer = askGit(directory, ["rev-parse", "--show-toplevel"]);
  const topLevel = answer || null;
  return topLevel;
}

// why: outside a repository, or with git absent, the answer is the same: there
// is no repository to read.
function askGit(directory, gitArguments) {
  try {
    const answer = execFileSync("git", gitArguments, {
      cwd: directory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

    const trimmedAnswer = answer.trim();
    return trimmedAnswer;
  } catch {
    return null;
  }
}

/**
 * why: every branch is asked, since a branch just made with `--orphan` has no
 * commit, and may have no file, in a repository full of both.
 */
function isNewProject(projectRoot) {
  const isEmpty = fileSystem
    .readdirSync(projectRoot)
    .every((entryName) => IGNORED_ENTRIES.has(entryName));

  if (!isEmpty) {
    return false;
  }

  const topLevel = readTopLevel(projectRoot);
  const isOwnRepository =
    topLevel !== null && isSamePath(topLevel, projectRoot);

  const anyCommit = isOwnRepository
    ? askGit(projectRoot, ["rev-list", "-n", "1", "--all"])
    : "";

  const isUncommitted = anyCommit === "";
  return isUncommitted;
}

function isSharedFolder(folder) {
  const driveRoot = path.parse(path.resolve(folder)).root;
  const isShared =
    isSamePath(folder, os.homedir()) || isSamePath(folder, driveRoot);

  return isShared;
}

/**
 * why: releases before v10 kept the kit in the legacy folders, so an install
 * removes them, and it rebuilds `.ai/kit/` whole. In a project the guide never
 * entered, they belong to someone else. A kit whose manifest was lost still
 * holds the workflow, and is ours to rebuild.
 */
function findForeignFolder(projectRoot) {
  const hasEntry = (entryPath) =>
    fileSystem.existsSync(path.join(projectRoot, ".ai", entryPath));

  const isForeignKit = hasEntry("kit") && !hasEntry(`kit/${KIT_MARKER}`);
  const foreignName = isForeignKit
    ? "kit"
    : LEGACY_DIRECTORY_NAMES.find(hasEntry);

  const foreignFolder = foreignName ? `.ai/${foreignName}` : null;
  return foreignFolder;
}

// why: beside an `AGENTS.md` the developer wrote, the router is under another
// name, and an agent sent to the first one would miss the guide.
function findRouterPath(projectRoot) {
  const managedFiles = findManagedRootFiles(projectRoot);
  const routerFile = managedFiles.includes("AGENTS.md")
    ? "AGENTS.md"
    : AGENTS_SIDECAR_NAME;

  const routerPath = path.join(projectRoot, routerFile);
  return routerPath;
}

/**
 * why: beside an `AGENTS.md` the developer wrote, the guide goes whole to
 * `AGENTS.sdg.md`, and one it did not write may be the only copy of their work.
 */
function hasForeignSidecar(projectRoot) {
  const managedFiles = findManagedRootFiles(projectRoot);

  const isForeign = (fileName) =>
    fileSystem.existsSync(path.join(projectRoot, fileName)) &&
    !managedFiles.includes(fileName);

  const hasSidecar = isForeign("AGENTS.md") && isForeign(AGENTS_SIDECAR_NAME);
  return hasSidecar;
}

export const InstallTarget = {
  findProjectRoot,
  isSharedFolder,
  isNewProject,
  findRouterPath,
  findForeignFolder,
  hasForeignSidecar,
};
