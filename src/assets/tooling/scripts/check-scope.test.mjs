import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { CheckScope } from "./check-scope.mjs";
import { SessionMode } from "./session-mode.mjs";
import { GitFixture } from "../../../../tests/support/git-fixture.mjs";

const { judgeScope, computeScopeStamp } = CheckScope;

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

/**
 * why: every repository here starts empty, so one `git init` serves them all
 * and each test copies it.
 */
const EMPTY_REPOSITORY = await GitFixture.makeTemplate();

after(() => {
  fileSystem.rmSync(EMPTY_REPOSITORY, { recursive: true, force: true });
});

function makeRepository({ sessionText, mapText, stagedFiles }) {
  const repositoryDirectory = GitFixture.copyTemplate(EMPTY_REPOSITORY);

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

  for (const stagedFile of stagedFiles) {
    const filePath = path.join(repositoryDirectory, stagedFile);
    fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
    fileSystem.writeFileSync(filePath, "content\n");
  }

  if (stagedFiles.length > 0) {
    execFileSync("git", ["add", "--", ...stagedFiles], gitOptions);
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

  it("reads **/ as no folder or any number of them", () => {
    const mapText = "## Changed\n\n- `src/**/*.ts`\n- `**/setup.py`\n";
    const inputPaths = {
      inside: [
        "src/a.ts",
        "src/x/a.ts",
        "src/x/y/a.ts",
        "setup.py",
        "x/setup.py",
      ],
      outside: ["srcx/a.ts", "a.ts", "src/a.tsx", "src/xa.js", "my-setup.py"],
    };

    const isAccepted = (stagedPath) =>
      judgePaths([stagedPath], mapText).exitCode === 0;

    const expectedAccepted = {
      inside: [true, true, true, true, true],
      outside: [false, false, false, false, false],
    };

    const actualAccepted = {
      inside: inputPaths.inside.map(isAccepted),
      outside: inputPaths.outside.map(isAccepted),
    };

    assert.deepEqual(actualAccepted, expectedAccepted);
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

  it("reads the session and the map from the same checkout, in the worktree of a run", async () => {
    const otherMap = "## Changed\n\n- `src/other.mjs`\n";
    const idleSession = "## Mode\n\n## Active\n";

    const judgeFrom = async ({ location, mainMap, ownFiles = {} }) => {
      const mainDirectory = await GitFixture.makeTemplate({
        files: { "docs/reference/A.md": "a\n", "src/other.mjs": "a\n" },
      });

      const worktree = path.resolve(mainDirectory, location);
      await GitFixture.runFixtureGit(mainDirectory, [
        "worktree",
        "add",
        "-q",
        "-b",
        "ai-driven/audit",
        worktree,
      ]);

      GitFixture.writeFixtureFiles(mainDirectory, {
        ".ai/backlog/session.md": RUN_SESSION,
        ".ai/backlog/impact-map.md": mainMap,
      });

      GitFixture.writeFixtureFiles(worktree, ownFiles);

      const statuses = [];

      for (const stagedFile of ["docs/reference/A.md", "src/other.mjs"]) {
        GitFixture.writeFixtureFiles(worktree, { [stagedFile]: "b\n" });
        await GitFixture.runFixtureGit(worktree, ["reset", "-q"]);
        await GitFixture.runFixtureGit(worktree, ["add", stagedFile]);

        const { status } = spawnSync(process.execPath, [SCRIPT_PATH], {
          cwd: worktree,
        });

        statuses.push(status);
      }

      fileSystem.rmSync(worktree, { recursive: true, force: true });

      return statuses;
    };

    const beside = `../sdg-beside-${process.pid}`;

    const expectedStatuses = {
      beside: [0, 1],
      inside: [0, 1],
      "a leftover map in the worktree": [0, 1],
      "a run of the worktree with no map": [1, 1],
    };

    const actualStatuses = {
      beside: await judgeFrom({ location: beside, mainMap: MAP_FIXTURE }),
      inside: await judgeFrom({ location: "wt", mainMap: MAP_FIXTURE }),
      "a leftover map in the worktree": await judgeFrom({
        location: "wt",
        mainMap: MAP_FIXTURE,
        ownFiles: {
          ".ai/backlog/session.md": idleSession,
          ".ai/backlog/impact-map.md": otherMap,
        },
      }),
      "a run of the worktree with no map": await judgeFrom({
        location: "wt",
        mainMap: otherMap,
        ownFiles: { ".ai/backlog/session.md": RUN_SESSION },
      }),
    };

    assert.deepEqual(actualStatuses, expectedStatuses);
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
    const expectedStdout = /no AI-Driven run in progress, skipped/;
    const actualStatus = outcome.status;
    const actualStdout = outcome.stdout;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStdout, expectedStdout);
  });
});

const GUIDED_SESSION = [
  "## Mode",
  "",
  "## Active",
  "",
  "- [IN_PROGRESS] phase: CODE. fix the parser",
  "",
].join("\n");

const IDLE_MAP = "# Impact Map\n\n## Changed\n\n<!-- `src/a.mjs` -->\n";

describe("check-scope.judgeGuidedScope", () => {
  function judgeGuided({ sessionText, mapText, stagedPaths }) {
    const readCounts = { staged: 0 };
    const verdict = CheckScope.judgeGuidedScope({
      hasTaskInProgress:
        sessionText !== null && SessionMode.isTaskInText(sessionText),
      mapText,
      readStaged: () => {
        readCounts.staged += 1;
        return stagedPaths;
      },
    });

    const judged = { ...verdict, stagedReads: readCounts.staged };
    return judged;
  }

  it("warns, never refuses, on a staged path outside a guided cycle's map", () => {
    const judged = judgeGuided({
      sessionText: GUIDED_SESSION,
      mapText: MAP_FIXTURE,
      stagedPaths: ["src/engine/bin/index.mjs", "README.md"],
    });

    const expectedWarning = true;
    const expectedMessage =
      /warning\. Staged outside .*\n {2}src\/engine\/bin\/index\.mjs\n(?!.*README)/s;

    const actualWarning = judged.isWarning;
    const actualMessage = judged.message;

    assert.equal(actualWarning, expectedWarning);
    assert.match(actualMessage, expectedMessage);
  });

  it("skips with no task in progress, no map or an idle map, and reads nothing staged", () => {
    const inputCases = [
      { sessionText: "## Active\n\n- [DONE] x\n", mapText: MAP_FIXTURE },
      {
        sessionText: "## Active\n\n<!-- - [IN_PROGRESS] phase -->\n",
        mapText: MAP_FIXTURE,
      },
      {
        sessionText:
          "## Now\n\nresume [IN_PROGRESS] later\n\n## Active\n\n- [DONE] x\n",
        mapText: MAP_FIXTURE,
      },
      { sessionText: null, mapText: MAP_FIXTURE },
      { sessionText: GUIDED_SESSION, mapText: null },
      { sessionText: GUIDED_SESSION, mapText: IDLE_MAP },
    ];

    const expectedVerdicts = inputCases.map(() => ({
      isWarning: false,
      isSkipped: true,
      stagedReads: 0,
    }));

    const actualVerdicts = inputCases.map((inputCase) => {
      const judged = judgeGuided({ ...inputCase, stagedPaths: ["x.mjs"] });

      const verdict = {
        isWarning: judged.isWarning,
        isSkipped: /skipped/.test(judged.message),
        stagedReads: judged.stagedReads,
      };

      return verdict;
    });

    assert.deepEqual(actualVerdicts, expectedVerdicts);
  });

  it("skips the warning, never refuses, when git cannot list the staged paths", () => {
    const judged = judgeGuided({
      sessionText: GUIDED_SESSION,
      mapText: MAP_FIXTURE,
      stagedPaths: null,
    });

    const expectedVerdict = { isWarning: false, isSkipped: true };
    const actualVerdict = {
      isWarning: judged.isWarning,
      isSkipped: /could not read the staged paths.*skipped/.test(
        judged.message,
      ),
    };

    assert.deepEqual(actualVerdict, expectedVerdict);
  });

  it("says a guided commit is inside the map when it is", () => {
    const judged = judgeGuided({
      sessionText: GUIDED_SESSION,
      mapText: MAP_FIXTURE,
      stagedPaths: ["README.md", ".ai/backlog/tasks.md"],
    });

    const expectedVerdict = {
      isWarning: false,
      message:
        "check-scope: guided cycle, 2 staged path(s) inside the impact map.\n",
    };

    const actualVerdict = {
      isWarning: judged.isWarning,
      message: judged.message,
    };

    assert.deepEqual(actualVerdict, expectedVerdict);
  });
});

describe("check-scope in a guided cycle, as a pre-commit script", () => {
  it("says it skipped, on stdout, when no task is in progress beside a map", () => {
    const repositoryDirectory = makeRepository({
      sessionText: "## Mode\n\n## Active\n\n- [DONE] x\n",
      mapText: MAP_FIXTURE,
      stagedFiles: ["src/engine/bin/index.mjs"],
    });

    const outcome = runScript(repositoryDirectory);

    fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });

    const expectedOutcome = { status: 0, stderr: "", isSkipped: true };
    const actualOutcome = {
      status: outcome.status,
      stderr: outcome.stderr,
      isSkipped: /skipped/.test(outcome.stdout),
    };

    assert.deepEqual(actualOutcome, expectedOutcome);
  });

  it("exits 0 and names the path outside the map on stderr", () => {
    const repositoryDirectory = makeRepository({
      sessionText: GUIDED_SESSION,
      mapText: MAP_FIXTURE,
      stagedFiles: ["src/engine/bin/index.mjs"],
    });

    const outcome = runScript(repositoryDirectory);

    fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });

    const expectedStatus = 0;
    const expectedStderr = /warning\..*\n {2}src\/engine\/bin\/index\.mjs/s;
    const actualStatus = outcome.status;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStderr, expectedStderr);
  });
});

describe("check-scope.computeScopeStamp", () => {
  it("keeps the stamp when only comments, other sections or line endings change", () => {
    const reworded = MAP_FIXTURE.replace(
      "is read, not changed",
      "is only read",
    ).replace("<!-- `src/commented/out.mjs` is not in scope -->", "");

    const expectedStamp = computeScopeStamp(MAP_FIXTURE);
    const expectedStamps = [expectedStamp, expectedStamp];
    const actualStamps = [
      computeScopeStamp(reworded),
      computeScopeStamp(MAP_FIXTURE.replaceAll("\n", "\r\n")),
    ];

    assert.deepEqual(actualStamps, expectedStamps);
  });

  it("changes the stamp when ## Changed gains a path", () => {
    const widened = MAP_FIXTURE.replace(
      "`./README.md`",
      "`./README.md`, `src/engine/bin/index.mjs`",
    );

    const expectedFormat = /^sha256:[0-9a-f]{12}$/;
    const actualStamp = computeScopeStamp(widened);
    const isChanged = actualStamp !== computeScopeStamp(MAP_FIXTURE);

    assert.match(actualStamp, expectedFormat);
    assert.ok(isChanged, "a widened map kept its stamp");
  });
});

describe("check-scope as a commit-msg script", () => {
  function stampMessage(sessionText) {
    const repositoryDirectory = makeRepository({
      sessionText,
      mapText: MAP_FIXTURE,
      stagedFiles: [],
    });

    const messagePath = path.join(repositoryDirectory, "COMMIT_MSG");
    fileSystem.writeFileSync(
      messagePath,
      "feat: a change\n\nCo-Authored-By: A <a@specdrivenguide.org>\n",
    );

    const outcome = spawnSync(
      process.execPath,
      [SCRIPT_PATH, "--message", messagePath],
      { cwd: repositoryDirectory, encoding: "utf8" },
    );

    const message = fileSystem.readFileSync(messagePath, "utf8");
    fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });

    const stampOutcome = { status: outcome.status, message };
    return stampOutcome;
  }

  it("adds the Scope-Map trailer during a run, once, beside the others", () => {
    const expectedOutcome = {
      status: 0,
      trailers: [
        "Co-Authored-By: A <a@specdrivenguide.org>",
        `Scope-Map: ${computeScopeStamp(MAP_FIXTURE)}`,
      ],
    };

    const stamped = stampMessage(RUN_SESSION);
    const actualOutcome = {
      status: stamped.status,
      trailers: stamped.message.trim().split("\n").slice(-2),
    };

    assert.deepEqual(actualOutcome, expectedOutcome);
  });

  it("writes nothing outside a run", () => {
    const expectedOutcome = {
      status: 0,
      message: "feat: a change\n\nCo-Authored-By: A <a@specdrivenguide.org>\n",
    };

    const actualOutcome = stampMessage("## Mode\n\n## Active\n");

    assert.deepEqual(actualOutcome, expectedOutcome);
  });

  it("fails during a run when git passes no message file", () => {
    const repositoryDirectory = makeRepository({
      sessionText: RUN_SESSION,
      mapText: MAP_FIXTURE,
      stagedFiles: [],
    });

    const outcome = spawnSync(process.execPath, [SCRIPT_PATH, "--message"], {
      cwd: repositoryDirectory,
      encoding: "utf8",
    });

    fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });

    const expectedOutcome = { status: 1, isExplained: true };
    const actualOutcome = {
      status: outcome.status,
      isExplained: outcome.stderr.includes("needs the message file"),
    };

    assert.deepEqual(actualOutcome, expectedOutcome);
  });

  it("keeps one Scope-Map line, the latest, when the map changes between tries", () => {
    const repositoryDirectory = makeRepository({
      sessionText: RUN_SESSION,
      mapText: MAP_FIXTURE,
      stagedFiles: [],
    });

    const messagePath = path.join(repositoryDirectory, "COMMIT_MSG");
    const mapPath = path.join(
      repositoryDirectory,
      ".ai",
      "backlog",
      "impact-map.md",
    );

    const widenedMap = MAP_FIXTURE.replace(
      "`./README.md`",
      "`./README.md`, `src/x.mjs`",
    );

    const stampWith = () =>
      spawnSync(process.execPath, [SCRIPT_PATH, "--message", messagePath], {
        cwd: repositoryDirectory,
      });

    fileSystem.writeFileSync(messagePath, "feat: a change\n");
    stampWith();
    fileSystem.writeFileSync(mapPath, widenedMap);
    stampWith();

    const expectedLines = [`Scope-Map: ${computeScopeStamp(widenedMap)}`];
    const actualLines = fileSystem
      .readFileSync(messagePath, "utf8")
      .split("\n")
      .filter((line) => line.startsWith("Scope-Map:"));

    fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });

    assert.deepEqual(actualLines, expectedLines);
  });
});
