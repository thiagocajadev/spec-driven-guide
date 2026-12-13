import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

const CODEOWNERS_PATH = path.join(REPOSITORY_ROOT, ".github", "CODEOWNERS");

/**
 * why: GitHub skips a CODEOWNERS line it cannot read, or an owner it does not
 * know, without an error, so a typo removes the review a gate depends on and
 * nothing says so (docs/research/ANTI-SLOP-SURVEY.md, "About code owners").
 * The paths are the governance files `ai-driven.md` names, as this file
 * covers them today; removing one is a change someone makes on purpose.
 */
const GOVERNED_PATTERNS = [
  "/.github/",
  "/.husky/",
  "/src/assets/tooling/",
  "/src/engine/bin/audit/",
  "/src/engine/config/",
  "*.test.mjs",
];

const OWNER =
  /^(?:@[A-Za-z0-9-]+(?:\/[A-Za-z0-9._-]+)?|[^\s@]+@[^\s@]+\.[^\s@]+)$/;
// why: GitHub reads `@owner # note` as an owner followed by a comment.
const INLINE_COMMENT = /\s#.*$/;

function readRules(codeownersText) {
  const rules = codeownersText
    .split(/\r?\n/)
    .map((line, index) => ({
      text: line.replace(INLINE_COMMENT, "").trim(),
      lineNumber: index + 1,
    }))
    .filter(({ text }) => text !== "" && !text.startsWith("#"))
    .map(({ text, lineNumber }) => {
      const [pattern, ...owners] = text.split(/\s+/);
      const rule = { pattern, owners, lineNumber };
      return rule;
    });

  return rules;
}

function listInvalidLines(codeownersText) {
  const invalidLines = readRules(codeownersText)
    .filter(
      ({ owners }) =>
        owners.length === 0 || !owners.every((owner) => OWNER.test(owner)),
    )
    .map(({ pattern, lineNumber }) => `${lineNumber}: ${pattern}`);

  return invalidLines;
}

function listUnownedPatterns(codeownersText) {
  const ownedPatterns = new Set(
    readRules(codeownersText)
      .filter(({ owners }) => owners.length > 0)
      .map(({ pattern }) => pattern),
  );

  const unownedPatterns = GOVERNED_PATTERNS.filter(
    (pattern) => !ownedPatterns.has(pattern),
  );

  return unownedPatterns;
}

describe("CODEOWNERS", () => {
  const codeownersText = fileSystem.readFileSync(CODEOWNERS_PATH, "utf8");

  it("gives every rule a pattern and owners GitHub can read", () => {
    const expectedInvalid = [];
    const actualInvalid = listInvalidLines(codeownersText);

    assert.deepEqual(actualInvalid, expectedInvalid);
  });

  it("keeps an owner on every governance path", () => {
    const expectedUnowned = [];
    const actualUnowned = listUnownedPatterns(codeownersText);

    assert.deepEqual(actualUnowned, expectedUnowned);
  });

  it("reports a rule without an owner, and an owner without its @", () => {
    const sampleText =
      "/docs/\n/scripts/   thiagocajadev\n/notes/   @thiagocajadev # kept\n";

    const expectedInvalid = ["1: /docs/", "2: /scripts/"];
    const actualInvalid = listInvalidLines(sampleText);

    assert.deepEqual(actualInvalid, expectedInvalid);
  });

  it("reports a governance path whose rule lost its owner", () => {
    const sampleText = codeownersText.replace(/^\/\.husky\/.*$/m, "/.husky/");

    const expectedUnowned = ["/.husky/"];
    const actualUnowned = listUnownedPatterns(sampleText);

    assert.deepEqual(actualUnowned, expectedUnowned);
  });
});
