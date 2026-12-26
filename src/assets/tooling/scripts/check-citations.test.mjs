import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { CheckCitations } from "./check-citations.mjs";

const SCRIPT_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "check-citations.mjs",
);

const FIVE_LINES = "one\ntwo\nthree\nfour\nfive\n";

function makeProject(files) {
  const projectRoot = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-citations-"),
  );

  Object.entries(files).forEach(([relativePath, text]) => {
    const filePath = path.join(projectRoot, relativePath);

    fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
    fileSystem.writeFileSync(filePath, text);
  });

  return projectRoot;
}

function makeIndex(projectRoot, trackedFiles, kitFiles = []) {
  const fileIndex = { projectRoot, trackedFiles, kitFiles };
  return fileIndex;
}

function judgeText(text, fileIndex) {
  const verdict = CheckCitations.judgeSources(
    [{ label: "message", text }],
    fileIndex,
  );

  return verdict;
}

describe("check-citations.readCitations", () => {
  it("reads only a backticked path:line whose extension a tracked file uses", () => {
    const inputText = [
      "See `src/a.mjs:4` and `docs/b.md:2-3`.",
      "Not citations: 12:30, a.md:4, `12:30`, `localhost:3000`,",
      "`specdrivenguide.org:443`, `node:20`, `src/a.mjs: 4`.",
    ].join("\n");

    const expectedCitations = [
      { where: "message:1", text: "src/a.mjs:4", startLine: 4, endLine: 4 },
      { where: "message:1", text: "docs/b.md:2-3", startLine: 2, endLine: 3 },
    ];

    const actualCitations = CheckCitations.readCitations(
      { label: "message", text: inputText },
      new Set(["mjs", "md"]),
    ).map(({ where, text, startLine, endLine }) => ({
      where,
      text,
      startLine,
      endLine,
    }));

    assert.deepEqual(actualCitations, expectedCitations);
  });
});

describe("check-citations.judgeSources", () => {
  it("passes a citation by its path, its unique file name or the end of its path", () => {
    const projectRoot = makeProject({
      "src/hooks/guard.mjs": FIVE_LINES,
      "docs/notes.md": FIVE_LINES,
    });

    const fileIndex = makeIndex(projectRoot, [
      "src/hooks/guard.mjs",
      "docs/notes.md",
    ]);

    const inputText =
      "`src/hooks/guard.mjs:5` `guard.mjs:1-5` `hooks/guard.mjs:2` `./docs/notes.md:3`";

    const expectedVerdict = { exitCode: 0, citationCount: 4, problems: [] };
    const { exitCode, citationCount, problems } = judgeText(
      inputText,
      fileIndex,
    );

    const actualVerdict = { exitCode, citationCount, problems };

    fileSystem.rmSync(projectRoot, { recursive: true, force: true });

    assert.deepEqual(actualVerdict, expectedVerdict);
  });

  it("refuses a line past the end, a reversed range, line zero, a missing file and an ambiguous name", () => {
    const projectRoot = makeProject({
      "src/a/index.mjs": FIVE_LINES,
      "src/b/index.mjs": FIVE_LINES,
      "src/only.mjs": FIVE_LINES,
    });

    const fileIndex = makeIndex(projectRoot, [
      "src/a/index.mjs",
      "src/b/index.mjs",
      "src/only.mjs",
    ]);

    const inputText = [
      "`only.mjs:6`",
      "`only.mjs:4-9`",
      "`only.mjs:4-2`",
      "`only.mjs:0`",
      "`gone.mjs:1`",
      "`index.mjs:1`",
      "`wrong/only.mjs:1`",
      "`nly.mjs:1`",
    ].join("\n");

    const expectedProblems = [
      /message:1: `only\.mjs:6` is past the end of src\/only\.mjs, which has 5 line/,
      /message:2: `only\.mjs:4-9` is past the end/,
      /message:3: `only\.mjs:4-2` is past the end/,
      /message:4: `only\.mjs:0` is past the end/,
      /message:5: `gone\.mjs:1` names a file that does not exist/,
      /message:6: `index\.mjs:1` matches 2 files/,
      /message:7: `wrong\/only\.mjs:1` names a file that does not exist/,
      /message:8: `nly\.mjs:1` names a file that does not exist/,
    ];

    const verdict = judgeText(inputText, fileIndex);
    const expectedExitCode = 1;
    const actualExitCode = verdict.exitCode;
    const actualMatches = expectedProblems.map((pattern, index) =>
      pattern.test(verdict.problems[index] ?? ""),
    );

    const expectedMatches = expectedProblems.map(() => true);

    fileSystem.rmSync(projectRoot, { recursive: true, force: true });

    assert.equal(actualExitCode, expectedExitCode);
    assert.deepEqual(actualMatches, expectedMatches);
  });

  it("reads a path that leaves the project as unresolved", () => {
    const parentRoot = makeProject({
      "outside.md": FIVE_LINES,
      "project/inside.md": FIVE_LINES,
    });

    const fileIndex = makeIndex(path.join(parentRoot, "project"), [
      "inside.md",
    ]);

    const expectedExitCode = 1;
    const actualExitCode = judgeText("`../outside.md:1`", fileIndex).exitCode;

    fileSystem.rmSync(parentRoot, { recursive: true, force: true });

    assert.equal(actualExitCode, expectedExitCode);
  });

  it("resolves the installed kit only for a name git does not hold", () => {
    const projectRoot = makeProject({
      "src/commands/sdg-end.md": FIVE_LINES,
      ".ai/kit/commands/sdg-end.md": FIVE_LINES,
      ".ai/kit/skills/review.md": FIVE_LINES,
    });

    const fileIndex = makeIndex(
      projectRoot,
      ["src/commands/sdg-end.md"],
      [".ai/kit/commands/sdg-end.md", ".ai/kit/skills/review.md"],
    );

    const expectedExitCodes = [0, 0, 1];
    const actualExitCodes = [
      "`sdg-end.md:5`",
      "`review.md:2`",
      "`review.md:9`",
    ].map((text) => judgeText(text, fileIndex).exitCode);

    fileSystem.rmSync(projectRoot, { recursive: true, force: true });

    assert.deepEqual(actualExitCodes, expectedExitCodes);
  });
});

describe("check-citations.readMessageText", () => {
  it("blanks git's comment lines and drops the diff below the scissors", () => {
    const inputText = [
      "feat: x",
      "# `gone.mjs:1`",
      "body `a.mjs:1`",
      "# ------------------------ >8 ------------------------",
      "+ `gone.mjs:2`",
    ].join("\n");

    const expectedText = ["feat: x", "", "body `a.mjs:1`"].join("\n");
    const actualText = CheckCitations.readMessageText(inputText);

    assert.equal(actualText, expectedText);
  });
});

describe("check-citations, the forms an editor and git write", () => {
  it("reads path:line:column, a backslash path, and git's own comment character", () => {
    const projectRoot = makeProject({ "src/a.mjs": FIVE_LINES });
    const fileIndex = makeIndex(projectRoot, ["src/a.mjs"]);

    const inputText = CheckCitations.readMessageText(
      [
        "feat: x",
        "`src/a.mjs:9:2`",
        "`src\\a.mjs:3`",
        "; `src/a.mjs:99`",
        "; ------------------------ >8 ------------------------",
        "+ `src/a.mjs:77`",
      ].join("\n"),
      ";",
    );

    const verdict = judgeText(inputText, fileIndex);

    fileSystem.rmSync(projectRoot, { recursive: true, force: true });

    const expectedProblems = [
      "  message:2: `src/a.mjs:9:2` is past the end of src/a.mjs, which has 5 line(s)\n",
    ];

    const expectedCount = 2;
    const actualProblems = verdict.problems;
    const actualCount = verdict.citationCount;

    assert.deepEqual(actualProblems, expectedProblems);
    assert.equal(actualCount, expectedCount);
  });
});

describe("check-citations as a command", () => {
  function runScript(projectRoot, scriptArguments) {
    const outcome = spawnSync(
      process.execPath,
      [SCRIPT_PATH, ...scriptArguments],
      { cwd: projectRoot, encoding: "utf8" },
    );

    return outcome;
  }

  function makeRepository(files) {
    const projectRoot = makeProject(files);

    spawnSync("git", ["init", "--quiet"], { cwd: projectRoot });
    spawnSync("git", ["add", "--all"], { cwd: projectRoot });

    return projectRoot;
  }

  it("refuses a backlog citation past the end and names where it sits", (testContext) => {
    const projectRoot = makeRepository({
      "src/a.mjs": FIVE_LINES,
      ".ai/backlog/tasks.md": "# Tasks\n\n- see `src/a.mjs:9`\n",
      ".ai/backlog/session.md": "- `src/a.mjs:99`\n",
      ".ai/backlog/impact-map.md": "- `src/a.mjs:99`\n",
    });

    testContext.after(() =>
      fileSystem.rmSync(projectRoot, { recursive: true, force: true }),
    );

    const outcome = runScript(projectRoot, []);

    const expectedStatus = 1;
    const expectedStderr = /\.ai\/backlog\/tasks\.md:3: `src\/a\.mjs:9`/;
    const unexpectedStderr = /:99/;
    const actualStatus = outcome.status;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStderr, expectedStderr);
    assert.doesNotMatch(actualStderr, unexpectedStderr);
  });

  it("reports a cited file that was deleted and not staged", (testContext) => {
    const projectRoot = makeRepository({
      "src/a.mjs": FIVE_LINES,
      ".ai/backlog/tasks.md": "- see `a.mjs:2`\n",
    });

    testContext.after(() =>
      fileSystem.rmSync(projectRoot, { recursive: true, force: true }),
    );

    fileSystem.rmSync(path.join(projectRoot, "src", "a.mjs"));
    const { status, stderr } = runScript(projectRoot, []);

    const expected = { status: 1, isNamed: true };
    const actual = {
      status,
      isNamed: stderr.includes("names a file that does not exist"),
    };

    assert.deepEqual(actual, expected);
  });

  it("reads the backlog of a project below the root of its repository", (testContext) => {
    const repositoryRoot = makeRepository({
      "app/src/a.mjs": FIVE_LINES,
      "app/.ai/backlog/tasks.md": "- see `src/a.mjs:9`\n",
    });

    testContext.after(() =>
      fileSystem.rmSync(repositoryRoot, { recursive: true, force: true }),
    );

    const expectedStatuses = [1, 1];
    const actualStatuses = ["app", "app/src"].map(
      (folder) => runScript(path.join(repositoryRoot, folder), []).status,
    );

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("resolves a path from the root of the repository, below it too", (testContext) => {
    const repositoryRoot = makeRepository({
      "app/src/a.mjs": FIVE_LINES,
      "app/.ai/backlog/tasks.md": "- see `.github/ci.yml:3`\n",
      ".github/ci.yml": FIVE_LINES,
      "message.txt":
        "fix: a\n\nSee `app/src/a.mjs:2` and `.github/ci.yml:3`.\n",
      "broken.txt": "fix: a\n\nSee `.github/ci.yml:9`.\n",
    });

    testContext.after(() =>
      fileSystem.rmSync(repositoryRoot, { recursive: true, force: true }),
    );

    const application = path.join(repositoryRoot, "app");
    const expectedStatuses = [0, 0, 1];
    const actualStatuses = [
      [],
      ["--message", "../message.txt"],
      ["--message", "../broken.txt"],
    ].map((scriptArguments) => runScript(application, scriptArguments).status);

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("resolves a name the project shares with a committed kit file to the project's file", (testContext) => {
    const projectRoot = makeRepository({
      ".ai/backlog/context.md": FIVE_LINES,
      ".ai/kit/instructions/templates/backlog/context.md": FIVE_LINES,
      ".ai/backlog/tasks.md": "# Tasks\n\n- see `context.md:1`\n",
    });

    testContext.after(() =>
      fileSystem.rmSync(projectRoot, { recursive: true, force: true }),
    );

    const outcome = runScript(projectRoot, []);

    const expectedStatus = 0;
    const unexpectedStderr = /matches 2 files/;
    const actualStatus = outcome.status;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus, actualStderr);
    assert.doesNotMatch(actualStderr, unexpectedStderr);
  });

  it("passes a commit message whose citations resolve and refuses one that cannot be read", (testContext) => {
    const projectRoot = makeRepository({ "src/a.mjs": FIVE_LINES });
    const messagePath = path.join(projectRoot, "MESSAGE.txt");

    fileSystem.writeFileSync(messagePath, "feat: x\n\nSee `a.mjs:5`.\n");
    testContext.after(() =>
      fileSystem.rmSync(projectRoot, { recursive: true, force: true }),
    );

    const outcomes = [
      ["--message", messagePath],
      ["--message", path.join(projectRoot, "missing.txt")],
      ["--message"],
    ].map((scriptArguments) => runScript(projectRoot, scriptArguments));

    const expectedStatuses = [0, 1, 1];
    const expectedRefusals = [false, true, true];
    const actualStatuses = outcomes.map((outcome) => outcome.status);
    const actualRefusals = outcomes.map((outcome) =>
      /--message needs the commit message file/.test(outcome.stderr),
    );

    assert.deepEqual(actualStatuses, expectedStatuses);
    assert.deepEqual(actualRefusals, expectedRefusals);
  });
});
