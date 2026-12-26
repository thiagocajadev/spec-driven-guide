import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Ceilings } from "./ceilings.mjs";
import { GitFixture } from "../../../../tests/support/git-fixture.mjs";

const {
  GUARDED_CEILINGS,
  judgeRatchet,
  readBaselineRef,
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

const { runFixtureGit: runGit } = GitFixture;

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

function judgeRepository(directory, ceilings, baselineRef = BASELINE_REF) {
  const files = [...new Set(ceilings.map((ceiling) => ceiling.file))];
  const headTexts = readCommittedFiles(directory, files);
  const baselineTexts = readCommittedFiles(directory, files, baselineRef);

  const gaps = judgeRatchet({
    ceilings,
    readHeadText: (file) => headTexts.get(file),
    readBaselineText: (file) => baselineTexts.get(file),
    approved: readApprovedCeilings(directory, baselineRef),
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

  it("refuses on a push the raise that origin/main already holds", async () => {
    const directory = await makeRepository({
      raisedTo: 120,
      message: "feat: grow the sample",
    });

    await runGit(directory, ["update-ref", "refs/remotes/origin/main", "HEAD"]);

    const pushBaseline = readBaselineRef({ CEILING_BASELINE: "HEAD~1" });
    const expectedGapCounts = { onOwnCommit: 0, onCommitBefore: 1 };
    const actualGapCounts = {
      onOwnCommit: judgeRepository(directory, SAMPLE_CEILINGS).length,
      onCommitBefore: judgeRepository(directory, SAMPLE_CEILINGS, pushBaseline)
        .length,
    };

    fileSystem.rmSync(directory, { recursive: true, force: true });

    assert.deepEqual(actualGapCounts, expectedGapCounts);
  });

  it("reads origin/main where the CI names no other commit", () => {
    const expectedRefs = [BASELINE_REF, BASELINE_REF, "abc123"];
    const actualRefs = [
      {},
      { CEILING_BASELINE: "" },
      { CEILING_BASELINE: "abc123" },
    ].map(readBaselineRef);

    assert.deepEqual(actualRefs, expectedRefs);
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

  // why: a commit the CI names and git cannot find throws in the reading below,
  // since a skip there would be the silent pass this baseline exists to end.
  it("holds every ceiling of this repository to its baseline", (context) => {
    const baselineRef = readBaselineRef(process.env);
    const isDefaultRef = baselineRef === BASELINE_REF;

    if (isDefaultRef && !hasBaseline(REPOSITORY_ROOT)) {
      context.skip("no origin/main ref: the ratchet has no baseline here");
      return;
    }

    const expectedGaps = [];
    const actualGaps = judgeRepository(
      REPOSITORY_ROOT,
      GUARDED_CEILINGS,
      baselineRef,
    );

    assert.deepEqual(actualGaps, expectedGaps);
  });
});
