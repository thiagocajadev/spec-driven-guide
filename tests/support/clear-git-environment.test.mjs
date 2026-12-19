import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";

import { ClearGitEnvironment } from "./clear-git-environment.mjs";
import { GitFixture } from "./git-fixture.mjs";
import { RunProcess } from "./run-process.mjs";
import { TemporaryDirectory } from "./temporary-directory.mjs";

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, "..", "..");
const MODULE_PATH = "./tests/support/clear-git-environment.mjs";
const TEST_SCRIPTS = ["test", "test:watch", "ssot"];
const NODE_FLAGS = /^node ((?:--\S+ (?:\.\/\S+ )?)+)/;

// why: what the suite's own fixtures do, a repository made with the inherited
// environment, so it writes wherever GIT_DIR points.
const PROBE_TEST = `
import { it } from "node:test";
import { execFileSync } from "node:child_process";

it("builds a repository of its own", () => {
  const options = { cwd: import.meta.dirname, stdio: "ignore" };
  const unsigned = ["-c", "commit.gpgsign=false"];

  execFileSync("git", ["init", "--quiet"], options);
  execFileSync("git", ["config", "user.email", "probe@example.invalid"], options);
  execFileSync("git", ["config", "user.name", "Probe"], options);
  execFileSync("git", [...unsigned, "commit", "--allow-empty", "-m", "x"], options);
  execFileSync("git", ["tag", "v1.0.0"], options);
});
`;

describe("the environment the test scripts give git", () => {
  it("leaves the repository GIT_DIR names as it was", async () => {
    const pushedRepository = await GitFixture.makeTemplate({
      files: { "README.md": "pushed\n" },
    });

    const probeDirectory = TemporaryDirectory.make("sdg-git-probe-");
    const probePath = path.join(probeDirectory, "probe.test.mjs");
    fileSystem.writeFileSync(probePath, PROBE_TEST);

    const expectedStatus = 0;
    const expectedState = await readRepositoryState(pushedRepository);
    const probe = await runProbe(probePath, pushedRepository);
    const actualState = await readRepositoryState(pushedRepository);
    const actualStatus = probe.status;
    const hasOwnRepository = fileSystem.existsSync(
      path.join(probeDirectory, ".git"),
    );

    assert.deepEqual(actualState, expectedState);
    assert.equal(actualStatus, expectedStatus);
    assert.ok(hasOwnRepository, "the probe made no repository of its own");
  });

  it("covers every variable git ties to one repository", async () => {
    const printed = await RunProcess.runChecked("git", [
      "rev-parse",
      "--local-env-vars",
    ]);

    const gitVariables = printed.stdout.trim().split(/\r?\n/);

    const expectedMissing = [];
    const actualMissing = gitVariables.filter(
      (name) => !ClearGitEnvironment.REPOSITORY_VARIABLES.includes(name),
    );

    assert.deepEqual(
      actualMissing,
      expectedMissing,
      `add to ${MODULE_PATH}: ${actualMissing.join(", ")}`,
    );
  });

  for (const scriptName of TEST_SCRIPTS) {
    it(`is cleared by the ${scriptName} script`, () => {
      const nodeFlags = readNodeFlags(scriptName);

      const expectedFlags = ["--import", MODULE_PATH];
      const actualFlags = nodeFlags.slice(0, 2);

      assert.deepEqual(actualFlags, expectedFlags);
    });
  }
});

async function readRepositoryState(directory) {
  const references = await GitFixture.runFixtureGit(directory, [
    "for-each-ref",
  ]);

  const configPath = path.join(directory, ".git", "config");
  const config = fileSystem.readFileSync(configPath, "utf8");
  return { config, references: references.stdout };
}

/**
 * why: node skips the files of a `--test` run started inside another one, which
 * it tells by NODE_TEST_CONTEXT, so the probe would pass without running.
 */
async function runProbe(probePath, pushedRepository) {
  const environment = {
    ...process.env,
    GIT_DIR: path.join(pushedRepository, ".git"),
  };

  delete environment.NODE_TEST_CONTEXT;

  const probeArguments = [...readNodeFlags("test"), probePath];
  const outcome = await RunProcess.runProcess(
    process.execPath,
    probeArguments,
    { cwd: REPOSITORY_ROOT, env: environment },
  );

  return outcome;
}

function readNodeFlags(scriptName) {
  const manifestPath = path.join(REPOSITORY_ROOT, "package.json");
  const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));

  const [, flags] = manifest.scripts[scriptName].match(NODE_FLAGS);
  return flags.trim().split(" ");
}
