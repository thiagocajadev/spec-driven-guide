/**
 * Hook Wiring: plans and applies the hooks of Claude Code (two guards, the
 * greeting, `guide-first` and the plan reminder) and the git commit hooks. The
 * install turns on the ones that keep the cycle, and the `hooks` command the
 * rest.
 * It also takes the Claude Code hooks back out, for the `clear` command, and
 * finds the git hooks that would fail without the kit.
 *
 * The plan reads and never writes, and names everything the apply will touch.
 * What the project already has is left as it is: a hook file, a `prepare`
 * script or a settings file this module cannot read is reported, never changed.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { CommandText } from "../core/command-text.mjs";
import { AgentHookWiring } from "./agent-hook-wiring.mjs";
import { CommitHookWiring } from "./commit-hook-wiring.mjs";
import { HookUnwiring } from "./hook-unwiring.mjs";
import { KitBoundHooks } from "./kit-bound-hooks.mjs";

const { spellCommand } = CommandText;
const { AGENT_HOOKS, planAgentHook, turnOnDefaultHooks, writeAgentHooks } =
  AgentHookWiring;
const {
  COMMIT_HOOK_SCRIPTS,
  readRepositoryRoot,
  planCommitHooks,
  writeCommitHooks,
} = CommitHookWiring;
const { planUnwiring, applyUnwiring } = HookUnwiring;
const { findKitBoundHooks } = KitBoundHooks;

function planWiring(projectDirectory) {
  const refusal = findRefusal(projectDirectory);

  if (refusal) {
    const refusedPlan = { refusal, agentHooks: [], commitHooks: null };
    return refusedPlan;
  }

  const plan = {
    refusal: null,
    agentHooks: AGENT_HOOKS.map((agentHook) =>
      planAgentHook(projectDirectory, agentHook),
    ),
    commitHooks: planCommitHooks(projectDirectory),
  };

  return plan;
}

function findRefusal(projectDirectory) {
  const requiredFiles = [
    ...AGENT_HOOKS.map(({ script }) => script),
    ...COMMIT_HOOK_SCRIPTS,
  ];

  const isKitInstalled = requiredFiles.every((relativePath) =>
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
  const newHooks = plan.agentHooks.filter(({ status }) => status === "add");

  if (newHooks.length > 0) {
    writeAgentHooks(projectDirectory, newHooks);
  }

  if (plan.commitHooks.status === "ready") {
    writeCommitHooks(projectDirectory, plan.commitHooks);
  }
}

export const HookWiring = {
  planWiring,
  applyWiring,
  turnOnDefaultHooks,
  planUnwiring,
  applyUnwiring,
  findKitBoundHooks,
};
