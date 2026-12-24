/**
 * UI Files: lists the style and markup files of a project, reads each one, and
 * knows the comments their readers leave out.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { TextFile } from "./text-file.mjs";

const STYLE_EXTENSIONS = new Set([".css", ".scss", ".pcss", ".less"]);
const MARKUP_EXTENSIONS = new Set([
  ".html",
  ".astro",
  ".vue",
  ".svelte",
  ".jsx",
  ".tsx",
]);

const SKIPPED_FOLDERS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  "coverage",
  "vendor",
  ".next",
  ".astro",
]);
const LIST_BUFFER_BYTES = 512 * 1024 * 1024;

const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
// why: a comment of SCSS, Less or a script; `https://` is not one.
const LINE_COMMENT = /(?<=^|\s)\/\/.*$/gm;

function listUiFiles(workingDirectory, requestedPaths) {
  const candidatePaths =
    requestedPaths.length === 0
      ? listTrackedFiles(workingDirectory)
      : requestedPaths.flatMap((requestedPath) =>
          expandPath(path.resolve(workingDirectory, requestedPath)),
        );

  const uiFiles = candidatePaths.filter(isUiFile);
  return uiFiles;

  function listTrackedFiles(workingDirectory) {
    try {
      const listing = execFileSync(
        "git",
        ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        {
          cwd: workingDirectory,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
          maxBuffer: LIST_BUFFER_BYTES,
        },
      );

      const trackedFiles = listing
        .split("\0")
        .filter(Boolean)
        .map((relativePath) => path.join(workingDirectory, relativePath))
        .filter((filePath) => fileSystem.existsSync(filePath));

      return trackedFiles;
    } catch {
      const projectFiles = expandPath(workingDirectory);
      return projectFiles;
    }
  }

  function expandPath(targetPath) {
    if (fileSystem.statSync(targetPath).isFile()) {
      const singleFile = [targetPath];
      return singleFile;
    }

    const folderFiles = fileSystem
      .readdirSync(targetPath, { withFileTypes: true })
      .filter((entry) => !SKIPPED_FOLDERS.has(entry.name))
      .filter((entry) => entry.isFile() || entry.isDirectory())
      .flatMap((entry) => expandPath(path.join(targetPath, entry.name)));

    return folderFiles;
  }

  function isUiFile(filePath) {
    const extension = path.extname(filePath).toLowerCase();
    // why: only the folders inside the project count; a checkout under a
    // folder named `build` or `dist` is still the project.
    const folders = path
      .dirname(path.relative(workingDirectory, filePath))
      .split(path.sep);

    const isSkipped = folders.some((folder) => SKIPPED_FOLDERS.has(folder));
    const isUi =
      !isSkipped &&
      (STYLE_EXTENSIONS.has(extension) || MARKUP_EXTENSIONS.has(extension));

    return isUi;
  }
}

function readSource(workingDirectory, filePath) {
  const source = {
    label: path.relative(workingDirectory, filePath).split(path.sep).join("/"),
    extension: path.extname(filePath).toLowerCase(),
    text: TextFile.read(filePath),
  };

  return source;
}

export const UiFiles = {
  STYLE_EXTENSIONS,
  BLOCK_COMMENT,
  LINE_COMMENT,
  listUiFiles,
  readSource,
};
