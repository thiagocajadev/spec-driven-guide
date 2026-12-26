/**
 * Update Plan: compares the installed release with the new one, and prints what an
 * update changes.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { CommandText } from "../../lib/core/command-text.mjs";

const { spellCommand } = CommandText;
const RELEASE_HEADING = /^## \[(\d+\.\d+\.\d+)\]/;

function buildPlan({
  targetDirectory = process.cwd(),
  installedVersion,
  targetVersion,
  changelogText,
  offCanonFiles,
  legacyMove = null,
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
    targetDirectory,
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
    legacyMove,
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

function printPlan(plan, isApproved) {
  const lines = [
    "",
    `  🔄 Update plan: v${plan.installedVersion} → v${plan.targetVersion}`,
    ...describeVersionChange(plan),
    ...describeRemovals(plan.offCanonFiles),
    ...describeLegacyMove(plan.legacyMove),
    ...describeMigrationGuides(plan.migrationGuides),
    "",
    isApproved
      ? "  Applying with the selections the manifest recorded."
      : `  Nothing was written. Apply with: ${spellCommand({ command: "update", targetDirectory: plan.targetDirectory, version: plan.targetVersion, flags: ["--yes"] })}`,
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

/**
 * why: a release before v10 kept the kit straight under `.ai/`, beside files a
 * team may have added there, so both lists are named before anything moves.
 */
function describeLegacyMove(legacyMove) {
  if (legacyMove === null) {
    const nothingToMove = [];
    return nothingToMove;
  }

  const { removedFiles, keptFiles } = legacyMove;
  const listFiles = (files) =>
    files.map(
      (relativePath) => `      .ai/${relativePath.replaceAll("\\", "/")}`,
    );

  const moveLines = [
    "",
    `  ${removedFiles.length} file(s) an earlier release wrote straight in .ai/ move to .ai/kit/:`,
    ...listFiles(removedFiles),
    ...(keptFiles.length === 0
      ? []
      : [
          `  ${keptFiles.length} file(s) beside them are not the guide's, and stay:`,
          ...listFiles(keptFiles),
        ]),
  ];

  return moveLines;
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

export const UpdatePlan = {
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
};
