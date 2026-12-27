/**
 * Hook Wiring: plans and applies the git commit hooks, which any agent and any
 * person meets. It also takes the hooks of the kit out of the settings of an
 * app, and finds the git hooks that would fail without the kit.
 *
 * The plan reads and never writes, and names everything the apply will touch.
 * What the project already has is left as it is: a hook file, a `prepare`
 * script or a settings file this module cannot read is reported, never changed.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { CommandText } from "../core/command-text.mjs";
import { CommitHookWiring } from "./commit-hook-wiring.mjs";
import { HookUnwiring } from "./hook-unwiring.mjs";
import { KitBoundHooks } from "./kit-bound-hooks.mjs";

const { spellCommand } = CommandText;
const {
  COMMIT_HOOK_SCRIPTS,
  readRepositoryRoot,
  planCommitHooks,
  writeCommitHooks,
} = CommitHookWiring;
const { planUnwiring, planRetiredRemoval, waitForReload, applyUnwiring } =
  HookUnwiring;
const { findKitBoundHooks } = KitBoundHooks;

function planWiring(projectDirectory) {
  const refusal = findRefusal(projectDirectory);

  if (refusal) {
    const refusedPlan = { refusal, commitHooks: null };
    return refusedPlan;
  }

  const plan = {
    refusal: null,
    commitHooks: planCommitHooks(projectDirectory),
  };

  return plan;
}

function findRefusal(projectDirectory) {
  const isKitInstalled = COMMIT_HOOK_SCRIPTS.every((relativePath) =>
    fileSystem.existsSync(path.join(projectDirectory, relativePath)),
  );

  if (!isKitInstalled) {
    const installCommand = spellCommand({
      command: "init",
      targetDirectory: projectDirectory,
    });

    const missingKit = `the kit is not installed here; run \`${installCommand}\` first`;
    return missingKit;
  }

  const isRepository = readRepositoryRoot(projectDirectory) !== null;
  const refusal = isRepository ? null : "this folder is not a git repository";
  return refusal;
}

function applyWiring(projectDirectory, plan) {
  if (plan.commitHooks.status === "ready") {
    writeCommitHooks(projectDirectory, plan.commitHooks);
  }
}

export const HookWiring = {
  planWiring,
  applyWiring,
  planUnwiring,
  planRetiredRemoval,
  waitForReload,
  applyUnwiring,
  findKitBoundHooks,
};
