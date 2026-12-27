import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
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

const REGEX_SPECIAL = /[.+^${}()|[\]\\]/g;

/**
 * why: the shapes the file uses, read the way GitHub reads them: a leading
 * `/` or an inner `/` anchors the pattern at the root, a trailing `/` covers
 * the folder's contents, `*` stays inside one segment, `**` crosses them, and
 * `**` before a slash may match no folder at all; an unanchored pattern
 * matches at any depth, the folder it names included.
 */
function compileCodeownersPattern(pattern) {
  const isAnchored =
    pattern.startsWith("/") || pattern.slice(0, -1).includes("/");

  const isDirectory = pattern.endsWith("/");
  const body = pattern.replace(/^\//, "").replace(/\/$/, "");
  const bodySource = body
    .split("**/")
    .map((section) =>
      section
        .split("**")
        .map((part) =>
          part
            .replace(REGEX_SPECIAL, String.raw`\$&`)
            .replaceAll("*", "[^/]*")
            .replaceAll("?", "[^/]"),
        )
        .join(".*"),
    )
    .join("(?:.*/)?");

  const prefix = isAnchored ? "^" : "^(?:.*/)?";
  const suffix = isDirectory ? "/.*$" : "(?:/.*)?$";

  const matcher = new RegExp(`${prefix}${bodySource}${suffix}`);
  return matcher;
}

/**
 * why: GitHub applies the last rule that matches a path, so a rule below a
 * governed one (`* @someone`) takes the governed owner off every path it
 * covers, and the file still reads as if the gate held.
 */
function listTakenPaths(codeownersText, trackedFiles) {
  const rules = readRules(codeownersText).map((rule) => ({
    ...rule,
    matcher: compileCodeownersPattern(rule.pattern),
  }));

  const governedRules = rules.filter((rule) =>
    GOVERNED_PATTERNS.includes(rule.pattern),
  );

  // why: GitHub reads a handle without regard to case.
  const keepsOwners = (governedRule, lastRule) =>
    governedRule.owners.every((owner) =>
      lastRule.owners.some(
        (lastOwner) => lastOwner.toLowerCase() === owner.toLowerCase(),
      ),
    );

  const takenPaths = trackedFiles.flatMap((file) => {
    const lastRule = rules.findLast((rule) => rule.matcher.test(file));
    const isTaken = governedRules.some(
      (governedRule) =>
        governedRule.matcher.test(file) && !keepsOwners(governedRule, lastRule),
    );

    const fileGaps = isTaken
      ? [`${file}: line ${lastRule.lineNumber} (${lastRule.pattern})`]
      : [];

    return fileGaps;
  });

  return takenPaths;
}

function listTrackedFiles() {
  const trackedFiles = execFileSync("git", ["ls-files", "-z"], {
    cwd: REPOSITORY_ROOT,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);

  return trackedFiles;
}

describe("CODEOWNERS, the last rule that matches", () => {
  const codeownersText = fileSystem.readFileSync(CODEOWNERS_PATH, "utf8");
  const trackedFiles = listTrackedFiles();

  it("leaves the governed owner on every tracked governance file", () => {
    const expectedHasFiles = true;
    const actualHasFiles = trackedFiles.length > 0;
    const expectedTaken = [];
    const actualTaken = listTakenPaths(codeownersText, trackedFiles);

    assert.equal(actualHasFiles, expectedHasFiles);
    assert.deepEqual(actualTaken, expectedTaken);
  });

  it("reports a later rule that takes the governed owner away", () => {
    const sampleText = `${codeownersText}\n* @someone\n`;

    const expectedFirstGap = /^\.github\/.*: line \d+ \(\*\)$/;
    const takenPaths = listTakenPaths(sampleText, trackedFiles);
    const actualFirstGap = takenPaths[0] ?? "";

    assert.match(actualFirstGap, expectedFirstGap);
  });

  it("accepts a later rule that keeps the governed owner, in any case", () => {
    const keptText = `${codeownersText}\n/src/assets/tooling/guardrails/ @ThiagoCajadev @someone\n`;
    const droppedText = `${codeownersText}\n/src/assets/tooling/guardrails/ @someone\n/.github/ @someone\n`;

    const expectedCounts = { kept: 0, isDroppedReported: true };
    const actualCounts = {
      kept: listTakenPaths(keptText, trackedFiles).length,
      isDroppedReported: listTakenPaths(droppedText, trackedFiles).some((gap) =>
        gap.startsWith("src/assets/tooling/guardrails/"),
      ),
    };

    assert.deepEqual(actualCounts, expectedCounts);
  });

  it("reads each pattern shape the way GitHub does", () => {
    const inputCases = [
      ["/.github/", ".github/workflows/ci.yml", true],
      ["/.github/", "docs/.github/x", false],
      ["*.test.mjs", "src/engine/a.test.mjs", true],
      ["*.test.mjs", "src/engine/a.mjs", false],
      ["/src/*.mjs", "src/a.mjs", true],
      ["/src/*.mjs", "src/b/a.mjs", false],
      ["docs/**/*.md", "docs/a/b/c.md", true],
      ["docs/**/*.md", "docs/a.md", true],
      ["**/*.mjs", "a.test.mjs", true],
      ["hooks", "src/assets/tooling/hooks/x.mjs", true],
      ["*", "README.md", true],
    ];

    const expectedMatches = inputCases.map(([, , isMatch]) => isMatch);
    const actualMatches = inputCases.map(([pattern, file]) =>
      compileCodeownersPattern(pattern).test(file),
    );

    assert.deepEqual(actualMatches, expectedMatches);
  });
});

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
