/**
 * Audit Tests: finds the tests that do not name what they expect and what they
 * got, and the ones with a magic value, a numbered name or a phase comment.
 */

import path from "node:path";

import { AuditFileScanner } from "./audit-file-scanner.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const { isMaintainerMode } = FsUtils;

const PROJECT_ROOT = process.cwd();

const IT_BLOCK_START = /^\s*it(?:\.\w+)?\(/;
const TEST_BLOCK_START = /^(\s*)(?:it|test)(?:\.\w+)?\(/;
const TEST_BLOCK_TITLE = /(?:it|test)(?:\.\w+)?\((["'`])(.*?)\1/;
const ONE_LINE_BLOCK = /\);\s*$/;
const OPEN_BRACE_AT_END = /\{\s*$/;
const STRING_LITERAL = /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g;
const STRING_OR_LINE_COMMENT = /(["'`])(?:\\.|(?!\1)[^\\\n])*\1|\/\/[^\n]*/g;
const ASSERT_CALL = /\bassert\.(\w+)\s*\(/g;
const THROW_ASSERTIONS = new Set(["throws", "rejects"]);
const EXPECTED_NAME = /\bexpected\w*/;
const ACTUAL_NAME = /\bactual\w*/;
const PHASE_COMMENT = /\/\/\s*(?:Arrange|Act|Assert)\b/gi;

function checkTestNamedExpectations() {
  const testFiles = isMaintainerMode()
    ? AuditFileScanner.getMaintainerTestFiles()
    : AuditFileScanner.getFilesRecursive(
        path.join(PROJECT_ROOT, "src"),
        (fileName) => fileName.endsWith(".test.mjs"),
      );

  if (testFiles.length === 0) {
    const nothingScanned = { isFailure: false, isSkipped: true };
    return nothingScanned;
  }

  const violations = testFiles.flatMap(judgeTestFile);

  const expectationsResult = {
    isFailure: violations.length > 0,
    scannedCount: testFiles.length,
    violations,
    score:
      violations.length === 0
        ? "100%"
        : `${Math.max(0, 100 - violations.length * 10)}%`,
  };

  return expectationsResult;
}

function judgeTestFile(testFile) {
  const content = TextFile.read(testFile);
  const relativeFile = path.relative(PROJECT_ROOT, testFile);
  const violations = judgeTestBlocks(content).map(
    (finding) =>
      `${relativeFile}:${finding.line}: ${describeTestBlock(finding.title)} asserts without naming ${finding.missingNames.join(" and ")}.`,
  );

  const phaseComments = listPhaseComments(content);
  if (phaseComments.length > 0) {
    violations.push(
      `${relativeFile}: Detected narrative slop (${phaseComments.join(", ")}). Use Vertical Scansion.`,
    );
  }

  const numberedMatches = content.match(/\b(input|actual|expected)[0-9]+\b/g);
  if (numberedMatches) {
    violations.push(
      `${relativeFile}: Detected numbered variables (${Array.from(
        new Set(numberedMatches),
      ).join(", ")}).`,
    );
  }

  // why: an ESLint rule's test spells its sample code inside strings, so the
  // magic check reads each string as an empty pair of quotes: a sample is not
  // an assertion, and `assert.equal(x, "a")` still shows its quote.
  const codeOutsideStrings = content.replace(
    STRING_LITERAL,
    (_literal, quote) => `${quote}${quote}`,
  );

  const hasStrictMagicMatch = codeOutsideStrings.match(
    /assert\.(?:equal|deepEqual|strictEqual)\s*\([^,]+,\s*(?:['"`0-9]|\b(?:null|true|false)\b)/,
  );

  if (hasStrictMagicMatch) {
    violations.push(
      `${relativeFile}: Detected magic values in assertions. Use named constants.`,
    );
  }

  return violations;
}

// why: the word ends there, so `// Active users` and `// Assertion helpers` pass.
function listPhaseComments(content) {
  const phaseComments = content.match(PHASE_COMMENT) ?? [];
  return phaseComments;
}

/**
 * why: a file that named one `expected` anywhere passed, so a block asserting
 * on inline literals hid behind its neighbours. Each `it(` block is judged on
 * its own text with strings and line comments removed, so a title that says
 * "expected" names nothing. A block that only asserts a throw needs no actual.
 * A file with no `it(` block (a bare `test(` file, a script) is judged whole,
 * so its assertions still need the names; its finding has no title. Beside an
 * `it(`, a `test(` block is judged as one, or it would hide behind its
 * neighbours again.
 */
function judgeTestBlocks(content) {
  const lines = content.split("\n");
  const hasTestBlock = lines.some((line) => IT_BLOCK_START.test(line));
  if (!hasTestBlock) {
    const wholeFileFindings = judgeWholeFile(content);
    return wholeFileFindings;
  }

  const findings = lines.flatMap((line, index) =>
    judgeTestBlockAt(lines, index),
  );

  return findings;
}

function judgeWholeFile(content) {
  const missingNames = listMissingNames(
    content.replace(STRING_OR_LINE_COMMENT, ""),
  );

  if (missingNames.length === 0) {
    const namedFile = [];
    return namedFile;
  }

  const unnamedFile = [{ line: 1, title: null, missingNames }];
  return unnamedFile;
}

function describeTestBlock(title) {
  const description =
    title === null ? "the file (no it( block)" : `it("${title}")`;

  return description;
}

function judgeTestBlockAt(lines, startIndex) {
  const startLine = lines[startIndex];
  const start = TEST_BLOCK_START.exec(startLine);
  if (!start) {
    const noBlock = [];
    return noBlock;
  }

  const endIndex = findTestBlockEnd(lines, startIndex, start[1]);
  const code = lines
    .slice(startIndex, endIndex + 1)
    .join("\n")
    .replace(STRING_OR_LINE_COMMENT, "");

  const missingNames = listMissingNames(code);
  if (missingNames.length === 0) {
    const namedBlock = [];
    return namedBlock;
  }

  const title = TEST_BLOCK_TITLE.exec(startLine)?.[2] ?? startLine.trim();
  const unnamedBlock = [{ line: startIndex + 1, title, missingNames }];
  return unnamedBlock;
}

function findTestBlockEnd(lines, startIndex, indent) {
  const startLine = lines[startIndex];
  const isOneLine =
    ONE_LINE_BLOCK.test(startLine) && !OPEN_BRACE_AT_END.test(startLine);

  if (isOneLine) {
    return startIndex;
  }

  const closingOffset = lines
    .slice(startIndex + 1)
    .findIndex((line) => line.startsWith(`${indent}})`));

  const endIndex =
    closingOffset === -1 ? lines.length - 1 : startIndex + 1 + closingOffset;

  return endIndex;
}

function listMissingNames(code) {
  const assertions = [...code.matchAll(ASSERT_CALL)].map((match) => match[1]);
  const isThrowOnly = assertions.every((name) => THROW_ASSERTIONS.has(name));
  const lacksExpected = assertions.length > 0 && !EXPECTED_NAME.test(code);
  const lacksActual =
    assertions.length > 0 && !isThrowOnly && !ACTUAL_NAME.test(code);

  const missingNames = [
    ...(lacksExpected ? ["expected*"] : []),
    ...(lacksActual ? ["actual*"] : []),
  ];

  return missingNames;
}

export const AuditTests = {
  checkTestNamedExpectations,
  judgeTestBlocks,
  listPhaseComments,
};
