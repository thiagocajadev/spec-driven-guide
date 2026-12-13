import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { CheckDependencies } from "./check-dependencies.mjs";

const SCRIPT_PATH = fileURLToPath(
  new URL("./check-dependencies.mjs", import.meta.url),
);

const NOW = Date.parse("2026-12-13T00:00:00Z");
const OLD_DATE = "2014-03-14T09:09:20.762Z";
const RECENT_DATE = "2026-12-01T00:00:00Z";

// why: the registry is injected, so the suite never reaches the network.
function makeRegistry(answers) {
  const readRegistry = (name) => answers[name] ?? { outcome: "missing" };
  return readRegistry;
}

function judge(after, answers, isStrict = false) {
  const verdict = CheckDependencies.judgeDependencies({
    before: { dependencies: { "left-pad": "^1.3.0" } },
    after,
    readRegistry: makeRegistry(answers),
    now: NOW,
    isStrict,
  });

  return verdict;
}

describe("check-dependencies, the verdict", () => {
  it("refuses a package the registry does not know", () => {
    const verdict = judge(
      { dependencies: { "left-pad": "^1.3.0", "lefft-padd": "^1.0.0" } },
      {},
    );

    const expectedExitCode = 1;
    const actualExitCode = verdict.exitCode;
    const expectedNamed = true;
    const actualNamed = verdict.message.includes(
      "lefft-padd: not on the registry",
    );

    assert.equal(actualExitCode, expectedExitCode);
    assert.equal(actualNamed, expectedNamed);
  });

  it("warns on a package first published less than 30 days ago", () => {
    const verdict = judge(
      { devDependencies: { "fresh-name": "^0.1.0" } },
      { "fresh-name": { outcome: "found", createdAt: RECENT_DATE } },
    );

    const expectedResult = [0, true];
    const actualResult = [
      verdict.exitCode,
      verdict.message.includes("fresh-name: first published 12 day(s) ago"),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("skips an unreachable registry, and fails on it under --strict", () => {
    const after = { dependencies: { "any-name": "^1.0.0" } };
    const answers = { "any-name": { outcome: "unreachable" } };
    const expectedExitCodes = [0, 1];
    const actualExitCodes = [
      judge(after, answers).exitCode,
      judge(after, answers, true).exitCode,
    ];

    assert.deepEqual(actualExitCodes, expectedExitCodes);
  });

  it("warns without refusing when a private registry refuses the question", () => {
    const verdict = judge(
      { dependencies: { "@team/private": "^2.0.0" } },
      { "@team/private": { outcome: "unverifiable", detail: "E403" } },
    );

    const expectedResult = [0, true];
    const actualResult = [
      verdict.exitCode,
      verdict.message.includes("refused the question (E403); not verified"),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("looks up neither a kept dependency nor one moved to another section", () => {
    const lookedUp = [];
    const verdict = CheckDependencies.judgeDependencies({
      before: { dependencies: { "left-pad": "^1.3.0" } },
      after: { devDependencies: { "left-pad": "^1.3.0" } },
      readRegistry: (name) => {
        lookedUp.push(name);

        const answer = { outcome: "found", createdAt: OLD_DATE };
        return answer;
      },
      now: NOW,
      isStrict: false,
    });

    const expectedResult = [[], 0];
    const actualResult = [lookedUp, verdict.exitCode];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("reads an npm alias by its target and leaves a path or git spec alone", () => {
    const specs = [
      { name: "pad", spec: "npm:left-pad@^1.3.0" },
      { name: "local", spec: "file:../local" },
      { name: "forked", spec: "github:someone/forked" },
      { name: "plain", spec: "^1.0.0" },
    ];

    const expectedNames = ["left-pad", null, null, "plain"];
    const actualNames = specs.map(CheckDependencies.readRegistryName);

    assert.deepEqual(actualNames, expectedNames);
  });

  it("refuses a name npm would never accept, before any lookup", () => {
    const verdict = judge(
      { dependencies: { "bad name; rm -rf /": "^1.0.0" } },
      {},
    );

    const expectedResult = [1, true];
    const actualResult = [
      verdict.exitCode,
      verdict.message.includes("not a valid npm package name"),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });
});

describe("check-dependencies, npm's answer", () => {
  it("reads found, missing, refused and unreachable from npm view", () => {
    const outcomes = [
      {
        status: 0,
        stdout: JSON.stringify({ name: "x", "time.created": OLD_DATE }),
      },
      { status: 1, stdout: "", stderr: "npm error code E404" },
      { status: 1, stdout: "", stderr: "npm error code E401" },
      { status: null, stdout: "", stderr: "", error: { code: "ETIMEDOUT" } },
      { status: 0, stdout: "not json" },
    ];

    const expectedOutcomes = [
      "found",
      "missing",
      "unverifiable",
      "unreachable",
      "unreachable",
    ];

    const actualOutcomes = outcomes.map(
      (outcome) => CheckDependencies.classifyNpmAnswer(outcome).outcome,
    );

    assert.deepEqual(actualOutcomes, expectedOutcomes);
  });
});

describe("check-dependencies, in a repository", () => {
  it("says it skipped when package.json is not staged", () => {
    const repositoryDirectory = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-check-dependencies-"),
    );

    try {
      execFileSync("git", ["init", "--quiet"], { cwd: repositoryDirectory });
      const outcome = spawnSync(process.execPath, [SCRIPT_PATH], {
        cwd: repositoryDirectory,
        encoding: "utf8",
      });

      const expectedResult = [0, true];
      const actualResult = [
        outcome.status,
        outcome.stdout.includes("package.json unchanged, skipped"),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });
});

describe("check-dependencies, the review fixes", () => {
  it("refuses a name that starts with a dash, before any lookup", () => {
    const verdict = judge({ dependencies: { "--userconfig": "^1.0.0" } }, {});
    const expectedResult = [1, true];
    const actualResult = [
      verdict.exitCode,
      verdict.message.includes("--userconfig: not a valid npm package name"),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("looks up a kept name whose target changed, and leaves owner/repo alone", () => {
    const lookedUp = [];
    CheckDependencies.judgeDependencies({
      before: { dependencies: { "left-pad": "^1.3.0", tool: "^2.0.0" } },
      after: {
        dependencies: {
          "left-pad": "npm:evil-pad@1.0.0",
          tool: "someone/tool",
          fresh: "someone/fresh",
        },
      },
      readRegistry: (name) => {
        lookedUp.push(name);

        const answer = { outcome: "found", createdAt: OLD_DATE };
        return answer;
      },
      now: NOW,
      isStrict: false,
    });

    const expectedLookedUp = ["evil-pad"];
    const actualLookedUp = lookedUp;

    assert.deepEqual(actualLookedUp, expectedLookedUp);
  });

  it("asks an unreachable registry once, not once per name", () => {
    const asked = [];
    const verdict = CheckDependencies.judgeDependencies({
      before: {},
      after: {
        dependencies: { one: "^1.0.0", two: "^1.0.0", three: "^1.0.0" },
      },
      readRegistry: (name) => {
        asked.push(name);

        const answer = { outcome: "unreachable" };
        return answer;
      },
      now: NOW,
      isStrict: true,
    });

    const expectedResult = [["one"], 1];
    const actualResult = [asked, verdict.exitCode];

    assert.deepEqual(actualResult, expectedResult);
  });
});

describe("check-dependencies, what it cannot read", () => {
  function makeManifestRepository(manifestText) {
    const repositoryDirectory = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-check-dependencies-"),
    );

    const gitOptions = { cwd: repositoryDirectory, stdio: "ignore" };
    execFileSync("git", ["init", "--quiet"], gitOptions);
    fileSystem.writeFileSync(
      path.join(repositoryDirectory, "package.json"),
      manifestText,
    );

    execFileSync("git", ["add", "package.json"], gitOptions);
    return repositoryDirectory;
  }

  function runIn(repositoryDirectory, scriptArguments) {
    const outcome = spawnSync(
      process.execPath,
      [SCRIPT_PATH, ...scriptArguments],
      { cwd: repositoryDirectory, encoding: "utf8" },
    );

    return outcome;
  }

  it("refuses a staged package.json that is not valid JSON", () => {
    const repositoryDirectory = makeManifestRepository('{ "name": ');

    try {
      const expectedStatus = 1;
      const actualStatus = runIn(repositoryDirectory, []).status;

      assert.equal(actualStatus, expectedStatus);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });

  it("skips an unknown or missing --base ref, and fails on it under --strict", () => {
    const repositoryDirectory = makeManifestRepository('{ "name": "t" }');

    try {
      const expectedStatuses = [0, 1, 1];
      const actualStatuses = [
        runIn(repositoryDirectory, ["--base", "no-such-ref"]).status,
        runIn(repositoryDirectory, ["--base", "no-such-ref", "--strict"])
          .status,
        runIn(repositoryDirectory, ["--base", "--strict"]).status,
      ];

      assert.deepEqual(actualStatuses, expectedStatuses);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });
});
