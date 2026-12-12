import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Ceilings } from "./ceilings.mjs";

const { GUARDED_CEILINGS, readCeilingValue, judgeRatchet } = Ceilings;

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

const RAISED_CEILING = { file: "budget.test.mjs", constant: "SAMPLE_BYTES" };

function judgeSample({ headValue, baselineValue, approved = [] }) {
  const textOf = (value) =>
    value === null ? null : `const SAMPLE_BYTES = ${value};`;

  const gaps = judgeRatchet({
    ceilings: [RAISED_CEILING],
    readHeadText: () => textOf(headValue),
    readBaselineText: () => textOf(baselineValue),
    approved,
  });

  return gaps;
}

describe("Ceilings registry", () => {
  it("names a constant that exists in every guarded file", () => {
    const expectedMissing = [];
    const actualMissing = GUARDED_CEILINGS.filter(({ file, constant }) => {
      const text = fileSystem.readFileSync(
        path.join(REPOSITORY_ROOT, file),
        "utf8",
      );

      const isMissing = readCeilingValue(text, constant) === null;
      return isMissing;
    }).map(({ constant }) => constant);

    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("reads a ceiling written as an indented const", () => {
    const text = "    const TOKEN_BUDGET_BYTES = 3450;\n";

    const expectedValue = 3450;
    const actualValue = readCeilingValue(text, "TOKEN_BUDGET_BYTES");

    assert.equal(actualValue, expectedValue);
  });
});

describe("Ceiling ratchet rule", () => {
  it("refuses a raise without the trailer that names it", () => {
    const expectedGapCount = 1;
    const actualGaps = judgeSample({ headValue: 120, baselineValue: 100 });
    const actualGapCount = actualGaps.length;

    assert.equal(actualGapCount, expectedGapCount);
  });

  it("accepts a raise the trailer names", () => {
    const expectedGaps = [];
    const actualGaps = judgeSample({
      headValue: 120,
      baselineValue: 100,
      approved: ["SAMPLE_BYTES"],
    });

    assert.deepEqual(actualGaps, expectedGaps);
  });

  it("refuses a raise whose trailer names another ceiling", () => {
    const expectedGapCount = 1;
    const actualGaps = judgeSample({
      headValue: 120,
      baselineValue: 100,
      approved: ["OTHER_BYTES"],
    });

    const actualGapCount = actualGaps.length;

    assert.equal(actualGapCount, expectedGapCount);
  });

  it("accepts a lowered or unchanged ceiling", () => {
    const expectedGaps = [[], []];
    const actualGaps = [
      judgeSample({ headValue: 90, baselineValue: 100 }),
      judgeSample({ headValue: 100, baselineValue: 100 }),
    ];

    assert.deepEqual(actualGaps, expectedGaps);
  });

  it("accepts a ceiling with no baseline, new on this branch", () => {
    const expectedGaps = [];
    const actualGaps = judgeSample({ headValue: 120, baselineValue: null });

    assert.deepEqual(actualGaps, expectedGaps);
  });
});
