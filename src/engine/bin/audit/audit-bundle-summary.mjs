/**
 * Audit Summary: turns the results of the checks into the lines the audit prints,
 * and says which of them fail it.
 */

import { NARRATIVE_CHECKLIST } from "../../config/governance.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { DisplayUtils } from "../../lib/core/display-utils.mjs";

const { smartTruncate } = DisplayUtils;
const { isMaintainerMode } = FsUtils;

const SKIPPED_SCAN_REASON = "skipped: no files to scan";
const HYGIENE_SKIPPED = "SKIPPED";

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
/**
 * The names `--require` takes, each mapped to the summary label of the check
 * whose skip it turns into a failure.
 */
const REQUIRABLE_CHECKS = Object.freeze({
  kit: "Kit Sync",
  router: "Router Sync",
});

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

export const AuditSummary = {
  REQUIRABLE_CHECKS,
  reportSummary,
  listFailingChecks,
  judgeStrict,
  judgeRequired,
  describeCompliance,
  pickResultIcon,
};
