import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { SyncChecker } from "./check-sync.mjs";
import { AuditFileScanner } from "./audit-file-scanner.mjs";
import { AuditHygiene } from "./audit-hygiene.mjs";
import { ParentRouter } from "./parent-router.mjs";
import { WritingLint } from "../../../assets/tooling/hooks/writing-lint.mjs";
import { CheckCitations } from "../../../assets/tooling/scripts/check-citations.mjs";
import { NARRATIVE_CHECKLIST } from "../../config/governance.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { DisplayUtils } from "../../lib/core/display-utils.mjs";
import { LineEndings } from "../../lib/domain/line-endings.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const { smartTruncate } = DisplayUtils;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

const PROJECT_ROOT = process.cwd();
const SKIPPED_SCAN_REASON = "skipped: no files to scan";
const NARRATIVE_NOISE_LENGTH = 5;
const HYGIENE_SKIPPED = "SKIPPED";
const PINNED_BY_LABEL = /\bPinned by\**:\**\s*(.*)$/m;
const FILES_LABEL = /^[ \t]*-?[ \t]*\**Files\**:\**[ \t]*(?!\[)\S/m;
const FAILURE_RECORDS = /^## Failure Records\b/;
const BACKTICKED_PATH = /`([^`\s]+\.[A-Za-z]\w*)`/g;
const QUOTED_SPANS = /`[^`]*`|"[^"]*"/g;
const TEST_FILE_NAME =
  /(?:^tests?[_.-]|[._-](?:test|spec)s?\.\w+$|(?:Test|Spec)s?\.\w+$)/;
const RELEASE_LINE = /^release:\s*`?(\w+)/m;
const NO_TEST_REASON = /(?:^|[.;:]\s*)no\s+(?:\S+\s+){0,2}?(?:test|case)/i;
const TEST_BLOCK_START = /^(\s*)it(?:\.\w+)?\(/;
const TEST_BLOCK_TITLE = /it(?:\.\w+)?\((["'`])(.*?)\1/;
const ONE_LINE_BLOCK = /\);\s*$/;
const OPEN_BRACE_AT_END = /\{\s*$/;
const STRING_LITERAL = /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g;
const STRING_OR_LINE_COMMENT = /(["'`])(?:\\.|(?!\1)[^\\\n])*\1|\/\/[^\n]*/g;
const ASSERT_CALL = /\bassert\.(\w+)\s*\(/g;
const THROW_ASSERTIONS = new Set(["throws", "rejects"]);
const EXPECTED_NAME = /\bexpected\w*/;
const ACTUAL_NAME = /\bactual\w*/;

/**
 * why: a check with nothing to inspect printed ✅ beside the checks that
 * passed, so a reader could not tell "verified" from "never looked". Skipped
 * gets its own icon and never counts as a pass or a failure.
 */
const RESULT_ICON = {
  passed: "✅",
  failed: "❌",
  pending: "⏳",
  warning: "⚠️ ",
  skipped: "⏭️ ",
};
const HYGIENE_LABEL = "Code Hygiene";
const RELEASED_HEADING = /^## \[\d+\.\d+\.\d+\]/m;
const VOICE_ROOT_FILES = ["README.md", "CHANGELOG.md"];
const VOICE_DIRECTORIES = [
  path.join("docs"),
  path.join("src", "assets", "skills"),
  path.join("src", "content"),
];
/**
 * The names `--require` takes, each mapped to the summary label of the check
 * whose skip it turns into a failure.
 */
const REQUIRABLE_CHECKS = Object.freeze({
  kit: "Kit Sync",
  router: "Router Sync",
});
const EXIT_FAILURE = 1;
const { bootstrapIfDirect, isMaintainerMode } = FsUtils;

async function auditGovernance(options = {}) {
  const auditSummary = await dispatchGovernanceAudit(options);
  return auditSummary;
}

/**
 * why: the summary printing "PROJECT DRIFT" while the process exited 0 meant
 * `npm run gate` and CI passed every audit they ran. The exit code is the only
 * part of the verdict a script reads; the returned summary is for a caller in
 * the same process, `update --auto`, which compares two audits.
 */
async function dispatchGovernanceAudit(options) {
  const unknownChecks = listUnknownRequiredChecks(options.requiredChecks);

  if (unknownChecks.length > 0) {
    const rejectedAudit = rejectUnknownChecks(unknownChecks);
    return rejectedAudit;
  }

  const auditResults = orchestrateGovernanceAudit(options);
  const auditSummary = reportSummary(auditResults, options);

  if (auditSummary.totalFailures > 0) {
    process.exitCode = EXIT_FAILURE;
  }

  return auditSummary;
}

function listUnknownRequiredChecks(requiredChecks = []) {
  const unknownChecks = requiredChecks.filter(
    (checkName) => !Object.hasOwn(REQUIRABLE_CHECKS, checkName),
  );

  return unknownChecks;
}

/**
 * why: a misspelt name required nothing, so the CI step that asked for the
 * release comparison passed without it. The audit refuses to run instead.
 */
function rejectUnknownChecks(unknownChecks) {
  const unknownList = unknownChecks
    .map((checkName) => `"${checkName}"`)
    .join(", ");

  const validList = Object.keys(REQUIRABLE_CHECKS).join(", ");

  console.error(
    `\n  ❌ --require does not know ${unknownList}. Valid names: ${validList}.\n`,
  );

  process.exitCode = EXIT_FAILURE;

  const rejectedAudit = { totalFailures: 0, failingChecks: [], unknownChecks };
  return rejectedAudit;
}

function orchestrateGovernanceAudit(options) {
  printHeader();

  const results = {
    drift: SyncChecker.check(),
    router: SyncChecker.checkRouter(),
    routerReach: SyncChecker.checkRouterReach(),
    narrative: checkChangelogHealth(),
    codeStyle: checkCodeStyleCompliance(),
    tests: checkTestNamedExpectations(),
    docs: checkDocsPresent(),
    hygiene: AuditHygiene.check(PROJECT_ROOT, options),
    backlog: checkBacklogHealth(),
    backlogShape: checkBacklogShape(),
    voice: checkWritingVoice(),
    citations: checkCitationHealth(),
    parentRouter: ParentRouter.checkParentRouters(PROJECT_ROOT),
    lineEndings: LineEndings.checkLineEndings(PROJECT_ROOT),
  };

  return results;
}

function printHeader() {
  console.log(`\n${"─".repeat(50)}`);
  console.log(
    `  🔍 SDG GOVERNANCE AUDIT: spec-driven-guide v${packageJson.version}`,
  );

  console.log(`${"─".repeat(50)}\n`);
}

function checkChangelogHealth(projectRoot = PROJECT_ROOT) {
  if (readReleaseMode(projectRoot) === "derived") {
    const derivedReleaseResult = {
      isFailure: false,
      isSkipped: true,
      reason: "skipped: release is derived, CI writes the changelog",
    };

    return derivedReleaseResult;
  }

  const changelogPath = path.join(projectRoot, "CHANGELOG.md");
  // why: a project before its first release, or on `derived` before CI writes
  // one, has no changelog yet. That is a state, not a narrative violation.
  if (!fileSystem.existsSync(changelogPath)) {
    const missingChangelogResult = {
      isFailure: false,
      isSkipped: true,
      reason: "skipped: no CHANGELOG.md",
    };

    return missingChangelogResult;
  }

  const content = TextFile.read(changelogPath);
  const narrative = extractUnreleasedNarrative(content);

  // 1. Entries waiting for a release are reported, never refused
  const pendingNarrativeResult = judgePendingNarrative(narrative);
  if (pendingNarrativeResult) {
    return pendingNarrativeResult;
  }

  // 2. Block if changes are staged but [Unreleased] is empty (The "Thiago" Gate)
  const stagedChanges = spawnSync("git", ["diff", "--staged", "--name-only"], {
    cwd: projectRoot,
    encoding: "utf8",
  }).stdout.trim();

  const hasOtherStagedChanges =
    stagedChanges.split("\n").filter((file) => file && file !== "CHANGELOG.md")
      .length > 0;

  const today = new Date().toISOString().split("T").at(0);

  const todayReleasePattern = new RegExp(
    `##\\s*\\[\\d+\\.\\d+\\.\\d+\\]\\s*-\\s*${today}`,
  );

  const isReleaseContext = todayReleasePattern.test(content);

  if (
    hasOtherStagedChanges &&
    narrative.length <= NARRATIVE_NOISE_LENGTH &&
    !isReleaseContext
  ) {
    const missingNarrativeIssue = {
      isFailure: true,
      reason:
        "Staged changes detected but [Unreleased] is empty. Document your work!",
    };

    return missingNarrativeIssue;
  }

  const healthResult = { isFailure: false };
  return healthResult;
}

/**
 * why: on `release: derived` the release tooling writes CHANGELOG.md from the
 * commit messages, and `workflow.md` tells the agent not to touch it, so an
 * empty or pending `[Unreleased]` is the expected state, not a gap. An
 * absent or unreadable key reads as `manual`, as `workflow.md` says.
 */
function readReleaseMode(projectRoot) {
  const contextPath = path.join(projectRoot, ".ai", "backlog", "context.md");
  const contextText = fileSystem.existsSync(contextPath)
    ? TextFile.read(contextPath)
    : "";

  const releaseMode = contextText.match(RELEASE_LINE)?.[1] ?? "manual";
  return releaseMode;
}

/**
 * why: the changelog belongs to the project, and a Windows checkout with
 * `core.autocrlf` and no `.gitattributes` reads it in CRLF. A regex `.` stops
 * at `\r`, so the section matched nothing and a pending narrative passed the
 * audit unseen. `TextFile` holds the one rule for line endings: the file is
 * read through it, and text handed in directly is normalized by it too.
 */
function extractUnreleasedNarrative(changelogContent) {
  const content = TextFile.normalize(changelogContent);
  const unreleasedMatch = content.match(
    /##\s*\[Unreleased\].*?\n([\s\S]*?)(?=\n##\s|(?:\n){0,1}$)/i,
  );

  const narrative = unreleasedMatch
    ? unreleasedMatch[1].replace(/###.*?\n/g, "").trim()
    : "";

  return narrative;
}

/**
 * why: an entry under `[Unreleased]` is work done and not yet shipped, and
 * the developer decides when to ship it (`versioning.md`, `VersionControl`).
 * Failing on it forced a version out of every cycle, so the audit counts what
 * waits and leaves the decision where it belongs.
 */
function judgePendingNarrative(narrative) {
  if (narrative.length <= NARRATIVE_NOISE_LENGTH) {
    const noPendingNarrative = null;
    return noPendingNarrative;
  }

  // why: a changelog written in paragraphs has no bullet to count, and it
  // still holds one thing that waits.
  const bulletCount = (narrative.match(/^[-*] /gm) ?? []).length;
  const entryCount = Math.max(1, bulletCount);
  const waitingText = entryCount === 1 ? "entry waits" : "entries wait";

  const awaitingRelease = {
    isFailure: false,
    isPending: true,
    reason: `pending: ${entryCount} changelog ${waitingText} for a release (end: release)`,
  };

  return awaitingRelease;
}

function checkCodeStyleCompliance() {
  const files = isMaintainerMode()
    ? AuditFileScanner.getMaintainerFiles()
    : AuditFileScanner.getFilesRecursive(
        path.join(PROJECT_ROOT, "src"),
        (fileName) =>
          fileName.endsWith(".mjs") && !fileName.endsWith(".test.mjs"),
      );

  if (files.length === 0) {
    const nothingScanned = { isFailure: false, isSkipped: true };
    return nothingScanned;
  }

  const isMaintainer = isMaintainerMode();
  const violations = [];
  for (const filePath of files) {
    const content = TextFile.read(filePath);
    const fileName = path.basename(filePath);

    for (const rule of NARRATIVE_CHECKLIST) {
      const isExempted =
        isMaintainer && AuditFileScanner.isExempt(filePath, rule.label);

      if (!rule.heuristic || isExempted) {
        continue;
      }

      const result = rule.heuristic(content);
      if (!result.pass) {
        violations.push(
          `${fileName}: ${rule.label} (checks ${rule.checks}): ${result.reason}`,
        );
      }
    }
  }

  const codeStyleResult = {
    isFailure: violations.length > 0,
    scannedCount: files.length,
    violations,
    score:
      violations.length === 0
        ? "100%"
        : `${Math.max(0, 100 - violations.length * 10)}%`,
  };

  return codeStyleResult;
}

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

  const slopMatches = content.match(/\/\/\s*(Arrange|Act|Assert)/gi);
  if (slopMatches) {
    violations.push(
      `${relativeFile}: Detected narrative slop (${slopMatches.join(", ")}). Use Vertical Scansion.`,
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

/**
 * why: a file that named one `expected` anywhere passed, so a block asserting
 * on inline literals hid behind its neighbours. Each `it(` block is judged on
 * its own text with strings and line comments removed, so a title that says
 * "expected" names nothing. A block that only asserts a throw needs no actual.
 * A file with no `it(` block (a bare `test(` file, a script) is judged whole,
 * so its assertions still need the names; its finding has no title.
 */
function judgeTestBlocks(content) {
  const lines = content.split("\n");
  const hasTestBlock = lines.some((line) => TEST_BLOCK_START.test(line));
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

function checkBacklogHealth() {
  const backlogDir = path.join(PROJECT_ROOT, ".ai", "backlog");
  if (!fileSystem.existsSync(backlogDir)) {
    const missingBacklogResult = {
      isFailure: false,
      isSkipped: true,
      message: "skipped: backlog not initialized",
    };

    return missingBacklogResult;
  }

  const files = fileSystem.readdirSync(backlogDir);
  const largeFiles = files.filter((file) => {
    const stats = fileSystem.statSync(path.join(backlogDir, file));
    const isLarge = stats.size > 1024 * 50; // > 50KB
    return isLarge;
  });

  const isFailure = largeFiles.length > 0;
  const backlogHealthResult = {
    isFailure,
    largeFiles,
    message: isFailure
      ? `Detected context bloat in: ${largeFiles.join(", ")}. Delete the entries that are no longer true (sdg-end.md, Memory hygiene). Delete a ## Done an older release left in tasks.md too.`
      : "Healthy (no bloat)",
  };

  return backlogHealthResult;
}

function checkBacklogShape() {
  const troubleshootPath = path.join(
    PROJECT_ROOT,
    ".ai",
    "backlog",
    "troubleshoot.md",
  );

  if (!fileSystem.existsSync(troubleshootPath)) {
    const missingTroubleshootResult = {
      isFailure: false,
      isSkipped: true,
      reason: "skipped: no troubleshoot.md",
    };

    return missingTroubleshootResult;
  }

  const troubleshootText = TextFile.read(troubleshootPath);
  const shapeResult = judgeBacklogShape(troubleshootText, (relativePath) =>
    fileSystem.existsSync(path.join(PROJECT_ROOT, relativePath)),
  );

  return shapeResult;
}

/**
 * why: a failure record says which test keeps it from coming back. A
 * "Pinned by" that names a deleted or renamed test reads as protection that
 * no longer runs, so each one must name a test file that exists, or say why
 * no test exists, in a sentence that starts with "No". A bracketed template
 * placeholder is not a record. The label is read anywhere on its line, since
 * the template puts it at the end of a one-line entry. Each record also
 * names its files (`Files:`), since `recall-backlog.mjs` finds a record only
 * by a path it names, and carries a "Pinned by": a record without one was
 * never judged at all.
 */
function judgeBacklogShape(troubleshootText, exists) {
  const lines = troubleshootText.split(/\r?\n/);
  const pinnedGaps = collectPinnedGaps(lines, exists);
  const entryGaps = collectEntryGaps(lines);
  const judgedCount = entryGaps.judgedCount || pinnedGaps.judgedCount;

  if (judgedCount === 0) {
    const nothingJudgedResult = {
      isFailure: false,
      isSkipped: true,
      reason: "skipped: no failure record in troubleshoot.md",
    };

    return nothingJudgedResult;
  }

  const gaps = [...pinnedGaps.gaps, ...entryGaps.gaps].sort(
    (first, second) => first.lineNumber - second.lineNumber,
  );

  const shapeResult = {
    isFailure: gaps.length > 0,
    scannedCount: judgedCount,
    reason:
      gaps.length > 0
        ? `troubleshoot.md:${gaps[0].lineNumber}: ${gaps[0].problem} (${gaps.length} gaps)`
        : `${entryGaps.judgedCount} records name their files, and ${pinnedGaps.judgedCount} Pinned by lines name a test that exists or say why none does`,
  };

  return shapeResult;
}

function collectPinnedGaps(lines, exists) {
  const pinnedLines = lines
    .map((line, index) => ({
      lineNumber: index + 1,
      value: line.match(PINNED_BY_LABEL)?.[1]?.trim(),
    }))
    .filter(({ value }) => value !== undefined && !value.startsWith("["));

  const gaps = pinnedLines
    .filter(({ value }) => {
      const namesExistingTest = [...value.matchAll(BACKTICKED_PATH)]
        .map((match) => match[1])
        .some(
          (testPath) =>
            TEST_FILE_NAME.test(testPath.split("/").at(-1)) && exists(testPath),
        );

      const proseOnly = value.replace(QUOTED_SPANS, "");
      const isUnpinned = !namesExistingTest && !NO_TEST_REASON.test(proseOnly);
      return isUnpinned;
    })
    .map(({ lineNumber }) => ({
      lineNumber,
      problem: '"Pinned by" names no test file that exists and says no reason',
    }));

  const pinnedGaps = { gaps, judgedCount: pinnedLines.length };
  return pinnedGaps;
}

/**
 * why: a record is a top-level bullet of `## Failure Records` with the
 * indented lines under it. A file with no such heading has no records to
 * judge (its other lists, such as technical debt, are not records), and a
 * bracketed template line is not a record.
 */
function collectEntryGaps(lines) {
  const headingIndex = lines.findIndex((line) => FAILURE_RECORDS.test(line));

  if (headingIndex === -1) {
    const noRecords = { gaps: [], judgedCount: 0 };
    return noRecords;
  }

  const sectionStart = headingIndex + 1;
  const sectionLength = lines
    .slice(sectionStart)
    .findIndex((line) => /^#{1,2}\s/.test(line));

  const sectionLines = lines.slice(
    sectionStart,
    sectionLength === -1 ? lines.length : sectionStart + sectionLength,
  );

  const entryStarts = sectionLines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => /^- (?!\[)/.test(line));

  const gaps = entryStarts.flatMap(({ index }, position) => {
    const nextStart = entryStarts[position + 1]?.index ?? sectionLines.length;
    const entryText = sectionLines.slice(index, nextStart).join("\n");
    const lineNumber = sectionStart + index + 1;

    const hasFiles = FILES_LABEL.test(entryText);
    const hasPinnedBy = PINNED_BY_LABEL.test(entryText);

    const entryProblems = [
      hasFiles ? null : "the record names no Files:",
      hasPinnedBy ? null : 'the record carries no "Pinned by"',
    ].filter(Boolean);

    const recordGaps = entryProblems.map((problem) => ({
      lineNumber,
      problem,
    }));

    return recordGaps;
  });

  const entryGaps = { gaps, judgedCount: entryStarts.length };
  return entryGaps;
}

/**
 * why: the Evidence rule asks a claim about the repository to carry its
 * `file:line`, and a backlog that cites a line which no longer exists misleads
 * the next session that reads it. This proves each citation resolves, not
 * that the line says what the claim says; it runs in projects too.
 */
function checkCitationHealth(projectRoot = PROJECT_ROOT) {
  const sources = CheckCitations.readBacklogSources(projectRoot);

  if (sources.length === 0) {
    const noBacklog = {
      isFailure: false,
      isSkipped: true,
      reason: "skipped: no .ai/backlog/ file to read",
    };

    return noBacklog;
  }

  const verdict = CheckCitations.judgeSources(
    sources,
    CheckCitations.buildFileIndex(projectRoot),
  );

  const citationResult = {
    isFailure: verdict.exitCode !== 0,
    scannedCount: sources.length,
    reason: describeCitations(verdict, sources.length),
  };

  return citationResult;
}

function describeCitations(verdict, sourceCount) {
  const extraCount = verdict.problems.length - 1;
  const firstProblem = verdict.problems[0]?.trim();

  const citationReason =
    firstProblem === undefined
      ? `${sourceCount} files inspected, ${verdict.citationCount} citation(s) resolve`
      : `${firstProblem}${extraCount > 0 ? ` (and ${extraCount} more)` : ""}`;

  return citationReason;
}

/**
 * why: the voice check is `writing-lint.mjs`, the hook an agent meets on each
 * write; run here over every file in its scope, it catches what was written
 * without the hook. A project may not keep a lexicon or wire the hook, so the
 * audit runs it on this repository and says so elsewhere.
 */
function checkWritingVoice() {
  if (!isMaintainerMode()) {
    const projectVoice = {
      isFailure: false,
      isSkipped: true,
      reason:
        "skipped: runs on spec-driven-guide itself; a project wires writing-lint as a hook",
    };

    return projectVoice;
  }

  const catalog = WritingLint.loadLexiconCatalog(PROJECT_ROOT);
  const scopedFiles = listVoiceFiles();
  const hits = scopedFiles.flatMap((relativePath) =>
    WritingLint.scanContent(readVoiceText(relativePath), relativePath, catalog),
  );

  const voiceResult = {
    isFailure: hits.length > 0 || catalog.entries.length === 0,
    scannedCount: scopedFiles.length,
    reason:
      catalog.entries.length === 0
        ? "no lexicon entries to check against"
        : WritingLint.formatHits(hits).split("\n").at(0) ||
          `${scopedFiles.length} files inspected`,
  };

  return voiceResult;
}

/**
 * why: a released CHANGELOG section is the record of what shipped, so only
 * `[Unreleased]`, which a cycle writes, is read; the lines above it keep
 * their numbers so a hit points at the right line.
 */
function readVoiceText(relativePath) {
  const text = TextFile.read(path.join(PROJECT_ROOT, relativePath));

  if (relativePath !== "CHANGELOG.md") {
    return text;
  }

  const releasedStart = text.search(RELEASED_HEADING);

  const unreleasedText =
    releasedStart === -1 ? text : text.slice(0, releasedStart);

  return unreleasedText;
}

function listVoiceFiles() {
  const directoryFiles = VOICE_DIRECTORIES.flatMap((directory) =>
    AuditFileScanner.getFilesRecursive(
      path.join(PROJECT_ROOT, directory),
      (fileName) => /\.mdx?$/.test(fileName),
    ),
  ).map((filePath) =>
    path.relative(PROJECT_ROOT, filePath).replaceAll("\\", "/"),
  );

  const scopedFiles = [...VOICE_ROOT_FILES, ...directoryFiles].filter(
    (relativePath) =>
      fileSystem.existsSync(path.join(PROJECT_ROOT, relativePath)) &&
      WritingLint.isScopedPath(relativePath),
  );

  return scopedFiles;
}

/**
 * why: named for what it inspects. It confirms the documents exist and reads
 * none of their prose; the voice check above reads it. Only this repository
 * owes them: a project may have no README on the day the guide is installed,
 * and the install writes none, so there a missing one is skipped.
 */
function checkDocsPresent() {
  const isMaintainer = isMaintainerMode();
  const requiredFiles = ["README.md"];
  const maintainerOnlyFiles = isMaintainer
    ? ["docs/README.pt-BR.md", "docs/ROADMAP.md"]
    : [];

  const files = [...requiredFiles, ...maintainerOnlyFiles];
  const missing = files.filter(
    (file) => !fileSystem.existsSync(path.join(PROJECT_ROOT, file)),
  );

  const isMissing = missing.length > 0;
  const docsPresence = {
    isFailure: isMissing && isMaintainer,
    isSkipped: isMissing && !isMaintainer,
    missing,
    scannedCount: files.length,
  };

  return docsPresence;
}

function reportSummary(results, options = {}) {
  console.log(`\n${"─".repeat(50)}`);
  console.log("  AUDIT SUMMARY");
  console.log("─".repeat(50));

  const entries = judgeRequired(
    judgeStrict(listSummaryEntries(results), options),
    options,
  );

  for (const { label, verdict, reason } of entries) {
    printResult(label, verdict, reason);
  }

  const verdicts = entries.map((entry) => entry.verdict);
  const failingChecks = listFailingChecks(entries);
  const totalFailures = failingChecks.length;
  const counts = {
    skippedCount: countSettled(verdicts, "isSkipped"),
    pendingCount: countSettled(verdicts, "isPending"),
    warningCount: countSettled(verdicts, "isWarning"),
  };

  if (totalFailures === 0) {
    console.log(describeCompliance(counts));
  } else {
    const driftLine = `\n  ⚠️  PROJECT DRIFT: ${totalFailures} governance gaps found.\n`;
    console.log(driftLine);
  }

  const auditSummary = { totalFailures, failingChecks };
  return auditSummary;
}

function listFailingChecks(entries) {
  const failingChecks = entries
    .filter((entry) => entry.verdict?.isFailure)
    .map((entry) => entry.label);

  return failingChecks;
}

function listSummaryEntries(results) {
  const isDriftSkipped = Boolean(results.drift.value?.skipped);
  const isHygieneSkipped =
    results.hygiene.lint === HYGIENE_SKIPPED &&
    results.hygiene.test === HYGIENE_SKIPPED;

  const testsReason = results.tests.isSkipped
    ? SKIPPED_SCAN_REASON
    : (results.tests.violations[0] ?? describeScan(results.tests));

  const docsReason = describeDocs(results.docs);

  const entries = [
    {
      label: "Kit Sync",
      verdict: { ...results.drift, isSkipped: isDriftSkipped },
      reason: isDriftSkipped
        ? (results.drift.value.reason ?? "skipped: no manifest")
        : results.drift.error?.message?.message,
    },
    {
      label: "Router Sync",
      verdict: results.router,
      reason: results.router.reason,
    },
    {
      label: "Router Reach",
      verdict: results.routerReach,
      reason: results.routerReach.reason,
    },
    {
      label: "Narrative (Changelog)",
      verdict: results.narrative,
      reason: results.narrative.reason,
    },
    {
      label: "Code Style Compliance",
      verdict: results.codeStyle,
      reason: describeCodeStyle(results.codeStyle),
    },
    { label: "Test Expectations", verdict: results.tests, reason: testsReason },
    { label: "Docs Present", verdict: results.docs, reason: docsReason },
    {
      label: "Writing Voice",
      verdict: results.voice,
      reason: results.voice.reason,
    },
    {
      label: HYGIENE_LABEL,
      verdict: { ...results.hygiene, isSkipped: isHygieneSkipped },
      reason: `Lint: ${results.hygiene.lint} | Tests: ${results.hygiene.test}`,
    },
    {
      label: "Backlog Size",
      verdict: results.backlog,
      reason: results.backlog.message,
    },
    {
      label: "Backlog Shape",
      verdict: results.backlogShape,
      reason: results.backlogShape.reason,
    },
    {
      label: "Citations",
      verdict: results.citations,
      reason: results.citations.reason,
    },
    {
      label: "Parent Router",
      verdict: results.parentRouter,
      reason: results.parentRouter.reason,
    },
    {
      label: "Line Endings",
      verdict: results.lineEndings,
      reason: results.lineEndings.reason,
    },
  ];

  return entries;
}

/**
 * why: CI runs `init --quick` right before the audit, so a skipped sync
 * check there hides a drift instead of reporting nothing to inspect. Under
 * `--strict` every skip fails, except the hygiene step the same command
 * asked to skip.
 */
function judgeStrict(entries, options = {}) {
  if (!options.isStrict) {
    return entries;
  }

  const strictEntries = entries.map((entry) => {
    const isAskedSkip =
      entry.label === HYGIENE_LABEL && Boolean(options.isHygieneSkipped);

    const judgedEntry =
      isSettledSkip(entry) && !isAskedSkip
        ? failSkippedEntry(entry, "strict")
        : entry;

    return judgedEntry;
  });

  return strictEntries;
}

/**
 * why: `--strict` fails every skip, and in a project other than this one
 * Writing Voice always skips, so CI had no flag that made "the release
 * comparison ran" a condition. `--require` names the checks whose skip fails
 * and leaves every other check as it is.
 */
function judgeRequired(entries, options = {}) {
  const requiredLabels = new Set(
    (options.requiredChecks ?? []).map(
      (checkName) => REQUIRABLE_CHECKS[checkName],
    ),
  );

  const requiredEntries = entries.map((entry) => {
    const judgedEntry =
      requiredLabels.has(entry.label) && isSettledSkip(entry)
        ? failSkippedEntry(entry, "required")
        : entry;

    return judgedEntry;
  });

  return requiredEntries;
}

function isSettledSkip(entry) {
  const settledSkip =
    !entry.verdict?.isFailure && Boolean(entry.verdict?.isSkipped);

  return settledSkip;
}

function failSkippedEntry(entry, prefix) {
  const failedEntry = {
    ...entry,
    verdict: { ...entry.verdict, isFailure: true },
    reason: `${prefix}: ${entry.reason ?? "skipped"}`,
  };

  return failedEntry;
}

function countSettled(verdicts, flag) {
  const settledCount = verdicts.filter(
    (result) => !result?.isFailure && result?.[flag],
  ).length;

  return settledCount;
}

function describeCompliance({ skippedCount, pendingCount, warningCount = 0 }) {
  if (skippedCount + pendingCount + warningCount === 0) {
    const fullCompliance = "\n  ✅ PROJECT COMPLIANT. Governance at 100%.\n";
    return fullCompliance;
  }

  const partialCompliance = `\n  ✅ PROJECT COMPLIANT on the checks that ran; ${skippedCount} skipped, ${pendingCount} pending, ${warningCount} warning.\n`;
  return partialCompliance;
}

function describeScan(verdict) {
  const scanReason = `${verdict.scannedCount} files inspected`;
  return scanReason;
}

function describeDocs(docs) {
  if (docs.missing.length === 0) {
    const docsScan = describeScan(docs);
    return docsScan;
  }

  const missingFiles = docs.missing.join(", ");
  const missingReason = docs.isSkipped
    ? `skipped: no ${missingFiles}`
    : `Missing: ${missingFiles}`;

  return missingReason;
}

function describeCodeStyle(codeStyle) {
  if (codeStyle.isSkipped) {
    return SKIPPED_SCAN_REASON;
  }

  if (!codeStyle.isFailure) {
    const scanScope = isMaintainerMode() ? "" : " (src/**/*.mjs only)";
    const lintedItems = NARRATIVE_CHECKLIST.filter((rule) => rule.lintRule);

    const scanReason = `${describeScan(codeStyle)}${scanScope}, ${lintedItems.length} items only the ESLint recipe checks`;
    return scanReason;
  }

  const violationList = codeStyle.violations.join("\n      - ");
  const violationsReason = `found ${codeStyle.violations.length} violations:\n      - ${violationList}`;
  return violationsReason;
}

function printResult(label, verdict, reason) {
  const icon = pickResultIcon(verdict);
  const truncatedReason = smartTruncate(reason, 10, 5);
  const paddedLabel = label.padEnd(25);
  const suffix = reason ? `· ${truncatedReason}` : "";
  const line = `  ${icon} ${paddedLabel} ${suffix}`;
  console.log(line);
}

function pickResultIcon(verdict) {
  if (verdict.isFailure) {
    const failedIcon = RESULT_ICON.failed;
    return failedIcon;
  }

  if (verdict.isPending) {
    const pendingIcon = RESULT_ICON.pending;
    return pendingIcon;
  }

  if (verdict.isWarning) {
    const warningIcon = RESULT_ICON.warning;
    return warningIcon;
  }

  const settledIcon = verdict.isSkipped
    ? RESULT_ICON.skipped
    : RESULT_ICON.passed;

  return settledIcon;
}

export const AuditRunner = {
  audit: auditGovernance,
  listFailingChecks,
  extractUnreleasedNarrative,
  judgePendingNarrative,
  judgeBacklogShape,
  judgeTestBlocks,
  checkChangelogHealth,
  checkCitationHealth,
  pickResultIcon,
  describeCompliance,
  judgeStrict,
  judgeRequired,
  REQUIRABLE_CHECKS,
};

bootstrapIfDirect(import.meta.url, () =>
  auditGovernance().catch(reportAuditError),
);

function reportAuditError(error) {
  console.error("Audit failed:", error);
  process.exit(EXIT_FAILURE);
}
