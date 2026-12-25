import { execFileSync } from "node:child_process";
import fileSystem from "node:fs";
import path from "node:path";

import { FsUtils } from "../../lib/core/fs-utils.mjs";

const { isSamePath } = FsUtils;

const ROUTER_FILE = "AGENTS.md";

/**
 * why: many agents also load an `AGENTS.md` from the folders above the one
 * they work in, so a router left in a parent folder mixes its rules with the
 * project's own. spec-driven-guide installs once per project, at the root of
 * each repository, which makes any router above the project a leftover. The one
 * exception is the main checkout above a linked worktree: that router is the
 * project's own.
 */
function findParentRouters(projectDirectory) {
  const mainCheckout = findMainCheckout(projectDirectory);
  const parentRouters = [];
  let currentDirectory = path.resolve(projectDirectory);

  for (;;) {
    const parentDirectory = path.dirname(currentDirectory);

    if (parentDirectory === currentDirectory) {
      break;
    }

    if (!isReadable(parentDirectory)) {
      break;
    }

    const routerPath = path.join(parentDirectory, ROUTER_FILE);

    const isOwnRouter =
      mainCheckout !== null && isSamePath(parentDirectory, mainCheckout);

    if (!isOwnRouter && fileSystem.existsSync(routerPath)) {
      parentRouters.push(routerPath);
    }

    currentDirectory = parentDirectory;
  }

  return parentRouters;
}

/**
 * The checkout a linked worktree was made from, or null in the main one, where
 * a router at the top of the repository is above a package and still counts.
 */
function findMainCheckout(projectDirectory) {
  try {
    const [worktreeRoot, commonDirectory] = execFileSync(
      "git",
      ["rev-parse", "--show-toplevel", "--git-common-dir"],
      {
        cwd: projectDirectory,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      },
    )
      .trim()
      .split(/\r?\n/)
      .map((answer) => path.resolve(projectDirectory, answer));

    const checkoutRoot = path.dirname(commonDirectory);
    const isLinkedWorktree =
      path.basename(commonDirectory) === ".git" &&
      !isSamePath(checkoutRoot, worktreeRoot);

    const mainCheckout = isLinkedWorktree ? checkoutRoot : null;
    return mainCheckout;
  } catch {
    return null;
  }
}

/**
 * why: a folder the audit cannot read ends the walk, since nothing above it
 * can be read with certainty either.
 */
function isReadable(directory) {
  try {
    fileSystem.accessSync(directory, fileSystem.constants.R_OK);

    const isReadableDirectory = true;
    return isReadableDirectory;
  } catch {
    const isReadableDirectory = false;
    return isReadableDirectory;
  }
}

/**
 * why: a parent router is a misplaced install the audit cannot fix and the
 * project may not own, so it warns and leaves the exit code alone.
 */
function checkParentRouters(projectDirectory) {
  const parentRouters = findParentRouters(projectDirectory);

  const verdict =
    parentRouters.length === 0
      ? {
          isFailure: false,
          reason: "no AGENTS.md in a folder above the project",
        }
      : {
          isFailure: false,
          isWarning: true,
          reason: `${parentRouters.join(", ")}: agents load it with this project's router; install once per project and remove it`,
        };

  return verdict;
}

export const ParentRouter = {
  findParentRouters,
  checkParentRouters,
};
