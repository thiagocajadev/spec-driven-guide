import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

import { AuditFileScanner } from "./audit-file-scanner.mjs";

const ENTRY_POINT = path.join("src", "engine", "bin", "index.mjs");

describe("AuditFileScanner.getMaintainerFiles", () => {
  /**
   * why: the maintainer scan named the engine's subdirectories and skipped the
   * CLI's own entry point, the one file every command runs through.
   */
  it("inspects the CLI entry point", () => {
    const scannedFiles = AuditFileScanner.getMaintainerFiles();

    const isEntryPointScanned = scannedFiles.some((filePath) =>
      filePath.endsWith(ENTRY_POINT),
    );

    assert.ok(isEntryPointScanned, "src/engine/bin/index.mjs is not scanned");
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
