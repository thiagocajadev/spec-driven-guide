import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { AuditHygiene } from "./audit-hygiene.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const LONG_OUTPUT_BYTES = 3 * 1024 * 1024;

function makeProject(testSource) {
  const projectRoot = TemporaryDirectory.make("sdg-hygiene-");
  const packageData = { scripts: { test: "node suite.mjs" } };
  fileSystem.writeFileSync(
    path.join(projectRoot, "package.json"),
    JSON.stringify(packageData),
  );

  fileSystem.writeFileSync(path.join(projectRoot, "suite.mjs"), testSource);
  return projectRoot;
}

describe("AuditHygiene.check", () => {
  it("fails a suite that fails after a long output, and passes one that passes", () => {
    const printSource = `process.stdout.write("x".repeat(${LONG_OUTPUT_BYTES}));`;
    const testSources = [`${printSource}\nprocess.exitCode = 1;`, printSource];

    const expectedOutcomes = [
      { test: "FAIL", isFailure: true },
      { test: "PASS", isFailure: false },
    ];

    const actualOutcomes = testSources
      .map((testSource) => AuditHygiene.check(makeProject(testSource)))
      .map(({ test, isFailure }) => ({ test, isFailure }));

    assert.deepEqual(actualOutcomes, expectedOutcomes);
  });
});
