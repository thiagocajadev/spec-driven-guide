import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import { Ceilings } from "./ceilings.mjs";

const {
  GUARDED_CEILINGS,
  judgeRatchet,
  hasBaseline,
  BASELINE_REF,
  readCommittedFiles,
  readApprovedCeilings,
} = Ceilings;

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

const SAMPLE_FILE = "budget.test.mjs";
const SAMPLE_CEILINGS = [{ file: SAMPLE_FILE, constant: "SAMPLE_BYTES" }];

/**
 * why: the identity and the signing switch travel in the environment, which
 * git reads on every call, instead of three `git config` processes per repository.
 */
const FIXTURE_GIT_ENVIRONMENT = {
  ...process.env,
  GIT_AUTHOR_NAME: "Ratchet Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Ratchet Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
  GIT_CONFIG_COUNT: "1",
  GIT_CONFIG_KEY_0: "commit.gpgsign",
  GIT_CONFIG_VALUE_0: "false",
};

/**
 * why: async, so one test builds its repository while another reads its own;
 * a failing git call still fails the test, as execFileSync's throw did.
 */
function runGit(directory, gitArguments) {
  const gitRun = new Promise((resolve, reject) => {
    const child = spawn("git", gitArguments, {
      cwd: directory,
      stdio: "ignore",
      env: FIXTURE_GIT_ENVIRONMENT,
    });

    child.on("error", reject);
    child.on("close", (status) => {
      if (status === 0) {
        resolve();
        return;
      }

      reject(new Error(`git ${gitArguments.join(" ")} exited ${status}`));
    });
  });

  return gitRun;
}

async function commitSample(directory, { value, message }) {
  fileSystem.writeFileSync(
    path.join(directory, SAMPLE_FILE),
    `const SAMPLE_BYTES = ${value};\n`,
  );

  await runGit(directory, ["add", SAMPLE_FILE]);
  await runGit(directory, ["commit", "--quiet", "--no-verify", "-m", message]);
}

/**
 * why: a temp repository with `origin/main` as a remote-tracking ref holds the
 * baseline, so the test reads git the way the real check does.
 */
async function makeRepository({ raisedTo, message }) {
  const directory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-ratchet-"),
  );

  await runGit(directory, ["init", "--quiet", "--initial-branch=main"]);
  await commitSample(directory, { value: 100, message: "test: baseline" });
  await runGit(directory, ["update-ref", "refs/remotes/origin/main", "HEAD"]);
  await commitSample(directory, { value: raisedTo, message });

  return directory;
}

function judgeRepository(directory, ceilings) {
  const files = [...new Set(ceilings.map((ceiling) => ceiling.file))];
  const headTexts = readCommittedFiles(directory, files);
  const baselineTexts = readCommittedFiles(directory, files, BASELINE_REF);

  const gaps = judgeRatchet({
    ceilings,
    readHeadText: (file) => headTexts.get(file),
    readBaselineText: (file) => baselineTexts.get(file),
    approved: readApprovedCeilings(directory),
  });

  return gaps;
}

/**
 * why: each test builds its own repository and the last reads this one, so
 * they run at once.
 */
describe("Ceiling ratchet against origin/main", { concurrency: true }, () => {
  it("refuses a raise committed without the trailer", async () => {
    const directory = await makeRepository({
      raisedTo: 120,
      message: "feat: grow the sample",
    });

    const expectedGapCount = 1;
    const actualGapCount = judgeRepository(directory, SAMPLE_CEILINGS).length;

    fileSystem.rmSync(directory, { recursive: true, force: true });

    assert.equal(actualGapCount, expectedGapCount);
  });

  it("accepts a raise committed with the trailer", async () => {
    const directory = await makeRepository({
      raisedTo: 120,
      message: "feat: grow the sample\n\nCeiling-Approved: SAMPLE_BYTES",
    });

    const expectedGaps = [];
    const actualGaps = judgeRepository(directory, SAMPLE_CEILINGS);

    fileSystem.rmSync(directory, { recursive: true, force: true });

    assert.deepEqual(actualGaps, expectedGaps);
  });

  it("accepts a lowered ceiling and a file new on this branch", async () => {
    const directory = await makeRepository({
      raisedTo: 80,
      message: "feat: shrink the sample",
    });

    const expectedGaps = [];
    const actualGaps = judgeRepository(directory, [
      ...SAMPLE_CEILINGS,
      { file: "new-budget.test.mjs", constant: "SAMPLE_BYTES" },
    ]);

    fileSystem.rmSync(directory, { recursive: true, force: true });

    assert.deepEqual(actualGaps, expectedGaps);
  });

  it("throws on a ref that does not resolve, instead of reading every file as absent", async () => {
    const directory = await makeRepository({
      raisedTo: 120,
      message: "feat: grow the sample",
    });

    const readMissingRef = () =>
      readCommittedFiles(directory, [SAMPLE_FILE], "origin/no-such-branch");

    const expectedError = /rev-parse/;
    const actualThrow = () => {
      try {
        readMissingRef();
      } finally {
        fileSystem.rmSync(directory, { recursive: true, force: true });
      }
    };

    assert.throws(actualThrow, expectedError);
  });

  it("has no baseline in a shallow clone, whose history it cannot read", async () => {
    const source = await makeRepository({
      raisedTo: 120,
      message: "feat: grow",
    });

    const clone = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-shallow-"),
    );

    await runGit(clone, [
      "clone",
      "--quiet",
      "--depth",
      "1",
      `file://${source}`,
      ".",
    ]);

    const expectedBaselines = [true, false];
    const actualBaselines = [hasBaseline(source), hasBaseline(clone)];

    fileSystem.rmSync(source, { recursive: true, force: true });
    fileSystem.rmSync(clone, { recursive: true, force: true });

    assert.deepEqual(actualBaselines, expectedBaselines);
  });

  it("holds every ceiling of this repository to origin/main", (context) => {
    if (!hasBaseline(REPOSITORY_ROOT)) {
      context.skip("no origin/main ref: the ratchet has no baseline here");
      return;
    }

    const expectedGaps = [];
    const actualGaps = judgeRepository(REPOSITORY_ROOT, GUARDED_CEILINGS);

    assert.deepEqual(actualGaps, expectedGaps);
  });
});
