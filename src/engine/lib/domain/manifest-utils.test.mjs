import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import operatingSystem from "node:os";
import path from "node:path";
import { ManifestUtils } from "./manifest-utils.mjs";

const { computeHashes, inspectManifest, isPackageOnlyAsset, MANIFEST_STATE } =
  ManifestUtils;

describe("ManifestUtils", () => {
  describe("computeHashes()", () => {
    it("writes POSIX keys on every platform", () => {
      const hashes = computeHashes();

      const actualBackslashKeys = Object.keys(hashes).filter((entry) =>
        entry.includes("\\"),
      );

      const expectedBackslashKeys = [];

      assert.deepEqual(actualBackslashKeys, expectedBackslashKeys);
    });

    it("hashes the tooling tree so review reports drift there", () => {
      const hashes = computeHashes();

      const actualToolingEntries = Object.keys(hashes).filter((entry) =>
        entry.startsWith("tooling/"),
      );

      const expectedMinimumEntries = 1;
      const actualHasToolingCoverage =
        actualToolingEntries.length >= expectedMinimumEntries;

      assert.ok(actualHasToolingCoverage);
    });

    it("hashes every flavor under flavors/<name>/, whichever was chosen", () => {
      const hashes = computeHashes();

      const expectedFlavorKeys = [
        "flavors/hexagonal/principles.md",
        "flavors/legacy/principles.md",
        "flavors/lite/principles.md",
        "flavors/mvc/principles.md",
        "flavors/vertical-slice/principles.md",
      ];

      const actualFlavorKeys = Object.keys(hashes)
        .filter((entry) => entry.startsWith("flavor"))
        .sort();

      assert.deepEqual(actualFlavorKeys, expectedFlavorKeys);
    });

    it("leaves the package's tests and their fixtures out of the kit", () => {
      const hashes = computeHashes();

      const actualPackageOnlyKeys = Object.keys(hashes).filter(
        (entry) =>
          entry.endsWith(".test.mjs") || entry.includes("hooks/fixtures"),
      );

      const expectedPackageOnlyKeys = [];

      assert.deepEqual(actualPackageOnlyKeys, expectedPackageOnlyKeys);
    });

    it("hashes files of any extension, including extensionless ones", () => {
      const hashes = computeHashes();

      const sampledPaths = [
        "tooling/biome/biome.json",
        "tooling/husky/pre-commit",
        "tooling/eslint-config/.prettierrc",
      ];

      const actualMissing = sampledPaths.filter((entry) => !hashes[entry]);
      const expectedMissing = [];

      assert.deepEqual(actualMissing, expectedMissing);
    });
  });

  describe("isPackageOnlyAsset()", () => {
    it("marks test files and hook fixtures, on either separator", () => {
      const inputPaths = [
        "tooling/scripts/bump.test.mjs",
        "tooling\\hooks\\fixtures\\padded-text.en.md",
        "tooling/hooks/fixtures",
        "tooling/hooks/git-guard.mjs",
        "skills/testing.md",
      ];

      const expectedMarks = [true, true, true, false, false];
      const actualMarks = inputPaths.map(isPackageOnlyAsset);

      assert.deepEqual(actualMarks, expectedMarks);
    });
  });

  /**
   * why: Windows PowerShell 5 and Notepad save JSON with a byte order mark,
   * which `require` accepts and `JSON.parse` rejects; the audit read such a
   * manifest as none and skipped the release comparison.
   */
  describe("inspectManifest()", () => {
    it("reads a manifest saved with a byte order mark, and tells absent from unreadable", () => {
      const projectRoots = [
        '\uFEFF{"sdgAgentVersion":"1.0.0"}',
        null,
        "<<<<<<< HEAD\n{}",
        "null",
        "[]",
      ].map(writeManifestProject);

      try {
        const expectedInspections = [
          {
            manifest: { sdgAgentVersion: "1.0.0" },
            state: MANIFEST_STATE.loaded,
          },
          { manifest: null, state: MANIFEST_STATE.absent },
          { manifest: null, state: MANIFEST_STATE.unreadable },
          { manifest: null, state: MANIFEST_STATE.unreadable },
          { manifest: null, state: MANIFEST_STATE.unreadable },
        ];

        const actualInspections = projectRoots.map(inspectManifest);

        assert.deepEqual(actualInspections, expectedInspections);
      } finally {
        for (const projectRoot of projectRoots) {
          fileSystem.rmSync(projectRoot, { recursive: true, force: true });
        }
      }
    });
  });
});

function writeManifestProject(manifestContent) {
  const projectRoot = fileSystem.mkdtempSync(
    path.join(operatingSystem.tmpdir(), "sdg-manifest-"),
  );

  if (manifestContent !== null) {
    fileSystem.mkdirSync(path.join(projectRoot, ".ai"));
    fileSystem.writeFileSync(
      path.join(projectRoot, ".ai", ".sdg-manifest.json"),
      manifestContent,
    );
  }

  const manifestProject = projectRoot;
  return manifestProject;
}
