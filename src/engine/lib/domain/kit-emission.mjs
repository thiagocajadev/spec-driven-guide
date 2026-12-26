/**
 * Kit Emission: where the files the CLI installs live, and how they are cleared.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { ManifestUtils } from "./manifest-utils.mjs";
import { RouterNames } from "./instruction-assembler-names.mjs";
import { RootFiles } from "./instruction-assembler-root-files.mjs";

const {
  computeHashes,
  hashFile,
  hashFileAsLf,
  isPackageOnlyAsset,
  loadManifest,
} = ManifestUtils;
const { isRouterText } = RootFiles;
const { AGENTS_NAME } = RouterNames;

/**
 * why: `.ai/` holds two owners. `.ai/backlog/` is the project's and is versioned;
 * everything the CLI writes lives under the kit, which is cleared whole before
 * every install. Clearing beats pruning file by file because a manifest only
 * inventories what an earlier release emitted, which puts a hand-written file
 * inside the tree permanently out of reach.
 */
const KIT_SEGMENTS = [".ai", "kit"];

// why: a file manager writes these into any folder it opens; neither an agent
// nor a hook reads them, so finding one in the kit is not a stray file.
const OS_METADATA_FILES = new Set([".DS_Store", "Thumbs.db", "desktop.ini"]);

/**
 * why: manifest keys are independent of layout, so a family table maps each one
 * onto the directory the injector writes it into. Every flavor is emitted
 * under `flavors/<name>/`; the router names the one init chose.
 */
const MANIFEST_FAMILY_DIRECTORIES = {
  skills: ["skills"],
  commands: ["commands"],
  tooling: ["tooling"],
  templates: ["instructions", "templates"],
  competencies: ["instructions", "competencies"],
  flavors: ["instructions", "flavors"],
  // why: a release before v10 wrote only the chosen flavor, and named it so.
  flavor: ["instructions", "flavor"],
};

function resolveKitDirectory(targetDirectory) {
  const kitDirectory = path.join(targetDirectory, ...KIT_SEGMENTS);
  return kitDirectory;
}

function resolveKitPath(targetDirectory, ...segments) {
  const kitPath = path.join(targetDirectory, ...KIT_SEGMENTS, ...segments);
  return kitPath;
}

/**
 * Clears the kit and names what the incoming canon does not carry, so a removal
 * the developer did not expect is reported instead of silent. The manifest sits
 * at `.ai/.sdg-manifest.json`, outside the kit, and survives the clearing that
 * regenerates the tree it pins.
 */
function clearKit(targetDirectory) {
  const offCanonFiles = listOffCanonFiles(targetDirectory);
  wipeKitDirectory(targetDirectory);

  return offCanonFiles;
}

/**
 * why: `update` shows the removal before it happens, so the listing reads the
 * tree and the canon and writes nothing. `clearKit` reads
 * the same list, which keeps the plan and the install from disagreeing.
 */
function listOffCanonFiles(targetDirectory) {
  const strayFiles = listStrayFiles(targetDirectory, computeHashes());

  // why: a kit from before v12 carried the package's tests; the CLI wrote
  // them, so dropping them is not a removal worth showing the developer.
  const offCanonFiles = strayFiles.filter(
    (relativePath) => !isPackageOnlyAsset(relativePath),
  );

  return offCanonFiles;
}

/**
 * Names every file in the kit that the given hashes do not pin, test files
 * included. The audit reads it whole: a file nobody pinned is one a pull
 * request added.
 */
function listStrayFiles(targetDirectory, contentHashes) {
  const kitDirectory = resolveKitDirectory(targetDirectory);

  if (!fileSystem.existsSync(kitDirectory)) {
    const emptyKit = [];
    return emptyKit;
  }

  const kitFiles = listFilesRecursively(kitDirectory, "").filter(
    (relativePath) => !OS_METADATA_FILES.has(path.basename(relativePath)),
  );

  const strayFiles = collectOffCanonFiles(kitFiles, Object.keys(contentHashes));
  return strayFiles;
}

function wipeKitDirectory(targetDirectory) {
  fileSystem.rmSync(resolveKitDirectory(targetDirectory), {
    recursive: true,
    force: true,
  });
}

function listFilesRecursively(directory, relativePrefix) {
  const entries = fileSystem.readdirSync(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    const relativePath = path.join(relativePrefix, entry.name);

    if (entry.isDirectory()) {
      files.push(...listFilesRecursively(fullPath, relativePath));
      continue;
    }

    // why: a link reads as neither a file nor a folder, and one left out of the
    // listing would bring in what nobody pinned.
    if (entry.isFile() || entry.isSymbolicLink()) {
      files.push(relativePath);
    }
  }

  return files;
}

function collectOffCanonFiles(previousFiles, canonKeys) {
  const emittedPaths = canonKeys
    .map(toEmittedRelativePath)
    .filter((relativePath) => relativePath !== null);

  const canonPaths = new Set(emittedPaths);

  const offCanonFiles = previousFiles.filter(
    (relativePath) => !canonPaths.has(relativePath),
  );

  return offCanonFiles;
}

/**
 * why: an install from before v10 wrote the tree straight under `.ai/`, where
 * the wipe does not reach. From v10 on the guide writes nothing there, so a
 * folder with one of these names is the project's own. Only a manifest of an
 * earlier release proves what the guide wrote, and only what it names leaves.
 */
const LEGACY_DIRECTORY_NAMES = [
  "skills",
  "commands",
  "tooling",
  "instructions",
];
const FIRST_SPLIT_MAJOR = 10;

function migrateLegacyTree(targetDirectory) {
  const legacyMove = planLegacyMove(targetDirectory);

  if (legacyMove === null) {
    return legacyMove;
  }

  const legacyRoot = path.join(targetDirectory, ".ai");

  for (const relativePath of legacyMove.removedFiles) {
    fileSystem.rmSync(path.join(legacyRoot, relativePath), { force: true });
  }

  for (const directoryName of LEGACY_DIRECTORY_NAMES) {
    removeEmptyDirectories(path.join(legacyRoot, directoryName));
  }

  return legacyMove;
}

/**
 * why: `update` and `clear` show the removal before it happens, so the plan is
 * read apart and writes nothing.
 */
function planLegacyMove(targetDirectory) {
  const manifest = loadManifest(targetDirectory);
  const legacyRoot = path.join(targetDirectory, ".ai");

  const presentDirectories = LEGACY_DIRECTORY_NAMES.filter((directoryName) =>
    fileSystem.existsSync(path.join(legacyRoot, directoryName)),
  );

  if (!isPreSplitInstall(targetDirectory) || presentDirectories.length === 0) {
    const noLegacyTree = null;
    return noLegacyTree;
  }

  const legacyFiles = presentDirectories.flatMap((directoryName) =>
    listFilesRecursively(path.join(legacyRoot, directoryName), directoryName),
  );

  const keptFiles = collectOffCanonFiles(
    legacyFiles,
    Object.keys(manifest.contentHashes ?? {}),
  ).filter((relativePath) => !isOldRouter(legacyRoot, relativePath));

  const removedFiles = legacyFiles.filter(
    (relativePath) => !keptFiles.includes(relativePath),
  );

  const legacyMove = { removedFiles, keptFiles };
  return legacyMove;
}

// why: those releases wrote the router beside the skills, and no manifest names it.
function isOldRouter(legacyRoot, relativePath) {
  const isRouter =
    path.basename(relativePath) === AGENTS_NAME &&
    isRouterText(TextFile.read(path.join(legacyRoot, relativePath)));

  return isRouter;
}

function isPreSplitInstall(targetDirectory) {
  const manifest = loadManifest(targetDirectory);
  const installedMajor = Number.parseInt(manifest?.sdgAgentVersion, 10);

  const isPreSplit = installedMajor < FIRST_SPLIT_MAJOR;
  return isPreSplit;
}

function removeEmptyDirectories(directory) {
  if (!fileSystem.existsSync(directory)) {
    return;
  }

  const childDirectories = fileSystem
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory());

  for (const { name } of childDirectories) {
    removeEmptyDirectories(path.join(directory, name));
  }

  if (fileSystem.readdirSync(directory).length === 0) {
    fileSystem.rmdirSync(directory);
  }
}

/**
 * Confirms the emitted tree still matches what the manifest pins, and names the
 * keys that do not. It hashes the files on disk rather than the package they
 * came from, which is what makes the answer about this project instead of about
 * the installed CLI.
 */
function verifyAgainstManifest(targetDirectory, contentHashes) {
  const mismatchedFiles = [];

  for (const [manifestKey, expectedHash] of Object.entries(contentHashes)) {
    const relativePath = toEmittedRelativePath(manifestKey);

    if (!relativePath) {
      continue;
    }

    const emittedPath = resolveKitPath(targetDirectory, relativePath);

    const isMatch =
      hashFile(emittedPath) === expectedHash ||
      hashFileAsLf(emittedPath) === expectedHash;

    if (!isMatch) {
      mismatchedFiles.push(manifestKey);
    }
  }

  return mismatchedFiles;
}

function toEmittedRelativePath(manifestKey) {
  const segments = manifestKey.split(/[\\/]/);
  const [family] = segments;
  const familyDirectory = MANIFEST_FAMILY_DIRECTORIES[family];

  if (!familyDirectory) {
    const unmappedResult = null;
    return unmappedResult;
  }

  const emittedRelativePath = path.join(
    ...familyDirectory,
    ...segments.slice(1),
  );

  return emittedRelativePath;
}

export const KitEmission = {
  resolveKitDirectory,
  resolveKitPath,
  clearKit,
  listOffCanonFiles,
  listStrayFiles,
  migrateLegacyTree,
  planLegacyMove,
  isPreSplitInstall,
  verifyAgainstManifest,
};
