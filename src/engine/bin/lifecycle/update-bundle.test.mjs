import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fileSystem from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Updater } from "./update-bundle.mjs";

const {
  buildPlan,
  compareVersions,
  selectChangelogSections,
  listCrossedMajors,
  describeMigrationGuides,
  describeVersionChange,
} = Updater;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI_ENTRY = path.join(HERE, "..", "index.mjs");
const GUIDES_DIRECTORY = path.join(HERE, "../../../../docs/guides");
const UPDATE_COMMAND = path.join(
  HERE,
  "../../../assets/instructions/commands/sdg-update.md",
);

// why: one major behind this release, so the fixture stays an update on
// every future version and its plan crosses a major, which names its guide.
const TARGET_MAJOR = Number(packageJson.version.split(".")[0]);
const OLDER_VERSION = `${TARGET_MAJOR - 1}.0.0`;
const OFF_CANON_FILE = path.join(".ai", "kit", "skills", "obsolete-skill.md");

function runCli(projectDirectory, cliArguments) {
  const cliRun = spawnSync(process.execPath, [CLI_ENTRY, ...cliArguments], {
    cwd: projectDirectory,
    encoding: "utf8",
  });

  return cliRun;
}

function hashTree(directory) {
  const entries = fileSystem.readdirSync(directory, {
    recursive: true,
    withFileTypes: true,
  });

  const hashes = entries
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const filePath = path.join(entry.parentPath, entry.name);
      const digest = crypto
        .createHash("sha256")
        .update(fileSystem.readFileSync(filePath))
        .digest("hex");

      const fileHash = `${path.relative(directory, filePath)} ${digest}`;
      return fileHash;
    })
    .sort();

  return hashes;
}

/**
 * why: the fixture is a project as a team leaves it between releases: an
 * install one version behind, a backlog with its own memory, a decision of
 * its own and a file somebody wrote inside the kit by hand.
 */
function seedOutdatedProject() {
  const projectDirectory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-update-"),
  );

  fileSystem.writeFileSync(
    path.join(projectDirectory, "README.md"),
    "# Fixture\n",
  );

  runCli(projectDirectory, ["init", "--quick"]);

  const manifestPath = path.join(projectDirectory, ".ai", ".sdg-manifest.json");
  const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));
  manifest.sdgAgentVersion = OLDER_VERSION;
  fileSystem.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  const backlogDirectory = path.join(projectDirectory, ".ai", "backlog");
  fileSystem.appendFileSync(
    path.join(backlogDirectory, "learned.md"),
    "\n- 2026-12-12 · feat: fixture · origin `developer`: the team's lesson.\n",
  );

  const contextPath = path.join(backlogDirectory, "context.md");
  const contextText = fileSystem.readFileSync(contextPath, "utf8");
  fileSystem.writeFileSync(
    contextPath,
    contextText.replace(
      "## Decisions\n",
      "## Decisions\n\n- The fixture's own decision stays.\n",
    ),
  );

  const offCanonPath = path.join(projectDirectory, OFF_CANON_FILE);
  fileSystem.writeFileSync(offCanonPath, "# written by hand\n");

  return projectDirectory;
}

describe("Updater, the plan", () => {
  it("compares x.y.z versions and reads a pre-release as its release", () => {
    const versionPairs = [
      ["11.5.0", "11.5.0"],
      ["12.0.0", "11.9.9"],
      ["11.4.1", "11.5.0"],
      ["11.5.0-beta.1", "11.5.0"],
    ];

    const expectedSigns = [0, 1, -1, 0];
    const actualSigns = versionPairs.map(([left, right]) =>
      compareVersions(left, right),
    );

    assert.deepEqual(actualSigns, expectedSigns);
  });

  it("selects the releases above the installed one up to the target, never Unreleased", () => {
    const changelogText = [
      "# Changelog",
      "## [Unreleased]",
      "- pending",
      "## [12.0.0] - 2026-12-20",
      "- breaks",
      "## [11.5.0] - 2026-12-12",
      "- adds",
      "## [11.4.1] - 2026-12-12",
      "- fixes",
    ].join("\n");

    const expectedVersions = ["11.5.0"];
    const actualVersions = selectChangelogSections(
      changelogText,
      "11.4.1",
      "11.5.0",
    ).map((section) => section.version);

    assert.deepEqual(actualVersions, expectedVersions);
  });

  it("points an install older than every shipped section at the archive", () => {
    const changelogText = "## [11.1.0] - 2026-11-18\n## [11.0.0] - 2026-10-18";
    const plans = ["10.4.0", "11.0.0"].map((installedVersion) =>
      buildPlan({
        installedVersion,
        targetVersion: "11.1.0",
        changelogText,
        offCanonFiles: [],
        guidesDirectory: GUIDES_DIRECTORY,
      }),
    );

    const expectedPointsAtArchive = [true, false];
    const actualPointsAtArchive = plans.map((plan) =>
      describeVersionChange(plan).some((line) =>
        line.includes("docs/CHANGELOG-archive.md"),
      ),
    );

    assert.deepEqual(actualPointsAtArchive, expectedPointsAtArchive);
  });

  it("lists every major the update crosses", () => {
    const expectedMajors = [[11, 12], []];
    const actualMajors = [
      listCrossedMajors("10.2.0", "12.0.0"),
      listCrossedMajors("11.4.1", "11.5.0"),
    ];

    assert.deepEqual(actualMajors, expectedMajors);
  });

  it("names the shipped migration guide of a major and says to stop until the developer names it", () => {
    const plan = buildPlan({
      installedVersion: "10.4.0",
      targetVersion: "11.0.0",
      changelogText: "",
      offCanonFiles: [],
      guidesDirectory: GUIDES_DIRECTORY,
    });

    const expectedGuide = { major: 11, isShipped: true };
    const actualGuide = {
      major: plan.migrationGuides[0].major,
      isShipped: plan.migrationGuides[0].isShipped,
    };

    const expectedMentions = [
      "apply only when the developer names v11",
      "MIGRATION-v11.md",
    ];

    const guideText = describeMigrationGuides(plan.migrationGuides).join("\n");
    const actualMentions = expectedMentions.filter((mention) =>
      guideText.includes(mention),
    );

    assert.deepEqual(actualGuide, expectedGuide);
    assert.deepEqual(actualMentions, expectedMentions);
  });

  it("marks a target older than the installed release as a downgrade", () => {
    const plan = buildPlan({
      installedVersion: "11.5.0",
      targetVersion: "11.4.1",
      changelogText: "",
      offCanonFiles: [],
      guidesDirectory: GUIDES_DIRECTORY,
    });

    const expectedIsDowngrade = true;
    const actualIsDowngrade = plan.isDowngrade;

    assert.equal(actualIsDowngrade, expectedIsDowngrade);
  });

  it("routes a major to the stop in the command's text", () => {
    const commandText = fileSystem.readFileSync(UPDATE_COMMAND, "utf8");

    const expectedPhrases = [
      "Show the plan as printed, then stop and wait for the developer.",
      "A major version applies only on a message that names it",
      "it is never an epic's step",
    ];

    const actualMissing = expectedPhrases.filter(
      (phrase) => !commandText.includes(phrase),
    );

    const expectedMissing = [];

    assert.deepEqual(actualMissing, expectedMissing);
  });
});

describe("Updater, end to end on a fixture project", () => {
  it("plans without writing, then applies, keeps the backlog and passes the audit", () => {
    const projectDirectory = seedOutdatedProject();
    const backlogDirectory = path.join(projectDirectory, ".ai", "backlog");

    try {
      const treeBeforePlan = hashTree(projectDirectory);
      const planRun = runCli(projectDirectory, ["update"]);
      const treeAfterPlan = hashTree(projectDirectory);

      const backlogBeforeApply = hashTree(backlogDirectory);
      const applyRun = runCli(projectDirectory, ["update", "--yes"]);
      const backlogAfterApply = hashTree(backlogDirectory);

      const manifestAfterApply = JSON.parse(
        fileSystem.readFileSync(
          path.join(projectDirectory, ".ai", ".sdg-manifest.json"),
          "utf8",
        ),
      );

      const expectedStatuses = { plan: 0, apply: 0 };
      const actualStatuses = { plan: planRun.status, apply: applyRun.status };

      const expectedPlanMentions = [
        `v${OLDER_VERSION} → v${packageJson.version}`,
        "obsolete-skill.md",
        `Major version v${TARGET_MAJOR}`,
        "Nothing was written.",
      ];

      const actualPlanMissing = expectedPlanMentions.filter(
        (mention) => !planRun.stdout.includes(mention),
      );

      const expectedPlanMissing = [];

      const expectedOffCanonGone = true;
      const actualOffCanonGone = !fileSystem.existsSync(
        path.join(projectDirectory, OFF_CANON_FILE),
      );

      const expectedVersion = packageJson.version;
      const actualVersion = manifestAfterApply.sdgAgentVersion;

      const applyOutput = applyRun.stdout;
      const expectedAuditRan = true;
      const actualAuditRan =
        applyOutput.includes("AUDIT SUMMARY") &&
        !applyOutput.includes("Run the audit in the updated project");

      assert.deepEqual(actualStatuses, expectedStatuses, applyOutput);
      assert.equal(actualAuditRan, expectedAuditRan);
      assert.deepEqual(actualPlanMissing, expectedPlanMissing);
      assert.deepEqual(treeAfterPlan, treeBeforePlan);
      assert.deepEqual(backlogAfterApply, backlogBeforeApply);
      assert.equal(actualOffCanonGone, expectedOffCanonGone);
      assert.equal(actualVersion, expectedVersion);
    } finally {
      fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
    }
  });

  it("refuses without a manifest and writes nothing", () => {
    const projectDirectory = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-update-"),
    );

    try {
      const updateRun = runCli(projectDirectory, ["update", "--yes"]);

      const expectedOutcome = { status: 1, entries: [] };
      const actualOutcome = {
        status: updateRun.status,
        entries: fileSystem.readdirSync(projectDirectory),
      };

      assert.deepEqual(actualOutcome, expectedOutcome);
    } finally {
      fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
    }
  });
});
