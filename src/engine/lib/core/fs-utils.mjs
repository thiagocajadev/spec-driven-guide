import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

function getDirectories(source) {
  if (!fileSystem.existsSync(source)) {
    const emptyList = [];
    return emptyList;
  }

  const directoryEntries = fileSystem.readdirSync(source, {
    withFileTypes: true,
  });

  const directoryNames = directoryEntries
    .filter((dirent) => dirent.isDirectory())
    .map((dirent) => dirent.name);

  return directoryNames;
}

function copyRecursiveSync(src, dest, options = {}) {
  const { exclude = [] } = options;
  if (!fileSystem.existsSync(src)) {
    return;
  }

  const itemName = path.basename(src);
  if (exclude.includes(itemName)) {
    return;
  }

  const stats = fileSystem.statSync(src);
  if (stats.isDirectory()) {
    if (!fileSystem.existsSync(dest)) {
      fileSystem.mkdirSync(dest, { recursive: true });
    }

    for (const childItemName of fileSystem.readdirSync(src)) {
      copyRecursiveSync(
        path.join(src, childItemName),
        path.join(dest, childItemName),
        options,
      );
    }
  } else {
    fileSystem.copyFileSync(src, dest);
  }
}

function getDirname(importMetaUrl) {
  const dirname = path.dirname(fileURLToPath(importMetaUrl));
  return dirname;
}

function bootstrapIfDirect(importMetaUrl, entryFunction) {
  const currentFile = fileURLToPath(importMetaUrl);
  if (!process.argv[1]) {
    return;
  }

  const entryFile = fileSystem.realpathSync(path.resolve(process.argv[1]));
  if (currentFile === entryFile) {
    const result = entryFunction();
    if (result && typeof result.catch === "function") {
      result.catch((error) => {
        console.error(describeFailure(error));
        process.exit(1);
      });
    }
  }
}

/**
 * why: a file the system would not write is the reader's to solve, and a stack
 * of this package buries its name. Any other error is a defect here, so the
 * stack stays for the report.
 */
function describeFailure(error) {
  const isSystemError = Boolean(error.syscall && error.path);
  const description = isSystemError
    ? `\n  ❌ Could not finish: ${error.message}\n      Solve that and run the command again. It is safe to repeat.\n`
    : error.stack;

  return description;
}

function detectIndentation(content) {
  const lines = content.split("\n");
  for (const line of lines) {
    const match = line.match(/^(\s+)/);
    if (match) {
      const indentation = match[1];
      return indentation;
    }
  }

  const defaultIndentation = "  ";
  return defaultIndentation;
}

function writeJsonAtomic(filePath, data, originalContent = null) {
  try {
    writeJson(filePath, data, originalContent);
    return true;
  } catch {
    return false;
  }
}

// why: a caller that cannot go on without the file needs the error itself. A
// file that already holds the text is one that was written.
function writeJson(filePath, data, originalContent = null) {
  const indent = originalContent ? detectIndentation(originalContent) : "  ";
  const newContent = `${JSON.stringify(data, null, indent)}\n`;

  if (originalContent === newContent) {
    return;
  }

  const isWritten = TextFile.rewrite(filePath, newContent);

  if (!isWritten) {
    const encodingError = new Error(`${filePath} is not saved as UTF-8`);
    throw Object.assign(encodingError, { syscall: "write", path: filePath });
  }
}

function safeReadJson(filePath) {
  if (!fileSystem.existsSync(filePath)) {
    return null;
  }

  try {
    const jsonText = TextFile.read(filePath);
    const parsed = JSON.parse(jsonText);
    return parsed;
  } catch {
    return null;
  }
}

// why: the CLI's own checkout, four levels above this file. Maintainer mode
// compares the kit with `src/assets/` instead of the pinned release, so the
// audited project must not be able to claim it: a pull request that names its
// package spec-driven-guide and copies its kit under `src/assets/` would
// otherwise be compared with its own copy.
const CLI_PACKAGE_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "..",
);

function isMaintainerMode() {
  const projectRoot = process.cwd();
  const isCliCheckout = isSamePath(projectRoot, CLI_PACKAGE_ROOT);

  const pkg = safeReadJson(path.join(projectRoot, "package.json"));
  const assetsPath = path.join(projectRoot, "src", "assets", "instructions");
  const isFrameworkPackage = pkg?.name === "spec-driven-guide";
  const hasAssets = fileSystem.existsSync(assetsPath);
  const maintainerMode = isCliCheckout && isFrameworkPackage && hasAssets;
  return maintainerMode;
}

/**
 * why: git and the editor read the files of every folder above, up to the root
 * of the repository, so a project in a subfolder already follows them.
 */
function listFoldersAbove(directory) {
  const parentDirectory = path.dirname(directory);
  const isRepositoryRoot = fileSystem.existsSync(path.join(directory, ".git"));

  if (isRepositoryRoot || parentDirectory === directory) {
    const noFolders = [];
    return noFolders;
  }

  const foldersAbove = [parentDirectory, ...listFoldersAbove(parentDirectory)];
  const hasRepository = foldersAbove.some((folder) =>
    fileSystem.existsSync(path.join(folder, ".git")),
  );

  const repositoryFolders = hasRepository ? foldersAbove : [];
  return repositoryFolders;
}

// why: a home folder reached by a link, or typed in another case on Windows, is
// the same folder under another text.
function isSamePath(firstPath, secondPath) {
  const isSame =
    normalizeForComparison(resolveRealPath(firstPath)) ===
    normalizeForComparison(resolveRealPath(secondPath));

  return isSame;
}

// why: Windows paths compare without case; elsewhere case is part of the name.
function normalizeForComparison(realPath) {
  const comparablePath =
    process.platform === "win32" ? realPath.toLowerCase() : realPath;

  return comparablePath;
}

function resolveRealPath(targetPath) {
  try {
    const realPath = fileSystem.realpathSync.native(targetPath);
    return realPath;
  } catch {
    const resolvedPath = path.resolve(targetPath);
    return resolvedPath;
  }
}

function readTextOrEmpty(filePath) {
  try {
    const text = TextFile.read(filePath);
    return text;
  } catch {
    return "";
  }
}

export const FsUtils = {
  readTextOrEmpty,
  getDirectories,
  copyRecursiveSync,
  getDirname,
  bootstrapIfDirect,
  detectIndentation,
  writeJsonAtomic,
  writeJson,
  listFoldersAbove,
  safeReadJson,
  isMaintainerMode,
  isSamePath,
};
