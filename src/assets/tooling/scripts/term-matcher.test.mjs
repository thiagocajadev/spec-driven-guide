import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { TermMatcher } from "./term-matcher.mjs";
import { WritingLint } from "./writing-lint.mjs";

const { buildTermMatcher } = TermMatcher;

const HOOK_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(HOOK_DIRECTORY, "../../../..");

/**
 * why: the matcher this module replaced, one lookaround regex per term. It
 * stays here as the reference, so any line where the two disagree fails.
 */
function buildLookaroundRegex(term) {
  const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const leadingBoundary = /^[\p{L}\p{N}]/u.test(term)
    ? "(?<![\\p{L}\\p{N}])"
    : "";

  const trailingBoundary = /[\p{L}\p{N}]$/u.test(term)
    ? "(?![\\p{L}\\p{N}])"
    : "";

  const lookaroundRegex = new RegExp(
    `${leadingBoundary}${escapedTerm}${trailingBoundary}`,
    "iu",
  );

  return lookaroundRegex;
}

/**
 * why: each line puts a term where a boundary decides the verdict: alone,
 * glued to a letter, a digit, an accented letter, an emoji, an astral letter
 * or a combining mark that case-folds to a letter, upper-cased, twice,
 * embedded and then free, and twice back to back.
 */
function surroundTerm(term) {
  const upperTerm = term.toUpperCase();

  const surroundedLines = [
    term,
    `x${term}`,
    `${term}x`,
    `9${term}9`,
    `é${term} ${term}é`,
    `😀${term}😀`,
    `𝐀${term}𝐀`,
    `\u0345${term}\u0345`,
    `${upperTerm}.`,
    `a${term} ${term}`,
    `${term}${term}`,
  ];

  return surroundedLines;
}

function listVerdicts(lines, terms, buildMatcher) {
  const matchers = terms.map((term) => buildMatcher(term));

  const verdicts = lines.map((line) =>
    matchers.map((matcher) => (matcher.test(line) ? 1 : 0)).join(""),
  );

  return verdicts;
}

describe("term-matcher.buildTermMatcher", () => {
  it("finds a term that stands alone and not one glued to a letter or digit", () => {
    const matcher = buildTermMatcher("just");
    const inputLines = ["just", "adjust", "just9", "Just.", "ação just"];

    const expectedVerdicts = [true, false, false, true, true];
    const actualVerdicts = inputLines.map((line) => matcher.test(line));

    assert.deepEqual(actualVerdicts, expectedVerdicts);
  });

  it("finds a free occurrence that follows one embedded in a longer word", () => {
    const matcher = buildTermMatcher("just");

    const expectedVerdict = true;
    const actualVerdict = matcher.test("Adjust the boundary, then just stop.");

    assert.equal(actualVerdict, expectedVerdict);
  });

  it("finds a free occurrence that overlaps one glued to a letter", () => {
    const matcher = buildTermMatcher("a-a");

    const expectedVerdict = true;
    const actualVerdict = matcher.test("xa-a-a");

    assert.equal(actualVerdict, expectedVerdict);
  });

  it("matches a term made of punctuation as a plain substring", () => {
    const matcher = buildTermMatcher("—");

    const expectedVerdict = true;
    const actualVerdict = matcher.test("word—word");

    assert.equal(actualVerdict, expectedVerdict);
  });

  it("gives the verdict one lookaround regex per term gives, over the shipped lexicons", () => {
    const catalog = WritingLint.loadLexiconCatalog(REPOSITORY_ROOT);
    const terms = [...new Set(catalog.entries.map((entry) => entry.term))];
    const inputLines = terms.flatMap((term) => surroundTerm(term));

    const expectedVerdicts = listVerdicts(
      inputLines,
      terms,
      buildLookaroundRegex,
    );

    const actualVerdicts = listVerdicts(inputLines, terms, buildTermMatcher);

    assert.deepEqual(actualVerdicts, expectedVerdicts);
  });
});
