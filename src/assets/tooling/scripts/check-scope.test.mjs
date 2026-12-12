import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { CheckScope } from "./check-scope.mjs";

const { judgeScope } = CheckScope;

const SCRIPT_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "check-scope.mjs",
);

const MAP_FIXTURE = `# Impact Map: audit: fixture

<!-- \`src/commented/out.mjs\` is not in scope -->

## Changed

- E1: \`src/assets/tooling/scripts/{session-mode,check-scope}.mjs\`, \`.husky/pre-commit\`, \`docs/reference/\`
- E2: \`src/assets/skills/*.md\`, \`src/engine/**/*.test.mjs\`, \`canon-copies.test.mjs\`, \`./README.md\`

## Blast Radius

- \`src/engine/bin/index.mjs\` is read, not changed.
`;

const RUN_SESSION = [
  "## Mode",
  "",
  'ai-driven, this run, 2026-12-12, "go"',
  "",
  "## Active",
  "",
  "- [IN_PROGRESS] phase: CODE. E1",
  "",
].join("\n");

function judgePaths(stagedPaths, mapText = MAP_FIXTURE) {
  const verdict = judgeScope({ mapText, stagedPaths });
  return verdict;
}

function makeRepository({ sessionText, mapText, stagedFiles }) {
  const repositoryDirectory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-check-scope-"),
  );

  const backlogDirectory = path.join(repositoryDirectory, ".ai", "backlog");
  const gitOptions = { cwd: repositoryDirectory, stdio: "ignore" };

  fileSystem.mkdirSync(backlogDirectory, { recursive: true });
  fileSystem.writeFileSync(
    path.join(backlogDirectory, "session.md"),
    sessionText,
  );

  if (mapText !== null) {
    fileSystem.writeFileSync(
      path.join(backlogDirectory, "impact-map.md"),
      mapText,
    );
  }

  execFileSync("git", ["init", "--quiet"], gitOptions);

  for (const stagedFile of stagedFiles) {
    const filePath = path.join(repositoryDirectory, stagedFile);
    fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
    fileSystem.writeFileSync(filePath, "content\n");
    execFileSync("git", ["add", stagedFile], gitOptions);
  }

  return repositoryDirectory;
}

function runScript(repositoryDirectory) {
  const outcome = spawnSync(process.execPath, [SCRIPT_PATH], {
    cwd: repositoryDirectory,
    encoding: "utf8",
  });

  return outcome;
}

describe("check-scope.judgeScope", () => {
  it("accepts every path the map names, in each form it can name one", () => {
    const inputPaths = [
      "src/assets/tooling/scripts/session-mode.mjs",
      "src/assets/tooling/scripts/check-scope.mjs",
      ".husky/pre-commit",
      "docs/reference/CHEATSHEET.md",
      "src/assets/skills/review.md",
      "src/engine/lib/domain/context-budget.test.mjs",
      "src/engine/lib/domain/canon-copies.test.mjs",
      "README.md",
      "CHANGELOG.md",
      ".ai/backlog/tasks.md",
    ];

    const expectedExitCode = 0;
    const actualExitCode = judgePaths(inputPaths).exitCode;

    assert.equal(actualExitCode, expectedExitCode);
  });

  it("refuses and names each path outside the map", () => {
    const inputPaths = [
      "src/assets/tooling/scripts/session-mode.mjs",
      "src/engine/bin/index.mjs",
      "src/commented/out.mjs",
      "src/assets/skills/lexicon/en.md",
      "docs/README.md",
    ];

    const actualVerdict = judgePaths(inputPaths);

    const expectedExitCode = 1;
    const expectedReason = /impediment of the run/;
    const expectedNamed = [
      "src/engine/bin/index.mjs",
      "src/commented/out.mjs",
      "src/assets/skills/lexicon/en.md",
      "docs/README.md",
    ];

    const actualExitCode = actualVerdict.exitCode;
    const actualMessage = actualVerdict.message;
    const actualNamed = expectedNamed.filter((stagedPath) =>
      actualMessage.includes(`  ${stagedPath}\n`),
    );

    assert.equal(actualExitCode, expectedExitCode);
    assert.deepEqual(actualNamed, expectedNamed);
    assert.match(actualMessage, expectedReason);
  });

  it("refuses when the run has no map, or a map that names no path", () => {
    const inputMaps = [
      null,
      "# Impact Map: No active cycle\n\n## Changed\n\n## Safe\n",
      "# Impact Map: wide\n\n## Changed\n\n- `**`, `./**`, `*`\n",
    ];

    const expectedVerdicts = [
      [1, true],
      [1, true],
      [1, true],
    ];

    const actualVerdicts = inputMaps.map((mapText) => {
      const verdict = judgePaths(["README.md"], mapText);

      const verdictShape = [
        verdict.exitCode,
        /names no path/.test(verdict.message),
      ];

      return verdictShape;
    });

    assert.deepEqual(actualVerdicts, expectedVerdicts);
  });
});

describe("check-scope as a pre-commit script", () => {
  it("exits 1 on a staged path outside the map during a run", () => {
    const repositoryDirectory = makeRepository({
      sessionText: RUN_SESSION,
      mapText: MAP_FIXTURE,
      stagedFiles: ["README.md", "src/engine/bin/index.mjs"],
    });

    const outcome = runScript(repositoryDirectory);

    const expectedStatus = 1;
    const expectedStderr = /src\/engine\/bin\/index\.mjs/;
    const actualStatus = outcome.status;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStderr, expectedStderr);
  });

  it("exits 0 when every staged path is in the map during a run", () => {
    const repositoryDirectory = makeRepository({
      sessionText: RUN_SESSION,
      mapText: MAP_FIXTURE,
      stagedFiles: ["README.md", ".ai/backlog/tasks.md"],
    });

    const outcome = runScript(repositoryDirectory);

    const expectedStatus = 0;
    const actualStatus = outcome.status;

    assert.equal(actualStatus, expectedStatus);
  });

  it("exits 1 during a run with no impact map", () => {
    const repositoryDirectory = makeRepository({
      sessionText: RUN_SESSION,
      mapText: null,
      stagedFiles: ["README.md"],
    });

    const outcome = runScript(repositoryDirectory);

    const expectedStatus = 1;
    const actualStatus = outcome.status;

    assert.equal(actualStatus, expectedStatus);
  });

  it("names the old path of a staged rename, which rename detection would hide", () => {
    const repositoryDirectory = makeRepository({
      sessionText: RUN_SESSION,
      mapText: MAP_FIXTURE,
      stagedFiles: ["src/engine/bin/index.mjs"],
    });

    const gitOptions = { cwd: repositoryDirectory, stdio: "ignore" };
    execFileSync(
      "git",
      ["commit", "--quiet", "-m", "chore: seed", "--no-verify"],
      {
        ...gitOptions,
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: "t",
          GIT_AUTHOR_EMAIL: "t@t",
          GIT_COMMITTER_NAME: "t",
          GIT_COMMITTER_EMAIL: "t@t",
        },
      },
    );

    execFileSync(
      "git",
      ["mv", "src/engine/bin/index.mjs", "README.md"],
      gitOptions,
    );

    const outcome = runScript(repositoryDirectory);

    const expectedStatus = 1;
    const expectedStderr = /src\/engine\/bin\/index\.mjs/;
    const actualStatus = outcome.status;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStderr, expectedStderr);
  });

  it("says it skipped and exits 0 outside a run", () => {
    const repositoryDirectory = makeRepository({
      sessionText: "## Mode\n\n## Active\n",
      mapText: null,
      stagedFiles: ["src/engine/bin/index.mjs"],
    });

    const outcome = runScript(repositoryDirectory);

    const expectedStatus = 0;
    const expectedStdout = /no ai-driven run in progress, skipped/;
    const actualStatus = outcome.status;
    const actualStdout = outcome.stdout;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStdout, expectedStdout);
  });
});
