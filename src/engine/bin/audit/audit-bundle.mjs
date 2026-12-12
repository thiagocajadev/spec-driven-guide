import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { SyncChecker } from "./check-sync.mjs";
import { AuditFileScanner } from "./audit-file-scanner.mjs";
import { AuditHygiene } from "./audit-hygiene.mjs";
import { NARRATIVE_CHECKLIST } from "../../config/governance.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { DisplayUtils } from "../../lib/core/display-utils.mjs";

const { smartTruncate } = DisplayUtils;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

const PROJECT_ROOT = process.cwd();
const SKIPPED_SCAN_REASON = "skipped: no files to scan";
const AI_DRIVEN_BRANCH_PREFIX = "ai-driven/";
const NARRATIVE_NOISE_LENGTH = 5;
const HYGIENE_SKIPPED = "SKIPPED";
const PINNED_BY_LABEL = /\bPinned by\**:\**\s*(.*)$/;
const BACKTICKED_PATH = /`([^`\s]+\.[A-Za-z]\w*)`/g;
const QUOTED_SPANS = /`[^`]*`|"[^"]*"/g;
const TEST_FILE_NAME =
  /(?:^tests?[_.-]|[._-](?:test|spec)s?\.\w+$|(?:Test|Spec)s?\.\w+$)/;
const RELEASE_LINE = /^release:\s*`?(\w+)/m;
const NO_TEST_REASON = /(?:^|[.;:]\s*)no\s+(?:\S+\s+){0,2}?(?:test|case)/i;

/**
 * why: a check with nothing to inspect printed ✅ beside the checks that
 * passed, so a reader could not tell "verified" from "never looked". Skipped
 * gets its own icon and never counts as a pass or a failure.
 */
const RESULT_ICON = {
  passed: "✅",
  failed: "❌",
  pending: "⏳",
  skipped: "⏭️ ",
};
const { bootstrapIfDirect, isMaintainerMode } = FsUtils;

async function auditGovernance(options = {}) {
  await dispatchGovernanceAudit(options);
}

/**
 * why: the summary printing "PROJECT DRIFT" while the process exited 0 meant
 * `npm run gate` and CI passed every audit they ran. The exit code is the only
 * part of the verdict a script reads.
 */
async function dispatchGovernanceAudit(options) {
  const auditResults = orchestrateGovernanceAudit(options);
  const totalFailures = reportSummary(auditResults);

  if (totalFailures > 0) {
    process.exitCode = 1;
  }
}

function orchestrateGovernanceAudit(options) {
  printHeader();

  const results = {
    drift: SyncChecker.check(),
    router: SyncChecker.checkRouter(),
    narrative: checkChangelogHealth(),
    codeStyle: checkCodeStyleCompliance(),
    tests: checkTestNamedExpectations(),
    docs: checkDocsPresent(),
    hygiene: AuditHygiene.check(PROJECT_ROOT, options),
    backlog: checkBacklogHealth(),
    backlogShape: checkBacklogShape(),
  };

  const auditResults = results;
  return auditResults;
}

function printHeader() {
  console.log(`\n${"─".repeat(50)}`);
  console.log(
    `  🔍 SDG GOVERNANCE AUDIT: spec-driven-guide v${packageJson.version}`,
  );

  console.log(`${"─".repeat(50)}\n`);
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
    ? fileSystem.readFileSync(contextPath, "utf8")
    : "";

  const releaseMode = contextText.match(RELEASE_LINE)?.[1] ?? "manual";
  return releaseMode;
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

  const content = fileSystem.readFileSync(changelogPath, "utf8");
  const hasUnreleased = /##\s*\[Unreleased\]/i.test(content);
  const unreleasedMatch = content.match(
    /##\s*\[Unreleased\].*?\n([\s\S]*?)(?=\n##\s|(?:\n){0,1}$)/i,
  );

  const narrative = unreleasedMatch
    ? unreleasedMatch[1].replace(/###.*?\n/g, "").trim()
    : "";

  // 1. Block if narrative exists but wasn't promoted
  if (hasUnreleased) {
    const branchName =
      spawnSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
        cwd: projectRoot,
        encoding: "utf8",
      }).stdout?.trim() ?? "";

    const pendingNarrativeResult = judgePendingNarrative(narrative, branchName);

    if (pendingNarrativeResult) {
      return pendingNarrativeResult;
    }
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

function judgePendingNarrative(narrative, branchName) {
  if (narrative.length <= NARRATIVE_NOISE_LENGTH) {
    const noPendingNarrative = null;
    return noPendingNarrative;
  }

  // why: ai-driven.md holds the bump for the developer until the final report.
  if (branchName.startsWith(AI_DRIVEN_BRANCH_PREFIX)) {
    const awaitingBump = {
      isFailure: false,
      isPending: true,
      reason: `pending: [Unreleased] waits for the bump after the ai-driven report (${branchName})`,
    };

    return awaitingBump;
  }

  const pendingNarrativeIssue = {
    isFailure: true,
    reason: "Pending narrative in [Unreleased]. Run npm run bump.",
  };

  return pendingNarrativeIssue;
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

  const violations = [];
  for (const filePath of files) {
    const content = fileSystem.readFileSync(filePath, "utf8");
    const fileName = path.basename(filePath);

    for (const rule of NARRATIVE_CHECKLIST) {
      if (!rule.heuristic) {
        continue;
      }

      const result = rule.heuristic(content);
      if (!result.pass) {
        violations.push(`${fileName}: ${result.reason}`);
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

  const finalCodeStyleResult = codeStyleResult;
  return finalCodeStyleResult;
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

  const violations = [];

  for (const testFile of testFiles) {
    const content = fileSystem.readFileSync(testFile, "utf8");
    const slopMatches = content.match(/\/\/\s*(Arrange|Act|Assert)/gi);
    if (slopMatches) {
      violations.push(
        `${testFile}: Detected narrative slop (${slopMatches.join(", ")}). Use Vertical Scansion.`,
      );
    }

    if (!content.includes("actual") || !content.includes("expected")) {
      violations.push(
        `${testFile}: Missing Named Expectations triad (actual/expected variables).`,
      );
    }

    const numberedMatches = content.match(/\b(input|actual|expected)[0-9]+\b/g);
    if (numberedMatches) {
      violations.push(
        `${testFile}: Detected numbered variables (${Array.from(
          new Set(numberedMatches),
        ).join(", ")}).`,
      );
    }

    const hasStrictMagicMatch = content.match(
      /assert\.(?:equal|deepEqual|strictEqual)\s*\([^,]+,\s*(?:['"`0-9]|\b(?:null|true|false)\b)/,
    );

    if (hasStrictMagicMatch) {
      violations.push(
        `${testFile}: Detected magic values in assertions. Use named constants.`,
      );
    }
  }

  const expectationsResult = {
    isFailure: violations.length > 0,
    scannedCount: testFiles.length,
    violations,
    score:
      violations.length === 0
        ? "100%"
        : `${Math.max(0, 100 - violations.length * 10)}%`,
  };

  const finalExpectationsResult = expectationsResult;
  return finalExpectationsResult;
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
      ? `Detected context bloat in: ${largeFiles.join(", ")}. Prune with: node .ai/kit/tooling/scripts/prune-backlog.mjs`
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

  const troubleshootText = fileSystem.readFileSync(troubleshootPath, "utf8");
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
 * the template puts it at the end of a one-line entry.
 */
function judgeBacklogShape(troubleshootText, exists) {
  const pinnedLines = troubleshootText
    .split(/\r?\n/)
    .map((line, index) => ({
      lineNumber: index + 1,
      value: line.match(PINNED_BY_LABEL)?.[1]?.trim(),
    }))
    .filter(({ value }) => value !== undefined && !value.startsWith("["));

  if (pinnedLines.length === 0) {
    const nothingPinnedResult = {
      isFailure: false,
      isSkipped: true,
      reason: "skipped: no Pinned by line in troubleshoot.md",
    };

    return nothingPinnedResult;
  }

  const unpinnedLines = pinnedLines.filter(({ value }) => {
    const namesExistingTest = [...value.matchAll(BACKTICKED_PATH)]
      .map((match) => match[1])
      .some(
        (testPath) =>
          TEST_FILE_NAME.test(testPath.split("/").at(-1)) && exists(testPath),
      );

    const proseOnly = value.replace(QUOTED_SPANS, "");
    const isUnpinned = !namesExistingTest && !NO_TEST_REASON.test(proseOnly);
    return isUnpinned;
  });

  const firstGap = unpinnedLines[0];
  const shapeResult = {
    isFailure: unpinnedLines.length > 0,
    scannedCount: pinnedLines.length,
    reason: firstGap
      ? `troubleshoot.md:${firstGap.lineNumber}: "Pinned by" names no test file that exists and says no reason (${unpinnedLines.length} such lines)`
      : `${pinnedLines.length} Pinned by lines name a test that exists or say why none does`,
  };

  return shapeResult;
}

/**
 * why: named for what it inspects. It confirms the documents exist and reads
 * none of their prose; the voice check is `tooling/hooks/writing-lint.mjs`,
 * which the audit does not run yet.
 */
function checkDocsPresent() {
  const requiredFiles = ["README.md"];
  const maintainerOnlyFiles = isMaintainerMode()
    ? ["README.pt-BR.md", "docs/ROADMAP.md"]
    : [];

  const files = [...requiredFiles, ...maintainerOnlyFiles];
  const missing = files.filter(
    (file) => !fileSystem.existsSync(path.join(PROJECT_ROOT, file)),
  );

  const docsPresence = {
    isFailure: missing.length > 0,
    missing,
    scannedCount: files.length,
  };

  return docsPresence;
}

function reportSummary(results) {
  console.log(`\n${"─".repeat(50)}`);
  console.log("  AUDIT SUMMARY");
  console.log("─".repeat(50));

  const isDriftSkipped = Boolean(results.drift.value?.skipped);
  const driftVerdict = { ...results.drift, isSkipped: isDriftSkipped };

  const driftReason = isDriftSkipped
    ? "skipped: no manifest"
    : results.drift.error?.message?.message;

  printResult("Kit Sync", driftVerdict, driftReason);
  printResult("Router Sync", results.router, results.router.reason);

  printResult(
    "Narrative (Changelog)",
    results.narrative,
    results.narrative.reason,
  );

  const codeStyleReason = describeCodeStyle(results.codeStyle);
  printResult("Code Style Compliance", results.codeStyle, codeStyleReason);

  const testsReason = results.tests.isSkipped
    ? SKIPPED_SCAN_REASON
    : (results.tests.violations[0] ?? describeScan(results.tests));

  printResult("Test Expectations", results.tests, testsReason);

  const docsReason = results.docs.missing.length
    ? `Missing: ${results.docs.missing.join(", ")}`
    : describeScan(results.docs);

  printResult("Docs Present", results.docs, docsReason);

  const isHygieneSkipped =
    results.hygiene.lint === HYGIENE_SKIPPED &&
    results.hygiene.test === HYGIENE_SKIPPED;

  const hygieneVerdict = { ...results.hygiene, isSkipped: isHygieneSkipped };
  const hygieneReason = `Lint: ${results.hygiene.lint} | Tests: ${results.hygiene.test}`;
  printResult("Code Hygiene", hygieneVerdict, hygieneReason);

  printResult("Backlog Size", results.backlog, results.backlog.message);
  printResult(
    "Backlog Shape",
    results.backlogShape,
    results.backlogShape.reason,
  );

  const verdicts = [
    driftVerdict,
    results.router,
    results.narrative,
    results.codeStyle,
    results.docs,
    results.tests,
    hygieneVerdict,
    results.backlog,
    results.backlogShape,
  ];

  const totalFailures = verdicts.filter((result) => result?.isFailure).length;

  const skippedCount = verdicts.filter(
    (result) => !result?.isFailure && result?.isSkipped,
  ).length;

  const pendingCount = verdicts.filter(
    (result) => !result?.isFailure && result?.isPending,
  ).length;

  if (totalFailures === 0) {
    console.log(describeCompliance(skippedCount, pendingCount));
  } else {
    const driftLine = `\n  ⚠️  PROJECT DRIFT: ${totalFailures} governance gaps found.\n`;
    console.log(driftLine);
  }

  return totalFailures;
}

function describeCompliance(skippedCount, pendingCount) {
  if (skippedCount + pendingCount === 0) {
    const fullCompliance = "\n  ✅ PROJECT COMPLIANT. Governance at 100%.\n";
    return fullCompliance;
  }

  const partialCompliance = `\n  ✅ PROJECT COMPLIANT on the checks that ran; ${skippedCount} skipped, ${pendingCount} pending.\n`;
  return partialCompliance;
}

function describeScan(verdict) {
  const scanReason = `${verdict.scannedCount} files inspected`;
  return scanReason;
}

function describeCodeStyle(codeStyle) {
  if (codeStyle.isSkipped) {
    return SKIPPED_SCAN_REASON;
  }

  if (!codeStyle.isFailure) {
    const scanReason = describeScan(codeStyle);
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

  const settledIcon = verdict.isSkipped
    ? RESULT_ICON.skipped
    : RESULT_ICON.passed;

  return settledIcon;
}

export const AuditRunner = {
  audit: auditGovernance,
  judgePendingNarrative,
  judgeBacklogShape,
  checkChangelogHealth,
  pickResultIcon,
  describeCompliance,
};

bootstrapIfDirect(import.meta.url, () =>
  auditGovernance().catch(reportAuditError),
);

function reportAuditError(error) {
  console.error("Audit failed:", error);
  process.exit(1);
}
