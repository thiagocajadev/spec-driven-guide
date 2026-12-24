/**
 * Sync Report: prints what the comparison found and builds the result of the check.
 */

import { ResultUtils } from "../../lib/core/result-utils.mjs";

const { success, fail } = ResultUtils;

function reportMissingKit(rebuildCommand) {
  console.error("\n  ❌ .ai/kit/ is missing, so there is nothing to compare.");
  console.error(`      Rebuild it with: ${rebuildCommand}\n`);

  const missingKit = fail({ message: "KIT_MISSING" });
  return missingKit;
}

function reportResult(drifts, legacyReferences, repairCommand = null) {
  if (legacyReferences.length > 0) {
    const legacyFailure = reportLegacyReferences(legacyReferences);
    return legacyFailure;
  }

  if (drifts.length === 0) {
    console.log("\n  ✅ .ai/kit/ is in sync with its source\n");

    const syncOk = success();
    return syncOk;
  }

  console.error("\n  ❌ Drift detected: .ai/kit/ differs from its source:\n");

  for (const drift of drifts) {
    console.error(`     ${drift.relativePath} (${drift.reason})`);
  }

  const repairLine = repairCommand
    ? `Repair it with \`${repairCommand}\`, then review \`git diff -- .ai/kit\``
    : "Re-run `npx spec-driven-guide init` to regenerate it";

  console.error(
    `\n  Fix: .ai/kit/ is never edited by hand. ${repairLine}; a change it needs belongs in its source, \`src/assets/\` of spec-driven-guide.\n`,
  );

  const driftFailure = fail({ message: "SYNC_DRIFT", count: drifts.length });
  return driftFailure;
}

function reportLegacyReferences(legacyReferences) {
  console.error(
    `\n  ❌ ${legacyReferences.length} reference(s) still point outside .ai/kit/:\n`,
  );

  for (const offender of legacyReferences) {
    console.error(`     ${offender}`);
  }

  console.error(
    "\n  Fix: rewrite them under `.ai/kit/`. An agent follows a stale path into nothing, silently.\n",
  );

  const legacyFailure = fail({
    message: "LEGACY_PATH_REFERENCE",
    count: legacyReferences.length,
  });

  return legacyFailure;
}

export const SyncReport = {
  reportMissingKit,
  reportResult,
};
