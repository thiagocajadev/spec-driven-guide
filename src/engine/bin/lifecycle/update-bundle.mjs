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
import { AutoUpdatePolicy } from "../../../assets/tooling/scripts/auto-update-policy.mjs";
import { SessionMode } from "../../../assets/tooling/scripts/session-mode.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const { loadManifest } = ManifestUtils;
const { listOffCanonFiles, verifyAgainstManifest } = KitEmission;
const {
  INSTALL_WRITTEN_PATHS,
  readSettings,
  readReleases,
  selectCandidate,
  decide,
  readDirtyInstallFiles,
} = AutoUpdatePolicy;
const { success, fail } = ResultUtils;
const { getDirname } = FsUtils;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

const PACKAGE_ROOT = path.join(getDirname(import.meta.url), "../../../..");
const CHANGELOG_PATH = path.join(PACKAGE_ROOT, "CHANGELOG.md");
const GUIDES_DIRECTORY = path.join(PACKAGE_ROOT, "docs", "guides");
const RELEASE_HEADING = /^## \[(\d+\.\d+\.\d+)\]/;
const SNAPSHOT_PATHS = INSTALL_WRITTEN_PATHS;
const NO_SELECTION = { eligible: null, cooling: null, newerMajor: null };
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
    const missingManifest = reportMissingManifest();
    return missingManifest;
  }

  const plan = buildPlan({
    installedVersion: manifest.sdgAgentVersion,
    targetVersion: packageJson.version,
    changelogText: readOptionalText(CHANGELOG_PATH),
    offCanonFiles: listOffCanonFiles(targetDirectory),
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

function buildPlan({
  installedVersion,
  targetVersion,
  changelogText,
  offCanonFiles,
  guidesDirectory,
}) {
  const crossedMajors = listCrossedMajors(installedVersion, targetVersion);

  const migrationGuides = crossedMajors.map((major) => {
    const guidePath = path.join(guidesDirectory, `MIGRATION-v${major}.md`);
    const guide = {
      major,
      guidePath,
      isShipped: fileSystem.existsSync(guidePath),
    };

    return guide;
  });

  const plan = {
    installedVersion,
    targetVersion,
    isDowngrade: compareVersions(targetVersion, installedVersion) < 0,
    isSameVersion: compareVersions(targetVersion, installedVersion) === 0,
    changelogSections: selectChangelogSections(
      changelogText,
      installedVersion,
      targetVersion,
    ),
    offCanonFiles,
    migrationGuides,
    oldestShippedVersion: findOldestRelease(changelogText),
  };

  return plan;
}

/**
 * why: the shipped CHANGELOG holds the current major's releases, and the
 * older ones live in the repository's archive, so an install older than
 * every shipped section is told where the rest of its changes are.
 */
function findOldestRelease(changelogText) {
  const versions = (changelogText ?? "")
    .split("\n")
    .map((line) => RELEASE_HEADING.exec(line)?.[1])
    .filter((version) => version !== undefined);

  const oldestVersion = versions.sort(compareVersions).at(0) ?? null;
  return oldestVersion;
}

/**
 * why: pure, and reads only `x.y.z`, so a pre-release suffix compares as its
 * release. Returns -1, 0 or 1, the sign of `left - right`.
 */
function compareVersions(left, right) {
  const leftParts = parseVersion(left);
  const rightParts = parseVersion(right);

  const firstDifference = leftParts
    .map((part, index) => Math.sign(part - rightParts[index]))
    .find((sign) => sign !== 0);

  const comparison = firstDifference ?? 0;
  return comparison;
}

function parseVersion(version) {
  const parts = String(version ?? "0.0.0")
    .split("-")[0]
    .split(".")
    .map((part) => Number(part) || 0);

  const versionParts = [0, 1, 2].map((index) => parts[index] ?? 0);
  return versionParts;
}

/**
 * The CHANGELOG sections a project skips over: every release above the
 * installed one, up to and including the target. `[Unreleased]` is not a
 * release, so it never enters the plan.
 */
function selectChangelogSections(
  changelogText,
  installedVersion,
  targetVersion,
) {
  const sections = [];
  let currentSection = null;

  for (const line of (changelogText ?? "").split("\n")) {
    const isSectionHeading = line.startsWith("## ");
    if (isSectionHeading) {
      currentSection = openSection(line, installedVersion, targetVersion);
      if (currentSection) {
        sections.push(currentSection);
      }

      continue;
    }

    currentSection?.lines.push(line);
  }

  const selectedSections = sections.map(({ version, lines }) => ({
    version,
    text: lines.join("\n").trim(),
  }));

  return selectedSections;
}

function openSection(headingLine, installedVersion, targetVersion) {
  const version = RELEASE_HEADING.exec(headingLine)?.[1];

  const isInRange =
    version !== undefined &&
    compareVersions(version, installedVersion) > 0 &&
    compareVersions(version, targetVersion) <= 0;

  const section = isInRange ? { version, lines: [headingLine] } : null;
  return section;
}

function listCrossedMajors(installedVersion, targetVersion) {
  const [installedMajor] = parseVersion(installedVersion);
  const [targetMajor] = parseVersion(targetVersion);

  const crossedMajors = Array.from(
    { length: Math.max(0, targetMajor - installedMajor) },
    (_unused, offset) => installedMajor + offset + 1,
  );

  return crossedMajors;
}

function readOptionalText(filePath) {
  const text = fileSystem.existsSync(filePath) ? TextFile.read(filePath) : null;
  return text;
}

function printPlan(plan, isApproved) {
  const lines = [
    "",
    `  🔄 Update plan: v${plan.installedVersion} → v${plan.targetVersion}`,
    ...describeVersionChange(plan),
    ...describeRemovals(plan.offCanonFiles),
    ...describeMigrationGuides(plan.migrationGuides),
    "",
    isApproved
      ? "  Applying with the selections the manifest recorded."
      : `  Nothing was written. Apply with: npx spec-driven-guide@${plan.targetVersion} update --yes`,
    "",
  ];

  console.log(lines.join("\n"));
}

function describeVersionChange(plan) {
  if (plan.isSameVersion) {
    const sameVersion = [
      "  Already on this release: applying re-installs the same kit.",
    ];

    return sameVersion;
  }

  const sectionTexts = plan.changelogSections.map((section) => section.text);
  const isOlderThanShipped =
    plan.oldestShippedVersion !== null &&
    compareVersions(plan.installedVersion, plan.oldestShippedVersion) < 0;

  const changeLines = [
    ...(sectionTexts.length === 0
      ? ["", "  No CHANGELOG section ships between these versions."]
      : ["", "  What changed (CHANGELOG):", "", ...sectionTexts]),
    ...(isOlderThanShipped
      ? [
          "",
          `  Releases before v${plan.oldestShippedVersion} are in docs/CHANGELOG-archive.md of the spec-driven-guide repository.`,
        ]
      : []),
  ];

  return changeLines;
}

function describeRemovals(offCanonFiles) {
  const removalLines =
    offCanonFiles.length === 0
      ? ["", "  No file outside the new canon in .ai/kit/."]
      : [
          "",
          `  ${offCanonFiles.length} file(s) in .ai/kit/ are outside the new canon and will be removed:`,
          ...offCanonFiles.map(
            (relativePath) =>
              `      .ai/kit/${relativePath.replaceAll("\\", "/")}`,
          ),
        ];

  return removalLines;
}

function describeMigrationGuides(migrationGuides) {
  const guideLines = migrationGuides.flatMap(
    ({ major, guidePath, isShipped }) => [
      "",
      `  ⚠️  Major version v${major}: read its migration guide before applying, and apply only when the developer names v${major}.`,
      isShipped
        ? `      ${guidePath}`
        : `      No migration guide ships for v${major}; its CHANGELOG section above says what breaks.`,
    ],
  );

  return guideLines;
}

async function applyUpdate({ targetDirectory, manifest, plan, tools }) {
  // why: the audit reads the folder the process runs in, so its verdict counts
  // only when that is the project just updated.
  const isAudited = isSameFolder(targetDirectory, tools.cwd);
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

function listRegressions(baseline, after) {
  const regressions = after.failingChecks.filter(
    (check) => !baseline.failingChecks.includes(check),
  );

  return regressions;
}

function printUnauditedUpdate(targetDirectory, plan) {
  console.log(`\n  ✅ Updated to v${plan.targetVersion}, not audited yet.`);
  console.log(
    `      Run the audit in the updated project: cd ${targetDirectory} && npx spec-driven-guide audit\n`,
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

/**
 * why: on Windows one folder has several spellings (drive-letter case, a
 * short name), and a plain string compare would skip the audit in silence.
 */
function isSameFolder(leftFolder, rightFolder) {
  const [left, right] = [leftFolder, rightFolder].map((folder) => {
    const realFolder = fileSystem.realpathSync.native(path.resolve(folder));
    const comparable =
      process.platform === "win32" ? realFolder.toLowerCase() : realFolder;

    return comparable;
  });

  const isSame = left === right;
  return isSame;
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

  if (!isSameFolder(targetDirectory, tools.cwd)) {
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
    `  If anything still looks off, rebuild with: npx spec-driven-guide@${plan.installedVersion} restore`,
    "",
  ];

  console.log(lines.join("\n"));
}

function reportMissingManifest() {
  console.log(
    "\n  ❌ No manifest at .ai/.sdg-manifest.json, so there is no install to update.",
  );

  console.log("      Run `npx spec-driven-guide init` to install first.\n");
  process.exitCode = 1;

  const missingResult = fail("No manifest found.", "MANIFEST_MISSING");
  return missingResult;
}

function reportDowngrade(plan) {
  console.log(
    `\n  ❌ This CLI is v${plan.targetVersion}, older than the installed v${plan.installedVersion}. An update never moves back.`,
  );

  console.log(
    `      Rebuild the installed release with: npx spec-driven-guide@${plan.installedVersion} restore\n`,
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
  describeMigrationGuides,
};
