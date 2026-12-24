import { createRequire } from "node:module";

import { SyncChecker } from "./check-sync.mjs";
import { AuditHygiene } from "./audit-hygiene.mjs";
import { ParentRouter } from "./parent-router.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { LineEndings } from "../../lib/domain/line-endings.mjs";
import { AuditChangelog } from "./audit-bundle-changelog.mjs";
import { AuditCodeStyle } from "./audit-bundle-code-style.mjs";
import { AuditTests } from "./audit-bundle-tests.mjs";
import { AuditBacklog } from "./audit-bundle-backlog.mjs";
import { AuditDocs } from "./audit-bundle-docs.mjs";
import { AuditSummary } from "./audit-bundle-summary.mjs";

const { bootstrapIfDirect } = FsUtils;
const {
  checkChangelogHealth,
  extractUnreleasedNarrative,
  judgePendingNarrative,
} = AuditChangelog;
const { checkCodeStyleCompliance } = AuditCodeStyle;
const { checkTestNamedExpectations, judgeTestBlocks } = AuditTests;
const { checkBacklogHealth, checkBacklogShape, judgeBacklogShape } =
  AuditBacklog;
const { checkCitationHealth, checkWritingVoice, checkDocsPresent } = AuditDocs;
const {
  REQUIRABLE_CHECKS,
  reportSummary,
  listFailingChecks,
  judgeStrict,
  judgeRequired,
  describeCompliance,
  pickResultIcon,
} = AuditSummary;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");
const PROJECT_ROOT = process.cwd();

const EXIT_FAILURE = 1;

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
