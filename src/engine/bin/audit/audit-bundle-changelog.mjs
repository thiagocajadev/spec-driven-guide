/**
 * Audit Changelog: says whether the changelog keeps up with the commits, under the
 * release mode the project declares.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const PROJECT_ROOT = process.cwd();

const NARRATIVE_NOISE_LENGTH = 5;
const RELEASE_LINE = /^release:\s*`?(\w+)/m;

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

export const AuditChangelog = {
  checkChangelogHealth,
  extractUnreleasedNarrative,
  judgePendingNarrative,
};
