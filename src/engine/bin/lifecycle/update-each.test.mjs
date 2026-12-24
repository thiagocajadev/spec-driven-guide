import { afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fileSystem from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";
import { EachUpdater } from "./update-each.mjs";

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

const CLI_ENTRY = path.join(import.meta.dirname, "..", "index.mjs");
const MANIFEST_PATH = path.join(".ai", ".sdg-manifest.json");
const SESSION_PATH = path.join(".ai", "backlog", "session.md");
const OPEN_TASK_SESSION =
  "## Active\n\n- [IN_PROGRESS] phase: CODE. 1. the form\n";

const TARGET_MAJOR = Number(packageJson.version.split(".")[0]);
const OLDER_VERSION = `${TARGET_MAJOR - 1}.0.0`;
const NEWER_VERSION = `${TARGET_MAJOR + 1}.0.0`;

function seedProject(parentDirectory, name, files) {
  const projectDirectory = path.join(parentDirectory, name);

  for (const [relativePath, content] of Object.entries(files)) {
    const filePath = path.join(projectDirectory, relativePath);
    fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
    fileSystem.writeFileSync(filePath, content);
  }

  callGit(projectDirectory, ["init", "--quiet"]);
  commitAll(projectDirectory);
  return projectDirectory;
}

function commitAll(projectDirectory) {
  const identity = ["-c", "user.name=Demo", "-c", "user.email=demo@invalid"];
  callGit(projectDirectory, ["add", "--all"]);
  callGit(projectDirectory, [...identity, "commit", "--quiet", "-m", "demo"]);
}

function callGit(projectDirectory, gitArguments) {
  spawnSync("git", gitArguments, { cwd: projectDirectory });
}

function writeManifest(version) {
  const files = {
    [MANIFEST_PATH]: JSON.stringify({ sdgAgentVersion: version }),
  };

  return files;
}

/**
 * why: one project of each kind the plan tells apart, in the order the plan
 * lists them, and a folder with no guide, which it leaves out.
 */
function seedParent() {
  const parentDirectory = TemporaryDirectory.make("sdg-update-each-");

  seedProject(parentDirectory, "a-old", {
    ...writeManifest(OLDER_VERSION),
    ".ai/kit/skills/by-hand.md": "# By hand\n",
  });

  seedProject(parentDirectory, "b-current", writeManifest(packageJson.version));

  seedProject(parentDirectory, "c-newer", writeManifest(NEWER_VERSION));
  seedProject(parentDirectory, "d-broken", { [MANIFEST_PATH]: "{ broken" });
  seedProject(parentDirectory, "e-task", {
    ...writeManifest(OLDER_VERSION),
    [SESSION_PATH]: OPEN_TASK_SESSION,
  });

  const dirtyProject = seedProject(
    parentDirectory,
    "f-dirty",
    writeManifest(OLDER_VERSION),
  );

  fileSystem.appendFileSync(path.join(dirtyProject, MANIFEST_PATH), "\n");
  // why: a task open above the projects is the business of none of them.
  fileSystem.mkdirSync(path.join(parentDirectory, ".ai", "backlog"), {
    recursive: true,
  });

  fileSystem.writeFileSync(
    path.join(parentDirectory, SESSION_PATH),
    OPEN_TASK_SESSION,
  );

  seedProject(parentDirectory, "g-no-guide", { "README.md": "# Demo\n" });

  return parentDirectory;
}

function updateQuietly(parentDirectory, options) {
  const printedLines = [];
  mock.method(console, "log", (line) => printedLines.push(line));

  const outcome = EachUpdater.updateEach(parentDirectory, options);
  mock.restoreAll();

  const update = { outcome, text: printedLines.join("\n") };
  return update;
}

describe("EachUpdater.updateEach()", () => {
  afterEach(() => {
    process.exitCode = undefined;
  });

  it("plans every project with the guide, says why it skips one, and touches none", () => {
    const touchedProjects = [];
    const parentDirectory = seedParent();

    const { outcome, text } = updateQuietly(parentDirectory, {
      applyProject: (directory) => touchedProjects.push(directory),
    });

    const expected = {
      statuses: [
        ["a-old", "ready"],
        ["b-current", "current"],
        ["c-newer", "skipped"],
        ["d-broken", "skipped"],
        ["e-task", "skipped"],
        ["f-dirty", "skipped"],
      ],
      reasons: [
        "never moves back",
        "does not name a release",
        "a task is in progress",
        "uncommitted changes in .ai/.sdg-manifest.json",
      ],
      touchedProjects: [],
      isGuideNamed: true,
      isRemovalNamed: true,
      isCommandGiven: true,
    };

    const actual = {
      statuses: outcome.value.projects.map(({ name, status }) => [
        name,
        status,
      ]),
      reasons: expected.reasons.filter((reason) => text.includes(reason)),
      touchedProjects,
      isGuideNamed: text.includes(`MIGRATION-v${TARGET_MAJOR}.md`),
      isRemovalNamed: text.includes("removes .ai/kit/skills/by-hand.md"),
      isCommandGiven: text.includes(`update --each "${parentDirectory}" --yes`),
    };

    assert.deepEqual(actual, expected);
  });

  it("goes on after a project that fails, and exits with an error", () => {
    const parentDirectory = TemporaryDirectory.make("sdg-update-each-");
    seedProject(parentDirectory, "one", writeManifest(OLDER_VERSION));
    seedProject(parentDirectory, "two", writeManifest(OLDER_VERSION));

    const { outcome, text } = updateQuietly(parentDirectory, {
      isApproved: true,
      applyProject: (directory) => ({
        isUpdated: directory.endsWith("two"),
        output: "  ❌ Passed before the update and fails now: Kit Sync.\nnoise",
      }),
    });

    const expected = {
      code: "EACH_INCOMPLETE",
      exit: 1,
      phrases: ["❌ one", "✅ two", "fails now: Kit Sync", "1 updated, 1 with"],
      hasNoise: false,
    };

    const actual = {
      code: outcome.error?.code,
      exit: process.exitCode,
      phrases: expected.phrases.filter((phrase) => text.includes(phrase)),
      hasNoise: text.includes("noise"),
    };

    assert.deepEqual(actual, expected);
  });

  it("shows the last lines of an update that stopped halfway", () => {
    const parentDirectory = TemporaryDirectory.make("sdg-update-each-");
    seedProject(parentDirectory, "one", writeManifest(OLDER_VERSION));

    const { text } = updateQuietly(parentDirectory, {
      isApproved: true,
      applyProject: () => ({ isUpdated: false, output: "EPERM: no access\n" }),
    });

    const expectedPhrases = ["EPERM: no access", "npx spec-driven-guide audit"];
    const actualPhrases = expectedPhrases.filter((phrase) =>
      text.includes(phrase),
    );

    assert.deepEqual(actualPhrases, expectedPhrases);
  });

  it("refuses a folder that does not exist, one with no project, and a missing name", () => {
    const emptyFolder = TemporaryDirectory.make("sdg-update-each-");
    const folders = [emptyFolder, path.join(emptyFolder, "absent"), ""];

    const expectedCodes = folders.map(() => "EACH_REFUSED");
    const actualCodes = folders.map(
      (folder) =>
        updateQuietly(folder, { isApproved: true }).outcome.error?.code,
    );

    assert.deepEqual(actualCodes, expectedCodes);
  });

  it("updates a real project from the command line, and commits nothing", () => {
    const parentDirectory = TemporaryDirectory.make("sdg-update-each-");

    const projectDirectory = seedProject(parentDirectory, "demo", {
      "README.md": "# Demo\n",
    });

    callCli(projectDirectory, ["init"]);
    const manifestPath = path.join(projectDirectory, MANIFEST_PATH);
    const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));

    fileSystem.writeFileSync(
      manifestPath,
      JSON.stringify({ ...manifest, sdgAgentVersion: OLDER_VERSION }),
    );

    commitAll(projectDirectory);
    const headBefore = readHead(projectDirectory);
    const eachArguments = ["update", "--each", ".", "--yes"];
    callCli(parentDirectory, [...eachArguments, "--auto"]);
    const versionAfterAuto = readVersion(manifestPath);
    const { status, stdout } = callCli(parentDirectory, eachArguments);

    const expected = {
      status: 0,
      versionAfterAuto: OLDER_VERSION,
      version: packageJson.version,
      head: headBefore,
      isReported: true,
    };

    const actual = {
      status,
      versionAfterAuto,
      version: readVersion(manifestPath),
      head: readHead(projectDirectory),
      isReported: stdout.includes("1 updated, 0 with a problem"),
    };

    assert.deepEqual(actual, expected);
  });
});

function callCli(directory, cliArguments) {
  const cliRun = spawnSync(process.execPath, [CLI_ENTRY, ...cliArguments], {
    cwd: directory,
    encoding: "utf8",
  });

  return cliRun;
}

function readVersion(manifestPath) {
  const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));
  return manifest.sdgAgentVersion;
}

function readHead(projectDirectory) {
  const { stdout } = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: projectDirectory,
    encoding: "utf8",
  });

  return stdout;
}
