/**
 * Automatic Update: applies an update with nobody watching, refuses one the policy
 * does not allow, and puts the files back when it breaks a check. The report of a
 * manual update reads the broken checks through the same comparison.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { AutoUpdatePolicy } from "../../../assets/tooling/scripts/auto-update-policy.mjs";
import { UpdatePlan } from "./update-bundle-plan.mjs";
import { CommandText } from "../../lib/core/command-text.mjs";

const { spellCommand } = CommandText;
const { verifyAgainstManifest } = KitEmission;
const {
  INSTALL_WRITTEN_PATHS,
  readSettings,
  readReleases,
  selectCandidate,
  decide,
  readDirtyInstallFiles,
} = AutoUpdatePolicy;
const { success, fail } = ResultUtils;
const { isSamePath } = FsUtils;
const { printPlan } = UpdatePlan;

const SNAPSHOT_PATHS = INSTALL_WRITTEN_PATHS;
const NO_SELECTION = { eligible: null, cooling: null, newerMajor: null };

function listRegressions(baseline, after) {
  const regressions = after.failingChecks.filter(
    (check) => !baseline.failingChecks.includes(check),
  );

  return regressions;
}

/**
 * why: `--auto` is the one path that applies without the developer's word, so
 * it judges its own release by the policy instead of trusting the check that
 * printed the command, refuses on any doubt, and undoes an apply that leaves
 * the audit with a failing check it did not have before.
 */
async function applyAutomatically({ targetDirectory, manifest, plan, tools }) {
  if (plan.isSameVersion) {
    console.log(`\n  Already on v${plan.targetVersion}: nothing to apply.\n`);

    const unchangedResult = success(plan);
    return unchangedResult;
  }

  const refusal = await findAutoRefusal({
    targetDirectory,
    manifest,
    plan,
    tools,
  });

  if (refusal) {
    const refusedResult = reportAutoRefusal(refusal);
    return refusedResult;
  }

  printPlan(plan, true);

  const appliedResult = await applyWithRollback({
    targetDirectory,
    manifest,
    plan,
    tools,
  });

  return appliedResult;
}

async function findAutoRefusal({ targetDirectory, manifest, plan, tools }) {
  const settings = readSettings(tools.env);
  const switchVerdict = decide({
    settings,
    selection: NO_SELECTION,
    project: {},
  });

  if (switchVerdict.verdict === "skipped") {
    const switchRefusal = describeRefusal(switchVerdict, plan, null);
    return switchRefusal;
  }

  if (!isSamePath(targetDirectory, tools.cwd)) {
    const folderRefusal =
      "the audit reads the folder the command runs in; run it from the project";

    return folderRefusal;
  }

  const treeState = readDirtyInstallFiles({
    projectRoot: targetDirectory,
    runGit: tools.runGit,
  });

  const project = {
    autoUpdate: manifest.selections?.autoUpdate,
    isTaskInProgress: tools.isTaskInProgress(targetDirectory),
    isTreeDirty: treeState.isTreeDirty,
  };

  // why: what the project alone can refuse is refused before the network is asked.
  const localVerdict = decide({
    settings,
    selection: { ...NO_SELECTION, eligible: { version: plan.targetVersion } },
    project,
  });

  if (localVerdict.verdict !== "apply") {
    const localRefusal = describeRefusal(localVerdict, plan, treeState);
    return localRefusal;
  }

  const answer = await readReleases({ fetchUrl: tools.fetchUrl });
  if (answer.outcome !== "found") {
    const registryRefusal = `the npm registry gave no answer (${answer.detail}), so the release's age is unknown`;
    return registryRefusal;
  }

  const verdict = decide({
    settings,
    selection: selectCandidate({
      releases: answer.releases.filter(
        (release) => release.version === plan.targetVersion,
      ),
      installedVersion: plan.installedVersion,
      now: tools.now,
    }),
    project,
  });

  const refusal = describeRefusal(verdict, plan, treeState);
  return refusal;
}

function describeRefusal(verdict, plan, treeState) {
  const REFUSALS = {
    apply: () => null,
    disabled: () => "SDG_AUTO_UPDATE is off",
    ci: () => "CI is set, and the kit never updates itself in a pipeline",
    "opted-out": () => "the manifest records autoUpdate: false",
    "in-cycle": () => "a task is in progress in .ai/backlog/session.md",
    "dirty-tree": () =>
      treeState.dirtyFiles.length > 0
        ? `uncommitted changes in ${treeState.detail}`
        : `${treeState.detail}, so no install file can be proven committed`,
    cooldown: () =>
      `v${plan.targetVersion} is under ${AutoUpdatePolicy.COOLDOWN_DAYS} days old; it applies from ${verdict.eligibleOn}`,
    major: () =>
      `v${plan.targetVersion} crosses a major version, which applies only on a message that names it`,
    current: () =>
      `v${plan.targetVersion} is not a release the registry lists, or it is deprecated`,
  };

  const refusalKey = verdict.verdict === "apply" ? "apply" : verdict.reason;
  const refusal = (REFUSALS[refusalKey] ?? REFUSALS.current)();
  return refusal;
}

function reportAutoRefusal(refusal) {
  console.log(
    `\n  ❌ update --auto refused: ${refusal}. Nothing was written.\n`,
  );

  process.exitCode = 1;

  const refusedResult = fail(refusal, "AUTO_REFUSED");
  return refusedResult;
}

async function applyWithRollback({ targetDirectory, manifest, plan, tools }) {
  const backupDirectory = path.join(
    targetDirectory,
    "tmp",
    "sdg",
    `update-backup-v${plan.installedVersion}`,
  );

  console.log("\n  Audit before the update, the baseline:");
  const baseline = await tools.runAudit();
  takeSnapshot(targetDirectory, backupDirectory);

  const regressions = await installAndCompare({
    targetDirectory,
    manifest,
    baseline,
    tools,
  });

  if (regressions.length > 0) {
    const rolledBackResult = rollBack({
      targetDirectory,
      manifest,
      plan,
      backupDirectory,
      regressions,
    });

    return rolledBackResult;
  }

  fileSystem.rmSync(backupDirectory, { recursive: true, force: true });
  process.exitCode = 0;
  console.log(
    `\n  ✅ Updated to v${plan.targetVersion}. Commit the change once the developer approves it.\n`,
  );

  const appliedResult = success(plan);
  return appliedResult;
}

/**
 * why: an install that throws is a regression too; the snapshot is what
 * undoes it, whatever stopped halfway.
 */
async function installAndCompare({
  targetDirectory,
  manifest,
  baseline,
  tools,
}) {
  try {
    await tools.installKit(targetDirectory, manifest.selections);
    console.log("\n  Audit after the update:");
    const after = await tools.runAudit();

    const regressions = listRegressions(baseline, after);
    return regressions;
  } catch (error) {
    const installFailure = [`the install stopped: ${error.message}`];
    return installFailure;
  }
}

function takeSnapshot(targetDirectory, backupDirectory) {
  fileSystem.rmSync(backupDirectory, { recursive: true, force: true });

  for (const relativePath of SNAPSHOT_PATHS) {
    const sourcePath = path.join(targetDirectory, relativePath);
    if (fileSystem.existsSync(sourcePath)) {
      fileSystem.cpSync(sourcePath, path.join(backupDirectory, relativePath), {
        recursive: true,
      });
    }
  }
}

function rollBack({
  targetDirectory,
  manifest,
  plan,
  backupDirectory,
  regressions,
}) {
  for (const relativePath of SNAPSHOT_PATHS) {
    const projectPath = path.join(targetDirectory, relativePath);
    const backupPath = path.join(backupDirectory, relativePath);

    fileSystem.rmSync(projectPath, { recursive: true, force: true });
    if (fileSystem.existsSync(backupPath)) {
      fileSystem.cpSync(backupPath, projectPath, { recursive: true });
    }
  }

  const driftedKeys = verifyAgainstManifest(
    targetDirectory,
    manifest.contentHashes,
  );

  const isRestored = driftedKeys.length === 0;

  if (isRestored) {
    fileSystem.rmSync(backupDirectory, { recursive: true, force: true });
  }

  printRollback({ plan, regressions, isRestored, backupDirectory });
  process.exitCode = 1;

  const rollbackResult = fail(
    `Rolled back: ${regressions.join(", ")}`,
    "AUTO_ROLLED_BACK",
  );

  return rollbackResult;
}

function printRollback({ plan, regressions, isRestored, backupDirectory }) {
  const lines = [
    "",
    `  ❌ v${plan.targetVersion} left the audit worse, so v${plan.installedVersion} is back:`,
    ...regressions.map((regression) => `      ${regression}`),
    isRestored
      ? `  ✅ .ai/kit/ matches the v${plan.installedVersion} manifest again.`
      : `  ⚠️  .ai/kit/ does not match the manifest. The copy is in ${backupDirectory}.`,
    `  If anything still looks off, rebuild with: ${spellCommand({ command: "restore", targetDirectory: plan.targetDirectory, version: plan.installedVersion })}`,
    "",
  ];

  console.log(lines.join("\n"));
}

export const AutomaticUpdate = {
  applyAutomatically,
  listRegressions,
};
