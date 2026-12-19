/**
 * Loaded by `--import` before the test files run, in the `test`, `test:watch`
 * and `ssot` scripts of `package.json`.
 *
 * why: `git push` from a linked worktree hands GIT_DIR to the pre-push hook,
 * which runs the suite. A test that builds a repository with the inherited
 * environment then wrote to the one being pushed. Each test process inherits
 * what is left here, so no test has to clear the variables itself.
 */

import process from "node:process";

// why: what `git rev-parse --local-env-vars` prints, kept as a list so no test
// process starts git to ask; clear-git-environment.test.mjs compares the two.
const REPOSITORY_VARIABLES = [
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_COMMON_DIR",
  "GIT_CONFIG",
  "GIT_CONFIG_COUNT",
  "GIT_CONFIG_PARAMETERS",
  "GIT_DIR",
  "GIT_GRAFT_FILE",
  "GIT_IMPLICIT_WORK_TREE",
  "GIT_INDEX_FILE",
  "GIT_NO_REPLACE_OBJECTS",
  "GIT_OBJECT_DIRECTORY",
  "GIT_PREFIX",
  "GIT_REPLACE_REF_BASE",
  "GIT_SHALLOW_FILE",
  "GIT_WORK_TREE",
];

for (const name of REPOSITORY_VARIABLES) {
  delete process.env[name];
}

export const ClearGitEnvironment = {
  REPOSITORY_VARIABLES,
};
