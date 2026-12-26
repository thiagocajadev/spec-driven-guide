/**
 * Audit Backlog: finds a backlog file grown too large, and a record of
 * `troubleshoot.md` that names no file or no test.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const PROJECT_ROOT = process.cwd();

const PINNED_BY_LABEL = /\bPinned by\**:\**\s*(.*)$/m;
const FILES_LABEL = /^[ \t]*-?[ \t]*\**Files\**:\**[ \t]*(?!\[)\S/m;
const FAILURE_RECORDS = /^## Failure Records\b/;
const BACKTICKED_PATH = /`([^`\s]+\.[A-Za-z]\w*)`/g;
const QUOTED_SPANS = /`[^`]*`|"[^"]*"/g;
const TEST_FILE_NAME =
  /(?:^tests?[_.-]|[._-](?:test|spec|cy)s?\.\w+$|(?:Test|Spec)s?\.\w+$)/;
// why: Jest, Cargo and Cypress know a test by its folder, where helpers and
// sample files stand beside it.
const TEST_FOLDER = /(?:^|\/)(?:__tests__|tests?|specs?|cypress)\//;
const TEST_SUPPORT =
  /(?:^|[/_.-])(?:fixtures?|support|helpers?|mocks?|setup|conftest)(?:[/_.-]|$)|\.(?:md|json|ya?ml|toml|txt|csv|snap|html|sql|lock)$/i;
const NO_TEST_REASON = /(?:^|[.;:]\s*)no\s+(?:\S+\s+){0,2}?(?:test|case)/i;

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
        .some((testPath) => isTestPath(testPath) && exists(testPath));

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

function isTestPath(testPath) {
  const isTest =
    TEST_FILE_NAME.test(testPath.split("/").at(-1)) ||
    (TEST_FOLDER.test(testPath) && !TEST_SUPPORT.test(testPath));

  return isTest;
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

export const AuditBacklog = {
  checkBacklogHealth,
  checkBacklogShape,
  judgeBacklogShape,
};
