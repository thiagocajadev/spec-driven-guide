import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { AuditRunner } from "./audit-bundle.mjs";

const { judgePendingNarrative, pickResultIcon, describeCompliance } =
  AuditRunner;

const PASSED_ICON = "✅";

const PENDING_NARRATIVE =
  "- **`npm run gate` passes `npm audit` again.** The lockfile moved.";

describe("AuditRunner.judgePendingNarrative", () => {
  it("fails a pending narrative on the default branch, where the bump belongs", () => {
    const branchName = "main";

    const expectedIsFailure = true;
    const actual = judgePendingNarrative(PENDING_NARRATIVE, branchName);
    const actualIsFailure = actual.isFailure;

    assert.equal(actualIsFailure, expectedIsFailure);
  });

  /**
   * why: the ai-driven mode holds the bump for the developer until the final
   * report, so every commit on its branch carries a pending [Unreleased]. A
   * failure there turned the gate red on every ai-driven commit.
   */
  it("reports a pending narrative on an ai-driven branch as pending, not as a failure", () => {
    const branchName = "ai-driven/npm-audit-dev-deps";

    const expectedIsFailure = false;
    const expectedIsPending = true;
    const actual = judgePendingNarrative(PENDING_NARRATIVE, branchName);
    const actualIsFailure = actual.isFailure;
    const actualIsPending = actual.isPending;

    assert.equal(actualIsFailure, expectedIsFailure);
    assert.equal(actualIsPending, expectedIsPending);
  });

  it("does not exempt a branch that only contains the ai-driven name", () => {
    const branchName = "feature/ai-driven/npm-audit";

    const expectedIsFailure = true;
    const actual = judgePendingNarrative(PENDING_NARRATIVE, branchName);
    const actualIsFailure = actual.isFailure;

    assert.equal(actualIsFailure, expectedIsFailure);
  });

  it("does not exempt a bare ai-driven branch, which is not the mode's namespace", () => {
    const branchName = "ai-driven";

    const expectedIsFailure = true;
    const actual = judgePendingNarrative(PENDING_NARRATIVE, branchName);
    const actualIsFailure = actual.isFailure;

    assert.equal(actualIsFailure, expectedIsFailure);
  });

  it("still fails when git cannot name the branch", () => {
    const unknownBranchName = "";

    const expectedIsFailure = true;
    const actual = judgePendingNarrative(PENDING_NARRATIVE, unknownBranchName);
    const actualIsFailure = actual.isFailure;

    assert.equal(actualIsFailure, expectedIsFailure);
  });

  it("finds nothing pending when [Unreleased] holds only its headings", () => {
    const emptyNarrative = "";
    const branchName = "main";

    const expected = null;
    const actual = judgePendingNarrative(emptyNarrative, branchName);

    assert.equal(actual, expected);
  });
});

/**
 * why: a check with nothing to inspect used to print the pass icon, so the
 * summary could not tell a verified check from one that never looked.
 */
describe("AuditRunner.pickResultIcon", () => {
  it("never shows a skipped check as passed", () => {
    const skippedVerdict = { isFailure: false, isSkipped: true };

    const actualIcon = pickResultIcon(skippedVerdict);
    const isDistinctFromPass = actualIcon !== PASSED_ICON;

    assert.ok(isDistinctFromPass, "a skipped check printed the pass icon");
  });

  it("shows a failure as failed even when it is also marked skipped", () => {
    const failedVerdict = { isFailure: true, isSkipped: true };
    const passedVerdict = { isFailure: false };

    const actualIcons = new Set([
      pickResultIcon(failedVerdict),
      pickResultIcon(passedVerdict),
    ]);

    const expectedIconCount = 2;
    const actualIconCount = actualIcons.size;

    assert.equal(actualIconCount, expectedIconCount);
  });
});

/**
 * why: a pending check printed "Governance at 100%", the same line as a run
 * where every check passed.
 */
describe("AuditRunner.describeCompliance", () => {
  it("claims 100% only when nothing was skipped or pending", () => {
    const skippedCount = 0;
    const pendingCount = 1;

    const actualLine = describeCompliance(skippedCount, pendingCount);
    const isPartialClaim = !actualLine.includes("100%");

    assert.ok(isPartialClaim, "a pending check was summarized as 100%");
  });
});
