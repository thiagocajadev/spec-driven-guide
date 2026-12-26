/**
 * check-citations-files: the files a citation may name, for
 * `check-citations.mjs`: what git tracks, and the installed kit.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT_DIRECTORY = path.join(".ai", "kit");
const LIST_BUFFER_BYTES = 512 * 1024 * 1024;
// why: dependencies, virtual environments and build output are not the
// project's files, and walking them is the slow part of a project without git.
const SKIPPED_FOLDERS = new Set([
  "node_modules",
  ".git",
  ".venv",
  "venv",
  "vendor",
  "target",
  "dist",
  "build",
  "coverage",
]);

/**
 * why: a file name resolves against what the repository holds, so the index
 * is git's list plus the installed kit, which a project may commit or keep out
 * of git with its own `.gitignore` line. The kit is indexed only through
 * `listKitFiles`, so a committed kit stays the second tier: otherwise a name
 * the project shares with a kit file (`context.md`, `learned.md`) matches two
 * files. Without git, the files on disk take git's place.
 */
function buildFileIndex(projectRoot) {
  const fileIndex = {
    projectRoot,
    trackedFiles: listTrackedFiles(projectRoot).filter(
      (relativePath) => !isKitPath(relativePath),
    ),
    kitFiles: listKitFiles(projectRoot),
  };

  return fileIndex;
}

function isKitPath(relativePath) {
  const kitPrefix = `${KIT_DIRECTORY.split(path.sep).join("/")}/`;

  const isKitFile = relativePath.startsWith(kitPrefix);
  return isKitFile;
}

function listTrackedFiles(projectRoot) {
  try {
    const listing = execFileSync("git", ["ls-files", "-z"], {
      cwd: projectRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: LIST_BUFFER_BYTES,
    });

    const trackedFiles = listing.split("\0").filter(Boolean);
    return trackedFiles;
  } catch (error) {
    // why: inside a repository a failed listing is not "no git"; a walk
    // would read ignored build output as the project, so the error stands.
    if (isGitRepository(projectRoot)) {
      throw error;
    }

    const projectFiles = listProjectFiles(projectRoot, "");
    return projectFiles;
  }
}

function isGitRepository(projectRoot) {
  const gitDirectory = readGitText(projectRoot, ["rev-parse", "--git-dir"]);

  const isRepository = gitDirectory !== null;
  return isRepository;
}

function readGitText(projectRoot, gitArguments) {
  try {
    const output = execFileSync("git", gitArguments, {
      cwd: projectRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();

    return output;
  } catch {
    const noOutput = null;
    return noOutput;
  }
}

/**
 * why: without git, the files on disk stand in for git's list, so a project
 * that is not a repository still has its citations read rather than none.
 * Dependencies and git's own folder are not the project's files.
 */
function listProjectFiles(projectRoot, relativeFolder) {
  const entries = fileSystem.readdirSync(
    path.join(projectRoot, relativeFolder),
    {
      withFileTypes: true,
    },
  );

  const projectFiles = entries
    .filter((entry) => !SKIPPED_FOLDERS.has(entry.name))
    .flatMap((entry) => {
      const relativePath = relativeFolder
        ? `${relativeFolder}/${entry.name}`
        : entry.name;

      const entryFiles = entry.isDirectory()
        ? listProjectFiles(projectRoot, relativePath)
        : [relativePath];

      return entryFiles;
    });

  return projectFiles;
}

function listKitFiles(projectRoot) {
  const kitRoot = path.join(projectRoot, KIT_DIRECTORY);

  if (!fileSystem.existsSync(kitRoot)) {
    const noKitFiles = [];
    return noKitFiles;
  }

  const kitFiles = fileSystem
    .readdirSync(kitRoot, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(projectRoot, path.join(entry.parentPath, entry.name))
        .split(path.sep)
        .join("/"),
    );

  return kitFiles;
}

export const CitationFiles = {
  buildFileIndex,
  readGitText,
};
