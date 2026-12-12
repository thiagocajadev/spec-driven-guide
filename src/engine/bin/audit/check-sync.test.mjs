import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import operatingSystem from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { InstructionAssembler } from "../../lib/domain/instruction-assembler.mjs";
import { SyncChecker } from "./check-sync.mjs";

const { writeToolingAssets, buildMasterInstructions } = InstructionAssembler;
const { judgeRouter, checkRouter } = SyncChecker;

const ROUTER_VERSION = "11.4.0";
const ROUTER_MANIFEST = {
  sdgAgentVersion: ROUTER_VERSION,
  selections: { flavor: "lite" },
};

const CANON_ROUTER = buildMasterInstructions(ROUTER_MANIFEST.selections);

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const checkerPath = path.join(currentDirectory, "check-sync.mjs");
const PACKAGE_VERSION = JSON.parse(
  fileSystem.readFileSync(
    path.join(currentDirectory, "..", "..", "..", "..", "package.json"),
    "utf8",
  ),
).version;

const SOURCE_TOOLING_DIRECTORY = path.join(
  currentDirectory,
  "..",
  "..",
  "..",
  "assets",
  "tooling",
);

function loadCheckerSource() {
  const checkerSource = fileSystem.readFileSync(checkerPath, "utf8");
  return checkerSource;
}

describe("SyncChecker", () => {
  it("pairs live and source trees explicitly rather than by shared name", () => {
    const checkerSource = loadCheckerSource();

    const actualHasFlatCommandsPair =
      checkerSource.includes('live: "commands"') &&
      checkerSource.includes('source: "instructions/commands"');

    const expectedHasFlatCommandsPair = true;

    assert.equal(actualHasFlatCommandsPair, expectedHasFlatCommandsPair);
  });

  it("mirrors every tree that init writes into .ai/", () => {
    const checkerSource = loadCheckerSource();

    const mirroredTreeNames = [
      "instructions/templates",
      "instructions/competencies",
      "commands",
      "skills",
      "tooling",
    ];

    const actualMissing = mirroredTreeNames.filter(
      (treeName) => !checkerSource.includes(`live: "${treeName}"`),
    );

    const expectedMissing = [];

    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("compares files of any extension, not markdown alone", () => {
    const checkerSource = loadCheckerSource();

    const actualHasMarkdownFilter = checkerSource.includes('endsWith(".md")');
    const expectedHasMarkdownFilter = false;

    assert.equal(actualHasMarkdownFilter, expectedHasMarkdownFilter);
  });

  it("resolves the flavor tree through the manifest selection", () => {
    const checkerSource = loadCheckerSource();

    const actualReadsSelection = checkerSource.includes(
      "manifest?.selections?.flavor",
    );

    const expectedReadsSelection = true;

    assert.equal(actualReadsSelection, expectedReadsSelection);
  });

  it("carries no drift exemption now that AGENTS.md left .ai/", () => {
    const checkerSource = loadCheckerSource();

    const actualExemptsAnything = checkerSource.includes("UNMIRRORED");
    const expectedExemptsAnything = false;

    assert.equal(actualExemptsAnything, expectedExemptsAnything);
  });
});

describe("SyncCheckerMirror", () => {
  // Generate the tree instead of reading `.ai/`: that mirror is gitignored
  // output, absent from any fresh clone, and reading it would only prove the
  // developer ran init at some point. Generating proves the writer still works.
  it("reproduces the whole tooling tree when generating into a clean directory", () => {
    const temporaryRoot = fileSystem.mkdtempSync(
      path.join(operatingSystem.tmpdir(), "sdg-mirror-"),
    );

    try {
      writeToolingAssets(temporaryRoot);

      const actualEntries = listRelativeEntries(
        path.join(temporaryRoot, ".ai", "kit", "tooling"),
      );

      const expectedEntries = listRelativeEntries(SOURCE_TOOLING_DIRECTORY);

      assert.deepEqual(actualEntries, expectedEntries);
    } finally {
      fileSystem.rmSync(temporaryRoot, { recursive: true, force: true });
    }
  });

  it("carries a source tree worth comparing", () => {
    const sourceEntries = listRelativeEntries(SOURCE_TOOLING_DIRECTORY);

    const actualEntryCount = sourceEntries.length;
    const expectedMinimumCount = 1;
    const hasEntriesToCompare = actualEntryCount >= expectedMinimumCount;

    assert.ok(hasEntriesToCompare);
  });
});

describe("SyncChecker.judgeRouter", () => {
  it("passes a router identical to the one its selections build", () => {
    const expectedIsFailure = false;
    const actual = judgeRouter(buildRouterInput(CANON_ROUTER));
    const actualIsFailure = actual.isFailure;

    assert.equal(actualIsFailure, expectedIsFailure);
  });

  /**
   * why: the kit comparison never read `AGENTS.md`, so a router that lost a
   * stop left the audit green. The planted edit is the drift the check exists
   * for, and the reason names the line to look at.
   */
  it("fails a router with one line edited, and names that line", () => {
    const plantedRouter = CANON_ROUTER.replace(
      "→ Execute Phase SPEC → STOP",
      "→ Execute Phase SPEC",
    );

    const plantedLine =
      CANON_ROUTER.split("\n").findIndex((line) =>
        line.includes("→ Execute Phase SPEC → STOP"),
      ) + 1;

    const expectedIsFailure = true;
    const expectedReason = `AGENTS.md:${plantedLine} differs from its canon; run init to regenerate it`;
    const actual = judgeRouter(buildRouterInput(plantedRouter));
    const actualReason = actual.reason;
    const actualIsFailure = actual.isFailure;

    assert.equal(actualIsFailure, expectedIsFailure);
    assert.equal(actualReason, expectedReason);
  });

  it("fails a router that lost its last line", () => {
    const truncatedRouter = CANON_ROUTER.split("\n").slice(0, -2).join("\n");

    const expectedIsFailure = true;
    const actual = judgeRouter(buildRouterInput(truncatedRouter));
    const actualIsFailure = actual.isFailure;

    assert.equal(actualIsFailure, expectedIsFailure);
  });

  it("fails when no root file carries the governance", () => {
    const missingInput = {
      ...buildRouterInput(null),
      routerName: null,
    };

    const expectedIsFailure = true;
    const actual = judgeRouter(missingInput);
    const actualIsFailure = actual.isFailure;

    assert.equal(actualIsFailure, expectedIsFailure);
  });

  it("skips, and never passes, without a manifest", () => {
    const noManifestInput = {
      ...buildRouterInput(CANON_ROUTER),
      manifest: null,
    };

    const expectedVerdict = { isFailure: false, isSkipped: true };
    const actual = judgeRouter(noManifestInput);
    const actualVerdict = {
      isFailure: actual.isFailure,
      isSkipped: actual.isSkipped,
    };

    assert.deepEqual(actualVerdict, expectedVerdict);
  });

  /**
   * why: a manifest written by another release describes another router, so
   * comparing would blame the project for the upgrade. Skipping says so.
   */
  it("skips a router installed by another version instead of failing it", () => {
    const upgradedInput = {
      ...buildRouterInput("an older router"),
      packageVersion: "99.0.0",
    };

    const expectedVerdict = { isFailure: false, isSkipped: true };
    const actual = judgeRouter(upgradedInput);
    const actualVerdict = {
      isFailure: actual.isFailure,
      isSkipped: actual.isSkipped,
    };

    assert.deepEqual(actualVerdict, expectedVerdict);
  });
});

describe("SyncChecker.checkRouter", () => {
  it("passes a router whose lines end in CRLF", () => {
    const crlfRouter = CANON_ROUTER.replace(/\n/g, "\r\n");

    const expectedIsFailure = false;
    const actual = judgeRouter(buildRouterInput(crlfRouter));
    const actualIsFailure = actual.isFailure;

    assert.equal(actualIsFailure, expectedIsFailure);
  });

  /**
   * why: a project with its own `AGENTS.md` gets the governance in the
   * sidecar instead, so the check has to find it there and judge that file.
   */
  it("judges the sidecar when the root AGENTS.md belongs to the developer", () => {
    const temporaryRoot = writeInstalledProject({
      "AGENTS.md": "# Our own agents file\n",
      "AGENTS.sdg.md": CANON_ROUTER,
    });

    try {
      const expectedReason = "AGENTS.sdg.md matches its canon";
      const actualReason = checkRouter(temporaryRoot).reason;

      assert.equal(actualReason, expectedReason);
    } finally {
      fileSystem.rmSync(temporaryRoot, { recursive: true, force: true });
    }
  });

  it("fails a project whose only AGENTS.md carries no governance", () => {
    const temporaryRoot = writeInstalledProject({
      "AGENTS.md": "# Our own agents file\n",
    });

    try {
      const expectedIsFailure = true;
      const actualIsFailure = checkRouter(temporaryRoot).isFailure;

      assert.equal(actualIsFailure, expectedIsFailure);
    } finally {
      fileSystem.rmSync(temporaryRoot, { recursive: true, force: true });
    }
  });
});

function writeInstalledProject(rootFiles) {
  const temporaryRoot = fileSystem.mkdtempSync(
    path.join(operatingSystem.tmpdir(), "sdg-router-"),
  );

  const manifest = { ...ROUTER_MANIFEST, sdgAgentVersion: PACKAGE_VERSION };
  fileSystem.mkdirSync(path.join(temporaryRoot, ".ai"));

  fileSystem.writeFileSync(
    path.join(temporaryRoot, ".ai", ".sdg-manifest.json"),
    JSON.stringify(manifest),
  );

  for (const [name, content] of Object.entries(rootFiles)) {
    fileSystem.writeFileSync(path.join(temporaryRoot, name), content);
  }

  const installedRoot = temporaryRoot;
  return installedRoot;
}

function buildRouterInput(routerContent) {
  const routerInput = {
    manifest: ROUTER_MANIFEST,
    packageVersion: ROUTER_VERSION,
    routerName: "AGENTS.md",
    routerContent,
    buildRouter: buildMasterInstructions,
  };

  return routerInput;
}

function listRelativeEntries(rootDirectory, relativePrefix = "") {
  const entries = fileSystem.readdirSync(rootDirectory, {
    withFileTypes: true,
  });

  const collected = [];

  for (const entry of entries) {
    const relativePath = path.join(relativePrefix, entry.name);
    collected.push(relativePath);

    if (entry.isDirectory()) {
      const nested = listRelativeEntries(
        path.join(rootDirectory, entry.name),
        relativePath,
      );

      collected.push(...nested);
    }
  }

  const sortedEntries = collected.sort();
  return sortedEntries;
}
