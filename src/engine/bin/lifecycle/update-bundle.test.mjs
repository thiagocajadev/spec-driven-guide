import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fileSystem from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Updater } from "./update-bundle.mjs";
import { RunProcess } from "../../../../tests/support/run-process.mjs";
import { LineEndings } from "../../lib/domain/line-endings.mjs";

const {
  buildPlan,
  compareVersions,
  selectChangelogSections,
  listCrossedMajors,
  describeMigrationGuides,
  describeVersionChange,
  describeLegacyMove,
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

/**
 * why: the async twin of runCli, so the end-to-end tests await their child
 * processes at once instead of one after another.
 */
function runCliAsync(projectDirectory, cliArguments) {
  const cliRun = RunProcess.runProcess(
    process.execPath,
    [CLI_ENTRY, ...cliArguments],
    { cwd: projectDirectory },
  );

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
 * why: every fixture starts from the same `init --quick`, so the CLI installs
 * it once per file and each test copies the result, instead of one install
 * process per test.
 */
let installedTemplate = null;

after(() => {
  if (installedTemplate !== null) {
    fileSystem.rmSync(installedTemplate, { recursive: true, force: true });
  }
});

function readInstalledTemplate() {
  installedTemplate ??= installTemplate();

  const templateDirectory = installedTemplate;
  return templateDirectory;
}

function installTemplate() {
  const templateDirectory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-update-template-"),
  );

  fileSystem.writeFileSync(
    path.join(templateDirectory, "README.md"),
    "# Fixture\n",
  );

  runCli(templateDirectory, ["init", "--quick"]);

  return templateDirectory;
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

  fileSystem.cpSync(readInstalledTemplate(), projectDirectory, {
    recursive: true,
  });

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

/**
 * why: each test owns its project folder and runs the CLI in a child
 * process, so the three run at once.
 */
describe(
  "Updater, end to end on a fixture project",
  { concurrency: true },
  () => {
    it("plans without writing, then applies, keeps the backlog and passes the audit", async () => {
      const projectDirectory = seedOutdatedProject();
      const backlogDirectory = path.join(projectDirectory, ".ai", "backlog");

      try {
        const treeBeforePlan = hashTree(projectDirectory);
        const planRun = await runCliAsync(projectDirectory, ["update"]);
        const treeAfterPlan = hashTree(projectDirectory);

        const backlogBeforeApply = hashTree(backlogDirectory);
        const applyRun = await runCliAsync(projectDirectory, [
          "update",
          "--yes",
        ]);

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

        const expectedCommitReminder =
          "Commit .ai/kit/ with the rest of the update";

        const actualRemindsCommit = applyOutput.includes(
          expectedCommitReminder,
        );

        assert.deepEqual(actualStatuses, expectedStatuses, applyOutput);
        assert.equal(actualAuditRan, expectedAuditRan);
        assert.ok(actualRemindsCommit);
        assert.deepEqual(actualPlanMissing, expectedPlanMissing);
        assert.deepEqual(treeAfterPlan, treeBeforePlan);
        assert.deepEqual(backlogAfterApply, backlogBeforeApply);
        assert.equal(actualOffCanonGone, expectedOffCanonGone);
        assert.equal(actualVersion, expectedVersion);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    });

    it("leaves out the commit-the-kit reminder when the project ignores the kit", async () => {
      const projectDirectory = seedOutdatedProject();

      try {
        spawnSync("git", ["init", "--quiet"], { cwd: projectDirectory });
        fileSystem.appendFileSync(
          path.join(projectDirectory, ".gitignore"),
          "\n.ai/kit/\n",
        );

        const applyRun = await runCliAsync(projectDirectory, [
          "update",
          "--yes",
        ]);

        const expectedStatus = 0;
        const unexpectedOutput = "Commit .ai/kit/ with the rest of the update";
        const actualStatus = applyRun.status;
        const actualOutput = applyRun.stdout;

        assert.equal(actualStatus, expectedStatus, actualOutput);
        const expectedRemindsCommit = false;
        const actualRemindsCommit = actualOutput.includes(unexpectedOutput);

        assert.equal(actualRemindsCommit, expectedRemindsCommit);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    });

    it("says it worked, and names a gap the project already had as its own", async () => {
      const projectDirectory = seedOutdatedProject();
      fileSystem.mkdirSync(path.join(projectDirectory, "src"));
      fileSystem.writeFileSync(
        path.join(projectDirectory, "src", "total.mjs"),
        "export const total = 1;\n",
      );

      try {
        const applyRun = await runCliAsync(projectDirectory, [
          "update",
          "--yes",
        ]);

        const expectedMentions = [
          `✅ Updated to v${packageJson.version}.`,
          "Already failing before the update, not caused by it: Code Style Compliance.",
        ];

        const unexpectedMentions = [
          "Reproduce that tree",
          "Installing instruction set",
          "New here?",
        ];

        const actualMentions = expectedMentions.filter((mention) =>
          applyRun.stdout.includes(mention),
        );

        const actualUnexpected = unexpectedMentions.filter((mention) =>
          applyRun.stdout.includes(mention),
        );

        const expectedUnexpected = [];
        const expectedAudits = 1;
        const actualAudits = applyRun.stdout.split("AUDIT SUMMARY").length - 1;

        const expectedStatus = 0;
        const actualStatus = applyRun.status;

        assert.deepEqual(actualMentions, expectedMentions);
        assert.deepEqual(actualUnexpected, expectedUnexpected);
        assert.equal(actualAudits, expectedAudits);
        assert.equal(actualStatus, expectedStatus);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    });

    it("refuses without a manifest and writes nothing", async () => {
      const projectDirectory = fileSystem.mkdtempSync(
        path.join(os.tmpdir(), "sdg-update-"),
      );

      try {
        const updateRun = await runCliAsync(projectDirectory, [
          "update",
          "--yes",
        ]);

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
  },
);

const [CURRENT_MAJOR, CURRENT_MINOR, CURRENT_PATCH] = packageJson.version
  .split(".")
  .map(Number);

// why: `--auto` moves within one major, so the fixture sits one step below
// this release in it; a `x.0.0` release has no such step, and the tests skip.
const SAME_MAJOR_OLDER_VERSION = deriveSameMajorOlderVersion();

function deriveSameMajorOlderVersion() {
  if (CURRENT_MINOR > 0) {
    const olderMinor = `${CURRENT_MAJOR}.${CURRENT_MINOR - 1}.0`;
    return olderMinor;
  }

  const olderPatch =
    CURRENT_PATCH > 0 ? `${CURRENT_MAJOR}.0.${CURRENT_PATCH - 1}` : null;

  return olderPatch;
}

const AUTO_TEST_OPTIONS = { skip: SAME_MAJOR_OLDER_VERSION === null };
const DAY_MS = 24 * 60 * 60 * 1000;
const REGISTRY_NOW = Date.parse("2026-12-13T12:00:00.000Z");
const KIT_FILE = path.join(".ai", "kit", "skills", "code-style.md");
const MANIFEST_FILE = path.join(".ai", ".sdg-manifest.json");

function seedAutoProject(selectionChanges = {}) {
  const projectDirectory = seedOutdatedProject();
  const manifestPath = path.join(projectDirectory, MANIFEST_FILE);
  const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));

  manifest.sdgAgentVersion = SAME_MAJOR_OLDER_VERSION;
  Object.assign(manifest.selections, selectionChanges);
  fileSystem.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  return projectDirectory;
}

function buildRegistryAnswer({ version, ageDays }) {
  const document = {
    name: "spec-driven-guide",
    versions: { [version]: {} },
    time: {
      [version]: new Date(REGISTRY_NOW - ageDays * DAY_MS).toISOString(),
    },
  };

  const fetchUrl = async () => {
    const response = new Response(JSON.stringify(document), { status: 200 });
    return response;
  };

  return fetchUrl;
}

/**
 * The tools `update --auto` takes, set for an apply that passes every guard:
 * a clean tree, no task in progress, a release ten days old, and an install
 * that edits one kit file and the manifest's version.
 */
function buildAutoTools(projectDirectory, overrides = {}) {
  const calls = { installs: 0 };

  const tools = {
    env: {},
    fetchUrl: buildRegistryAnswer({
      version: packageJson.version,
      ageDays: 10,
    }),
    now: REGISTRY_NOW,
    cwd: projectDirectory,
    runGit: () => "",
    isTaskInProgress: () => false,
    runAudit: async () => ({ totalFailures: 0, failingChecks: [] }),
    installKit: async (targetDirectory) => {
      calls.installs += 1;
      fileSystem.appendFileSync(
        path.join(targetDirectory, KIT_FILE),
        "\nA line the new release adds.\n",
      );

      const manifestPath = path.join(targetDirectory, MANIFEST_FILE);
      const manifest = JSON.parse(
        fileSystem.readFileSync(manifestPath, "utf8"),
      );

      manifest.sdgAgentVersion = packageJson.version;
      fileSystem.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    },
    ...overrides,
  };

  const autoSetup = { tools, calls };
  return autoSetup;
}

function buildAuditSequence(failingChecksPerRun) {
  let runIndex = 0;

  const runAudit = async () => {
    const failingChecks = failingChecksPerRun[runIndex];
    runIndex += 1;

    const auditSummary = { totalFailures: failingChecks.length, failingChecks };
    return auditSummary;
  };

  return runAudit;
}

async function runAutoUpdate(projectDirectory, tools) {
  const autoRun = await runUpdate(projectDirectory, {
    isAuto: true,
    dependencies: tools,
  });

  return autoRun;
}

async function runUpdate(projectDirectory, options) {
  const previousExitCode = process.exitCode;
  const updateResult = await Updater.update(projectDirectory, options);
  const exitCode = process.exitCode;
  process.exitCode = previousExitCode;

  const updateRun = { ...updateResult, exitCode };
  return updateRun;
}

describe("Updater, the plan of a project from before v10", () => {
  it("names what moves and what stays, before anything is written", () => {
    const actual = describeLegacyMove({
      removedFiles: ["skills/testing.md"],
      keptFiles: ["skills/ours.md"],
    }).join("\n");

    const expected = [
      "",
      "  1 file(s) an earlier release wrote straight in .ai/ move to .ai/kit/:",
      "      .ai/skills/testing.md",
      "  1 file(s) beside them are not the guide's, and stay:",
      "      .ai/skills/ours.md",
    ].join("\n");

    assert.equal(actual, expected);
  });
});

describe("Updater --yes", () => {
  const verdictCases = [
    { name: "a check it broke", audits: [[], ["Kit Sync"]], expected: 1 },
    {
      name: "a gap it found",
      audits: [["Kit Sync"], ["Kit Sync"]],
      expected: 0,
    },
    { name: "a gap it closed", audits: [["Kit Sync"], []], expected: 0 },
  ];

  for (const { name, audits, expected } of verdictCases) {
    it(`exits ${expected} on ${name}`, async () => {
      const projectDirectory = seedOutdatedProject();
      const { tools } = buildAutoTools(projectDirectory, {
        runAudit: buildAuditSequence(audits),
      });

      try {
        const updateRun = await runUpdate(projectDirectory, {
          isApproved: true,
          dependencies: tools,
        });

        const actual = updateRun.exitCode;

        assert.equal(actual, expected);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    });
  }
});

describe("Updater --auto", () => {
  it(
    "applies a release past the cooldown when the audit holds",
    AUTO_TEST_OPTIONS,
    async () => {
      const projectDirectory = seedAutoProject();
      const { tools } = buildAutoTools(projectDirectory, {
        runAudit: buildAuditSequence([
          ["Narrative (Changelog)"],
          ["Narrative (Changelog)"],
        ]),
      });

      try {
        const expectedOutcome = {
          isSuccess: true,
          version: packageJson.version,
          hasBackup: false,
        };

        const updateResult = await runAutoUpdate(projectDirectory, tools);
        const manifestAfter = JSON.parse(
          fileSystem.readFileSync(
            path.join(projectDirectory, MANIFEST_FILE),
            "utf8",
          ),
        );

        const actualOutcome = {
          isSuccess: updateResult.isSuccess,
          version: manifestAfter.sdgAgentVersion,
          hasBackup:
            fileSystem.existsSync(path.join(projectDirectory, "tmp", "sdg")) &&
            fileSystem.readdirSync(path.join(projectDirectory, "tmp", "sdg"))
              .length > 0,
        };

        assert.deepEqual(actualOutcome, expectedOutcome);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    },
  );

  it(
    "puts every byte back when a check starts failing",
    AUTO_TEST_OPTIONS,
    async () => {
      const projectDirectory = seedAutoProject();
      const { tools } = buildAutoTools(projectDirectory, {
        runAudit: buildAuditSequence([[], ["Kit Sync"]]),
      });

      try {
        const treeBefore = hashTree(projectDirectory);

        const expectedCode = "AUTO_ROLLED_BACK";
        const expectedExitCode = 1;
        const updateResult = await runAutoUpdate(projectDirectory, tools);
        const actualCode = updateResult.error?.code;
        const actualExitCode = updateResult.exitCode;
        const treeAfter = hashTree(projectDirectory);

        assert.equal(actualCode, expectedCode);
        assert.equal(actualExitCode, expectedExitCode);
        assert.deepEqual(treeAfter, treeBefore);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    },
  );

  it(
    "puts every byte back when the install throws",
    AUTO_TEST_OPTIONS,
    async () => {
      const projectDirectory = seedAutoProject();
      const { tools } = buildAutoTools(projectDirectory, {
        installKit: async (targetDirectory) => {
          fileSystem.writeFileSync(
            path.join(targetDirectory, KIT_FILE),
            "half",
          );

          throw new Error("disk full");
        },
      });

      try {
        const treeBefore = hashTree(projectDirectory);

        const expectedCode = "AUTO_ROLLED_BACK";
        const expectedExitCode = 1;
        const updateResult = await runAutoUpdate(projectDirectory, tools);
        const actualCode = updateResult.error?.code;
        const actualExitCode = updateResult.exitCode;
        const treeAfter = hashTree(projectDirectory);

        assert.equal(actualCode, expectedCode);
        assert.equal(actualExitCode, expectedExitCode);
        assert.deepEqual(treeAfter, treeBefore);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    },
  );

  it(
    "puts the line-ending files back when a check starts failing",
    AUTO_TEST_OPTIONS,
    async () => {
      const projectDirectory = seedAutoProject();
      const contextPath = path.join(
        projectDirectory,
        ".ai",
        "backlog",
        "context.md",
      );

      for (const fileName of [".gitattributes", ".editorconfig"]) {
        fileSystem.rmSync(path.join(projectDirectory, fileName), {
          force: true,
        });
      }

      fileSystem.writeFileSync(
        contextPath,
        "# Project\n\n## Commands\n\ntest: `npm test`\n",
      );

      const { tools } = buildAutoTools(projectDirectory, {
        runAudit: buildAuditSequence([[], ["Kit Sync"]]),
        installKit: async (targetDirectory) => {
          LineEndings.writeLineEndings(targetDirectory);
        },
      });

      try {
        const treeBefore = hashTree(projectDirectory);

        const expectedCode = "AUTO_ROLLED_BACK";
        const updateResult = await runAutoUpdate(projectDirectory, tools);
        const actualCode = updateResult.error?.code;
        const treeAfter = hashTree(projectDirectory);

        assert.equal(actualCode, expectedCode);
        assert.deepEqual(treeAfter, treeBefore);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    },
  );

  it(
    "refuses on its own every case the policy only reports, and writes nothing",
    AUTO_TEST_OPTIONS,
    async () => {
      const projectDirectory = seedAutoProject();
      const refusalCases = {
        switchedOff: { env: { SDG_AUTO_UPDATE: "off" } },
        ci: { env: { CI: "true" } },
        taskInProgress: { isTaskInProgress: () => true },
        dirtyTree: { runGit: () => " M AGENTS.md\n" },
        noGit: { runGit: () => null },
        cooling: {
          fetchUrl: buildRegistryAnswer({
            version: packageJson.version,
            ageDays: 2,
          }),
        },
        unlisted: {
          fetchUrl: buildRegistryAnswer({ version: "0.0.1", ageDays: 30 }),
        },
        registryDown: {
          fetchUrl: async () => {
            throw new Error("getaddrinfo ENOTFOUND");
          },
        },
        otherFolder: { cwd: os.tmpdir() },
      };

      try {
        const treeBefore = hashTree(projectDirectory);
        const caseNames = Object.keys(refusalCases);

        const expectedCodes = caseNames.map(() => "AUTO_REFUSED");
        const expectedInstalls = caseNames.map(() => 0);
        const outcomes = [];

        for (const caseName of caseNames) {
          const { tools, calls } = buildAutoTools(
            projectDirectory,
            refusalCases[caseName],
          );

          const answerRegistry = tools.fetchUrl;
          let fetches = 0;
          tools.fetchUrl = async (...fetchArguments) => {
            fetches += 1;
            return answerRegistry(...fetchArguments);
          };

          const updateResult = await runAutoUpdate(projectDirectory, tools);
          outcomes.push({
            caseName,
            code: updateResult.error?.code,
            installs: calls.installs,
            fetches,
          });
        }

        const actualCodes = outcomes.map((outcome) => outcome.code);
        const actualInstalls = outcomes.map((outcome) => outcome.installs);
        const localCases = [
          "switchedOff",
          "taskInProgress",
          "dirtyTree",
          "noGit",
        ];

        const expectedLocalFetches = localCases.map(() => 0);
        const actualLocalFetches = localCases.map(
          (caseName) =>
            outcomes.find((outcome) => outcome.caseName === caseName).fetches,
        );

        const treeAfter = hashTree(projectDirectory);

        assert.deepEqual(actualCodes, expectedCodes);
        assert.deepEqual(actualInstalls, expectedInstalls);
        assert.deepEqual(actualLocalFetches, expectedLocalFetches);
        assert.deepEqual(treeAfter, treeBefore);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    },
  );

  it(
    "refuses when the manifest records an opt-out",
    AUTO_TEST_OPTIONS,
    async () => {
      const projectDirectory = seedAutoProject({ autoUpdate: false });
      const { tools, calls } = buildAutoTools(projectDirectory);

      try {
        const expectedOutcome = { code: "AUTO_REFUSED", installs: 0 };
        const updateResult = await runAutoUpdate(projectDirectory, tools);
        const actualOutcome = {
          code: updateResult.error?.code,
          installs: calls.installs,
        };

        assert.deepEqual(actualOutcome, expectedOutcome);
      } finally {
        fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
      }
    },
  );

  it("refuses a release that crosses a major", async () => {
    const projectDirectory = seedOutdatedProject();
    const { tools, calls } = buildAutoTools(projectDirectory, {
      fetchUrl: buildRegistryAnswer({
        version: packageJson.version,
        ageDays: 30,
      }),
    });

    try {
      const expectedOutcome = { code: "AUTO_REFUSED", installs: 0 };
      const updateResult = await runAutoUpdate(projectDirectory, tools);
      const actualOutcome = {
        code: updateResult.error?.code,
        installs: calls.installs,
      };

      assert.deepEqual(actualOutcome, expectedOutcome);
    } finally {
      fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
    }
  });
});

describe("Updater and the scripts an older kit left behind", () => {
  it("removes the dead prune script and says so, also when the bump was declined", () => {
    const projectDirectory = seedOutdatedProject();
    const packagePath = path.join(projectDirectory, "package.json");
    const manifestPath = path.join(projectDirectory, MANIFEST_FILE);

    try {
      const manifest = JSON.parse(
        fileSystem.readFileSync(manifestPath, "utf8"),
      );

      manifest.selections.bump = false;
      fileSystem.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

      const scripts = {
        build: "node build.mjs",
        prune: "node .ai/kit/tooling/scripts/prune-backlog.mjs --keep 3",
      };

      fileSystem.writeFileSync(packagePath, JSON.stringify({ scripts }));

      const updateRun = runCli(projectDirectory, ["update", "--yes"]);

      const expectedScripts = { build: "node build.mjs" };
      const actualScripts = JSON.parse(
        fileSystem.readFileSync(packagePath, "utf8"),
      ).scripts;

      const expectedNotice = 'Removed the "prune" script from package.json';
      const actualOutput = updateRun.stdout;
      const actualHasNotice = actualOutput.includes(expectedNotice);

      assert.deepEqual(actualScripts, expectedScripts);
      assert.ok(actualHasNotice, actualOutput);
    } finally {
      fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
    }
  });
});

describe("Updater keeps the recorded auto-update answer", () => {
  it("leaves an opt-out in place after update --yes", () => {
    const projectDirectory = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-update-"),
    );

    try {
      runCli(projectDirectory, ["init", "--quick", "--no-auto-update"]);
      const manifestPath = path.join(projectDirectory, MANIFEST_FILE);
      const manifest = JSON.parse(
        fileSystem.readFileSync(manifestPath, "utf8"),
      );

      manifest.sdgAgentVersion = OLDER_VERSION;
      fileSystem.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
      runCli(projectDirectory, ["update", "--yes"]);

      const expectedAutoUpdate = false;
      const manifestAfter = JSON.parse(
        fileSystem.readFileSync(manifestPath, "utf8"),
      );

      const actualAutoUpdate = manifestAfter.selections.autoUpdate;

      assert.equal(actualAutoUpdate, expectedAutoUpdate);
    } finally {
      fileSystem.rmSync(projectDirectory, { recursive: true, force: true });
    }
  });
});
