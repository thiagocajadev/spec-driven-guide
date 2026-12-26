import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { CheckSecrets } from "./check-secrets.mjs";

const SCRIPT_PATH = fileURLToPath(
  new URL("./check-secrets.mjs", import.meta.url),
);

const COMMIT_HOOKS_RECIPE = fileURLToPath(
  new URL("../recipes/commit-hooks.md", import.meta.url),
);

// why: built by concatenation, so no literal credential shape sits in this
// repository for a scanner, this one included, to find.
const FAKE_GITHUB_TOKEN = "gh" + "p_" + "A1b2C3d4E5".repeat(4);
const FAKE_AWS_KEY = "AK" + "IA" + "ABCDEFGHIJKLMNOP";
const FAKE_ANTHROPIC_KEY = "sk-" + "ant-" + "api03-" + "x".repeat(30);
const PRIVATE_KEY_HEADER = "-----BEGIN " + "RSA PRIVATE KEY-----";
// why: a bare pragma in this file would be refused when it is committed.
const ALLOW_PRAGMA = "secret-scan: " + "allow";

function makeDiff(file, startLine, addedLines, removedLines = []) {
  const diffText = [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    `@@ -1,${removedLines.length} +${startLine},${addedLines.length} @@`,
    ...removedLines.map((line) => `-${line}`),
    ...addedLines.map((line) => `+${line}`),
    "",
  ].join("\n");

  return diffText;
}

function makeRepository() {
  const repositoryDirectory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-check-secrets-"),
  );

  execFileSync("git", ["init", "--quiet"], { cwd: repositoryDirectory });
  return repositoryDirectory;
}

function stageFile(repositoryDirectory, fileName, content) {
  fileSystem.writeFileSync(path.join(repositoryDirectory, fileName), content);
  execFileSync("git", ["add", fileName], { cwd: repositoryDirectory });
}

function runScript(repositoryDirectory) {
  const outcome = spawnSync(process.execPath, [SCRIPT_PATH], {
    cwd: repositoryDirectory,
    encoding: "utf8",
  });

  return outcome;
}

describe("check-secrets, the verdict", () => {
  it("refuses a staged GitHub token and names its file, line and kind", () => {
    const diffText = makeDiff("config.mjs", 12, [
      "const ok = 1;",
      `const token = "${FAKE_GITHUB_TOKEN}";`,
    ]);

    const verdict = CheckSecrets.judgeDiff(diffText);
    const expectedExitCode = 1;
    const actualNamesLine = verdict.message.includes(
      "config.mjs:13  GitHub token",
    );

    const expectedNamesLine = true;

    const actualExitCode = verdict.exitCode;

    assert.equal(actualExitCode, expectedExitCode);
    assert.equal(actualNamesLine, expectedNamesLine);
  });

  it("never prints the token it found", () => {
    const diffText = makeDiff("deploy.yml", 1, [`key: ${FAKE_AWS_KEY}`]);
    const verdict = CheckSecrets.judgeDiff(diffText);
    const actualHasToken = verdict.message.includes(FAKE_AWS_KEY);
    const expectedHasToken = false;

    assert.equal(actualHasToken, expectedHasToken);
  });

  it("names each kind it knows, Anthropic before OpenAI", () => {
    const samples = [
      [PRIVATE_KEY_HEADER, "private key"],
      [FAKE_AWS_KEY, "AWS access key id"],
      [FAKE_ANTHROPIC_KEY, "Anthropic API key"],
      ["sk-" + "proj-" + "y".repeat(30), "OpenAI API key"],
      ["npm" + "_" + "z".repeat(36), "npm token"],
      ["AI" + "za" + "q".repeat(35), "Google API key"],
      ["sk" + "_live_" + "w".repeat(24), "Stripe live key"],
      ["xo" + "xb-" + "1234567890-abc", "Slack token"],
    ];

    const expectedKinds = samples.map(([, kind]) => kind);
    const actualKinds = samples.map(
      ([text]) =>
        CheckSecrets.findLineSecrets({ file: "a", line: 1, text })[0]?.kind,
    );

    assert.deepEqual(actualKinds, expectedKinds);
  });

  it("passes a line that allows the shape with a reason, and refuses one without", () => {
    const reasonedText = `"${FAKE_GITHUB_TOKEN}" // secret-scan: allow fixture of the parser test`;
    const bareText = `"${FAKE_GITHUB_TOKEN}" // ${ALLOW_PRAGMA}`;
    const expectedCounts = [0, 1];
    const actualCounts = [reasonedText, bareText].map(
      (text) =>
        CheckSecrets.findLineSecrets({ file: "a", line: 1, text }).length,
    );

    assert.deepEqual(actualCounts, expectedCounts);
  });

  it("reads only added lines, so a removed token is no finding", () => {
    const diffText = makeDiff(
      "config.mjs",
      1,
      ["const token = process.env.TOKEN;"],
      [`const token = "${FAKE_GITHUB_TOKEN}";`],
    );

    const verdict = CheckSecrets.judgeDiff(diffText);
    const expectedExitCode = 0;
    const actualExitCode = verdict.exitCode;

    assert.equal(actualExitCode, expectedExitCode);
  });

  it("refuses a bare allow on any line, and reads a comment closer or punctuation as no reason", () => {
    const texts = [
      `const a = 1; // ${ALLOW_PRAGMA}`,
      `<!-- ${ALLOW_PRAGMA} -->`,
      `# ${ALLOW_PRAGMA} ...`,
    ];

    const expectedKinds = [
      "secret-scan allow without a reason",
      "secret-scan allow without a reason",
      "secret-scan allow without a reason",
    ];

    const actualKinds = texts.map(
      (text) =>
        CheckSecrets.findLineSecrets({ file: "a", line: 1, text })[0]?.kind,
    );

    assert.deepEqual(actualKinds, expectedKinds);
  });

  it("finds a token glued after an underscore, and a PGP private key block", () => {
    const texts = [
      `export const X_${FAKE_AWS_KEY}_suffix = 1;`,
      "-----BEGIN PGP " + "PRIVATE KEY BLOCK-----",
    ];

    const expectedKinds = ["AWS access key id", "private key"];
    const actualKinds = texts.map(
      (text) =>
        CheckSecrets.findLineSecrets({ file: "a", line: 1, text })[0]?.kind,
    );

    assert.deepEqual(actualKinds, expectedKinds);
  });

  it("leaves a slug that starts with sk- alone", () => {
    const text = 'const id = "sk-learning-path-for-new-developers";';
    const expectedFindings = [];
    const actualFindings = CheckSecrets.findLineSecrets({
      file: "a",
      line: 1,
      text,
    });

    assert.deepEqual(actualFindings, expectedFindings);
  });

  it("reads an added line that starts with ++ as content, not as a header", () => {
    const diffText = makeDiff("notes.patch", 1, [`++ ${FAKE_GITHUB_TOKEN}`]);
    const verdict = CheckSecrets.judgeDiff(diffText);
    const expectedExitCode = 1;
    const actualExitCode = verdict.exitCode;

    assert.equal(actualExitCode, expectedExitCode);
  });

  it("passes ordinary code and says how many lines it read", () => {
    const diffText = makeDiff("a.mjs", 1, ["const a = 1;", "const b = 2;"]);
    const actualVerdict = CheckSecrets.judgeDiff(diffText);
    const expectedVerdict = {
      exitCode: 0,
      message: "check-secrets: 2 added line(s) read, no credential found.\n",
    };

    assert.deepEqual(actualVerdict, expectedVerdict);
  });
});

describe("check-secrets, in a repository", () => {
  it("reads a file renamed and edited in the same commit", () => {
    const repositoryDirectory = makeRepository();

    try {
      const lines = Array.from(
        { length: 20 },
        (_, index) => `const v${index} = ${index};`,
      );

      stageFile(repositoryDirectory, "old.mjs", `${lines.join("\n")}\n`);
      execFileSync(
        "git",
        [
          "-c",
          "user.name=t",
          "-c",
          "user.email=t@t",
          "commit",
          "--quiet",
          "-m",
          "base",
        ],
        { cwd: repositoryDirectory },
      );

      execFileSync("git", ["mv", "old.mjs", "new.mjs"], {
        cwd: repositoryDirectory,
      });

      stageFile(
        repositoryDirectory,
        "new.mjs",
        `${lines.join("\n")}\nconst t = "${FAKE_GITHUB_TOKEN}";\n`,
      );

      const expectedStatus = 1;
      const actualStatus = runScript(repositoryDirectory).status;

      assert.equal(actualStatus, expectedStatus);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });

  it("says it skipped outside a repository", () => {
    const plainDirectory = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-no-git-"),
    );

    try {
      const outcome = runScript(plainDirectory);
      const expectedResult = [0, true];
      const actualResult = [
        outcome.status,
        outcome.stdout.includes("not a git repository, skipped"),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      fileSystem.rmSync(plainDirectory, { recursive: true, force: true });
    }
  });

  it("reads a file git calls binary, in UTF-16 or marked -diff", () => {
    const secretLine = `token = "${FAKE_GITHUB_TOKEN}"\n`;
    const byteOrderMark = Buffer.from([0xff, 0xfe]);
    const utf16Bytes = Buffer.concat([
      byteOrderMark,
      Buffer.from(`# config\n${secretLine}`, "utf16le"),
    ]);

    const stagedFiles = [
      { "config.ps1": utf16Bytes },
      { "deploy.lock": secretLine, ".gitattributes": "*.lock -diff\n" },
    ];

    const actualOutcomes = stagedFiles.map((files) => {
      const repositoryDirectory = makeRepository();

      for (const [fileName, content] of Object.entries(files).reverse()) {
        stageFile(repositoryDirectory, fileName, content);
      }

      const { status, stderr, stdout } = runScript(repositoryDirectory);
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });

      const isKindNamed = `${stdout}${stderr}`.includes("GitHub token");
      const outcome = { status, isKindNamed };
      return outcome;
    });

    const expectedOutcomes = stagedFiles.map(() => ({
      status: 1,
      isKindNamed: true,
    }));

    assert.deepEqual(actualOutcomes, expectedOutcomes);
  });

  it("keeps each hunk apart when the project joins near ones", () => {
    const repositoryDirectory = makeRepository();
    const runGit = (...gitArguments) =>
      execFileSync("git", gitArguments, {
        cwd: repositoryDirectory,
        stdio: "ignore",
      });

    runGit("config", "user.email", "test@example.test");
    runGit("config", "user.name", "test");
    runGit("config", "diff.interHunkContext", "9");
    stageFile(repositoryDirectory, "a.txt", "1\n2\n3\n4\n");
    runGit("commit", "--no-gpg-sign", "-m", "a");
    stageFile(
      repositoryDirectory,
      "a.txt",
      `one\n2\n3\n${FAKE_GITHUB_TOKEN}\n`,
    );

    const { status, stdout, stderr } = runScript(repositoryDirectory);
    fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });

    const expected = { status: 1, isLineNamed: true };
    const actual = {
      status,
      isLineNamed: `${stdout}${stderr}`.includes("a.txt:4"),
    };

    assert.deepEqual(actual, expected);
  });

  it("exits 1 on a staged token and 0 once it is gone", () => {
    const repositoryDirectory = makeRepository();

    try {
      stageFile(
        repositoryDirectory,
        "env.mjs",
        `export const t = "${FAKE_GITHUB_TOKEN}";\n`,
      );

      const refusedOutcome = runScript(repositoryDirectory);

      stageFile(
        repositoryDirectory,
        "env.mjs",
        "export const t = process.env.T;\n",
      );

      const cleanOutcome = runScript(repositoryDirectory);

      const expectedStatuses = [1, 0];
      const actualStatuses = [refusedOutcome.status, cleanOutcome.status];

      assert.deepEqual(actualStatuses, expectedStatuses);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });
});

describe("check-secrets, the recipe", () => {
  it("names the local scan, Gitleaks and GitHub push protection", () => {
    const recipeText = fileSystem.readFileSync(COMMIT_HOOKS_RECIPE, "utf8");
    const expectedNames = ["check-secrets.mjs", "Gitleaks", "push protection"];
    const actualNames = expectedNames.filter((name) =>
      recipeText.includes(name),
    );

    assert.deepEqual(actualNames, expectedNames);
  });
});
