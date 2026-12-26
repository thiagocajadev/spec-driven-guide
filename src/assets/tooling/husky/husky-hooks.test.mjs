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

// why: `sh -e` is how husky invokes hooks (.husky/_/h). Running them without it
// passes on a shell that carries no errexit, which is how the defect survived.
function runHook(hookPath, options) {
  const { cwd, args = [] } = options;

  const spawnOptions = { cwd, encoding: "utf8" };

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
  it("exits 0 in silence in a project without the kit", () => {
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
});

describe("husky pre-commit, the secret scan", () => {
  it("runs check-secrets only where the kit holds it", () => {
    const hookLines = fileSystem
      .readFileSync(PRE_COMMIT_PATH, "utf8")
      .split("\n");

    const scanLine =
      "  node .ai/kit/tooling/scripts/check-secrets.mjs || exit 1";

    const expectedOrder = [
      "if [ -f .ai/kit/tooling/scripts/check-secrets.mjs ]; then",
      scanLine,
    ];

    const actualOrder = expectedOrder.filter((line) =>
      hookLines.includes(line),
    );

    assert.deepEqual(actualOrder, expectedOrder);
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

  it("lets git finish its own merge and a fixup, and no other subject", async () => {
    const repositoryDir = makeStagedRepository();
    const hooksDir = path.join(repositoryDir, ".git", "sample-hooks");
    const installedHook = path.join(hooksDir, "commit-msg");
    const runGit = (gitArguments) =>
      GitFixture.runFixtureGit(repositoryDir, gitArguments);

    const isAccepted = async (gitArguments) => {
      try {
        await runGit(gitArguments);
        return true;
      } catch {
        return false;
      }
    };

    fileSystem.mkdirSync(hooksDir);
    fileSystem.copyFileSync(COMMIT_MSG_PATH, installedHook);
    fileSystem.chmodSync(installedHook, 0o755);

    try {
      await runGit(["config", "core.hooksPath", hooksDir]);
      await runGit(["commit", "-qm", "feat: greet"]);
      await runGit(["checkout", "-qb", "side"]);
      await runGit(["commit", "--allow-empty", "-qm", "feat: side"]);
      await runGit(["checkout", "-q", "-"]);
      await runGit(["commit", "--allow-empty", "-qm", "feat: main"]);

      const expectedAccepted = {
        fixup: true,
        typedMerge: false,
        renamedMerge: false,
        merge: true,
        fixupOfNothing: false,
      };

      const actualAccepted = {
        fixup: await isAccepted(["commit", "--allow-empty", "--fixup", "HEAD"]),
        typedMerge: await isAccepted([
          "commit",
          "--allow-empty",
          "-m",
          "Merge branch 'side'",
        ]),
        renamedMerge: await isAccepted(["merge", "side", "-m", "stuff"]),
        merge: await isAccepted(["commit", "-m", "Merge branch 'side'"]),
        fixupOfNothing: await isAccepted([
          "commit",
          "--allow-empty",
          "-m",
          "fixup! stuff",
        ]),
      };

      assert.deepEqual(actualAccepted, expectedAccepted);
    } finally {
      cleanup(repositoryDir);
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
