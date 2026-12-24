/**
 * Audit Code Style: runs the narrative checklist of the code style over the files
 * of the project.
 */

import path from "node:path";

import { AuditFileScanner } from "./audit-file-scanner.mjs";
import { NARRATIVE_CHECKLIST } from "../../config/governance.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const { isMaintainerMode } = FsUtils;

const PROJECT_ROOT = process.cwd();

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

export const AuditCodeStyle = {
  checkCodeStyleCompliance,
};
