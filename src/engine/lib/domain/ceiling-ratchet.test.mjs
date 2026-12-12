import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { Ceilings } from "./ceilings.mjs";

const {
  GUARDED_CEILINGS,
  judgeRatchet,
  hasBaseline,
  BASELINE_REF,
  readCommittedFile,
  readApprovedCeilings,
} = Ceilings;

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

const SAMPLE_FILE = "budget.test.mjs";
const SAMPLE_CEILINGS = [{ file: SAMPLE_FILE, constant: "SAMPLE_BYTES" }];

function runGit(directory, gitArguments) {
  execFileSync("git", gitArguments, { cwd: directory, stdio: "ignore" });
}

function commitSample(directory, { value, message }) {
  fileSystem.writeFileSync(
    path.join(directory, SAMPLE_FILE),
    `const SAMPLE_BYTES = ${value};\n`,
  );

  runGit(directory, ["add", SAMPLE_FILE]);
  runGit(directory, ["commit", "--quiet", "--no-verify", "-m", message]);
}

/**
 * why: a temp repository with `origin/main` as a remote-tracking ref holds the
 * baseline, so the test reads git the way the real check does.
 */
function makeRepository({ raisedTo, message }) {
  const directory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-ratchet-"),
  );

  runGit(directory, ["init", "--quiet", "--initial-branch=main"]);
  runGit(directory, ["config", "user.email", "test@example.com"]);
  runGit(directory, ["config", "user.name", "Ratchet Test"]);
  runGit(directory, ["config", "commit.gpgsign", "false"]);
  commitSample(directory, { value: 100, message: "test: baseline" });
  runGit(directory, ["update-ref", "refs/remotes/origin/main", "HEAD"]);
  commitSample(directory, { value: raisedTo, message });

  return directory;
}

function judgeRepository(directory, ceilings) {
  const gaps = judgeRatchet({
    ceilings,
    readHeadText: (file) => readCommittedFile(directory, file),
    readBaselineText: (file) =>
      readCommittedFile(directory, file, BASELINE_REF),
    approved: readApprovedCeilings(directory),
  });

  return gaps;
}

describe("Ceiling ratchet against origin/main", () => {
  it("refuses a raise committed without the trailer", () => {
    const directory = makeRepository({
      raisedTo: 120,
      message: "feat: grow the sample",
    });

    const expectedGapCount = 1;
    const actualGapCount = judgeRepository(directory, SAMPLE_CEILINGS).length;

    fileSystem.rmSync(directory, { recursive: true, force: true });

    assert.equal(actualGapCount, expectedGapCount);
  });

  it("accepts a raise committed with the trailer", () => {
    const directory = makeRepository({
      raisedTo: 120,
      message: "feat: grow the sample\n\nCeiling-Approved: SAMPLE_BYTES",
    });

    const expectedGaps = [];
    const actualGaps = judgeRepository(directory, SAMPLE_CEILINGS);

    fileSystem.rmSync(directory, { recursive: true, force: true });

    assert.deepEqual(actualGaps, expectedGaps);
  });

  it("accepts a lowered ceiling and a file new on this branch", () => {
    const directory = makeRepository({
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

  it("has no baseline in a shallow clone, whose history it cannot read", () => {
    const source = makeRepository({ raisedTo: 120, message: "feat: grow" });
    const clone = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-shallow-"),
    );

    runGit(clone, [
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
