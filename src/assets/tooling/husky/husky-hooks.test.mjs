import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { GitFixture } from "../../../../tests/support/git-fixture.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PRE_COMMIT_PATH = path.join(__dirname, "pre-commit");
const COMMIT_MSG_PATH = path.join(__dirname, "commit-msg");
const ABSENT_LLM_COMMAND = "sdg-absent-llm-command";
const SHIM_LLM_COMMAND = "sdg-shim-llm";

/**
 * why: every hook run here starts from the same staged file, so the
 * repository is built once and each test copies it.
 */
const STAGED_TEMPLATE = await makeStagedTemplate();

after(() => {
  cleanup(STAGED_TEMPLATE);
});

async function makeStagedTemplate() {
  const templateDir = await GitFixture.makeTemplate();
  const sourceLines = ["export function greet() {", '  return "hello";', "}"];
  GitFixture.writeFixtureFiles(templateDir, {
    "greet.mjs": sourceLines.join("\n"),
  });

  await GitFixture.runFixtureGit(templateDir, ["add", "greet.mjs"]);

  const stagedTemplate = templateDir;
  return stagedTemplate;
}

function makeStagedRepository() {
  const repositoryDir = GitFixture.copyTemplate(STAGED_TEMPLATE);
  return repositoryDir;
}

function makeTempDir() {
  const directoryPrefix = path.join(os.tmpdir(), "sdg-husky-test-");
  const tempDir = fileSystem.mkdtempSync(directoryPrefix);
  return tempDir;
}

// why: a shim keeps the hook off the network and off the developer's toolchain.
// The contract under test is errexit resilience, not prompt construction, which
// gate-bundle.test.mjs already covers.
function makeCommandShim(targetDir, commandName, bodyLines) {
  const binDir = path.join(targetDir, "shim-bin");
  fileSystem.mkdirSync(binDir, { recursive: true });

  const shimLines = ["#!/usr/bin/env sh", ...bodyLines, ""];
  const shimBody = shimLines.join("\n");
  const shimPath = path.join(binDir, commandName);
  fileSystem.writeFileSync(shimPath, shimBody, { mode: 0o755 });
  return binDir;
}

function makeShimmedPath(binDir) {
  const shimmedPath = `${binDir}${path.delimiter}${process.env.PATH}`;
  return shimmedPath;
}

// why: `sh -e` is how husky invokes hooks (.husky/_/h). Running them without it
// passes on a shell that carries no errexit, which is how the defect survived.
function runHook(hookPath, options) {
  const { cwd, environment = {}, args = [] } = options;

  const hookEnvironment = { ...process.env, SDG_GATE_LLM: "", ...environment };
  const spawnOptions = { cwd, encoding: "utf8", env: hookEnvironment };
  const outcome = spawnSync("sh", ["-e", hookPath, ...args], spawnOptions);
  return outcome;
}

function writeCommitMessage(targetDir, firstLine) {
  const messageBody = `${firstLine}\n`;
  const messagePath = path.join(targetDir, "COMMIT_EDITMSG");
  fileSystem.writeFileSync(messagePath, messageBody);
  return messagePath;
}

function cleanup(targetDir) {
  fileSystem.rmSync(targetDir, { recursive: true, force: true });
}

describe("husky pre-commit", () => {
  it("exits 0 and review nothing when SDG_GATE_LLM is empty", () => {
    const repositoryDir = makeStagedRepository();

    try {
      const hookOptions = { cwd: repositoryDir };

      const expectedExitCode = 0;
      const expectedStderr = "";
      const outcome = runHook(PRE_COMMIT_PATH, hookOptions);
      const actualExitCode = outcome.status;
      const actualStderr = outcome.stderr;

      assert.equal(actualExitCode, expectedExitCode);
      assert.equal(actualStderr, expectedStderr);
    } finally {
      cleanup(repositoryDir);
    }
  });

  it("warns and exit 0 when the prompt stage fails", () => {
    const repositoryDir = makeStagedRepository();

    try {
      const failingNpxLines = ["exit 1"];
      const binDir = makeCommandShim(repositoryDir, "npx", failingNpxLines);
      const shimmedPath = makeShimmedPath(binDir);
      const environment = {
        PATH: shimmedPath,
        SDG_GATE_LLM: ABSENT_LLM_COMMAND,
      };

      const hookOptions = { cwd: repositoryDir, environment };

      const expectedExitCode = 0;
      const expectedWarning = "could not build the review prompt";
      const outcome = runHook(PRE_COMMIT_PATH, hookOptions);
      const actualExitCode = outcome.status;
      const actualHasWarning = outcome.stderr.includes(expectedWarning);

      assert.equal(actualExitCode, expectedExitCode);
      assert.ok(actualHasWarning);
    } finally {
      cleanup(repositoryDir);
    }
  });

  it("warns and exit 0 when the review command is absent", () => {
    const repositoryDir = makeStagedRepository();

    try {
      const promptNpxLines = ["printf '%s' 'review the staged diff'"];
      const binDir = makeCommandShim(repositoryDir, "npx", promptNpxLines);
      const shimmedPath = makeShimmedPath(binDir);
      const environment = {
        PATH: shimmedPath,
        SDG_GATE_LLM: ABSENT_LLM_COMMAND,
      };

      const hookOptions = { cwd: repositoryDir, environment };

      const expectedExitCode = 0;
      const expectedWarning = "LLM unavailable";
      const outcome = runHook(PRE_COMMIT_PATH, hookOptions);
      const actualExitCode = outcome.status;
      const actualHasWarning = outcome.stderr.includes(expectedWarning);

      assert.equal(actualExitCode, expectedExitCode);
      assert.ok(actualHasWarning);
    } finally {
      cleanup(repositoryDir);
    }
  });

  it("exits 1 when the verdict stage blocks the commit", () => {
    const repositoryDir = makeStagedRepository();

    try {
      const blockingNpxLines = [
        'case "$*" in',
        "  *--check*) exit 1 ;;",
        "esac",
        "printf '%s' 'review the staged diff'",
      ];

      const reviewLines = ["printf '%s' '{\"verdict\":\"BLOCK\"}'"];
      const binDir = makeCommandShim(repositoryDir, "npx", blockingNpxLines);
      makeCommandShim(repositoryDir, SHIM_LLM_COMMAND, reviewLines);
      const shimmedPath = makeShimmedPath(binDir);
      const environment = {
        PATH: shimmedPath,
        SDG_GATE_LLM: SHIM_LLM_COMMAND,
      };

      const hookOptions = { cwd: repositoryDir, environment };

      const expectedExitCode = 1;
      const outcome = runHook(PRE_COMMIT_PATH, hookOptions);
      const actualExitCode = outcome.status;

      assert.equal(actualExitCode, expectedExitCode);
    } finally {
      cleanup(repositoryDir);
    }
  });
});

describe("husky pre-commit, the secret scan", () => {
  it("runs check-secrets before the opt-in review, only where the kit holds it", () => {
    const hookLines = fileSystem
      .readFileSync(PRE_COMMIT_PATH, "utf8")
      .split("\n");

    const scanLine =
      "  node .ai/kit/tooling/scripts/check-secrets.mjs || exit 1";

    const reviewLine = 'if [ -z "$SDG_GATE_LLM" ]; then';
    const expectedOrder = [
      "if [ -f .ai/kit/tooling/scripts/check-secrets.mjs ]; then",
      scanLine,
    ];

    const actualOrder = expectedOrder.filter((line) =>
      hookLines.includes(line),
    );

    const actualScanBeforeReview =
      hookLines.indexOf(scanLine) < hookLines.indexOf(reviewLine);

    const expectedScanBeforeReview = true;

    assert.deepEqual(actualOrder, expectedOrder);
    assert.equal(actualScanBeforeReview, expectedScanBeforeReview);
  });
});

describe("husky pre-commit, the dependency check", () => {
  it("runs check-dependencies after the secret scan, only where the kit holds it", () => {
    const hookLines = fileSystem
      .readFileSync(PRE_COMMIT_PATH, "utf8")
      .split("\n");

    const secretLine =
      "  node .ai/kit/tooling/scripts/check-secrets.mjs || exit 1";

    const dependencyLine =
      "  node .ai/kit/tooling/scripts/check-dependencies.mjs || exit 1";

    const expectedOrder = [
      "if [ -f .ai/kit/tooling/scripts/check-dependencies.mjs ]; then",
      dependencyLine,
    ];

    const actualOrder = expectedOrder.filter((line) =>
      hookLines.includes(line),
    );

    const actualAfterSecrets =
      hookLines.indexOf(secretLine) < hookLines.indexOf(dependencyLine);

    const expectedAfterSecrets = true;

    assert.deepEqual(actualOrder, expectedOrder);
    assert.equal(actualAfterSecrets, expectedAfterSecrets);
  });
});

describe("husky commit-msg", () => {
  it("exits 0 on a conventional prefix", () => {
    const targetDir = makeTempDir();

    try {
      const messagePath = writeCommitMessage(targetDir, "fix: husky errexit");
      const hookOptions = { cwd: targetDir, args: [messagePath] };

      const expectedExitCode = 0;
      const outcome = runHook(COMMIT_MSG_PATH, hookOptions);
      const actualExitCode = outcome.status;

      assert.equal(actualExitCode, expectedExitCode);
    } finally {
      cleanup(targetDir);
    }
  });

  it("exits 0 on a breaking-change marker after the type", () => {
    const targetDir = makeTempDir();

    try {
      const messagePath = writeCommitMessage(targetDir, "feat!: drop node 22");
      const hookOptions = { cwd: targetDir, args: [messagePath] };

      const expectedExitCode = 0;
      const outcome = runHook(COMMIT_MSG_PATH, hookOptions);
      const actualExitCode = outcome.status;

      assert.equal(actualExitCode, expectedExitCode);
    } finally {
      cleanup(targetDir);
    }
  });

  it("exits 0 on a breaking-change marker after the scope", () => {
    const targetDir = makeTempDir();

    try {
      const breakingLine = "feat(engine)!: drop node 22";
      const messagePath = writeCommitMessage(targetDir, breakingLine);
      const hookOptions = { cwd: targetDir, args: [messagePath] };

      const expectedExitCode = 0;
      const outcome = runHook(COMMIT_MSG_PATH, hookOptions);
      const actualExitCode = outcome.status;

      assert.equal(actualExitCode, expectedExitCode);
    } finally {
      cleanup(targetDir);
    }
  });

  it("exits 1 on a message with no conventional prefix", () => {
    const targetDir = makeTempDir();

    try {
      const messagePath = writeCommitMessage(targetDir, "husky errexit");
      const hookOptions = { cwd: targetDir, args: [messagePath] };

      const expectedExitCode = 1;
      const outcome = runHook(COMMIT_MSG_PATH, hookOptions);
      const actualExitCode = outcome.status;

      assert.equal(actualExitCode, expectedExitCode);
    } finally {
      cleanup(targetDir);
    }
  });

  it("names the unreadable message file instead of aborting in silence", () => {
    const targetDir = makeTempDir();

    try {
      const absentPath = path.join(targetDir, "COMMIT_EDITMSG");
      const hookOptions = { cwd: targetDir, args: [absentPath] };

      const expectedExitCode = 1;
      const expectedReport = "Commit message file not readable";
      const outcome = runHook(COMMIT_MSG_PATH, hookOptions);
      const actualExitCode = outcome.status;
      const actualHasReport = outcome.stdout.includes(expectedReport);

      assert.equal(actualExitCode, expectedExitCode);
      assert.ok(actualHasReport);
    } finally {
      cleanup(targetDir);
    }
  });

  it("does not source the husky shim that v10 stopped shipping", () => {
    const hookSource = fileSystem.readFileSync(COMMIT_MSG_PATH, "utf8");
    const sourceLines = hookSource.split("\n");

    const expectedSourcingLines = [];
    const actualSourcingLines = sourceLines.filter((line) => {
      const isSourcingShim = line.startsWith(".") && line.includes("husky.sh");
      return isSourcingShim;
    });

    assert.deepEqual(actualSourcingLines, expectedSourcingLines);
  });

  it("checks the message's citations before the scope stamp, only where the kit holds it", () => {
    const hookLines = fileSystem
      .readFileSync(COMMIT_MSG_PATH, "utf8")
      .split("\n");

    const citationLine =
      '  node .ai/kit/tooling/scripts/check-citations.mjs --message "$1" || exit 1';

    const citationIndex = hookLines.indexOf(citationLine);
    const scopeIndex = hookLines.indexOf(
      '  node .ai/kit/tooling/scripts/check-scope.mjs --message "$1" || exit 1',
    );

    const expectedOrder = {
      guard: "if [ -f .ai/kit/tooling/scripts/check-citations.mjs ]; then",
      isBeforeScope: true,
    };

    const actualOrder = {
      guard: hookLines[citationIndex - 1],
      isBeforeScope: citationIndex !== -1 && citationIndex < scopeIndex,
    };

    assert.deepEqual(actualOrder, expectedOrder);
  });

  it("stamps a run's commit with check-scope only where the kit holds it", () => {
    const hookSource = fileSystem.readFileSync(COMMIT_MSG_PATH, "utf8");

    const expectedLines = [
      "if [ -f .ai/kit/tooling/scripts/check-scope.mjs ]; then",
      '  node .ai/kit/tooling/scripts/check-scope.mjs --message "$1" || exit 1',
    ];

    const actualLines = expectedLines.filter((line) =>
      hookSource.split("\n").includes(line),
    );

    assert.deepEqual(actualLines, expectedLines);
  });
});
