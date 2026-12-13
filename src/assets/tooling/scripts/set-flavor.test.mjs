import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { SetFlavor } from "./set-flavor.mjs";
import { InstructionAssembler } from "../../../engine/lib/domain/instruction-assembler.mjs";
import { SyncChecker } from "../../../engine/bin/audit/check-sync.mjs";

const { planFlavorSwitch, switchFromCommandLine } = SetFlavor;
const { buildMasterInstructions } = InstructionAssembler;

const SCRIPT_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "set-flavor.mjs",
);

const KIT_FLAVORS = ["hexagonal", "legacy", "lite", "mvc", "vertical-slice"];
const PACKAGE_VERSION = "12.0.0";

function buildManifest(flavor) {
  const manifest = {
    generatedAt: "2026-12-13T00:00:00.000Z",
    sdgAgentVersion: PACKAGE_VERSION,
    selections: {
      mode: "quick",
      flavor,
      track: null,
      bump: true,
      autoUpdate: true,
    },
    contentHashes: { "templates/workflow.md": "abc" },
  };

  return manifest;
}

function makeProject({ flavor, routerName = "AGENTS.md", hasRouter = true }) {
  const projectRoot = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "set-flavor-"),
  );

  const manifest = buildManifest(flavor);

  fileSystem.mkdirSync(path.join(projectRoot, ".ai"), { recursive: true });
  fileSystem.writeFileSync(
    path.join(projectRoot, ".ai", ".sdg-manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  for (const kitFlavor of KIT_FLAVORS) {
    const flavorPath = path.join(
      projectRoot,
      ".ai",
      "kit",
      "instructions",
      "flavors",
      kitFlavor,
    );

    fileSystem.mkdirSync(flavorPath, { recursive: true });
    fileSystem.writeFileSync(
      path.join(flavorPath, "principles.md"),
      `# ${kitFlavor}\n`,
    );
  }

  if (hasRouter) {
    fileSystem.writeFileSync(
      path.join(projectRoot, routerName),
      buildMasterInstructions(manifest.selections),
    );
  }

  return projectRoot;
}

function readProject(projectRoot, routerName = "AGENTS.md") {
  const manifest = JSON.parse(
    fileSystem.readFileSync(
      path.join(projectRoot, ".ai", ".sdg-manifest.json"),
      "utf8",
    ),
  );

  const routerText = fileSystem.readFileSync(
    path.join(projectRoot, routerName),
    "utf8",
  );

  const projectState = { manifest, routerText };
  return projectState;
}

function silenceConsole(action) {
  const { log, error } = console;
  console.log = () => {};
  console.error = () => {};

  try {
    const result = action();
    return result;
  } finally {
    console.log = log;
    console.error = error;
  }
}

describe("set-flavor", () => {
  it("switches the manifest and the router, and the router still matches its canon", () => {
    const projectRoot = makeProject({ flavor: "lite" });

    const expectedExitCode = 0;
    const expectedFlavor = "vertical-slice";
    const expectedRouterSync = false;

    const actualExitCode = silenceConsole(() =>
      switchFromCommandLine(["vertical-slice"], projectRoot),
    );

    const { manifest, routerText } = readProject(projectRoot);
    const actualFlavor = manifest.selections.flavor;
    const actualRouterSync = SyncChecker.judgeRouter({
      manifest,
      packageVersion: PACKAGE_VERSION,
      routerName: "AGENTS.md",
      routerContent: routerText,
      buildRouter: buildMasterInstructions,
    }).isFailure;

    assert.equal(actualExitCode, expectedExitCode);
    assert.equal(actualFlavor, expectedFlavor);
    assert.equal(actualRouterSync, expectedRouterSync);
  });

  it("keeps every other manifest field as it was", () => {
    const projectRoot = makeProject({ flavor: "lite" });
    const before = readProject(projectRoot).manifest;

    silenceConsole(() => switchFromCommandLine(["mvc"], projectRoot));

    const after = readProject(projectRoot).manifest;
    const expectedHashes = before.contentHashes;
    const expectedStamp = before.generatedAt;
    const actualHashes = after.contentHashes;
    const actualStamp = after.generatedAt;

    assert.deepEqual(actualHashes, expectedHashes);
    assert.equal(actualStamp, expectedStamp);
  });

  it("rewrites the AGENTS.sdg.md sidecar when that is where the governance lives", () => {
    const projectRoot = makeProject({
      flavor: "lite",
      routerName: "AGENTS.sdg.md",
    });

    silenceConsole(() => switchFromCommandLine(["legacy"], projectRoot));

    const expectedLine =
      "- `.ai/kit/instructions/flavors/legacy/principles.md`, Flavor: Legacy Pipeline";

    const actualRouter = readProject(projectRoot, "AGENTS.sdg.md").routerText;
    const actualHasLine = actualRouter.includes(expectedLine);

    const expectedHasLine = true;

    assert.equal(actualHasLine, expectedHasLine);
  });

  it("writes nothing when the project is already on that flavor", () => {
    const projectRoot = makeProject({ flavor: "mvc" });
    const manifestPath = path.join(projectRoot, ".ai", ".sdg-manifest.json");
    const expectedModified = fileSystem.statSync(manifestPath).mtimeMs;

    const expectedExitCode = 0;
    const actualExitCode = silenceConsole(() =>
      switchFromCommandLine(["mvc"], projectRoot),
    );

    const actualModified = fileSystem.statSync(manifestPath).mtimeMs;

    assert.equal(actualExitCode, expectedExitCode);
    assert.equal(actualModified, expectedModified);
  });

  it("refuses an unknown flavor, names the valid ones and writes nothing", () => {
    const projectRoot = makeProject({ flavor: "lite" });
    const before = readProject(projectRoot);

    const outcome = planFlavorSwitch({
      requestedFlavor: "onion",
      manifestText: JSON.stringify(before.manifest),
      availableFlavors: KIT_FLAVORS,
      routerText: before.routerText,
    });

    const expectedExitCode = 1;
    const expectedReason =
      /unknown flavor "onion"; available: hexagonal, legacy, lite, mvc, vertical-slice/;

    const actualExitCode = silenceConsole(() =>
      switchFromCommandLine(["onion"], projectRoot),
    );

    const actualReason = outcome.reason;
    const actualAfter = readProject(projectRoot);

    assert.equal(actualExitCode, expectedExitCode);
    assert.match(actualReason, expectedReason);

    assert.deepEqual(actualAfter, before);
  });

  it("refuses when no flavor is named", () => {
    const projectRoot = makeProject({ flavor: "lite" });

    const expectedExitCode = 1;
    const actualExitCode = silenceConsole(() =>
      switchFromCommandLine([], projectRoot),
    );

    assert.equal(actualExitCode, expectedExitCode);
  });

  it("refuses without a manifest", () => {
    const outcome = planFlavorSwitch({
      requestedFlavor: "mvc",
      manifestText: null,
      availableFlavors: KIT_FLAVORS,
      routerText:
        "- `.ai/kit/instructions/flavors/lite/principles.md`, Flavor: Lite",
    });

    const expectedFailure = true;
    const expectedReason = /run init first/;
    const actualFailure = outcome.isFailure;
    const actualReason = outcome.reason;

    assert.equal(actualFailure, expectedFailure);
    assert.match(actualReason, expectedReason);
  });

  it("refuses when no router carries a flavor line", () => {
    const projectRoot = makeProject({ flavor: "lite", hasRouter: false });

    const expectedExitCode = 1;
    const actualExitCode = silenceConsole(() =>
      switchFromCommandLine(["mvc"], projectRoot),
    );

    assert.equal(actualExitCode, expectedExitCode);
  });

  it("runs when the script is reached through a link, not only by its real path", (testContext) => {
    const projectRoot = makeProject({ flavor: "lite" });
    const linkRoot = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "set-flavor-link-"),
    );

    const linkPath = path.join(linkRoot, "scripts");
    fileSystem.symlinkSync(
      path.dirname(SCRIPT_PATH),
      linkPath,
      process.platform === "win32" ? "junction" : "dir",
    );

    testContext.after(() => {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
      fileSystem.rmSync(linkRoot, { recursive: true, force: true });
    });

    const outcome = spawnSync(
      process.execPath,
      [path.join(linkPath, "set-flavor.mjs"), "mvc"],
      { cwd: projectRoot, encoding: "utf8" },
    );

    const expectedStatus = 0;
    const expectedFlavor = "mvc";
    const actualStatus = outcome.status;
    const actualFlavor = readProject(projectRoot).manifest.selections.flavor;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus, actualStderr);
    assert.equal(actualFlavor, expectedFlavor);
  });
});
