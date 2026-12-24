/**
 * Audit Docs: checks the citations, the writing voice and the presence of the
 * documents of the project.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { AuditFileScanner } from "./audit-file-scanner.mjs";
import { WritingLint } from "../../../assets/tooling/hooks/writing-lint.mjs";
import { CheckCitations } from "../../../assets/tooling/scripts/check-citations.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const { isMaintainerMode } = FsUtils;

const PROJECT_ROOT = process.cwd();

const RELEASED_HEADING = /^## \[\d+\.\d+\.\d+\]/m;
const VOICE_ROOT_FILES = ["README.md", "CHANGELOG.md"];
const VOICE_DIRECTORIES = [
  path.join("docs"),
  path.join("src", "assets", "skills"),
  path.join("src", "content"),
];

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

export const AuditDocs = {
  checkCitationHealth,
  checkWritingVoice,
  checkDocsPresent,
};
