import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { CheckDependencies } from "./check-dependencies.mjs";
import { RunProcess } from "../../../../tests/support/run-process.mjs";
import { GitFixture } from "../../../../tests/support/git-fixture.mjs";

const { runProcess } = RunProcess;

/**
 * why: every repository of this file starts empty, so one `git init` serves
 * them all and each test copies it.
 */
const EMPTY_REPOSITORY = await GitFixture.makeTemplate();

after(() => {
  fileSystem.rmSync(EMPTY_REPOSITORY, { recursive: true, force: true });
});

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

async function judge(after, answers, isStrict = false) {
  const verdict = await CheckDependencies.judgeDependencies({
    before: { dependencies: { "left-pad": "^1.3.0" } },
    after,
    readRegistry: makeRegistry(answers),
    now: NOW,
    isStrict,
  });

  return verdict;
}

describe("check-dependencies, the verdict", () => {
  it("refuses a package the registry does not know", async () => {
    const verdict = await judge(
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

  it("warns on a package first published less than 30 days ago", async () => {
    const verdict = await judge(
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

  it("skips an unreachable registry, and fails on it under --strict", async () => {
    const after = { dependencies: { "any-name": "^1.0.0" } };
    const answers = { "any-name": { outcome: "unreachable" } };
    const expectedExitCodes = [0, 1];
    const actualExitCodes = [
      (await judge(after, answers)).exitCode,
      (await judge(after, answers, true)).exitCode,
    ];

    assert.deepEqual(actualExitCodes, expectedExitCodes);
  });

  it("warns without refusing when a private registry refuses the question", async () => {
    const verdict = await judge(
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

  it("looks up neither a kept dependency nor one moved to another section", async () => {
    const lookedUp = [];
    const verdict = await CheckDependencies.judgeDependencies({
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

  it("reads a range after npm: as the package's own, and leaves what npm does not serve", () => {
    const readNames = (specs) =>
      specs.map((spec) =>
        CheckDependencies.readRegistryName({ name: "plain", spec }),
      );

    const expectedNames = {
      ranges: ["plain", "plain", "plain", "plain", "plain"],
      aliases: ["7zip-bin", "1-liners", "@acme/lib"],
      elsewhere: [null, null, null, null, null],
    };

    const actualNames = {
      ranges: readNames([
        "npm:^1.2.3",
        "npm:1.x",
        "npm:1.2.3-beta.1",
        "npm:*",
        "npm:1 || 2",
      ]),
      aliases: readNames(["npm:7zip-bin", "npm:1-liners@2", "npm:@acme/lib@1"]),
      elsewhere: readNames([
        "portal:../lib",
        "jsr:@acme/lib@1",
        "~/lib",
        "lib-1.0.0.tgz",
        "lib.tar.gz",
      ]),
    };

    assert.deepEqual(actualNames, expectedNames);
  });

  it("refuses a name npm would never accept, before any lookup", async () => {
    const verdict = await judge(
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
    const repositoryDirectory = GitFixture.copyTemplate(EMPTY_REPOSITORY);

    try {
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
  it("refuses a name that starts with a dash, before any lookup", async () => {
    const verdict = await judge(
      { dependencies: { "--userconfig": "^1.0.0" } },
      {},
    );

    const expectedResult = [1, true];
    const actualResult = [
      verdict.exitCode,
      verdict.message.includes("--userconfig: not a valid npm package name"),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("looks up a kept name whose target changed, and leaves owner/repo alone", async () => {
    const lookedUp = [];
    await CheckDependencies.judgeDependencies({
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

  it("asks an unreachable registry once, not once per name", async () => {
    const asked = [];
    const verdict = await CheckDependencies.judgeDependencies({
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

/**
 * why: each test owns its repository and runs the script in a child process,
 * so the three run at once.
 */
describe(
  "check-dependencies, what it cannot read",
  { concurrency: true },
  () => {
    async function makeManifestRepository(manifestText) {
      const repositoryDirectory = GitFixture.copyTemplate(EMPTY_REPOSITORY);

      fileSystem.writeFileSync(
        path.join(repositoryDirectory, "package.json"),
        manifestText,
      );

      await runGit(repositoryDirectory, ["add", "package.json"]);

      const stagedDirectory = repositoryDirectory;
      return stagedDirectory;
    }

    function runIn(repositoryDirectory, scriptArguments) {
      const outcome = runProcess(
        process.execPath,
        [SCRIPT_PATH, ...scriptArguments],
        { cwd: repositoryDirectory },
      );

      return outcome;
    }

    it("refuses a staged package.json that is not valid JSON", async () => {
      const repositoryDirectory = await makeManifestRepository('{ "name": ');

      try {
        const expectedStatus = 1;
        const actualStatus = (await runIn(repositoryDirectory, [])).status;

        assert.equal(actualStatus, expectedStatus);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("reads a staged deletion of package.json as nothing added", async () => {
      const repositoryDirectory =
        await makeManifestRepository('{ "name": "t" }');

      try {
        await runGit(repositoryDirectory, [
          "-c",
          "user.name=t",
          "-c",
          "user.email=t@t",
          "commit",
          "-qm",
          "x",
        ]);

        await runGit(repositoryDirectory, ["rm", "-q", "package.json"]);

        const expectedStatus = 0;
        const actualStatus = (await runIn(repositoryDirectory, [])).status;

        assert.equal(actualStatus, expectedStatus);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("skips an unknown or missing --base ref, and fails on it under --strict", async () => {
      const repositoryDirectory =
        await makeManifestRepository('{ "name": "t" }');

      try {
        const expectedStatuses = [0, 1, 1];
        const outcomes = await Promise.all([
          runIn(repositoryDirectory, ["--base", "no-such-ref"]),
          runIn(repositoryDirectory, ["--base", "no-such-ref", "--strict"]),
          runIn(repositoryDirectory, ["--base", "--strict"]),
        ]);

        const actualStatuses = outcomes.map((outcome) => outcome.status);

        assert.deepEqual(actualStatuses, expectedStatuses);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });
  },
);

describe("check-dependencies, every manifest of the change", () => {
  it("reads two manifests staged in one commit", () => {
    const repositoryDirectory = GitFixture.copyTemplate(EMPTY_REPOSITORY);
    const gitOptions = { cwd: repositoryDirectory, stdio: "ignore" };

    try {
      for (const folder of ["app", "ação", "node_modules/installed"]) {
        fileSystem.mkdirSync(
          path.join(repositoryDirectory, "packages", folder),
          {
            recursive: true,
          },
        );
      }

      for (const [manifestPath, name] of [
        ["package.json", "root-name"],
        ["packages/app/package.json", "app-name"],
        ["packages/ação/package.json", "accent-name"],
        ["packages/node_modules/installed/package.json", "installed-name"],
      ]) {
        fileSystem.writeFileSync(
          path.join(repositoryDirectory, manifestPath),
          JSON.stringify({ dependencies: { [name]: "^1.0.0" } }),
        );
      }

      execFileSync("git", ["add", "."], gitOptions);

      const reading = CheckDependencies.readManifests(repositoryDirectory, {
        isStrict: false,
        isBaseMode: false,
        baseRef: null,
      });

      const expectedManifests = [
        ["package.json", ["root-name"]],
        ["packages/app/package.json", ["app-name"]],
        ["packages/ação/package.json", ["accent-name"]],
      ];

      const actualManifests = reading.manifests.map((manifest) => [
        manifest.path,
        manifest.added.map(({ name }) => name),
      ]);

      assert.deepEqual(actualManifests, expectedManifests);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });

  it("asks an unreachable registry once across manifests, and names each manifest", async () => {
    const asked = [];
    const manifests = ["a/package.json", "b/package.json"].map(
      (manifestPath, index) => ({
        path: manifestPath,
        ecosystem: "npm",
        added: [
          {
            name: `name-${index}`,
            spec: "^1.0.0",
            target: `name-${index}`,
            line: index === 0 ? null : 7,
          },
        ],
        privateSource: null,
      }),
    );

    const verdict = await CheckDependencies.judgeManifests({
      manifests,
      lookUps: {
        npm: (name) => {
          asked.push(name);

          const answer = { outcome: "unreachable" };
          return answer;
        },
      },
      now: NOW,
      isStrict: true,
    });

    const expectedResult = [["name-0"], 1, true, true];
    const actualResult = [
      asked,
      verdict.exitCode,
      verdict.message.includes("a/package.json: name-0: the registry"),
      verdict.message.includes("b/package.json:7: name-1: the registry"),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("skips a manifest routed to a private source without asking", async () => {
    const asked = [];
    const verdict = await CheckDependencies.judgeManifests({
      manifests: [
        {
          path: "package.json",
          ecosystem: "npm",
          added: [{ name: "x", spec: "^1.0.0", target: "x", line: null }],
          privateSource: "it names a private index",
        },
      ],
      lookUps: { npm: (name) => asked.push(name) },
      now: NOW,
      isStrict: true,
    });

    const expectedResult = [[], 0, true];
    const actualResult = [
      asked,
      verdict.exitCode,
      verdict.message.includes(
        "package.json: it names a private index; skipped, no name looked up",
      ),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });
});

async function runGit(repositoryDirectory, gitArguments) {
  await GitFixture.runFixtureGit(repositoryDirectory, gitArguments);
}

/**
 * why: writeFiles stages what it writes, so the commit follows it with no
 * second `git add`.
 */
async function makeRepository(committedFiles) {
  const repositoryDirectory = GitFixture.copyTemplate(EMPTY_REPOSITORY);

  await writeFiles(repositoryDirectory, committedFiles);
  await runGit(repositoryDirectory, ["commit", "-qm", "x"]);

  const committedDirectory = repositoryDirectory;
  return committedDirectory;
}

async function writeFiles(repositoryDirectory, files) {
  for (const [filePath, text] of Object.entries(files)) {
    fileSystem.mkdirSync(
      path.dirname(path.join(repositoryDirectory, filePath)),
      {
        recursive: true,
      },
    );

    fileSystem.writeFileSync(path.join(repositoryDirectory, filePath), text);
  }

  await runGit(repositoryDirectory, ["add", "."]);
}

const STAGED = { isStrict: false, isBaseMode: false, baseRef: null };

/**
 * why: the reader that records each git call and still runs it, so a test
 * counts the processes a reading starts without changing what it reads.
 */
function recordGitCalls(calls, failingCommand = null) {
  const recordingReader = (directory, gitArguments, batchInput) => {
    const command = gitArguments.slice(0, 2).join(" ");

    calls.push(command);

    const output =
      command === failingCommand
        ? null
        : CheckDependencies.readGit(directory, gitArguments, batchInput);

    return output;
  };

  return recordingReader;
}

function listAddedNames(reading) {
  const addedNames = reading.manifests.map((manifest) => [
    manifest.path,
    manifest.added.map(({ name }) => name),
  ]);

  return addedNames;
}

describe(
  "check-dependencies, git read in one batch per side",
  {
    concurrency: true,
  },
  () => {
    const CHANGED_FILES = {
      "package.json": JSON.stringify({
        dependencies: { kept: "^1.0.0", "root-added": "^1.0.0" },
      }),
      "my app/package.json": JSON.stringify({
        dependencies: { "spaced-added": "^1.0.0" },
      }),
      "ação/package.json": JSON.stringify({
        dependencies: { "accent-added": "^1.0.0" },
      }),
    };

    // why: git lists paths in byte order.
    const EXPECTED_NAMES = [
      ["ação/package.json", ["accent-added"]],
      ["my app/package.json", ["spaced-added"]],
      ["package.json", ["root-added"]],
    ];

    async function stageChange() {
      const repositoryDirectory = await makeRepository({
        "package.json": JSON.stringify({ dependencies: { kept: "^1.0.0" } }),
      });

      await writeFiles(repositoryDirectory, CHANGED_FILES);

      const stagedDirectory = repositoryDirectory;
      return stagedDirectory;
    }

    it("reads three changed manifests with one rev-parse, one diff, one batch per side and one listing", async () => {
      const repositoryDirectory = await stageChange();
      const calls = [];

      try {
        const reading = CheckDependencies.readManifests(
          repositoryDirectory,
          STAGED,
          recordGitCalls(calls),
        );

        const expectedResult = [
          [
            "rev-parse --git-dir",
            "diff -z",
            "cat-file --batch",
            "cat-file --batch",
            "ls-files -z",
          ],
          EXPECTED_NAMES,
        ];

        const actualResult = [calls, listAddedNames(reading)];

        assert.deepEqual(actualResult, expectedResult);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("reads every name of a manifest new in this change as added", async () => {
      const repositoryDirectory = await makeRepository({ "README.md": "x\n" });

      try {
        await writeFiles(repositoryDirectory, {
          "package.json": JSON.stringify({
            dependencies: { first: "^1.0.0", second: "^2.0.0" },
          }),
        });

        const reading = CheckDependencies.readManifests(
          repositoryDirectory,
          STAGED,
        );

        const expectedNames = [["package.json", ["first", "second"]]];
        const actualNames = listAddedNames(reading);

        assert.deepEqual(actualNames, expectedNames);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("reads a manifest that was a folder before the change as new, and the next one from the batch", async () => {
      const repositoryDirectory = await makeRepository({
        "package.json/readme.txt": "x\n",
        "z/package.json": JSON.stringify({ dependencies: { kept: "^1.0.0" } }),
      });

      const calls = [];

      try {
        fileSystem.rmSync(path.join(repositoryDirectory, "package.json"), {
          recursive: true,
        });

        await writeFiles(repositoryDirectory, {
          "package.json": JSON.stringify({ dependencies: { first: "^1.0.0" } }),
          "z/package.json": JSON.stringify({
            dependencies: { kept: "^1.0.0", later: "^1.0.0" },
          }),
        });

        const reading = CheckDependencies.readManifests(
          repositoryDirectory,
          STAGED,
          recordGitCalls(calls),
        );

        const expectedResult = [
          0,
          [
            ["package.json", ["first"]],
            ["z/package.json", ["later"]],
          ],
        ];

        const actualResult = [
          calls.filter((command) => command === "cat-file blob").length,
          listAddedNames(reading),
        ];

        assert.deepEqual(actualResult, expectedResult);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("reads each file alone, to the same verdict, when the batch fails", async () => {
      const repositoryDirectory = await stageChange();
      const calls = [];

      try {
        const reading = CheckDependencies.readManifests(
          repositoryDirectory,
          STAGED,
          recordGitCalls(calls, "cat-file --batch"),
        );

        // why: two sides of three manifests, then each one read as a package
        // of this repository.
        const expectedResult = [9, EXPECTED_NAMES];
        const actualResult = [
          calls.filter((command) => command === "cat-file blob").length,
          listAddedNames(reading),
        ];

        assert.deepEqual(actualResult, expectedResult);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });
  },
);

describe(
  "check-dependencies, the npm packages of this repository",
  { concurrency: true },
  () => {
    const COMMITTED_FILES = {
      "package.json": JSON.stringify({ dependencies: { kept: "^1.0.0" } }),
      "packages/lib/package.json": JSON.stringify({ name: "@acme/lib" }),
      "packages/ação/package.json": JSON.stringify({ name: "acme-tool" }),
      "packages/own/package.json": JSON.stringify({ name: "own-alias" }),
      "packages/broken/package.json": "{",
    };

    const CHANGED_FILES = {
      "package.json": JSON.stringify({
        dependencies: {
          kept: "^1.0.0",
          "@acme/lib": "^1.0.0",
          "acme-tool": "*",
          aliased: "npm:@acme/lib@1",
          "own-alias": "npm:own-alias@1",
          "public-name": "^1.0.0",
        },
      }),
    };

    const EXPECTED_ENTRIES = [
      ["@acme/lib", null, "a package of this repository"],
      ["acme-tool", null, "a package of this repository"],
      ["aliased", "@acme/lib", null],
      ["own-alias", "own-alias", null],
      ["public-name", "public-name", null],
    ];

    const listEntries = (reading) => {
      const entries = reading.manifests.flatMap(({ added }) =>
        added.map(({ name, target, skipReason }) => [name, target, skipReason]),
      );

      return entries;
    };

    it("reads a staged manifest that starts with a byte order mark", async () => {
      const repositoryDirectory = await makeRepository({ "README.md": "x\n" });
      const markedManifest = `\uFEFF${CHANGED_FILES["package.json"]}`;
      const isBatchRead = [true, false];

      try {
        await writeFiles(repositoryDirectory, {
          "package.json": markedManifest,
        });

        const expectedNames = isBatchRead.map(() => [
          "kept",
          "@acme/lib",
          "acme-tool",
          "aliased",
          "own-alias",
          "public-name",
        ]);

        const actualNames = isBatchRead.map((isBatch) => {
          const reading = CheckDependencies.readManifests(
            repositoryDirectory,
            STAGED,
            isBatch ? undefined : recordGitCalls([], "cat-file --batch"),
          );

          const names = listEntries(reading).map(([name]) => name);
          return names;
        });

        assert.deepEqual(actualNames, expectedNames);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("names a sibling written as a version range, and reads the siblings in one batch", async () => {
      const repositoryDirectory = await makeRepository(COMMITTED_FILES);
      const calls = [];

      try {
        await writeFiles(repositoryDirectory, CHANGED_FILES);

        const reading = CheckDependencies.readManifests(
          repositoryDirectory,
          STAGED,
          recordGitCalls(calls),
        );

        const expectedResult = [
          EXPECTED_ENTRIES,
          [
            "rev-parse --git-dir",
            "diff -z",
            "cat-file --batch",
            "cat-file --batch",
            "ls-files -z",
            "cat-file --batch",
          ],
        ];

        const actualResult = [listEntries(reading), calls];

        assert.deepEqual(actualResult, expectedResult);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("names a sibling in base mode too", async () => {
      const repositoryDirectory = await makeRepository(COMMITTED_FILES);

      try {
        await writeFiles(repositoryDirectory, CHANGED_FILES);

        const reading = CheckDependencies.readManifests(repositoryDirectory, {
          isStrict: false,
          isBaseMode: true,
          baseRef: "HEAD",
        });

        const expectedEntries = EXPECTED_ENTRIES;
        const actualEntries = listEntries(reading);

        assert.deepEqual(actualEntries, expectedEntries);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("asks nothing when git cannot list the packages", async () => {
      const repositoryDirectory = await makeRepository(COMMITTED_FILES);

      try {
        await writeFiles(repositoryDirectory, CHANGED_FILES);

        const reading = CheckDependencies.readManifests(
          repositoryDirectory,
          STAGED,
          recordGitCalls([], "ls-files -z"),
        );

        const expectedReading = {
          kind: "unreadable",
          reason:
            "git could not list this repository's packages; not verified.",
          isFatal: false,
        };

        const actualReading = reading;

        assert.deepEqual(actualReading, expectedReading);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("lists no sibling when the change adds no npm name", async () => {
      const repositoryDirectory = await makeRepository(COMMITTED_FILES);
      const calls = [];

      try {
        await writeFiles(repositoryDirectory, {
          "package.json": JSON.stringify({ dependencies: {} }),
        });

        CheckDependencies.readManifests(
          repositoryDirectory,
          STAGED,
          recordGitCalls(calls),
        );

        const expectedListings = [];
        const actualListings = calls.filter((command) =>
          command.startsWith("ls-files"),
        );

        assert.deepEqual(actualListings, expectedListings);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("asks each manifest's names where its own .npmrc applies", async () => {
      const manifestText = JSON.stringify({ dependencies: { fresh: "1" } });
      const repositoryDirectory = await makeRepository({ "README.md": "x\n" });

      try {
        await writeFiles(repositoryDirectory, {
          "package.json": manifestText,
          "apps/web/package.json": manifestText,
          "apps/web/.npmrc": "registry=https://corp.invalid/\n",
          "apps/web/inner/package.json": manifestText,
        });

        const reading = CheckDependencies.readManifests(
          repositoryDirectory,
          STAGED,
        );

        const expectedFolders = [
          ["apps/web/inner/package.json", "apps/web"],
          ["apps/web/package.json", "apps/web"],
          ["package.json", ""],
        ];

        const realRoot = fileSystem.realpathSync.native(repositoryDirectory);
        const actualFolders = reading.manifests.map((manifest) => [
          manifest.path,
          path
            .relative(
              realRoot,
              fileSystem.realpathSync.native(manifest.registryFolder),
            )
            .replaceAll("\\", "/"),
        ]);

        assert.deepEqual(actualFolders, expectedFolders);
      } finally {
        fileSystem.rmSync(repositoryDirectory, {
          recursive: true,
          force: true,
        });
      }
    });

    it("stops asking only the registry that did not answer, and passes its folder on", async () => {
      const asked = [];
      const makeManifest = (manifestPath, registryFolder, names) => {
        const manifest = {
          path: manifestPath,
          ecosystem: "npm",
          added: names.map((name) => ({ name, spec: "1", target: name })),
          privateSource: null,
          registryFolder,
        };

        return manifest;
      };

      await CheckDependencies.judgeManifests({
        manifests: [
          makeManifest("a/package.json", "/a", ["one", "two"]),
          makeManifest("package.json", "/", ["three"]),
        ],
        lookUps: {
          npm: (name, { registryFolder }) => {
            asked.push([name, registryFolder]);

            const answer = { outcome: "unreachable" };
            return answer;
          },
        },
        now: NOW,
        isStrict: false,
      });

      const expectedAsked = [
        ["one", "/a"],
        ["three", "/"],
      ];

      const actualAsked = asked;

      assert.deepEqual(actualAsked, expectedAsked);
    });
  },
);

/**
 * why: each test owns its repository and leaves the environment alone, so the
 * git calls that build one overlap with the reads of another.
 */
describe("check-dependencies, Python manifests", { concurrency: true }, () => {
  it("refuses an unknown name with its file and line, read through an include once", async () => {
    const repositoryDirectory = await makeRepository({
      "requirements.txt":
        "-r requirements-dev.txt\n-r extra/dev.txt\nrequests\n",
      "requirements-dev.txt": "pytest\n",
      "extra/dev.txt": "flake8\n",
    });

    const asked = [];

    try {
      await writeFiles(repositoryDirectory, {
        "requirements.txt":
          "-r requirements-dev.txt\n-r extra/dev.txt\nrequests\nunknown-name\npkg @ https://specdrivenguide.org/pkg.zip\n",
        "requirements-dev.txt": "pytest\nother_Unknown\n",
        "extra/dev.txt": "flake8\nvia-include\n",
      });

      const reading = CheckDependencies.readManifests(
        repositoryDirectory,
        STAGED,
      );

      const verdict = await CheckDependencies.judgeManifests({
        manifests: reading.manifests,
        lookUps: {
          pypi: (name) => {
            asked.push(name);

            const answer = { outcome: "missing" };
            return answer;
          },
        },
        now: NOW,
        isStrict: false,
      });

      const expectedResult = [
        ["other-unknown", "via-include", "unknown-name"],
        1,
        1,
        true,
        true,
      ];

      const actualResult = [
        asked,
        verdict.exitCode,
        verdict.message.split("requirements-dev.txt:2: other-unknown: not on")
          .length - 1,
        verdict.message.includes("requirements.txt:4: unknown-name: not on"),
        verdict.message.includes(
          "requirements.txt:5: pkg: a URL requirement, not looked up",
        ),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });

  it("skips a file staged alone when the parent that includes it names an index", async () => {
    const repositoryDirectory = await makeRepository({
      "requirements.txt":
        "--extra-index-url https://pypi.example\n-r requirements-dev.txt\n",
      "requirements-dev.txt": "pytest\n",
    });

    const asked = [];

    try {
      await writeFiles(repositoryDirectory, {
        "requirements-dev.txt": "pytest\ninternal-lib\n",
      });

      const reading = CheckDependencies.readManifests(
        repositoryDirectory,
        STAGED,
      );

      const verdict = await CheckDependencies.judgeManifests({
        manifests: reading.manifests,
        lookUps: { pypi: (name) => asked.push(name) },
        now: NOW,
        isStrict: true,
      });

      const expectedResult = [[], 0, true];
      const actualResult = [
        asked,
        verdict.exitCode,
        verdict.message.includes(
          "requirements-dev.txt: it is included by requirements.txt, where it names a package source",
        ),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });

  it("reads an include that names a folder as not there, before the change too", async () => {
    const repositoryDirectory = await makeRepository({
      "requirements.txt": "-r wheels\n",
      "wheels/ghost-name": "x\n",
    });

    try {
      await writeFiles(repositoryDirectory, {
        "requirements.txt": "-r wheels\nghost-name\n",
      });

      const reading = CheckDependencies.readManifests(
        repositoryDirectory,
        STAGED,
      );

      const expectedEntries = [["ghost-name", null]];
      const actualEntries = reading.manifests[0].added.map(
        ({ name, skipReason }) => [name, skipReason],
      );

      assert.deepEqual(actualEntries, expectedEntries);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });

  it("does not read, in base mode, an include that links outside the repository", async (testContext) => {
    const repositoryDirectory = await makeRepository({ "README.md": "x\n" });
    const outsideFile = path.join(
      fileSystem.mkdtempSync(path.join(os.tmpdir(), "sdg-outside-")),
      "secret.txt",
    );

    try {
      fileSystem.writeFileSync(outsideFile, "secret-name\n");

      try {
        fileSystem.symlinkSync(
          path.dirname(outsideFile),
          path.join(repositoryDirectory, "outside-link"),
          "junction",
        );
      } catch (error) {
        testContext.skip(`cannot create a folder link here (${error.code})`);
        return;
      }

      await writeFiles(repositoryDirectory, {
        "requirements.txt": "-r outside-link/secret.txt\n",
      });

      const reading = CheckDependencies.readManifests(repositoryDirectory, {
        isStrict: false,
        isBaseMode: true,
        baseRef: "HEAD",
      });

      const expectedEntries = [
        ["-r outside-link/secret.txt", "an include that is not there"],
      ];

      const actualEntries = reading.manifests[0].added.map(
        ({ name, skipReason }) => [name, skipReason],
      );

      assert.deepEqual(actualEntries, expectedEntries);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
      fileSystem.rmSync(path.dirname(outsideFile), {
        recursive: true,
        force: true,
      });
    }
  });

  it("skips a requirements file with an extra index, and asks nothing", async () => {
    const repositoryDirectory = await makeRepository({
      "pyproject.toml": '[project]\nname = "demo"\n',
    });

    const asked = [];

    try {
      await writeFiles(repositoryDirectory, {
        "requirements.txt":
          "--extra-index-url https://pypi.example\ninternal-tool\n",
      });

      const reading = CheckDependencies.readManifests(
        repositoryDirectory,
        STAGED,
      );

      const verdict = await CheckDependencies.judgeManifests({
        manifests: reading.manifests,
        lookUps: { pypi: (name) => asked.push(name) },
        now: NOW,
        isStrict: true,
      });

      const expectedResult = [[], 0, true];
      const actualResult = [
        asked,
        verdict.exitCode,
        verdict.message.includes(
          "requirements.txt: it names a package source (--extra-index-url at requirements.txt:1); skipped, no name looked up",
        ),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });
});

describe("check-dependencies, Cargo manifests", { concurrency: true }, () => {
  it("skips a Cargo.toml when a folder above the repository replaces crates.io", async () => {
    const parentDirectory = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-check-dependencies-parent-"),
    );

    const repositoryDirectory = path.join(parentDirectory, "repo");
    const asked = [];

    try {
      fileSystem.mkdirSync(path.join(parentDirectory, ".cargo"));
      fileSystem.writeFileSync(
        path.join(parentDirectory, ".cargo", "config.toml"),
        '[source.crates-io]\nreplace-with = "company"\n',
      );

      fileSystem.cpSync(EMPTY_REPOSITORY, repositoryDirectory, {
        recursive: true,
      });

      await writeFiles(repositoryDirectory, {
        "Cargo.toml": '[dependencies]\nacme-core = "1"\n',
      });

      const reading = CheckDependencies.readManifests(
        repositoryDirectory,
        STAGED,
      );

      const verdict = await CheckDependencies.judgeManifests({
        manifests: reading.manifests,
        lookUps: { crates: (name) => asked.push(name) },
        now: NOW,
        isStrict: true,
      });

      const expectedResult = [[], 0, true];
      const actualResult = [
        asked,
        verdict.exitCode,
        verdict.message.includes(
          "Cargo.toml: a Cargo config outside the repository replaces crates.io with the source company",
        ),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      fileSystem.rmSync(parentDirectory, { recursive: true, force: true });
    }
  });

  it("skips a Cargo.toml whose repository replaces crates.io, and asks nothing", async () => {
    const repositoryDirectory = await makeRepository({
      ".cargo/config.toml":
        '[source.crates-io]\nreplace-with = "company"\n[source.company]\nregistry = "sparse+https://crates.example/"\n',
    });

    const asked = [];

    try {
      await writeFiles(repositoryDirectory, {
        "crates/demo/Cargo.toml": '[dependencies]\nacme-core = "1"\n',
      });

      const reading = CheckDependencies.readManifests(
        repositoryDirectory,
        STAGED,
      );

      const verdict = await CheckDependencies.judgeManifests({
        manifests: reading.manifests,
        lookUps: { crates: (name) => asked.push(name) },
        now: NOW,
        isStrict: true,
      });

      const expectedResult = [[], 0, true];
      const actualResult = [
        asked,
        verdict.exitCode,
        verdict.message.includes(
          "crates/demo/Cargo.toml: .cargo/config.toml replaces crates.io with the source company; skipped, no name looked up",
        ),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });

  it("refuses an unknown crate with its line, asks a renamed one by its real name, and leaves the rest alone", async () => {
    const repositoryDirectory = await makeRepository({
      "crates/demo/Cargo.toml":
        '[package]\nname = "demo"\n[dependencies]\nserde = "1"\n',
    });

    const asked = [];

    try {
      await writeFiles(repositoryDirectory, {
        "crates/demo/Cargo.toml": [
          "[package]",
          'name = "demo"',
          "[dependencies]",
          'serde = "1"',
          'unknown-crate = "0.1"',
          'json = { package = "serde_json", version = "1" }',
          'remote = { git = "https://specdrivenguide.org/remote" }',
          'internal = { version = "1", registry = "company" }',
        ].join("\n"),
      });

      const reading = CheckDependencies.readManifests(
        repositoryDirectory,
        STAGED,
      );

      const verdict = await CheckDependencies.judgeManifests({
        manifests: reading.manifests,
        lookUps: {
          crates: (name) => {
            asked.push(name);

            const answer =
              name === "serde_json"
                ? { outcome: "found", createdAt: OLD_DATE }
                : { outcome: "missing" };

            return answer;
          },
        },
        now: NOW,
        isStrict: false,
      });

      const expectedResult = [
        ["unknown-crate", "serde_json"],
        1,
        true,
        true,
        true,
      ];

      const actualResult = [
        asked,
        verdict.exitCode,
        verdict.message.includes(
          "crates/demo/Cargo.toml:5: unknown-crate: not on the registry",
        ),
        verdict.message.includes(
          "crates/demo/Cargo.toml:7: remote: a git dependency, not looked up",
        ),
        verdict.message.includes(
          "crates/demo/Cargo.toml:8: internal: a dependency on the registry company, not looked up",
        ),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });
});

describe("check-dependencies, go.mod", () => {
  it("warns on a module the proxy does not know, never refuses, and skips a GOPRIVATE one", async () => {
    const repositoryDirectory = await makeRepository({
      "go.mod": "module specdrivenguide.org/demo\n\ngo 1.22\n",
    });

    const asked = [];
    // why: the machine's own Go settings would route or skip the manifest;
    // the test sets each one, and GOENV=off keeps `go env -w`'s file out.
    const goSettings = {
      GOPRIVATE: "corp.example",
      GONOPROXY: "",
      GOPROXY: "",
      GOENV: "off",
    };

    const savedSettings = Object.fromEntries(
      Object.keys(goSettings).map((key) => [key, process.env[key]]),
    );

    Object.assign(process.env, goSettings);

    try {
      await writeFiles(repositoryDirectory, {
        "go.mod": [
          "module specdrivenguide.org/demo",
          "",
          "go 1.22",
          "",
          "require (",
          "\tgithub.com/zz-unknown/module v0.1.0",
          "\tcorp.example/lib v1.0.0",
          "\tmycompany/internal v1.0.0",
          "\tgolang.org/x/text v0.14.0",
          ")",
        ].join("\n"),
      });

      const reading = CheckDependencies.readManifests(
        repositoryDirectory,
        STAGED,
      );

      const verdict = await CheckDependencies.judgeManifests({
        manifests: reading.manifests,
        lookUps: {
          go: (name) => {
            asked.push(name);

            const answer =
              name === "golang.org/x/text"
                ? { outcome: "found" }
                : { outcome: "missing" };

            return answer;
          },
        },
        now: NOW,
        isStrict: true,
      });

      const expectedResult = [
        ["github.com/zz-unknown/module", "golang.org/x/text"],
        0,
        true,
        true,
        true,
      ];

      const actualResult = [
        asked,
        verdict.exitCode,
        verdict.message.includes(
          "go.mod:6: github.com/zz-unknown/module: unknown to the public proxy. A warning, not a refusal",
        ),
        verdict.message.includes(
          "go.mod:7: corp.example/lib: a private module (GOPRIVATE or GONOPROXY), not looked up",
        ),
        verdict.message.includes(
          "go.mod:8: mycompany/internal: not a valid Go package name. A warning, not a refusal",
        ),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      for (const [key, value] of Object.entries(savedSettings)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }

      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });
});

describe("check-dependencies, pom.xml and *.csproj", () => {
  it("refuses an unknown artifact and an unknown package with their lines, and skips what is routed or unresolved", async () => {
    const repositoryDirectory = await makeRepository({
      "README.md": "demo\n",
    });

    const asked = [];
    // why: the machine's own Maven and NuGet settings would route the files;
    // the test points every folder they are read from at an empty one.
    const userSettings = {
      HOME: repositoryDirectory,
      USERPROFILE: repositoryDirectory,
      APPDATA: repositoryDirectory,
      MAVEN_HOME: "",
      M2_HOME: "",
    };

    const savedSettings = Object.fromEntries(
      Object.keys(userSettings).map((key) => [key, process.env[key]]),
    );

    Object.assign(process.env, userSettings);

    try {
      await writeFiles(repositoryDirectory, {
        "app/pom.xml": [
          "<project>",
          "  <groupId>org.demo</groupId>",
          "  <artifactId>app</artifactId>",
          "  <dependencies>",
          "    <dependency>",
          "      <groupId>com.google.guava</groupId>",
          "      <artifactId>guava</artifactId>",
          "    </dependency>",
          "    <dependency>",
          "      <groupId>com.unknown</groupId>",
          "      <artifactId>made-up</artifactId>",
          "    </dependency>",
          "    <dependency>",
          "      <groupId>${missing.group}</groupId>",
          "      <artifactId>lost</artifactId>",
          "    </dependency>",
          "  </dependencies>",
          "</project>",
        ].join("\n"),
        "src/App/App.csproj": [
          '<Project Sdk="Microsoft.NET.Sdk">',
          "  <ItemGroup>",
          '    <PackageReference Include="Newtonsoft.Json" Version="13.0.3" />',
          '    <PackageReference Include="Made.Up.Package" Version="1.0.0" />',
          "  </ItemGroup>",
          "</Project>",
        ].join("\n"),
        "internal/Lib/Lib.csproj":
          '<Project><ItemGroup><PackageReference Include="Corp.Internal" /></ItemGroup></Project>',
        "internal/NuGet.Config":
          '<configuration><packageSources><add key="corp" value="https://nuget.corp.example/v3/index.json" /></packageSources></configuration>',
      });

      const reading = CheckDependencies.readManifests(
        repositoryDirectory,
        STAGED,
      );

      const known = new Set(["com.google.guava:guava", "Newtonsoft.Json"]);
      const lookUp = (name) => {
        asked.push(name);

        const answer = known.has(name)
          ? { outcome: "found" }
          : { outcome: "missing" };

        return answer;
      };

      const verdict = await CheckDependencies.judgeManifests({
        manifests: reading.manifests,
        lookUps: { maven: lookUp, nuget: lookUp },
        now: NOW,
        isStrict: true,
      });

      const expectedResult = [
        [
          "com.google.guava:guava",
          "com.unknown:made-up",
          "Newtonsoft.Json",
          "Made.Up.Package",
        ],
        1,
        true,
        true,
        true,
        true,
      ];

      const actualResult = [
        asked,
        verdict.exitCode,
        verdict.message.includes(
          "app/pom.xml:9: com.unknown:made-up: not on the registry",
        ),
        verdict.message.includes(
          "app/pom.xml:13: ${missing.group}:lost: a property this file does not define, not verified, not looked up",
        ),
        verdict.message.includes(
          "src/App/App.csproj:4: Made.Up.Package: not on the registry",
        ),
        verdict.message.includes(
          "internal/Lib/Lib.csproj: internal/NuGet.Config names a package source other than nuget.org; skipped, no name looked up",
        ),
      ];

      assert.deepEqual(actualResult, expectedResult);
    } finally {
      for (const [key, value] of Object.entries(savedSettings)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }

      fileSystem.rmSync(repositoryDirectory, { recursive: true, force: true });
    }
  });
});
