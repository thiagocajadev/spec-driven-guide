/**
 * Update Bundle: plans the move of an installed kit to this release, and
 * applies it only when asked.
 */

import fileSystem from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { SessionMode } from "../../../assets/tooling/scripts/session-mode.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { UpdatePlan } from "./update-bundle-plan.mjs";
import { AutomaticUpdate } from "./update-bundle-automatic.mjs";
import { CommandText } from "../../lib/core/command-text.mjs";

const { spellCommand, spellAudit } = CommandText;
const { loadManifest, findManifestProblem } = ManifestUtils;
const { listOffCanonFiles, planLegacyMove } = KitEmission;
const { success, fail } = ResultUtils;
const { getDirname, isSamePath } = FsUtils;
const {
  buildPlan,
  findOldestRelease,
  compareVersions,
  selectChangelogSections,
  listCrossedMajors,
  printPlan,
  describeVersionChange,
  describeRemovals,
  describeLegacyMove,
  describeMigrationGuides,
} = UpdatePlan;
const { applyAutomatically, listRegressions } = AutomaticUpdate;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

const PACKAGE_ROOT = path.join(getDirname(import.meta.url), "../../../..");
const CHANGELOG_PATH = path.join(PACKAGE_ROOT, "CHANGELOG.md");
const GUIDES_DIRECTORY = path.join(PACKAGE_ROOT, "docs", "guides");
// why: the kit is committed from v12 on, so an update left half-committed
// splits the release across commits and the audit flags the half left out.
const KIT_COMMIT_REMINDER =
  "\n  Commit .ai/kit/ with the rest of the update, in one commit; `git diff -- .ai/kit` shows what the release changed.\n";

async function update(targetDirectory = process.cwd(), options = {}) {
  const updateOutcome = await orchestrateUpdate(targetDirectory, options);
  return updateOutcome;
}

/**
 * why: an update rewrites the kit and the router of a project the developer
 * is working in, so the plan comes first and writes nothing: the versions,
 * what changed between them, the files the install will remove and the guide
 * a major asks for. Only `--yes` applies it, with the selections the manifest
 * recorded, so the update never asks a question the last install answered.
 */
async function orchestrateUpdate(
  targetDirectory,
  { isApproved = false, isAuto = false, dependencies = {} },
) {
  const manifest = loadManifest(targetDirectory);

  if (!manifest) {
    const missingManifest = refuseWithoutManifest(targetDirectory);
    return missingManifest;
  }

  const plan = buildPlan({
    targetDirectory,
    installedVersion: manifest.sdgAgentVersion,
    targetVersion: packageJson.version,
    changelogText: readOptionalText(CHANGELOG_PATH),
    offCanonFiles: listOffCanonFiles(targetDirectory),
    legacyMove: planLegacyMove(targetDirectory),
    guidesDirectory: GUIDES_DIRECTORY,
  });

  if (plan.isDowngrade) {
    const refusedDowngrade = reportDowngrade(plan);
    return refusedDowngrade;
  }

  if (isAuto) {
    const autoOutcome = await applyAutomatically({
      targetDirectory,
      manifest,
      plan,
      tools: resolveTools(dependencies),
    });

    return autoOutcome;
  }

  printPlan(plan, isApproved);

  if (!isApproved) {
    const plannedOnly = success(plan);
    return plannedOnly;
  }

  const appliedUpdate = await applyUpdate({
    targetDirectory,
    manifest,
    plan,
    tools: resolveTools(dependencies),
  });

  return appliedUpdate;
}

function readOptionalText(filePath) {
  const text = fileSystem.existsSync(filePath) ? TextFile.read(filePath) : null;
  return text;
}

async function applyUpdate({ targetDirectory, manifest, plan, tools }) {
  // why: the audit reads the folder the process runs in, so its verdict counts
  // only when that is the project just updated.
  const isAudited = isSamePath(targetDirectory, tools.cwd);
  const baseline = isAudited ? await auditSilently(tools.runAudit) : null;

  await tools.installKit(targetDirectory, manifest.selections);

  if (isAudited) {
    const after = await tools.runAudit();
    reportAppliedUpdate({ plan, baseline, after });
  } else {
    printUnauditedUpdate(targetDirectory, plan);
  }

  if (!isKitIgnored(targetDirectory)) {
    console.log(KIT_COMMIT_REMINDER);
  }

  const appliedPlan = success(plan);
  return appliedPlan;
}

/**
 * why: the audit prints its whole report, and one from before the update,
 * beside the one after it, reads as a failure of the update. Only its verdict
 * is needed here, to tell what was already failing.
 */
async function auditSilently(runAudit) {
  const { log, error } = console;
  console.log = () => {};
  console.error = () => {};

  try {
    const auditSummary = await runAudit();
    return auditSummary;
  } finally {
    console.log = log;
    console.error = error;
  }
}

/**
 * why: a gap the project already had is not the update's failure, and an
 * update that ended on it looked broken. The exit code answers one question:
 * did this update break a check that passed before it.
 */
function reportAppliedUpdate({ plan, baseline, after }) {
  const brokenChecks = listRegressions(baseline, after);
  const olderGaps = after.failingChecks.filter(
    (check) => !brokenChecks.includes(check),
  );

  const lines = [
    `  ✅ Updated to v${plan.targetVersion}.`,
    ...(olderGaps.length > 0
      ? [
          `      Already failing before the update, not caused by it: ${olderGaps.join(", ")}.`,
        ]
      : []),
    ...(brokenChecks.length > 0
      ? [
          `  ❌ Passed before the update and fails now: ${brokenChecks.join(", ")}. The audit above says why.`,
        ]
      : []),
  ];

  console.log(lines.join("\n"));
  process.exitCode = brokenChecks.length > 0 ? 1 : 0;
}

function printUnauditedUpdate(targetDirectory, plan) {
  console.log(`\n  ✅ Updated to v${plan.targetVersion}, not audited yet.`);
  console.log(
    `      Run the audit in the updated project: ${spellAudit(targetDirectory)}\n`,
  );
}

/**
 * why: a project that keeps `.ai/kit/` out of git has nothing to commit there,
 * so the reminder would send it to a commit that never includes the kit. Git
 * answers 0 only for a path an ignore rule matches; no repository or no match
 * is a non-zero exit, and the reminder stays.
 */
function isKitIgnored(targetDirectory) {
  try {
    execFileSync("git", ["check-ignore", "-q", ".ai/kit"], {
      cwd: targetDirectory,
      stdio: "ignore",
    });

    const isIgnored = true;
    return isIgnored;
  } catch {
    const isIgnored = false;
    return isIgnored;
  }
}

function resolveTools(dependencies) {
  const tools = {
    env: process.env,
    fetchUrl: fetch,
    now: Date.now(),
    cwd: process.cwd(),
    runGit: undefined,
    isTaskInProgress: SessionMode.isTaskInProgress,
    runAudit: runProjectAudit,
    installKit: installRecordedKit,
    ...dependencies,
  };

  return tools;
}

async function runProjectAudit() {
  const { AuditRunner } = await import("../audit/audit-bundle.mjs");
  const auditSummary = await AuditRunner.audit();
  return auditSummary;
}

async function installRecordedKit(targetDirectory, selections) {
  const { SDG: SpecDrivenGuide } = await import("../init/build-bundle.mjs");
  await SpecDrivenGuide.run(targetDirectory, { selections, isUpdate: true });
}

function refuseWithoutManifest(targetDirectory) {
  const { message, advice, code } = findManifestProblem(targetDirectory);

  console.log(`\n  ❌ ${message}`);
  console.log(`      ${advice}\n`);
  process.exitCode = 1;

  const refusal = fail(message, code);
  return refusal;
}

function reportDowngrade(plan) {
  console.log(
    `\n  ❌ This CLI is v${plan.targetVersion}, older than the installed v${plan.installedVersion}. An update never moves back.`,
  );

  console.log(
    `      Rebuild the installed release with: ${spellCommand({ command: "restore", targetDirectory: plan.targetDirectory, version: plan.installedVersion })}\n`,
  );

  process.exitCode = 1;

  const downgradeResult = fail("Target older than installed.", "DOWNGRADE");
  return downgradeResult;
}

export const Updater = {
  update,
  buildPlan,
  compareVersions,
  selectChangelogSections,
  listCrossedMajors,
  findOldestRelease,
  describeVersionChange,
  describeRemovals,
  describeLegacyMove,
  describeMigrationGuides,
};
