/**
 * Update Bundle: plans the move of an installed kit to this release, and
 * applies it only when asked.
 */

import fileSystem from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";

const { loadManifest } = ManifestUtils;
const { listOffCanonFiles } = KitEmission;
const { success, fail } = ResultUtils;
const { getDirname } = FsUtils;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

const PACKAGE_ROOT = path.join(getDirname(import.meta.url), "../../../..");
const CHANGELOG_PATH = path.join(PACKAGE_ROOT, "CHANGELOG.md");
const GUIDES_DIRECTORY = path.join(PACKAGE_ROOT, "docs", "guides");
const RELEASE_HEADING = /^## \[(\d+\.\d+\.\d+)\]/;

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
async function orchestrateUpdate(targetDirectory, { isApproved = false }) {
  const manifest = loadManifest(targetDirectory);

  if (!manifest) {
    const missingManifest = reportMissingManifest();
    return missingManifest;
  }

  const plan = buildPlan({
    installedVersion: manifest.sdgAgentVersion,
    targetVersion: packageJson.version,
    changelogText: readOptionalText(CHANGELOG_PATH),
    offCanonFiles: listOffCanonFiles(targetDirectory, manifest.selections),
    guidesDirectory: GUIDES_DIRECTORY,
  });

  if (plan.isDowngrade) {
    const refusedDowngrade = reportDowngrade(plan);
    return refusedDowngrade;
  }

  printPlan(plan, isApproved);

  if (!isApproved) {
    const plannedOnly = success(plan);
    return plannedOnly;
  }

  const appliedUpdate = await applyUpdate(targetDirectory, manifest, plan);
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
  const text = fileSystem.existsSync(filePath)
    ? fileSystem.readFileSync(filePath, "utf8")
    : null;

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

async function applyUpdate(targetDirectory, manifest, plan) {
  const { SDG: SpecDrivenGuide } = await import("../init/build-bundle.mjs");
  await SpecDrivenGuide.run(targetDirectory, {
    selections: manifest.selections,
  });

  await auditWhereItReads(targetDirectory);

  const appliedPlan = success(plan);
  return appliedPlan;
}

/**
 * why: the audit reads the folder the process runs in, so it runs here only
 * when that is the project just updated; otherwise the command that runs it
 * there is printed instead of a verdict about the wrong folder.
 */
async function auditWhereItReads(targetDirectory) {
  const isCurrentFolder = isSameFolder(targetDirectory, process.cwd());

  if (!isCurrentFolder) {
    console.log(
      `\n  Run the audit in the updated project: cd ${targetDirectory} && npx spec-driven-guide audit\n`,
    );

    return;
  }

  const { AuditRunner } = await import("../audit/audit-bundle.mjs");
  await AuditRunner.audit();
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
