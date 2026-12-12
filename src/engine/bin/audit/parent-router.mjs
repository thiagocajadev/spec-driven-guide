import fileSystem from "node:fs";
import path from "node:path";

const ROUTER_FILE = "AGENTS.md";

/**
 * why: many agents also load an `AGENTS.md` from the folders above the one
 * they work in, so a router left in a parent folder mixes its rules with the
 * project's own. spec-driven-guide installs once per project, at the root of
 * each repository, which makes any router above the project a leftover.
 */
function findParentRouters(projectDirectory) {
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

    if (fileSystem.existsSync(routerPath)) {
      parentRouters.push(routerPath);
    }

    currentDirectory = parentDirectory;
  }

  const foundRouters = parentRouters;
  return foundRouters;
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
