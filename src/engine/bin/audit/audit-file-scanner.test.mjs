import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { AuditFileScanner } from "./audit-file-scanner.mjs";
import { NARRATIVE_CHECKLIST } from "../../config/governance.mjs";

const ENTRY_POINT = path.join("src", "engine", "bin", "index.mjs");

describe("AuditFileScanner.getMaintainerFiles", () => {
  /**
   * why: the maintainer scan named the engine's subdirectories and skipped the
   * CLI's own entry point, the one file every command runs through.
   */
  it("inspects the CLI entry point", () => {
    const scannedFiles = AuditFileScanner.getMaintainerFiles();

    const expectedIsEntryPointScanned = true;
    const actualIsEntryPointScanned = scannedFiles.some((filePath) =>
      filePath.endsWith(ENTRY_POINT),
    );

    assert.equal(
      actualIsEntryPointScanned,
      expectedIsEntryPointScanned,
      "src/engine/bin/index.mjs is not scanned",
    );
  });

  it("inspects no test file as source", () => {
    const scannedFiles = AuditFileScanner.getMaintainerFiles();

    const expectedTestFiles = [];
    const actualTestFiles = scannedFiles.filter((filePath) =>
      filePath.endsWith(".test.mjs"),
    );

    assert.deepEqual(actualTestFiles, expectedTestFiles);
  });
});

describe("AuditFileScanner, one list read recursively", () => {
  it("inspects a module nested below a listed directory", () => {
    const nestedModule = path.join(
      "src",
      "engine",
      "config",
      "heuristics",
      "narrative-heuristics.mjs",
    );

    const expectedIncluded = true;
    const actualIncluded = AuditFileScanner.getMaintainerFiles().some(
      (filePath) => filePath.endsWith(nestedModule),
    );

    assert.equal(actualIncluded, expectedIncluded);
  });
});

describe("AuditFileScanner, the tooling and the scripts", () => {
  it("inspects a hook under the tooling and a repository script", () => {
    const hookFile = path.join(
      "src",
      "assets",
      "tooling",
      "guardrails",
      "guardrails.mjs",
    );

    const scriptFile = path.join("scripts", "check-links.mjs");
    const scannedFiles = AuditFileScanner.getMaintainerFiles();

    const expectedScanned = [true, true];
    const actualScanned = [hookFile, scriptFile].map((wantedFile) =>
      scannedFiles.some((filePath) => filePath.endsWith(wantedFile)),
    );

    assert.deepEqual(actualScanned, expectedScanned);
  });
});

describe("AuditFileScanner.MAINTAINER_SCAN_EXEMPTIONS", () => {
  it("gives every exemption a file, a heuristic and a reason", () => {
    const expectedInvalid = [];
    const actualInvalid = AuditFileScanner.listInvalidExemptions(
      AuditFileScanner.MAINTAINER_SCAN_EXEMPTIONS,
    );

    assert.deepEqual(actualInvalid, expectedInvalid);
  });

  it("reports an exemption whose reason is empty", () => {
    const unexplained = {
      file: "src/assets/tooling/guardrails/guardrails.mjs",
      heuristic: "Vertical Density",
      reason: "  ",
    };

    const expectedInvalid = [unexplained];
    const actualInvalid = AuditFileScanner.listInvalidExemptions([unexplained]);

    assert.deepEqual(actualInvalid, expectedInvalid);
  });

  it("exempts no file from a heuristic it passes", () => {
    const heuristicsByLabel = new Map(
      NARRATIVE_CHECKLIST.map((rule) => [rule.label, rule.heuristic]),
    );

    const expectedPassing = [];
    const actualPassing = AuditFileScanner.MAINTAINER_SCAN_EXEMPTIONS.filter(
      (exemption) => {
        const heuristic = heuristicsByLabel.get(exemption.heuristic);
        const content = fileSystem.readFileSync(exemption.file, "utf8");

        const isPassing = !heuristic || heuristic(content).pass;
        return isPassing;
      },
    );

    assert.deepEqual(actualPassing, expectedPassing);
  });

  it("lifts the exemption only for its own file and heuristic", () => {
    const exemption = AuditFileScanner.MAINTAINER_SCAN_EXEMPTIONS[0];
    const exemptPath = path.resolve(exemption.file);
    const otherPath = path.resolve(
      "src/assets/tooling/guardrails/guardrails.mjs",
    );

    const expectedVerdicts = [true, false, false];
    const actualVerdicts = [
      AuditFileScanner.isExempt(exemptPath, exemption.heuristic),
      AuditFileScanner.isExempt(exemptPath, "Vertical Density"),
      AuditFileScanner.isExempt(otherPath, exemption.heuristic),
    ];

    assert.deepEqual(actualVerdicts, expectedVerdicts);
  });
});
