/**
 * Guard Project: what the guard reads of the project, its AI-Driven run, its package
 * scripts, its revisions and the real path of a folder.
 */

import process from "node:process";
import path from "node:path";
import fileSystem from "node:fs";
import { execFileSync } from "node:child_process";

// why: a hook copied without `scripts/` would die on a static import, and the
// harness reads that exit as a non-blocking error, letting every command
// through. Read here, a missing module costs the script and run rows alone.
const { TextFile } = await import("../scripts/text-file.mjs").catch(() => ({}));

const REVISION_TIMEOUT_MS = 1000;

async function readAiDrivenRun(startDirectory) {
  try {
    const { SessionMode } = await import("../scripts/session-mode.mjs");

    const isAiDrivenRun = SessionMode.isAiDrivenRun(startDirectory);
    return isAiDrivenRun;
  } catch {
    process.stderr.write(
      "git-guard: session-mode.mjs not found, the AI-Driven run rows are off.\n",
    );

    const noRunFlag = false;
    return noRunFlag;
  }
}

/**
 * why: an unreadable `package.json` passes, so the guard never blocks the
 * developer's own scripts on a parse error; the direct publish forms still
 * hold through their rows. A package manager started in a subfolder reads the
 * nearest manifest above it.
 */
function readPackageScript(startDirectory, scriptName) {
  try {
    const manifestText = TextFile.read(findPackageManifest(startDirectory));

    const script = JSON.parse(manifestText).scripts?.[scriptName];

    const scriptBody = typeof script === "string" ? script : null;
    return scriptBody;
  } catch {
    const noScript = null;
    return noScript;
  }
}

function findPackageManifest(directory) {
  const manifestPath = path.join(directory, "package.json");
  const parentDirectory = path.dirname(directory);

  if (fileSystem.existsSync(manifestPath) || parentDirectory === directory) {
    return manifestPath;
  }

  const nearestManifest = findPackageManifest(parentDirectory);
  return nearestManifest;
}

/**
 * why: a branch name and a file name look the same on the command line, so
 * git itself says whether the operand is a commit. Arguments go without a
 * shell, and a slow or missing git reads as no commit.
 */
function resolvesToCommit(startDirectory, revision) {
  try {
    execFileSync(
      "git",
      [
        "rev-parse",
        "--verify",
        "--quiet",
        "--end-of-options",
        `${revision}^{commit}`,
      ],
      { cwd: startDirectory, stdio: "ignore", timeout: REVISION_TIMEOUT_MS },
    );

    const isCommit = true;
    return isCommit;
  } catch (error) {
    // why: no git, or one too slow, is not an answer about the revision, so
    // the reset passes as it did before this row, and the agent is told.
    const isGitUnavailable = error.code === "ENOENT" || error.signal !== null;

    if (isGitUnavailable) {
      process.stderr.write(
        `git-guard: could not ask git whether "${revision}" is a commit; the reset is not refused.\n`,
      );
    }

    const isCommit = false;
    return isCommit;
  }
}

/**
 * why: the folder a delete is measured against is the repository, not the
 * folder the agent stands in, so a delete in a subfolder still reaches the
 * whole project. No git, or no repository, leaves the payload's folder.
 */
function readProjectRoot(workingDirectory) {
  try {
    const topLevel = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: workingDirectory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: REVISION_TIMEOUT_MS,
    }).trim();

    const projectRoot = readRealPath(topLevel);
    return projectRoot;
  } catch {
    return workingDirectory;
  }
}

/**
 * why: git and the harness may name one folder two ways (a symlink, an 8.3
 * short name on Windows), and a delete inside the project must not read as
 * outside it.
 */
function readRealPath(folder) {
  try {
    const realPath = fileSystem.realpathSync.native(folder);
    return realPath;
  } catch {
    return folder;
  }
}

/**
 * why: `rm` reaches a path through the links in it, not through its text, so
 * a link inside the project that points outside it, or at `.git`, is read
 * where it points. Each component is resolved in turn, as the system does,
 * so `link/..` is the parent of the link's target; a component that does not
 * exist yet keeps its name, and the ones after it are joined to it.
 */
function readPhysicalPath(rawPath) {
  const { root } = path.parse(rawPath);
  const components = rawPath
    .slice(root.length)
    .split(/[\\/]+/)
    .filter((component) => component !== "" && component !== ".");

  const physicalPath = components.reduce(
    (currentPath, component) =>
      component === ".."
        ? path.dirname(currentPath)
        : readRealPath(path.join(currentPath, component)),
    root,
  );

  return physicalPath;
}

function readOnce(reader) {
  const memo = { isRead: false, value: null };

  const readCached = () => {
    if (!memo.isRead) {
      memo.value = reader();
      memo.isRead = true;
    }

    const value = memo.value;
    return value;
  };

  return readCached;
}

export const GuardProject = {
  readAiDrivenRun,
  readPackageScript,
  resolvesToCommit,
  readProjectRoot,
  readRealPath,
  readPhysicalPath,
  readOnce,
};
