/**
 * Matches one lexicon term inside a line on Unicode word boundaries, for
 * `writing-lint.mjs`. A module of its own because the lint's matcher grew
 * past what one file holds under the audit's Narrative Siblings check.
 */

/**
 * why: one Unicode class for the whole lexicon. Written into every term's own
 * regex as a lookaround, it compiled once per term, about 1.3 ms each, and
 * that compile was most of what the Writing Voice check cost. The `i` flag
 * keeps what the lookaround saw: a mark that case-folds to a letter counts.
 */
const WORD_CHARACTER = /[\p{L}\p{N}]/iu;
// why: the shape of the term itself is read as the old matcher read it, without `i`.
const LEADING_WORD_CHARACTER = /^[\p{L}\p{N}]/u;
const TRAILING_WORD_CHARACTER = /[\p{L}\p{N}]$/u;
const REGEX_SPECIAL_CHARACTERS = /[.*+?^${}()|[\]\\]/g;

/**
 * why: \b is ASCII-only in JavaScript, so it misfires on accented terms. A
 * term that starts or ends with a letter or digit matches only where the code
 * point beside it is neither, in every language, and a term that starts or
 * ends in punctuation is matched as a plain substring. Every occurrence is
 * tried, so an embedded first one does not hide a free second one.
 */
function buildTermMatcher(term) {
  const termPattern = new RegExp(escapeRegex(term), "giu");

  const boundaries = {
    needsLeadingBoundary: LEADING_WORD_CHARACTER.test(term),
    needsTrailingBoundary: TRAILING_WORD_CHARACTER.test(term),
  };

  const matcher = {
    test: (line) => hasBoundedOccurrence(line, termPattern, boundaries),
  };

  return matcher;
}

function escapeRegex(value) {
  const escaped = value.replace(REGEX_SPECIAL_CHARACTERS, "\\$&");
  return escaped;
}

function hasBoundedOccurrence(line, termPattern, boundaries) {
  termPattern.lastIndex = 0;

  for (
    let occurrence = termPattern.exec(line);
    occurrence !== null;
    occurrence = termPattern.exec(line)
  ) {
    if (isBoundedOccurrence(line, occurrence, boundaries)) {
      const isFound = true;
      return isFound;
    }

    termPattern.lastIndex =
      occurrence.index + measureCodePointLength(line, occurrence.index);
  }

  const isAbsent = false;
  return isAbsent;
}

function isBoundedOccurrence(line, occurrence, boundaries) {
  const endIndex = occurrence.index + occurrence[0].length;
  const codePointBefore = readCodePointBefore(line, occurrence.index);
  const codePointAfter = line.codePointAt(endIndex);

  const isLeadingClear =
    !boundaries.needsLeadingBoundary || !isWordCodePoint(codePointBefore);

  const isTrailingClear =
    !boundaries.needsTrailingBoundary || !isWordCodePoint(codePointAfter);

  const isBounded = isLeadingClear && isTrailingClear;
  return isBounded;
}

/**
 * why: a lookbehind under the `u` flag reads the whole code point before the
 * match, so an emoji counts as one character, not as a lone trail surrogate.
 */
function readCodePointBefore(line, index) {
  const precedingCharacters = [...line.slice(Math.max(0, index - 2), index)];

  const codePoint = precedingCharacters.at(-1)?.codePointAt(0);
  return codePoint;
}

function isWordCodePoint(codePoint) {
  if (codePoint === undefined) {
    const isEdge = false;
    return isEdge;
  }

  const isWord = WORD_CHARACTER.test(String.fromCodePoint(codePoint));
  return isWord;
}

function measureCodePointLength(line, index) {
  const codeUnitCount = String.fromCodePoint(line.codePointAt(index)).length;
  return codeUnitCount;
}

export const TermMatcher = {
  buildTermMatcher,
};
