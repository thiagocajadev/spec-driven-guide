import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "check-narrative.mjs",
);

const COMPLIANT_SOURCE = `function computeTotal(items) {
  const total = items.length;
  return total;
}

export const Sample = { computeTotal };
`;

const VIOLATING_SOURCE = `function computeTotal(items) {
  const loading = items.length;
  return loading;
}
`;

function runInProject(source) {
  const projectRoot = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "check-narrative-"),
  );

  const coreDirectory = path.join(projectRoot, "src", "engine", "lib", "core");
  try {
    fileSystem.mkdirSync(coreDirectory, { recursive: true });
    fileSystem.writeFileSync(path.join(coreDirectory, "sample.mjs"), source);

    const outcome = spawnSync(process.execPath, [SCRIPT_PATH], {
      cwd: projectRoot,
      encoding: "utf8",
    });

    return outcome;
  } finally {
    fileSystem.rmSync(projectRoot, { recursive: true, force: true });
  }
}

describe("check-narrative exit code", () => {
  it("exits 1 where it finds no file to read", () => {
    const emptyFolder = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "check-narrative-"),
    );

    const outcome = spawnSync(process.execPath, [SCRIPT_PATH], {
      cwd: emptyFolder,
      encoding: "utf8",
    });

    fileSystem.rmSync(emptyFolder, { recursive: true, force: true });

    const expected = { status: 1, isCalledCompliant: false };
    const actual = {
      status: outcome.status,
      isCalledCompliant: outcome.stdout.includes("COMPLIANT"),
    };

    assert.deepEqual(actual, expected);
  });

  it("exits 1 when a file breaks the narrative, so the hooks can refuse", () => {
    const outcome = runInProject(VIOLATING_SOURCE);

    const expectedStatus = 1;
    const expectedStdout = /NARRATIVE DRIFT DETECTED/;
    const actualStatus = outcome.status;
    const actualStdout = outcome.stdout;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStdout, expectedStdout);
  });

  it("exits 0 when every file follows the narrative", () => {
    const outcome = runInProject(COMPLIANT_SOURCE);

    const expectedStatus = 0;
    const actualStatus = outcome.status;

    assert.equal(actualStatus, expectedStatus);
  });
});
