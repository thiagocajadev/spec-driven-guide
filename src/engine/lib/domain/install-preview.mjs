/**
 * Install Preview: runs the real install in a scratch copy of the files it
 * reads and rewrites, and names what changed there. The project is only read.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";

import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { SettingsFile } from "./settings-file.mjs";

const { SETTINGS_FILE, isInsideProject } = SettingsFile;

const KIT_DIRECTORY = ".ai/kit/";
const HUSKY_DIRECTORY = ".husky";

// why: every path outside this list is one the install never opens. A new one
// it starts to touch fails the test that compares this preview with an install.
const INSTALL_INPUTS = [
  ".ai",
  "AGENTS.md",
  "AGENTS.sdg.md",
  "CLAUDE.md",
  "CLAUDE.local.md",
  ".claude/CLAUDE.md",
  ".claude/settings.json",
  ".claude/settings.local.json",
  ".gitignore",
  ".gitattributes",
  ".editorconfig",
  "package.json",
  "scripts/bump.mjs",
  ".husky/pre-push",
];

function previewInstall(targetDirectory, writeInstall) {
  const scratchDirectory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-preview-"),
  );

  try {
    copyInputs(targetDirectory, scratchDirectory);

    const treeBefore = readTree(scratchDirectory);
    writeInstall(scratchDirectory);
    const treeAfter = readTree(scratchDirectory);

    const changes = dropRefusedSettings(
      targetDirectory,
      compareTrees(treeBefore, treeAfter),
    );

    return changes;
  } finally {
    fileSystem.rmSync(scratchDirectory, { recursive: true, force: true });
  }
}

// why: the scratch copy holds what a link reaches, and the install writes no
// settings through a link that leads outside the project.
function dropRefusedSettings(targetDirectory, changes) {
  if (isInsideProject(targetDirectory, SETTINGS_FILE)) {
    return changes;
  }

  const keptChanges = Object.fromEntries(
    Object.entries(changes).map(([kind, filePaths]) => [
      kind,
      filePaths.filter((filePath) => filePath !== SETTINGS_FILE),
    ]),
  );

  return keptChanges;
}

function copyInputs(targetDirectory, scratchDirectory) {
  const presentInputs = INSTALL_INPUTS.filter((relativePath) =>
    fileSystem.existsSync(path.join(targetDirectory, relativePath)),
  );

  for (const relativePath of presentInputs) {
    copyResolved(
      path.join(targetDirectory, relativePath),
      path.join(scratchDirectory, relativePath),
    );
  }

  // why: the install writes the pre-push check only where the folder exists.
  if (fileSystem.existsSync(path.join(targetDirectory, HUSKY_DIRECTORY))) {
    fileSystem.mkdirSync(path.join(scratchDirectory, HUSKY_DIRECTORY), {
      recursive: true,
    });
  }
}

/**
 * why: a link copied as a link would let the scratch install write through it
 * into the real project, so each one is copied as what it reaches. One that
 * reaches nothing, or a folder above itself, is left out.
 */
function copyResolved(sourcePath, scratchPath, openFolders = []) {
  const status = fileSystem.statSync(sourcePath, { throwIfNoEntry: false });

  if (status?.isFile()) {
    fileSystem.mkdirSync(path.dirname(scratchPath), { recursive: true });
    fileSystem.copyFileSync(sourcePath, scratchPath);
    return;
  }

  const realPath = status ? fileSystem.realpathSync(sourcePath) : null;

  if (!status?.isDirectory() || openFolders.includes(realPath)) {
    return;
  }

  fileSystem.mkdirSync(scratchPath, { recursive: true });

  for (const name of fileSystem.readdirSync(sourcePath)) {
    copyResolved(path.join(sourcePath, name), path.join(scratchPath, name), [
      ...openFolders,
      realPath,
    ]);
  }
}

function readTree(rootDirectory) {
  const entries = fileSystem.readdirSync(rootDirectory, {
    recursive: true,
    withFileTypes: true,
  });

  const tree = new Map();

  for (const entry of entries.filter((candidate) => candidate.isFile())) {
    const filePath = path.join(entry.parentPath, entry.name);
    const relativePath = path
      .relative(rootDirectory, filePath)
      .split(path.sep)
      .join("/");

    tree.set(relativePath, readFingerprint(filePath));
  }

  return tree;
}

// why: a read normalizes the line ending, and an install may change only that.
function readFingerprint(filePath) {
  const { eol, hasBom } = TextFile.readFormat(filePath);
  const fingerprint = JSON.stringify([eol, hasBom, TextFile.read(filePath)]);
  return fingerprint;
}

function compareTrees(treeBefore, treeAfter) {
  const pathsBefore = [...treeBefore.keys()];
  const pathsAfter = [...treeAfter.keys()];

  const changes = {
    created: pathsAfter.filter((filePath) => !treeBefore.has(filePath)),
    changed: pathsAfter.filter(
      (filePath) =>
        treeBefore.has(filePath) &&
        treeBefore.get(filePath) !== treeAfter.get(filePath),
    ),
    removed: pathsBefore.filter((filePath) => !treeAfter.has(filePath)),
  };

  return changes;
}

/**
 * why: the kit is close to a hundred files, and naming each would bury the few
 * at the root of the project, which are the ones a developer looks for.
 */
function groupKitFiles(filePaths) {
  const ownPaths = filePaths.filter(
    (filePath) => !filePath.startsWith(KIT_DIRECTORY),
  );

  const kitFileCount = filePaths.length - ownPaths.length;
  const kitLines =
    kitFileCount > 0 ? [`${KIT_DIRECTORY} (${kitFileCount} files)`] : [];

  const groupedPaths = [...ownPaths.sort(), ...kitLines];
  return groupedPaths;
}

export const InstallPreview = {
  previewInstall,
  groupKitFiles,
};
