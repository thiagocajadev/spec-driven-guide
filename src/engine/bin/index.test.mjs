import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const CLI_PATH = path.join(import.meta.dirname, "index.mjs");
const PACKAGE_PATH = path.join(import.meta.dirname, "../../../package.json");
const MANIFEST_PATH = path.join(".ai", ".sdg-manifest.json");

let projectRoot;

function callCli(cliArguments, options = {}) {
  const outcome = spawnSync(process.execPath, [CLI_PATH, ...cliArguments], {
    cwd: projectRoot,
    encoding: "utf8",
    ...options,
  });

  return outcome;
}

function listProject() {
  const entries = fileSystem.readdirSync(projectRoot).sort();
  return entries;
}

function pinManifest(version) {
  const manifestPath = path.join(projectRoot, MANIFEST_PATH);
  const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));

  const pinnedManifest = { ...manifest, sdgAgentVersion: version };

  fileSystem.writeFileSync(manifestPath, JSON.stringify(pinnedManifest));
}

describe("the CLI", () => {
  beforeEach(() => {
    projectRoot = fileSystem.mkdtempSync(path.join(os.tmpdir(), "sdg-cli-"));
  });

  afterEach(() => {
    fileSystem.rmSync(projectRoot, { recursive: true, force: true });
  });

  // why: a hook copied before v13 pipes what this command prints to an
  // LLM. With exit 0 it would send "Unknown command" as the prompt and pass.
  it("exits 1 on an unknown command and keeps stdout empty, the removed gate included", () => {
    const outcome = callCli(["gate", "--prompt"]);

    const expectedOutcome = { status: 1, stdout: "", isNamed: true };
    const actualOutcome = {
      status: outcome.status,
      stdout: outcome.stdout,
      isNamed: outcome.stderr.includes('Unknown command: "gate"'),
    };

    assert.deepEqual(actualOutcome, expectedOutcome);
  });

  it("installs with no argument and no question, and writes nothing the second time", () => {
    const firstRun = callCli([]);
    const manifestAfterFirst = fileSystem.readFileSync(
      path.join(projectRoot, MANIFEST_PATH),
      "utf8",
    );

    const secondRun = callCli([]);
    const manifestAfterSecond = fileSystem.readFileSync(
      path.join(projectRoot, MANIFEST_PATH),
      "utf8",
    );

    const expected = { statuses: [0, 0], isToldSo: true, isSame: true };
    const actual = {
      statuses: [firstRun.status, secondRun.status],
      isToldSo: secondRun.stdout.includes("already has the guide"),
      isSame: manifestAfterFirst === manifestAfterSecond,
    };

    assert.deepEqual(actual, expected);
  });

  it("refuses to install with no argument in the home folder, reached by a link too", () => {
    const linkPath = `${projectRoot}-link`;
    fileSystem.symlinkSync(projectRoot, linkPath, "junction");
    const homeVariables = { HOME: linkPath, USERPROFILE: linkPath };
    const outcome = callCli([], { env: { ...process.env, ...homeVariables } });

    const expected = { status: 1, entries: [] };
    const actual = { status: outcome.status, entries: listProject() };
    fileSystem.unlinkSync(linkPath);

    assert.deepEqual(actual, expected);
  });

  it("refuses a flavor that does not exist, writes nothing and exits 1", () => {
    const attempts = [
      ["init", "--quick", "--flavor", "bogus"],
      ["init", "--flavor", "bogus"],
      ["init", "--flavor"],
    ];

    const expected = attempts.map(() => ({ status: 1, entries: [] }));
    const actual = attempts.map((attempt) => {
      const outcome = callCli(attempt);
      const refusal = { status: outcome.status, entries: listProject() };
      return refusal;
    });

    assert.deepEqual(actual, expected);
  });

  it("exits 1 when restore, update or review has no install to read", () => {
    const commands = ["restore", "update", "review"];

    const expected = commands.map(() => 1);
    const actual = commands.map((command) => callCli([command]).status);

    assert.deepEqual(actual, expected);
  });

  it("leaves a manifest that does not parse alone, and says how to bring it back", () => {
    callCli(["init", "--flavor", "mvc"]);
    const manifestPath = path.join(projectRoot, MANIFEST_PATH);
    fileSystem.writeFileSync(manifestPath, "{broken");
    const commands = [[], ["init"], ["update"], ["restore"]];

    const expected = commands.map(() => ({ status: 1, isGuided: true }));
    const actual = commands.map((command) => {
      const { status, stdout, stderr } = callCli(command);
      const refusal = {
        status,
        isGuided: `${stdout}${stderr}`.includes("git checkout --"),
      };

      return refusal;
    });

    const expectedManifest = "{broken";
    const actualManifest = fileSystem.readFileSync(manifestPath, "utf8");

    assert.deepEqual(actual, expected);
    assert.equal(actualManifest, expectedManifest);
  });

  it("names the file the system would not write, with no stack", () => {
    fileSystem.mkdirSync(path.join(projectRoot, ".ai"));
    fileSystem.writeFileSync(path.join(projectRoot, ".ai", "backlog"), "");
    const { status, stderr } = callCli([]);

    const expected = { status: 1, isNamed: true, hasStack: false };
    const actual = {
      status,
      isNamed: stderr.includes(".ai"),
      hasStack: stderr.includes("at writeInstall"),
    };

    assert.deepEqual(actual, expected);
  });

  it("says which option it ignored", () => {
    const { status, stderr } = callCli(["init", "--flaver", "mvc"]);

    const expected = { status: 0, isNamed: true };
    const actual = { status, isNamed: stderr.includes("--flaver") };

    assert.deepEqual(actual, expected);
  });

  it("exits 1 when restore runs from another release", () => {
    callCli(["init"]);
    pinManifest("0.0.1");

    const expected = 1;
    const actual = callCli(["restore"]).status;

    assert.equal(actual, expected);
  });

  it("shows the update plan on review, across a major too, and writes nothing", () => {
    callCli(["init"]);
    pinManifest("13.0.0");
    const manifestPath = path.join(projectRoot, MANIFEST_PATH);
    const manifestBefore = fileSystem.readFileSync(manifestPath, "utf8");
    const outcome = callCli(["review"], { input: "\n" });

    const expected = { status: 0, isMajorNamed: true, manifestBefore };
    const actual = {
      status: outcome.status,
      isMajorNamed: outcome.stdout.includes("Major version v14"),
      manifestBefore: fileSystem.readFileSync(manifestPath, "utf8"),
    };

    assert.deepEqual(actual, expected);
  });

  it("needs no package to run", () => {
    const manifest = JSON.parse(fileSystem.readFileSync(PACKAGE_PATH, "utf8"));

    const expected = undefined;
    const actual = manifest.dependencies;

    assert.equal(actual, expected);
  });
});
