import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";

import { KitEmission } from "./kit-emission.mjs";

const {
  resolveKitPath,
  clearKit,
  listOffCanonFiles,
  listStrayFiles,
  migrateLegacyTree,
  planLegacyMove,
  verifyAgainstManifest,
} = KitEmission;

const SELECTIONS = { mode: "quick", flavor: "lite" };

function makeTempDir() {
  return fileSystem.mkdtempSync(path.join(os.tmpdir(), "sdg-kit-"));
}

function cleanup(targetDirectory) {
  fileSystem.rmSync(targetDirectory, { recursive: true, force: true });
}

function seedFile(absolutePath, content) {
  fileSystem.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fileSystem.writeFileSync(absolutePath, content);
}

function seedManifest(targetDirectory, contentHashes, version = "9.0.0") {
  const manifestPath = path.join(targetDirectory, ".ai", ".sdg-manifest.json");

  const manifest = {
    generatedAt: "2026-01-01T00:00:00.000Z",
    sdgAgentVersion: version,
    selections: SELECTIONS,
    contentHashes,
  };

  seedFile(manifestPath, JSON.stringify(manifest));
}

describe("KitEmission", () => {
  describe("clearKit()", () => {
    it("removes a hand-written file the canon does not carry", () => {
      const tmpDir = makeTempDir();
      const customPath = resolveKitPath(tmpDir, "skills", "my-rule.md");
      seedFile(customPath, "# mine\n");

      try {
        const actualRemoved = clearKit(tmpDir);
        const expectedRemoved = [path.join("skills", "my-rule.md")];
        const actualStillExists = fileSystem.existsSync(customPath);
        const expectedStillExists = false;

        assert.deepEqual(actualRemoved, expectedRemoved);
        assert.equal(actualStillExists, expectedStillExists);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("stays silent on a first install, where there is no kit yet", () => {
      const tmpDir = makeTempDir();

      try {
        const actualRemoved = clearKit(tmpDir);
        const expectedRemoved = [];

        assert.deepEqual(actualRemoved, expectedRemoved);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("never reaches outside the kit, backlog included", () => {
      const tmpDir = makeTempDir();
      const backlogPath = path.join(tmpDir, ".ai", "backlog", "learned.md");
      seedFile(backlogPath, "# team knowledge\n");
      seedFile(resolveKitPath(tmpDir, "skills", "code-style.md"), "# canon\n");

      try {
        clearKit(tmpDir);

        const actualBacklogSurvives = fileSystem.existsSync(backlogPath);
        const expectedBacklogSurvives = true;

        assert.equal(actualBacklogSurvives, expectedBacklogSurvives);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("listOffCanonFiles()", () => {
    it("names the file clearKit would remove and removes nothing", () => {
      const tmpDir = makeTempDir();
      const customPath = resolveKitPath(tmpDir, "skills", "my-rule.md");
      const canonPath = resolveKitPath(tmpDir, "skills", "code-style.md");
      seedFile(customPath, "# mine\n");
      seedFile(canonPath, "# canon\n");

      try {
        const actualListed = listOffCanonFiles(tmpDir);
        const expectedListed = [path.join("skills", "my-rule.md")];
        const actualBothExist = [customPath, canonPath].every((filePath) =>
          fileSystem.existsSync(filePath),
        );

        const expectedBothExist = true;

        assert.deepEqual(actualListed, expectedListed);
        assert.equal(actualBothExist, expectedBothExist);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves out a test file an earlier release wrote into the kit", () => {
      const tmpDir = makeTempDir();
      seedFile(
        resolveKitPath(tmpDir, "tooling", "scripts", "bump.test.mjs"),
        "export {};\n",
      );

      try {
        const actualListed = listOffCanonFiles(tmpDir);
        const expectedListed = [];

        assert.deepEqual(actualListed, expectedListed);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps every flavor in the canon, whichever one was chosen", () => {
      const tmpDir = makeTempDir();
      const otherFlavor = resolveKitPath(
        tmpDir,
        "instructions",
        "flavors",
        "mvc",
        "principles.md",
      );

      seedFile(otherFlavor, "# mvc\n");

      try {
        const actualListed = listOffCanonFiles(tmpDir);
        const expectedListed = [];

        assert.deepEqual(actualListed, expectedListed);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("lists nothing when there is no kit yet", () => {
      const tmpDir = makeTempDir();

      try {
        const actualListed = listOffCanonFiles(tmpDir);
        const expectedListed = [];

        assert.deepEqual(actualListed, expectedListed);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("migrateLegacyTree()", () => {
    it("removes what the old manifest names and keeps what no release wrote", () => {
      const tmpDir = makeTempDir();
      const legacySkill = path.join(tmpDir, ".ai", "skills", "testing.md");
      const legacyCustom = path.join(tmpDir, ".ai", "skills", "mine.md");
      const flavorPath = path.join("instructions", "flavor", "principles.md");
      seedFile(legacySkill, "# canon\n");
      seedFile(legacyCustom, "# mine\n");
      seedFile(path.join(tmpDir, ".ai", flavorPath), "# lite\n");
      seedManifest(tmpDir, {
        "skills/testing.md": "any-hash",
        [String.raw`flavor\principles.md`]: "any-hash",
      });

      try {
        const migrationReport = migrateLegacyTree(tmpDir);

        const expected = {
          report: {
            removedFiles: [path.join("skills", "testing.md"), flavorPath],
            keptFiles: [path.join("skills", "mine.md")],
          },
          left: ["mine.md"],
        };

        const actual = {
          report: migrationReport,
          left: fileSystem.readdirSync(path.join(tmpDir, ".ai", "skills")),
        };

        assert.deepEqual(actual, expected);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("removes the router the old release wrote, which no manifest names", () => {
      const tmpDir = makeTempDir();
      const skillsFolder = path.join(tmpDir, ".ai", "skills");
      const routerPath = path.join(skillsFolder, "AGENTS.md");
      const ownPath = path.join(skillsFolder, "team", "AGENTS.md");
      seedFile(routerPath, "# Staff Engineer: Governance Command Center\n");
      seedFile(ownPath, "# Our own rules\n");
      seedManifest(tmpDir, {});

      try {
        const actualMove = planLegacyMove(tmpDir);
        const expectedMove = {
          removedFiles: [path.join("skills", "AGENTS.md")],
          keptFiles: [path.join("skills", "team", "AGENTS.md")],
        };

        assert.deepEqual(actualMove, expectedMove);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves alone a folder with an old name in a project of v10 or later", () => {
      const tmpDir = makeTempDir();
      const ownSkill = path.join(tmpDir, ".ai", "skills", "testing.md");
      seedFile(ownSkill, "# ours\n");
      seedManifest(tmpDir, { "skills/testing.md": "any-hash" }, "14.6.0");

      try {
        const expected = { report: null, isKept: true };
        const actual = {
          report: migrateLegacyTree(tmpDir),
          isKept: fileSystem.existsSync(ownSkill),
        };

        assert.deepEqual(actual, expected);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("reports nothing when the install is already split", () => {
      const tmpDir = makeTempDir();
      seedFile(resolveKitPath(tmpDir, "skills", "testing.md"), "# canon\n");

      try {
        const actualReport = migrateLegacyTree(tmpDir);
        const expectedReport = null;

        assert.equal(actualReport, expectedReport);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves the backlog untouched", () => {
      const tmpDir = makeTempDir();
      const backlogPath = path.join(tmpDir, ".ai", "backlog", "context.md");
      seedFile(backlogPath, "# brief\n");
      seedFile(path.join(tmpDir, ".ai", "commands", "sdg-feat.md"), "# cmd\n");

      try {
        migrateLegacyTree(tmpDir);

        const actualBacklogSurvives = fileSystem.existsSync(backlogPath);
        const expectedBacklogSurvives = true;

        assert.equal(actualBacklogSurvives, expectedBacklogSurvives);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("listStrayFiles()", () => {
    it("names a test file the hashes do not pin, unlike the removal report", () => {
      const tmpDir = makeTempDir();
      seedFile(
        resolveKitPath(tmpDir, "tooling", "planted.test.mjs"),
        "export {};\n",
      );

      try {
        const actualStray = listStrayFiles(tmpDir, {});
        const expectedStray = [path.join("tooling", "planted.test.mjs")];

        assert.deepEqual(actualStray, expectedStray);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("names a link, which brings in files nobody pinned", () => {
      const tmpDir = makeTempDir();
      const outsideFolder = makeTempDir();
      const linkPath = resolveKitPath(tmpDir, "skills", "extra");
      seedFile(path.join(outsideFolder, "planted.md"), "# planted\n");
      fileSystem.mkdirSync(path.dirname(linkPath), { recursive: true });
      // why: a junction links a folder on Windows with no privilege.
      fileSystem.symlinkSync(outsideFolder, linkPath, "junction");

      try {
        const actualStray = listStrayFiles(tmpDir, {});
        const expectedStray = [path.join("skills", "extra")];

        assert.deepEqual(actualStray, expectedStray);
      } finally {
        fileSystem.unlinkSync(linkPath);
        cleanup(tmpDir);
        cleanup(outsideFolder);
      }
    });

    it("ignores the metadata a file manager leaves in a folder", () => {
      const tmpDir = makeTempDir();
      seedFile(resolveKitPath(tmpDir, "skills", ".DS_Store"), "");

      try {
        const actualStray = listStrayFiles(tmpDir, {});
        const expectedStray = [];

        assert.deepEqual(actualStray, expectedStray);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("verifyAgainstManifest()", () => {
    it("names a file whose bytes stopped matching the pin", () => {
      const tmpDir = makeTempDir();
      const emptyFileHash =
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

      seedFile(resolveKitPath(tmpDir, "skills", "testing.md"), "tampered\n");

      try {
        const actualDrifted = verifyAgainstManifest(tmpDir, {
          "skills/testing.md": emptyFileHash,
        });

        const expectedDrifted = ["skills/testing.md"];

        assert.deepEqual(actualDrifted, expectedDrifted);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("maps a flavors key onto instructions/flavors/<name>/", () => {
      const tmpDir = makeTempDir();
      const emptyFileHash =
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

      seedFile(
        resolveKitPath(
          tmpDir,
          "instructions",
          "flavors",
          "lite",
          "principles.md",
        ),
        "",
      );

      try {
        const actualDrifted = verifyAgainstManifest(tmpDir, {
          "flavors/lite/principles.md": emptyFileHash,
        });

        const expectedDrifted = [];

        assert.deepEqual(actualDrifted, expectedDrifted);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("matches a file a Windows checkout gave CRLF endings", () => {
      const tmpDir = makeTempDir();

      seedFile(resolveKitPath(tmpDir, "skills", "testing.md"), "a\r\nb\r\n");

      try {
        const expectedLfHash = createHash("sha256")
          .update("a\nb\n")
          .digest("hex");

        const actualDrifted = verifyAgainstManifest(tmpDir, {
          "skills/testing.md": expectedLfHash,
        });

        const expectedDrifted = [];

        assert.deepEqual(actualDrifted, expectedDrifted);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("still names a CRLF file whose text changed", () => {
      const tmpDir = makeTempDir();

      seedFile(resolveKitPath(tmpDir, "skills", "testing.md"), "a\r\nX\r\n");

      try {
        const pinnedHash = createHash("sha256").update("a\nb\n").digest("hex");
        const actualDrifted = verifyAgainstManifest(tmpDir, {
          "skills/testing.md": pinnedHash,
        });

        const expectedDrifted = ["skills/testing.md"];

        assert.deepEqual(actualDrifted, expectedDrifted);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("names a file the manifest pins and the tree does not hold", () => {
      const tmpDir = makeTempDir();

      try {
        const actualDrifted = verifyAgainstManifest(tmpDir, {
          "skills/testing.md": "any-hash",
        });

        const expectedDrifted = ["skills/testing.md"];

        assert.deepEqual(actualDrifted, expectedDrifted);
      } finally {
        cleanup(tmpDir);
      }
    });
  });
});
