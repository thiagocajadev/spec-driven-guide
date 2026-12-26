import path from "node:path";
import { NARRATIVE_CHECKLIST } from "../../config/governance.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { AuditFileScanner } from "./audit-file-scanner.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

/**
 * Narrative Auditor: code-as-a-story compliance tool.
 */

const PROJECT_ROOT = process.cwd();
const { bootstrapIfDirect } = FsUtils;

async function checkNarrative() {
  await orchestrateNarrativeAudit();
}

async function orchestrateNarrativeAudit() {
  printHeader();

  const files = collectTargetFiles();

  if (files.length === 0) {
    console.error("  ❌ No file to read here, so nothing was checked.\n");
    process.exitCode = 1;
    return;
  }

  const { violationsByFile, totalViolations } = scanFilesForViolations(files);

  reportResults(violationsByFile, totalViolations);

  // why: the commit-msg and pre-push hooks run this script and read only its
  // exit code. It printed the drift and exited 0, so neither hook could fail.
  if (totalViolations > 0) {
    process.exitCode = 1;
  }
}

function printHeader() {
  console.log(`\n${"─".repeat(50)}`);
  console.log("  📖 SDG NARRATIVE AUDIT: Code as a Story");
  console.log(`${"─".repeat(50)}\n`);
}

function collectTargetFiles() {
  const targetFiles = AuditFileScanner.getMaintainerFiles();
  return targetFiles;
}

function scanFilesForViolations(files) {
  const violationsByFile = {};
  let totalViolations = 0;

  for (const filePath of files) {
    const relativePath = path.relative(PROJECT_ROOT, filePath);
    const content = TextFile.read(filePath);
    const fileViolations = [];

    for (const rule of NARRATIVE_CHECKLIST) {
      if (!rule.heuristic || AuditFileScanner.isExempt(filePath, rule.label)) {
        continue;
      }

      const result = rule.heuristic(content);
      if (!result.pass) {
        fileViolations.push({ label: rule.label, reason: result.reason });
        totalViolations++;
      }
    }

    if (fileViolations.length > 0) {
      violationsByFile[relativePath] = fileViolations;
    }
  }

  const scanResults = { violationsByFile, totalViolations };
  return scanResults;
}

function reportResults(violationsByFile, totalViolations) {
  const filePaths = Object.keys(violationsByFile);

  if (filePaths.length === 0) {
    console.log(
      "  ✅ ALL FILES NARRATIVE COMPLIANT. Scansion flow is healthy.\n",
    );

    return;
  }

  for (const filePath of filePaths) {
    console.log(`  ❌ ${filePath}`);
    for (const violation of violationsByFile[filePath]) {
      console.log(`     · ${violation.label}: ${violation.reason}`);
    }

    console.log("");
  }

  console.log("─".repeat(50));
  console.log(
    `  ⚠️  NARRATIVE DRIFT DETECTED: ${totalViolations} violations found.`,
  );

  console.log(
    '  Recommendation: Apply "Code as Documentation" (see code-style.md).',
  );

  console.log(`${"─".repeat(50)}\n`);
}

export const NarrativeChecker = { check: checkNarrative };

bootstrapIfDirect(import.meta.url, checkNarrative);
