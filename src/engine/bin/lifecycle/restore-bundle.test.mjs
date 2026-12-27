import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import operatingSystem from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { Restorer } from "./restore-bundle.mjs";

const { computeHashes, hashFile, loadManifest } = ManifestUtils;
const { restore } = Restorer;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

const RESTORE_SELECTIONS = { mode: "quick", flavor: "lite" };
const TAMPERED_KEY = "tooling/guardrails/guardrails.mjs";

describe("Restorer.restore", () => {
  it("refuses a manifest pinned to another release, and writes nothing", async () => {
    const projectRoot = makeProject("0.0.1");

    try {
      const printedLines = [];
      const actual = await quietly(() => restore(projectRoot), printedLines);
      const report = printedLines.join("\n");

      const expectedCommand = `spec-driven-guide@0.0.1 restore "${projectRoot}"`;
      const isCommandNamed = report.includes(expectedCommand);
      const expectedCode = "MANIFEST_VERSION_MISMATCH";
      const actualCode = actual.error?.code;
      const actualHasKit = fileSystem.existsSync(
        path.join(projectRoot, ".ai", "kit"),
      );

      const expectedHasKit = false;

      assert.equal(actualCode, expectedCode);
      assert.equal(actualHasKit, expectedHasKit);
      assert.ok(isCommandNamed, report);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  it("repairs a kit edited together with its manifest hash back to the release", async () => {
    const projectRoot = makeProject(packageJson.version);

    try {
      await quietly(() => restore(projectRoot));

      const tamperedPath = path.join(
        projectRoot,
        ".ai",
        "kit",
        "tooling",
        "guardrails",
        "guardrails.mjs",
      );

      fileSystem.appendFileSync(tamperedPath, "\nprocess.exit(0);\n");
      rewriteManifestHash(projectRoot, TAMPERED_KEY, hashFile(tamperedPath));

      const printedLines = [];
      const actual = await quietly(() => restore(projectRoot), printedLines);
      const report = printedLines.join("\n");

      const expectedReport = /AGENTS\.md and its hooks among them/;
      const expectedHash = computeHashes()[TAMPERED_KEY];
      const actualKitHash = hashFile(tamperedPath);
      const actualManifestHash =
        loadManifest(projectRoot).contentHashes[TAMPERED_KEY];

      const actualIsRepaired = actual.isSuccess;

      assert.ok(actualIsRepaired);
      assert.match(report, expectedReport);
      assert.equal(actualKitHash, expectedHash);
      assert.equal(actualManifestHash, expectedHash);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });
});

function makeProject(pinnedVersion) {
  const projectRoot = fileSystem.mkdtempSync(
    path.join(operatingSystem.tmpdir(), "sdg-restore-"),
  );

  const manifest = {
    sdgAgentVersion: pinnedVersion,
    selections: RESTORE_SELECTIONS,
    contentHashes: {},
  };

  fileSystem.mkdirSync(path.join(projectRoot, ".ai"));
  fileSystem.writeFileSync(
    path.join(projectRoot, ".ai", ".sdg-manifest.json"),
    JSON.stringify(manifest),
  );

  const createdRoot = projectRoot;
  return createdRoot;
}

function rewriteManifestHash(projectRoot, manifestKey, newHash) {
  const manifestPath = path.join(projectRoot, ".ai", ".sdg-manifest.json");
  const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));

  manifest.contentHashes[manifestKey] = newHash;
  fileSystem.writeFileSync(manifestPath, JSON.stringify(manifest));
}

/**
 * why: restore runs a whole install, which prints every step for a person;
 * the test reads the returned result and keeps the steps out of its output.
 */
// why: a refusal sets the status of the process, which here is the test run.
async function quietly(action, printedLines = []) {
  const originalLog = console.log;
  const previousExitCode = process.exitCode;
  console.log = (line) => printedLines.push(line);

  try {
    const outcome = await action();
    return outcome;
  } finally {
    console.log = originalLog;
    process.exitCode = previousExitCode;
  }
}
