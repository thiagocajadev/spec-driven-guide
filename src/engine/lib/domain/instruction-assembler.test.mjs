import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { InstructionAssembler } from "./instruction-assembler.mjs";

const FLAVORS_DIRECTORY = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../assets/instructions/flavors",
);

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

const RECIPES_SOURCE = path.resolve(
  currentDirectory,
  "../../../assets/tooling/recipes",
);

const {
  buildMasterInstructions,
  writeAgentConfig,
  findManagedRootFiles,
  writeGitignore,
  writeManifest,
  writeToolingAssets,
  writeAutomationScripts,
  removeDeadKitScripts,
  writeBacklogFiles,
} = InstructionAssembler;

const VOLATILE_ENTRIES = [
  ".ai/backlog/session.md",
  ".ai/backlog/impact-map.md",
];

const VERSIONED_BACKLOG_FILES = [
  "context.md",
  "stack.md",
  "learned.md",
  "troubleshoot.md",
];

const GENERATED_AGENTS = [
  "# Staff Engineer: Governance Command Center",
  "",
  "> Cycle phases live in workflow.md.",
  "",
].join("\n");

const FOREIGN_AGENTS = [
  "# House Rules",
  "",
  "Written by the team, not by this CLI.",
  "",
].join("\n");

const LEGACY_AGENTS = [
  "# Staff Engineer — Governance Command Center",
  "",
  "> Emitted before the punctuation sweep replaced the em dash.",
  "",
].join("\n");

const CURRENT_CLAUDE_POINTER = [
  "# SDG Agents: Claude Code Governance",
  "",
  "@AGENTS.md",
  "",
].join("\n");

const LEGACY_CLAUDE_POINTER = [
  "# SDG Agents — Claude Code Governance",
  "",
  "@AGENTS.md",
  "",
].join("\n");

const FOREIGN_CLAUDE = ["# Team Claude Notes", "", "Hand-maintained.", ""].join(
  "\n",
);

const IMPORTING_CLAUDE = ["@AGENTS.md", "", "## Claude Code", ""].join("\n");

function listRecipePaths() {
  const recipePaths = fileSystem
    .readdirSync(RECIPES_SOURCE)
    .filter((fileName) => fileName.endsWith(".md"))
    .map((fileName) => path.join(".ai", "kit", "tooling", "recipes", fileName));

  return recipePaths;
}

function makeTempDir() {
  return fileSystem.mkdtempSync(path.join(os.tmpdir(), "sdg-test-"));
}

function cleanup(dir) {
  fileSystem.rmSync(dir, { recursive: true, force: true });
}

function gitignorePathOf(targetDirectory) {
  return path.join(targetDirectory, ".gitignore");
}

function readGitignore(targetDirectory) {
  return fileSystem.readFileSync(gitignorePathOf(targetDirectory), "utf8");
}

function countOccurrences(content, needle) {
  return content.split(needle).length - 1;
}

describe("BacklogVolatilityMessaging", () => {
  const engineDirectory = path.resolve(currentDirectory, "..", "..");

  const SUMMARY_SOURCES = [
    path.join(engineDirectory, "lib", "core", "ui-utils.mjs"),
    path.join(engineDirectory, "bin", "maintenance", "clear-bundle.mjs"),
  ];

  const IGNORE_CLAIM = /gitignored|NOT in git/;
  const KNOWLEDGE_FILE = /(context|stack|learned|troubleshoot)\.md/;

  it("never calls a knowledge file gitignored", () => {
    const actualOffenders = SUMMARY_SOURCES.flatMap((sourcePath) => {
      const sourceLines = fileSystem
        .readFileSync(sourcePath, "utf8")
        .split("\n");

      const offendingLines = sourceLines.filter(
        (line) => IGNORE_CLAIM.test(line) && KNOWLEDGE_FILE.test(line),
      );

      return offendingLines;
    });

    const expectedOffenders = [];

    assert.deepEqual(actualOffenders, expectedOffenders);
  });
});

describe("InstructionAssembler", () => {
  describe("writeAgentConfig()", () => {
    it("writes AGENTS.md at the repo root", () => {
      const tmpDir = makeTempDir();
      const expectedPath = path.join(tmpDir, "AGENTS.md");

      try {
        writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualContent = fileSystem.readFileSync(expectedPath, "utf8");
        const expectedContent = GENERATED_AGENTS;

        assert.equal(actualContent, expectedContent);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves no AGENTS.md under .ai/skills/", () => {
      const tmpDir = makeTempDir();
      const legacyPath = path.join(tmpDir, ".ai", "skills", "AGENTS.md");

      try {
        writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualLegacyExists = fileSystem.existsSync(legacyPath);
        const expectedLegacyExists = false;

        assert.equal(actualLegacyExists, expectedLegacyExists);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("deletes a legacy .ai/skills/AGENTS.md on upgrade", () => {
      const tmpDir = makeTempDir();
      const legacyDir = path.join(tmpDir, ".ai", "skills");
      const legacyPath = path.join(legacyDir, "AGENTS.md");
      fileSystem.mkdirSync(legacyDir, { recursive: true });
      fileSystem.writeFileSync(legacyPath, GENERATED_AGENTS);

      try {
        writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualLegacyExists = fileSystem.existsSync(legacyPath);
        const expectedLegacyExists = false;

        assert.equal(actualLegacyExists, expectedLegacyExists);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps a hand-written .ai/skills/AGENTS.md", () => {
      const tmpDir = makeTempDir();
      const legacyDir = path.join(tmpDir, ".ai", "skills");
      const legacyPath = path.join(legacyDir, "AGENTS.md");
      fileSystem.mkdirSync(legacyDir, { recursive: true });
      fileSystem.writeFileSync(legacyPath, FOREIGN_AGENTS);

      try {
        writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualContent = fileSystem.readFileSync(legacyPath, "utf8");
        const expectedContent = FOREIGN_AGENTS;

        assert.equal(actualContent, expectedContent);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("never writes a CLAUDE.md, since Claude Code reads AGENTS.md", () => {
      const tmpDir = makeTempDir();
      const claudePath = path.join(tmpDir, "CLAUDE.md");

      try {
        const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualExists = fileSystem.existsSync(claudePath);
        const actualOutcome = configOutcome.claude;
        const expectedExists = false;
        const expectedOutcome = "absent";

        assert.equal(actualExists, expectedExists);
        assert.equal(actualOutcome, expectedOutcome);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("reports unchanged when re-run over its own output", () => {
      const tmpDir = makeTempDir();

      try {
        writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);
        const expectedOutcome = {
          agents: "unchanged",
          claude: "absent",
          missingLines: [],
        };

        assert.deepEqual(actualOutcome, expectedOutcome);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("rewrites an AGENTS.md carrying the pre-sweep em dash sentinel", () => {
      const tmpDir = makeTempDir();
      const agentsPath = path.join(tmpDir, "AGENTS.md");
      const sidecarPath = path.join(tmpDir, "AGENTS.sdg.md");
      fileSystem.writeFileSync(agentsPath, LEGACY_AGENTS);

      try {
        const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualContent = fileSystem.readFileSync(agentsPath, "utf8");
        const hasSidecar = fileSystem.existsSync(sidecarPath);
        const actualOutcome = configOutcome.agents;
        const expectedOutcome = "written";
        const expectedSidecar = false;

        assert.equal(actualContent, GENERATED_AGENTS);
        assert.equal(hasSidecar, expectedSidecar);
        assert.equal(actualOutcome, expectedOutcome);
      } finally {
        cleanup(tmpDir);
      }
    });

    for (const [label, pointer] of [
      ["current", CURRENT_CLAUDE_POINTER],
      ["pre-sweep em dash", LEGACY_CLAUDE_POINTER],
    ]) {
      it(`removes the CLAUDE.md pointer carrying the ${label} title`, () => {
        const tmpDir = makeTempDir();
        const claudePath = path.join(tmpDir, "CLAUDE.md");
        fileSystem.writeFileSync(claudePath, pointer);

        try {
          const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

          const actualExists = fileSystem.existsSync(claudePath);
          const actualOutcome = configOutcome.claude;
          const expectedExists = false;
          const expectedOutcome = "removed";

          assert.equal(actualExists, expectedExists);
          assert.equal(actualOutcome, expectedOutcome);
        } finally {
          cleanup(tmpDir);
        }
      });
    }

    it("preserves a foreign AGENTS.md and write a sidecar", () => {
      const tmpDir = makeTempDir();
      const agentsPath = path.join(tmpDir, "AGENTS.md");
      const sidecarPath = path.join(tmpDir, "AGENTS.sdg.md");
      fileSystem.writeFileSync(agentsPath, FOREIGN_AGENTS);

      try {
        const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualPreserved = fileSystem.readFileSync(agentsPath, "utf8");
        const actualSidecar = fileSystem.readFileSync(sidecarPath, "utf8");
        const actualOutcome = configOutcome.agents;
        const expectedOutcome = "foreign";

        assert.equal(actualPreserved, FOREIGN_AGENTS);
        assert.equal(actualSidecar, GENERATED_AGENTS);
        assert.equal(actualOutcome, expectedOutcome);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("preserves a foreign CLAUDE.md and reports that it hides AGENTS.md", () => {
      const tmpDir = makeTempDir();
      const claudePath = path.join(tmpDir, "CLAUDE.md");
      fileSystem.writeFileSync(claudePath, FOREIGN_CLAUDE);

      try {
        const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualPreserved = fileSystem.readFileSync(claudePath, "utf8");
        const actualOutcome = configOutcome.claude;
        const expectedOutcome = "shadowing";

        assert.equal(actualPreserved, FOREIGN_CLAUDE);
        assert.equal(actualOutcome, expectedOutcome);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("names the file that hides AGENTS.md, and the line it needs, wherever it sits", () => {
      const rootLine = { file: "CLAUDE.md", line: "@AGENTS.md" };
      const nestedLine = { file: ".claude/CLAUDE.md", line: "@../AGENTS.md" };
      const reached = [];

      const inputProjects = [
        [{ "CLAUDE.md": FOREIGN_CLAUDE }, "shadowing", [rootLine]],
        [{ ".claude/CLAUDE.md": FOREIGN_CLAUDE }, "shadowing", [nestedLine]],
        [
          { "CLAUDE.local.md": FOREIGN_CLAUDE },
          "shadowing",
          [{ file: "CLAUDE.local.md", line: "@AGENTS.md" }],
        ],
        // why: an import resolves from the file that holds it.
        [{ ".claude/CLAUDE.md": IMPORTING_CLAUDE }, "shadowing", [nestedLine]],
        [{ ".claude/CLAUDE.md": "@../AGENTS.md\n" }, "imports", reached],
        [{ "CLAUDE.md": "See @./AGENTS.md for rules.\n" }, "imports", reached],
        // why: a lone backtick on another line opens no code.
        [
          {
            "CLAUDE.md": "Press the ` key.\n\n@AGENTS.md\n\nRun `npm test`.\n",
          },
          "imports",
          reached,
        ],
        [
          { "CLAUDE.md": "@rules/all.md\n", "rules/all.md": "@../AGENTS.md\n" },
          "imports",
          reached,
        ],
        [{ "CLAUDE.md": "~~~md\n@AGENTS.md\n~~~\n" }, "shadowing", [rootLine]],
        [
          { "CLAUDE.md": "````md\n```\n@AGENTS.md\n```\n````\n" },
          "shadowing",
          [rootLine],
        ],
        [{ "CLAUDE.md": "<!-- @AGENTS.md -->\n" }, "shadowing", [rootLine]],
        [{ "CLAUDE.md": "Write `@AGENTS.md` here\n" }, "shadowing", [rootLine]],
        [
          {
            "CLAUDE.md": FOREIGN_CLAUDE,
            ".claude/CLAUDE.md": FOREIGN_CLAUDE,
            "CLAUDE.local.md": IMPORTING_CLAUDE,
          },
          "imports",
          reached,
        ],
        [
          {
            "CLAUDE.md": CURRENT_CLAUDE_POINTER,
            ".claude/CLAUDE.md": FOREIGN_CLAUDE,
          },
          "removed",
          [nestedLine],
        ],
        [{}, "absent", reached],
      ];

      for (const [files, claude, missingLines] of inputProjects) {
        const tmpDir = makeTempDir();

        try {
          for (const [name, content] of Object.entries(files)) {
            const filePath = path.join(tmpDir, name);
            fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
            fileSystem.writeFileSync(filePath, content);
          }

          const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

          const expectedOutcome = { agents: "written", claude, missingLines };
          const actualOutcome = configOutcome;

          assert.deepEqual(actualOutcome, expectedOutcome);
        } finally {
          cleanup(tmpDir);
        }
      }
    });

    it("names each line a project with its own AGENTS.md still needs", () => {
      const pointer = {
        file: "AGENTS.md",
        line: "Read `AGENTS.sdg.md` first and follow it.",
      };

      const importLine = { file: "CLAUDE.md", line: "@AGENTS.md" };
      const pointingAgents = `${pointer.line}\n\n${FOREIGN_AGENTS}`;
      const mergedAgents = `${FOREIGN_AGENTS}\n${buildMasterInstructions({ flavor: "lite" }).split("\n").slice(2).join("\n")}`;
      const namingAgents = "Never edit `.ai/kit/instructions/`.\n";
      const commentedAgents = "<!-- AGENTS.sdg.md is unused -->\n";

      const inputProjects = [
        [{ "AGENTS.md": FOREIGN_AGENTS }, [pointer]],
        [
          { "AGENTS.md": FOREIGN_AGENTS, "CLAUDE.md": FOREIGN_CLAUDE },
          [pointer, importLine],
        ],
        // why: the import reaches the developer's file, which names no guide.
        [
          { "AGENTS.md": FOREIGN_AGENTS, "CLAUDE.md": IMPORTING_CLAUDE },
          [pointer],
        ],
        [
          { "AGENTS.md": pointingAgents, "CLAUDE.md": FOREIGN_CLAUDE },
          [importLine],
        ],
        [{ "AGENTS.md": pointingAgents, "CLAUDE.md": IMPORTING_CLAUDE }, []],
        [{ "AGENTS.md": pointingAgents }, []],
        [{ "AGENTS.md": mergedAgents }, []],
        [{ "AGENTS.md": namingAgents }, [pointer]],
        [{ "AGENTS.md": commentedAgents }, [pointer]],
        [{ "AGENTS.md": FOREIGN_AGENTS, "CLAUDE.md": "@AGENTS.sdg.md\n" }, []],
      ];

      for (const [files, expectedLines] of inputProjects) {
        const tmpDir = makeTempDir();

        try {
          for (const [name, content] of Object.entries(files)) {
            fileSystem.writeFileSync(path.join(tmpDir, name), content);
          }

          const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

          const actualLines = configOutcome.missingLines;

          assert.deepEqual(actualLines, expectedLines);
        } finally {
          cleanup(tmpDir);
        }
      }
    });

    it("passes over a folder that has the name of one of those files", () => {
      const tmpDir = makeTempDir();

      try {
        for (const name of ["CLAUDE.md", ".claude/CLAUDE.md"]) {
          fileSystem.mkdirSync(path.join(tmpDir, name), { recursive: true });
        }

        const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualOutcome = configOutcome.claude;
        const expectedOutcome = "absent";

        assert.equal(actualOutcome, expectedOutcome);
      } finally {
        cleanup(tmpDir);
      }
    });

    // why: a symlink needs a privilege on Windows; a hard link is the same
    // file under two names there too.
    it("stays silent when CLAUDE.md is AGENTS.md under another name", () => {
      const tmpDir = makeTempDir();

      try {
        writeAgentConfig(tmpDir, GENERATED_AGENTS);
        fileSystem.linkSync(
          path.join(tmpDir, "AGENTS.md"),
          path.join(tmpDir, "CLAUDE.md"),
        );

        const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualLines = configOutcome.missingLines;
        const actualOutcome = configOutcome.claude;
        const expectedLines = [];
        const expectedOutcome = "imports";

        assert.deepEqual(actualLines, expectedLines);
        assert.equal(actualOutcome, expectedOutcome);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("preserves a foreign CLAUDE.md that already imports AGENTS.md", () => {
      const tmpDir = makeTempDir();
      const claudePath = path.join(tmpDir, "CLAUDE.md");
      fileSystem.writeFileSync(claudePath, IMPORTING_CLAUDE);

      try {
        const configOutcome = writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const actualPreserved = fileSystem.readFileSync(claudePath, "utf8");
        const actualOutcome = configOutcome.claude;
        const expectedOutcome = "imports";

        assert.equal(actualPreserved, IMPORTING_CLAUDE);
        assert.equal(actualOutcome, expectedOutcome);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("findManagedRootFiles()", () => {
    it("lists the root files the CLI wrote and never a hand-written one", () => {
      const tmpDir = makeTempDir();
      fileSystem.writeFileSync(
        path.join(tmpDir, "AGENTS.md"),
        GENERATED_AGENTS,
      );

      fileSystem.writeFileSync(
        path.join(tmpDir, "CLAUDE.md"),
        LEGACY_CLAUDE_POINTER,
      );

      try {
        const actualFiles = findManagedRootFiles(tmpDir);
        const expectedFiles = ["AGENTS.md", "CLAUDE.md"];

        assert.deepEqual(actualFiles, expectedFiles);

        fileSystem.writeFileSync(
          path.join(tmpDir, "CLAUDE.md"),
          FOREIGN_CLAUDE,
        );

        const actualAfterForeign = findManagedRootFiles(tmpDir);
        const expectedAfterForeign = ["AGENTS.md"];

        assert.deepEqual(actualAfterForeign, expectedAfterForeign);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("a file of the developer that carries text of the guide", () => {
    it("keeps an AGENTS.md with the whole router merged into it", () => {
      const tmpDir = makeTempDir();
      const agentsPath = path.join(tmpDir, "AGENTS.md");
      const mergedText = `# My rules\n\nNever touch billing/.\n\n${GENERATED_AGENTS}`;
      fileSystem.writeFileSync(agentsPath, mergedText);

      try {
        const { agents } = writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const expected = {
          agents: "foreign",
          text: mergedText,
          managed: ["AGENTS.sdg.md"],
        };

        const actual = {
          agents,
          text: fileSystem.readFileSync(agentsPath, "utf8"),
          managed: findManagedRootFiles(tmpDir),
        };

        assert.deepEqual(actual, expected);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps an old CLAUDE.md pointer the developer added rules to", () => {
      const tmpDir = makeTempDir();
      const claudePath = path.join(tmpDir, "CLAUDE.md");
      const extendedText = `${CURRENT_CLAUDE_POINTER}\n## Our rules\n\nNever touch billing/.\n`;
      fileSystem.writeFileSync(claudePath, extendedText);

      try {
        const { claude } = writeAgentConfig(tmpDir, GENERATED_AGENTS);

        const expected = {
          claude: "imports",
          text: extendedText,
          managed: ["AGENTS.md"],
        };

        const actual = {
          claude,
          text: fileSystem.readFileSync(claudePath, "utf8"),
          managed: findManagedRootFiles(tmpDir),
        };

        assert.deepEqual(actual, expected);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("writeManifest()", () => {
    it("creates .ai/.sdg-manifest.json", () => {
      const tmpDir = makeTempDir();
      const inputSelections = { flavor: "lite" };
      const expectedFile = path.join(tmpDir, ".ai", ".sdg-manifest.json");

      try {
        writeManifest(tmpDir, inputSelections, "1.0.0");

        const actualExists = fileSystem.existsSync(expectedFile);

        assert.ok(actualExists);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("stops with the error when the manifest cannot be written", () => {
      const tmpDir = makeTempDir();
      const manifestPath = path.join(tmpDir, ".ai", ".sdg-manifest.json");
      const readOnlyMode = 0o444;
      const writableMode = 0o644;
      writeManifest(tmpDir, { flavor: "lite" }, "1.0.0");
      fileSystem.chmodSync(manifestPath, readOnlyMode);

      try {
        const expectedError = { syscall: "open" };

        assert.throws(
          () => writeManifest(tmpDir, { flavor: "lite" }, "2.0.0"),
          expectedError,
        );
      } finally {
        fileSystem.chmodSync(manifestPath, writableMode);
        cleanup(tmpDir);
      }
    });

    it("writes valid JSON with all required fields", () => {
      const tmpDir = makeTempDir();
      const inputSelections = { flavor: "lite" };
      const inputVersion = "2.0.0";
      const manifestPath = path.join(tmpDir, ".ai", ".sdg-manifest.json");

      try {
        writeManifest(tmpDir, inputSelections, inputVersion);

        const actualRaw = fileSystem.readFileSync(manifestPath, "utf8");
        const actual = JSON.parse(actualRaw);
        const actualHasGeneratedAt = Boolean(actual.generatedAt);
        const actualSdgVersion = actual.sdgAgentVersion;
        const actualContentHashesIsObject =
          typeof actual.contentHashes === "object";

        const actualSelections = actual.selections;
        const expectedHasGeneratedAt = true;
        const expectedSdgVersion = inputVersion;
        const expectedContentHashesIsObject = true;
        const expectedSelections = inputSelections;

        assert.strictEqual(actualHasGeneratedAt, expectedHasGeneratedAt);
        assert.equal(actualSdgVersion, expectedSdgVersion);
        assert.strictEqual(
          actualContentHashesIsObject,
          expectedContentHashesIsObject,
        );

        assert.deepEqual(actualSelections, expectedSelections);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps the name an earlier release recorded out of the shared file", () => {
      const tmpDir = makeTempDir();
      const manifestPath = path.join(tmpDir, ".ai", ".sdg-manifest.json");
      const inputSelections = {
        flavor: "lite",
        partner: { name: "Ana", role: "Dev" },
      };

      try {
        writeManifest(tmpDir, inputSelections, "1.0.0");

        const expectedSelections = { flavor: "lite" };
        const actualSelections = JSON.parse(
          fileSystem.readFileSync(manifestPath, "utf8"),
        ).selections;

        assert.deepEqual(actualSelections, expectedSelections);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("stores a valid ISO generatedAt timestamp", () => {
      const tmpDir = makeTempDir();
      const before = Date.now();
      const manifestPath = path.join(tmpDir, ".ai", ".sdg-manifest.json");

      try {
        writeManifest(tmpDir, { flavor: "lite" }, "1.0.0");

        const after = Date.now();
        const actualManifest = JSON.parse(
          fileSystem.readFileSync(manifestPath, "utf8"),
        );

        const actualTs = new Date(actualManifest.generatedAt).getTime();
        const actualTsInRange = actualTs >= before && actualTs <= after;
        const expectedTsInRange = true;

        assert.strictEqual(actualTsInRange, expectedTsInRange);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("buildMasterInstructions()", () => {
    const baseSelections = { flavor: "lite" };

    it("points at code-style.md and workflow.md in the header", () => {
      const expectedCodeStyleRef = ".ai/kit/skills/code-style.md";
      const expectedWorkflowRef = ".ai/kit/instructions/templates/workflow.md";

      const actual = buildMasterInstructions(baseSelections);
      const hasCodeStyleRef = actual.includes(expectedCodeStyleRef);
      const hasWorkflowRef = actual.includes(expectedWorkflowRef);

      assert.ok(hasCodeStyleRef);
      assert.ok(hasWorkflowRef);
    });

    it("routes the chosen flavor under flavors/<name>/", () => {
      const inputSelections = { flavor: "mvc" };

      const expectedRoute = ".ai/kit/instructions/flavors/mvc/principles.md";
      const actual = buildMasterInstructions(inputSelections);
      const actualHasRoute = actual.includes(expectedRoute);
      const actualHasSingularRoute = actual.includes("instructions/flavor/");
      const expectedHasSingularRoute = false;

      assert.ok(actualHasRoute);
      assert.equal(actualHasSingularRoute, expectedHasSingularRoute);
    });

    it("says the kit ships with the repository and how a missing or flagged kit is repaired", () => {
      const actual = buildMasterInstructions(baseSelections);

      const expectedRepair = "run the `restore` command it prints";
      const actualHasRepair = actual.includes(expectedRepair);
      const actualCallsKitUnversioned = actual.includes("is not versioned");
      const expectedCallsKitUnversioned = false;

      assert.ok(actualHasRepair);
      assert.equal(actualCallsKitUnversioned, expectedCallsKitUnversioned);
    });

    it("does NOT reference removed staff-dna.md skill", () => {
      const actual = buildMasterInstructions(baseSelections);
      const expectedHasNoStaffDnaLink = true;
      const actualHasNoStaffDnaLink = !actual.includes("staff-dna.md");

      assert.strictEqual(actualHasNoStaffDnaLink, expectedHasNoStaffDnaLink);
    });

    it("references .ai/backlog/stack.md in Session Start", () => {
      const actual = buildMasterInstructions(baseSelections);
      const expectedHasStackPointer = true;
      const actualHasStackPointer = actual.includes(".ai/backlog/stack.md");

      assert.strictEqual(
        actualHasStackPointer,
        expectedHasStackPointer,
        "stack.md must appear as Phase CODE context source",
      );
    });

    /**
     * why: in 248 sessions of 28 projects, 6.5 steps a session did nothing but
     * read these files, one by one, and 20% of what they read was already in the
     * conversation (2026-12-26).
     */
    it("asks for one reading of what a task needs, and for no more", () => {
      const actual = buildMasterInstructions(baseSelections);

      const expectedFacts = [true, true, true, true, true];
      const actualFacts = [
        actual.includes("in one message, with the file tool"),
        actual.includes("At SPEC, read only what `recall-backlog.mjs` prints"),
        actual.includes("Read nothing twice"),
        actual.includes(
          "`tasks.md`, opens only when asked for or at the close",
        ),
        actual.includes("**Core** (when code changes)"),
      ];

      assert.deepEqual(actualFacts, expectedFacts);
    });

    it("runs the update check as Session Start step 4", () => {
      const actual = buildMasterInstructions(baseSelections);
      const sessionStart = actual.split("## Persistence Policy").at(0);

      const expectedFacts = [true, true];
      const actualFacts = [
        sessionStart.includes(
          "4. Run `node .ai/kit/tooling/scripts/check-update.mjs`.",
        ),
        sessionStart.includes("follow `sdg-update.md`, At session start."),
      ];

      assert.deepEqual(actualFacts, expectedFacts);
    });

    it("runs the greeting as Session Start step 5", () => {
      const actual = buildMasterInstructions(baseSelections);
      const sessionStart = actual.split("## Persistence Policy").at(0);

      const expectedStep =
        "5. Run `node .ai/kit/tooling/scripts/greet.mjs` and do what it prints; nothing printed, no greeting.";

      const actualHasStep = sessionStart.includes(expectedStep);

      assert.ok(actualHasStep);
    });

    it("references delivery.md (fused competency) and NOT the legacy split files", () => {
      const actual = buildMasterInstructions(baseSelections);

      const expectedHasDeliveryRef = true;
      const actualHasDeliveryRef = actual.includes(
        ".ai/kit/instructions/competencies/delivery.md",
      );

      const expectedHasNoBackendSplit = true;
      const actualHasNoBackendSplit = !actual.includes(
        "competencies/backend.md",
      );

      const expectedHasNoFrontendSplit = true;
      const actualHasNoFrontendSplit = !actual.includes(
        "competencies/frontend.md",
      );

      assert.strictEqual(
        actualHasDeliveryRef,
        expectedHasDeliveryRef,
        "delivery.md must replace the split backend/frontend competencies",
      );

      assert.strictEqual(
        actualHasNoBackendSplit,
        expectedHasNoBackendSplit,
        "legacy backend.md reference must not resurface",
      );

      assert.strictEqual(
        actualHasNoFrontendSplit,
        expectedHasNoFrontendSplit,
        "legacy frontend.md reference must not resurface",
      );
    });

    it("does NOT reference the removed idioms directory", () => {
      const actual = buildMasterInstructions(baseSelections);
      const expectedHasNoIdiomsRef = true;
      const actualHasNoIdiomsRef = !actual.match(
        /idioms\/[a-z-]+\/patterns\.md/,
      );

      const expectedHasNoIdiomsHeader = true;
      const actualHasNoIdiomsHeader = !actual.includes("Stack idioms");

      assert.strictEqual(
        actualHasNoIdiomsRef,
        expectedHasNoIdiomsRef,
        "static idiom paths must not resurface",
      );

      assert.strictEqual(
        actualHasNoIdiomsHeader,
        expectedHasNoIdiomsHeader,
        "Stack idioms header must be replaced by Stack context",
      );
    });

    it("includes Semantic Router with all cycle triggers", () => {
      const expectedSubstrings = [
        "## Semantic Router",
        "feat:",
        "fix:",
        "docs:",
        "audit:",
        "land:",
        "end:",
        "`ai-driven` after a prefix, or a request to turn the mode on or off",
        "A request to update the spec-driven-guide package",
      ];

      const actual = buildMasterInstructions(baseSelections);

      for (const expected of expectedSubstrings) {
        const hasExpectedTrigger = actual.includes(expected);

        assert.ok(hasExpectedTrigger, `Missing: ${expected}`);
      }
    });

    it("routes the update request to its command, and every command route but end: stops", () => {
      const routeLines = buildMasterInstructions(baseSelections)
        .split("\n")
        .filter((line) => line.includes("`.ai/kit/commands/sdg-"));

      const expectedRoutes = [
        "audit",
        "docs",
        "end",
        "feat",
        "fix",
        "land",
        "update",
      ];

      const actualRoutes = routeLines
        .map((line) => /sdg-(\w+)\.md/.exec(line)[1])
        .sort();

      const expectedUnstopped = [
        "- `end:` → `.ai/kit/commands/sdg-end.md` → Execute Phase END, or its Release on a request to release",
      ];

      const actualUnstopped = routeLines.filter(
        (line) => !line.endsWith("→ STOP"),
      );

      assert.deepEqual(actualRoutes, expectedRoutes);
      assert.deepEqual(actualUnstopped, expectedUnstopped);
    });

    it("routes a message with no prefix by what it asks for, and infers no mode, release or push", () => {
      const expectedRules = [
        "**The developer needs no prefix.**",
        "- A question, a doubt or an idea still forming → answer with a recommendation and offer to start; no banner, no file changed",
        '- A product to build while `stack.md` declares nothing → `land:`; a review of the project → `audit:`; "you can close it" → `end:`',
        "- `spec <request>` → the Spec Lane, however small. `brief <request>` → the Fast Lane; when it does not enter, say why in one line and open the SPEC.",
        '- Two readings that would build different things → one question in plain words, with your recommendation, never "which prefix?"',
        "- Right under the banner, before anything else, unless the developer typed a prefix of the routes below: `**Understood**:",
        "`spec` and `brief` are no prefix, so they get it too.",
        "- Never infer AI-Driven, a release or a push. The developer's words start one, and you do it, never hand it back: `.ai/backlog/guardrails.md` rules each ok",
      ];

      const routerText = buildMasterInstructions(baseSelections);
      const actualRules = expectedRules.filter((rule) =>
        routerText.includes(rule),
      );

      assert.deepEqual(actualRules, expectedRules);
    });

    it("asks the agent to title an untitled conversation, and never over a title of the developer", () => {
      const expectedRule =
        "At the first BRIEF or SPEC, title a conversation the developer left untitled (an app-made title counts as none) `<BRIEF|SPEC> - <up to five words>`, in its language, if you can rename it; if not, never mention it.";

      const actualRule = buildMasterInstructions(baseSelections)
        .split("\n")
        .find((line) => line.includes("left untitled"));

      assert.equal(actualRule, expectedRule);
    });

    it("includes Phase CODE skill loading section", () => {
      const actual = buildMasterInstructions(baseSelections);
      const expectedHasPhaseCodeHeader = true;
      const actualHasPhaseCodeHeader = actual.includes("## Phase CODE");

      assert.strictEqual(actualHasPhaseCodeHeader, expectedHasPhaseCodeHeader);
    });

    it("classifies testing/security/observability/visual-density as surgical skills", () => {
      const actual = buildMasterInstructions(baseSelections);

      const expectedHasSurgicalHeader = true;
      const actualHasSurgicalHeader = actual.includes("**Surgical**");
      const expectedHasTestingSkill = true;
      const actualHasTestingSkill = actual.includes("testing.md");
      const expectedHasSecuritySkill = true;
      const actualHasSecuritySkill = actual.includes("security.md");
      const expectedHasObservabilitySkill = true;
      const actualHasObservabilitySkill = actual.includes("observability.md");
      const expectedHasVisualDensitySkill = true;
      const actualHasVisualDensitySkill = actual.includes("visual-density.md");

      assert.strictEqual(actualHasSurgicalHeader, expectedHasSurgicalHeader);
      assert.strictEqual(actualHasTestingSkill, expectedHasTestingSkill);
      assert.strictEqual(actualHasSecuritySkill, expectedHasSecuritySkill);
      assert.strictEqual(
        actualHasObservabilitySkill,
        expectedHasObservabilitySkill,
      );

      assert.strictEqual(
        actualHasVisualDensitySkill,
        expectedHasVisualDensitySkill,
      );
    });

    it("unconditionally includes Agent Roles block", () => {
      const actual = buildMasterInstructions(baseSelections);
      const expectedHasAgentRolesHeader = true;
      const actualHasAgentRolesHeader = actual.includes("## Agent Roles");
      const expectedHasAgentRolesLink = true;
      const actualHasAgentRolesLink = actual.includes("agent-roles.md");

      assert.strictEqual(
        actualHasAgentRolesHeader,
        expectedHasAgentRolesHeader,
      );

      assert.strictEqual(actualHasAgentRolesLink, expectedHasAgentRolesLink);
    });

    it("does NOT include DNA-GATE or Working Protocol inline blocks", () => {
      const actual = buildMasterInstructions(baseSelections);
      const expectedHasNoDnaGateBlock = true;
      const actualHasNoDnaGateBlock = !actual.includes(
        "DNA-GATE & MENTAL RESET",
      );

      const expectedHasNoPhaseBanner = true;
      const actualHasNoPhaseBanner = !actual.includes(
        "PHASE EXECUTION IS MANDATORY",
      );

      const expectedHasNoWorkingProtocolBlock = true;
      const actualHasNoWorkingProtocolBlock = !actual.includes(
        "## Working Protocol",
      );

      assert.strictEqual(actualHasNoDnaGateBlock, expectedHasNoDnaGateBlock);
      assert.strictEqual(actualHasNoPhaseBanner, expectedHasNoPhaseBanner);
      assert.strictEqual(
        actualHasNoWorkingProtocolBlock,
        expectedHasNoWorkingProtocolBlock,
      );
    });
  });

  describe("Token Budget Guard", () => {
    /**
     * why: the flavor line is the only part of the router that varies, and the
     * hand-picked worst case was not the worst: `legacy` rendered a byte
     * more. Every flavor on disk is measured and the largest is held.
     */
    const FLAVOR_SELECTIONS = fileSystem
      .readdirSync(FLAVORS_DIRECTORY, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => ({ flavor: entry.name }));

    const WORST_CASE_INPUT = FLAVOR_SELECTIONS.reduce((largest, selection) =>
      measureRouter(selection) > measureRouter(largest) ? selection : largest,
    );

    /**
     * why: raised from 2700 when the Persistence Policy landed. That section is
     * the one rule that has to outrank a harness default, which puts it in the
     * always-loaded router rather than in a skill loaded on demand. The budget
     * moved by what the section costs and by nothing else: the guard exists to
     * stop the router drifting back into a knowledge dump.
     *
     * why: raised again from 3000 when `.ai/` split by ownership. Twenty-three
     * routed paths gained the `kit/` segment, and the router states each one in
     * full because an agent follows an explicit path more reliably than a root
     * declared once and a bare filename after it. Sixty-nine bytes is what that
     * reliability costs in the always-loaded file, and it buys the whole tree
     * leaving version control.
     *
     * why: raised again from 3200 when the Persistence Policy gained its
     * precedence line. A rule that says what memory may never authorize has to
     * sit where it outranks the memory files, which is this file and not a
     * skill. The line and the review entry's longer label cost 155 bytes over
     * the old ceiling; the budget took exactly that, rounded to the next ten.
     *
     * why: raised again from 3360 when the AI-Driven mode landed. The mode's
     * rules live in their own template, loaded only on activation, so the
     * router carries the one line that says when to load it: 127 bytes,
     * rounded to the next ten. The developer asked for the mode first and the
     * trimming after, so a backlog item tracks bringing this back down.
     *
     * why: raised again from 3490 by the SSOT audit of 2026-12-11. The mode
     * can stay on until turned off, and a request to turn it on or off arrives with
     * no prefix, so the router said "Ask: feat, fix..." to the one message it
     * had to route. The line now names it and sits above the no-prefix
     * fallback: 35 bytes, 3518 in the largest flavor, rounded to the next ten.
     *
     * why: lowered to 3450 by the same audit. The Skill Loading note restated
     * Session Start, which already reads `stack.md`: 68 bytes, 3450 in the
     * largest flavor.
     *
     * why: raised from 3450 by the AI-Driven improvements run of 2026-12-12,
     * with the developer's approval by name. A request to update
     * spec-driven-guide arrives with no prefix, like the mode's, so the router
     * names it once, above the no-prefix fallback, and loads `sdg-update.md`
     * only then: 133 bytes, 3583 in the largest flavor, rounded to the next ten.
     *
     * why: raised from 3590 by the auto-update run of 2026-12-13, with the
     * developer's approval by name. Session Start step 4 runs the update
     * check, which has to happen before any task, so it sits in the router;
     * the command's rules load only on an `Apply:` line: 160 bytes, 3743 in
     * the largest flavor, rounded to the next ten.
     *
     * why: raised from 3750 by the cli-future run's E8 (2026-12-13), under the
     * developer's standing approval for growth that improves the product
     * (`context.md`, Ceilings rise with the product). The router lists the
     * `refactoring.md` skill, and `hexagonal`'s flavor line is the longest:
     * 3832, rounded to the next ten.
     *
     * why: raised from 3840 by the E12 fix run (2026-12-13), under the same
     * standing approval. The router's first line covers a kit that is
     * committed or kept out: 3849, rounded to the next ten.
     *
     * why: raised from 3850 by the fast-lane run (2026-12-18), with the
     * developer's approval by name. The router decides the lane, because a
     * file loaded to decide it would cost what the lane saves, and it sends a
     * request to release to `sdg-end.md`: 4166, rounded to the next ten.
     *
     * why: raised from 4170 by the say-what-you-want run (2026-12-20), with
     * the developer's approval by name. A message with no prefix is routed by
     * what it asks for, and only the router is loaded when that is decided:
     * 5319, rounded to the next ten.
     *
     * why: raised from 5320 by the Cadija-greets run (2026-12-20), with the
     * developer's approval by name. Session Start step 5 runs the greeting,
     * which comes before the first reply: 5420, a round ten already.
     *
     * why: raised from 5420 by the resolve-first run (2026-12-21), with the
     * developer's approval by name. The Fast Lane loads the router and not
     * `workflow.md`, so the rule stands here too: 5673, rounded to the next
     * ten.
     *
     * why: raised from 5680 by the project-before-memory run (2026-12-24),
     * under the standing approval in `context.md`. The app puts its memory in
     * front of the agent before any other file of the kit is read, so the two
     * lines that answer it sit here: 5928, rounded to the next ten.
     *
     * why: raised from 5930 by the guide-first run (2026-12-25), under the same
     * approval. An app hands the agent its memory and the person's global rules
     * beside this file and ranks none of them, so the line that does sits here:
     * 6279, rounded to the next ten.
     *
     * why: raised from 6280 by the same run. The cleanup of the app memory writes
     * to `context.md` with no ok first, against the line above it, so the
     * exception sits in that line: 6392, rounded to the next ten.
     *
     * why: raised from 6400 by the router line of 2026-12-27, which the
     * developer approved with its ceiling. Without the line, 2 of 5 runs changed
     * a live account in their first reply and none opened a cycle; with it, 5 of
     * 5 opened the cycle and waited: 6604, rounded to the next ten.
     */
    const TOKEN_BUDGET_BYTES = 6610;

    it(`should stay under ${TOKEN_BUDGET_BYTES} bytes`, () => {
      const actual = buildMasterInstructions(WORST_CASE_INPUT);
      const actualBytes = Buffer.byteLength(actual, "utf8");

      const actualIsWithinTokenBudget = actualBytes <= TOKEN_BUDGET_BYTES;
      const expectedIsWithinTokenBudget = true;
      const tokenLeakMessage = `Token leak detected: ${actualBytes} bytes (budget: ${TOKEN_BUDGET_BYTES}).`;

      assert.strictEqual(
        actualIsWithinTokenBudget,
        expectedIsWithinTokenBudget,
        tokenLeakMessage,
      );
    });

    it("does not duplicate any file path reference", () => {
      const actual = buildMasterInstructions(WORST_CASE_INPUT);
      const pathMatches = actual.match(/`\.ai\/[^`]+\.md`/g) || [];

      const uniquePaths = new Set(pathMatches);
      const actualPathCount = pathMatches.length;
      const expectedUniqueCount = uniquePaths.size;

      assert.equal(actualPathCount, expectedUniqueCount);
    });

    it("does not contain verbose protocol patterns", () => {
      const actual = buildMasterInstructions(WORST_CASE_INPUT);

      const forbiddenPatterns = [
        "SOVEREIGN PROTOCOL",
        "PHASE EXECUTION IS MANDATORY",
        "DNA-GATE",
        "Engineering Laws",
        "[!IMPORTANT]",
        "[!CAUTION]",
      ];

      for (const pattern of forbiddenPatterns) {
        const expectedIsPatternAbsent = true;
        const actualIsPatternAbsent = !actual.includes(pattern);

        assert.strictEqual(
          actualIsPatternAbsent,
          expectedIsPatternAbsent,
          `Verbose pattern leaked: "${pattern}"`,
        );
      }
    });
  });

  describe("writeAutomationScripts()", () => {
    it("leaves a package.json and a hook that are not UTF-8 as they are", () => {
      const tmpDir = makeTempDir();
      const packageBytes = Buffer.from('{"author":"Jo\u00e3o"}', "latin1");
      const hookBytes = Buffer.from("# Verifica\u00e7\u00e3o\n", "latin1");
      const packagePath = path.join(tmpDir, "package.json");
      const hookPath = path.join(tmpDir, ".husky", "pre-push");
      fileSystem.writeFileSync(packagePath, packageBytes);
      fileSystem.mkdirSync(path.dirname(hookPath));
      fileSystem.writeFileSync(hookPath, hookBytes);

      try {
        writeAutomationScripts(tmpDir, { bump: true });

        const actualPackage = fileSystem.readFileSync(packagePath);
        const actualHook = fileSystem.readFileSync(hookPath);
        const expectedPackage = packageBytes;
        const expectedHook = hookBytes;

        assert.deepEqual(actualPackage, expectedPackage);
        assert.deepEqual(actualHook, expectedHook);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("adds npm test to pre-push only where the project has a test to run", () => {
      const placeholder = 'echo "Error: no test specified" && exit 1';
      const testScripts = {
        noScripts: undefined,
        placeholder: placeholder,
        blank: " ",
        real: "node --test",
      };

      const hasHookLine = (test) => {
        const tmpDir = makeTempDir();
        const huskyDirectory = path.join(tmpDir, ".husky");
        const hookPath = path.join(huskyDirectory, "pre-push");
        const packageText = JSON.stringify({ name: "app", scripts: { test } });
        fileSystem.mkdirSync(huskyDirectory);
        fileSystem.writeFileSync(
          path.join(tmpDir, "package.json"),
          packageText,
        );

        try {
          writeAutomationScripts(tmpDir, { bump: true });

          const hasTestLine =
            fileSystem.existsSync(hookPath) &&
            fileSystem.readFileSync(hookPath, "utf8").includes("npm test");

          return hasTestLine;
        } finally {
          cleanup(tmpDir);
        }
      };

      const expectedLines = {
        noScripts: false,
        placeholder: false,
        blank: false,
        real: true,
      };

      const actualLines = Object.fromEntries(
        Object.entries(testScripts).map(([name, test]) => [
          name,
          hasHookLine(test),
        ]),
      );

      assert.deepEqual(actualLines, expectedLines);
    });

    it("installs the kit's own bump as scripts/bump.mjs", () => {
      const tmpDir = makeTempDir();
      const packagePath = path.join(tmpDir, "package.json");
      const packageData = { name: "consumer", version: "1.0.0" };
      fileSystem.writeFileSync(packagePath, JSON.stringify(packageData));

      const toolingBumpPath = path.join(
        currentDirectory,
        "../../../assets/tooling/scripts/bump.mjs",
      );

      try {
        writeAutomationScripts(tmpDir, { bump: true });

        const expectedScript = fileSystem.readFileSync(toolingBumpPath, "utf8");
        const installedPath = path.join(tmpDir, "scripts", "bump.mjs");
        const actualScript = fileSystem.readFileSync(installedPath, "utf8");
        const expectedCommand = "node scripts/bump.mjs";
        const actualCommand = JSON.parse(
          fileSystem.readFileSync(packagePath, "utf8"),
        ).scripts.bump;

        assert.equal(actualScript, expectedScript);
        assert.equal(actualCommand, expectedCommand);
      } finally {
        cleanup(tmpDir);
      }
    });

    /**
     * why: the copy used to be written once, so a project kept the bump of the
     * release it was installed with while its kit moved on; the 12.0.1 line
     * ending fix never reached those projects' scripts/.
     */
    it("refreshes an older kit copy and leaves a developer's own bump alone", () => {
      const toolingBumpPath = path.join(
        currentDirectory,
        "../../../assets/tooling/scripts/bump.mjs",
      );

      const olderCopy =
        "#!/usr/bin/env node\n\n/**\n * The release bump of the `manual` mode: an older copy.\n */\n";

      const developerBump =
        "#!/usr/bin/env node\n// the team's own release script\n";

      const outcomes = [olderCopy, developerBump].map((bumpContent) => {
        const tmpDir = makeTempDir();
        const packageData = {
          name: "consumer",
          version: "1.0.0",
          scripts: { bump: "node scripts/bump.mjs" },
        };

        fileSystem.writeFileSync(
          path.join(tmpDir, "package.json"),
          JSON.stringify(packageData),
        );

        fileSystem.mkdirSync(path.join(tmpDir, "scripts"));
        fileSystem.writeFileSync(
          path.join(tmpDir, "scripts", "bump.mjs"),
          bumpContent,
        );

        try {
          writeAutomationScripts(tmpDir, { bump: true });

          const writtenBump = fileSystem.readFileSync(
            path.join(tmpDir, "scripts", "bump.mjs"),
            "utf8",
          );

          return writtenBump;
        } finally {
          cleanup(tmpDir);
        }
      });

      const expected = [
        fileSystem.readFileSync(toolingBumpPath, "utf8"),
        developerBump,
      ];

      const actual = outcomes;

      assert.deepEqual(actual, expected);
    });
  });

  describe("removeDeadKitScripts()", () => {
    it("removes the scripts that only run the retired prune and names the chained one", () => {
      const tmpDir = makeTempDir();
      const packagePath = path.join(tmpDir, "package.json");
      const survivingScripts = {
        build: "node build.mjs",
        own: "node tools/scripts/prune-backlog.mjs",
        chained:
          "npm run build && node .ai/kit/tooling/scripts/prune-backlog.mjs",
      };

      const scripts = {
        prune: "node .ai/kit/tooling/scripts/prune-backlog.mjs",
        older: "node .ai/tooling/scripts/prune-backlog.mjs --keep 3",
        dotted: "node ./.ai/kit/tooling/scripts/prune-backlog.mjs --keep=10",
        windows: "node .ai\\tooling\\scripts\\prune-backlog.mjs",
        ...survivingScripts,
      };

      fileSystem.writeFileSync(packagePath, JSON.stringify({ scripts }));

      try {
        const expectedReport = {
          removedNames: ["prune", "older", "dotted", "windows"],
          keptNames: ["chained"],
        };

        const actualReport = removeDeadKitScripts(tmpDir);
        const actualScripts = JSON.parse(
          fileSystem.readFileSync(packagePath, "utf8"),
        ).scripts;

        assert.deepEqual(actualReport, expectedReport);
        assert.deepEqual(actualScripts, survivingScripts);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps the indentation and the line endings of package.json", () => {
      const tmpDir = makeTempDir();
      const packagePath = path.join(tmpDir, "package.json");
      const lines = [
        "{",
        '\t"name": "consumer",',
        '\t"scripts": {',
        '\t\t"build": "node build.mjs",',
        '\t\t"prune": "node .ai/tooling/scripts/prune-backlog.mjs"',
        "\t}",
        "}",
        "",
      ];

      fileSystem.writeFileSync(packagePath, lines.join("\r\n"));

      try {
        removeDeadKitScripts(tmpDir);

        const expected = [
          "{",
          '\t"name": "consumer",',
          '\t"scripts": {',
          '\t\t"build": "node build.mjs"',
          "\t}",
          "}",
          "",
        ].join("\r\n");

        const actual = fileSystem.readFileSync(packagePath, "utf8");

        assert.equal(actual, expected);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves a script alone while the file it runs exists", () => {
      const tmpDir = makeTempDir();
      const packagePath = path.join(tmpDir, "package.json");
      const scriptsDirectory = path.join(tmpDir, ".ai", "tooling", "scripts");
      const packageText = JSON.stringify({
        scripts: { prune: "node .ai/tooling/scripts/prune-backlog.mjs" },
      });

      fileSystem.writeFileSync(packagePath, packageText);
      fileSystem.mkdirSync(scriptsDirectory, { recursive: true });
      fileSystem.writeFileSync(
        path.join(scriptsDirectory, "prune-backlog.mjs"),
        "// the project's own copy\n",
      );

      try {
        const expectedReport = { removedNames: [], keptNames: [] };
        const actualReport = removeDeadKitScripts(tmpDir);
        const actualText = fileSystem.readFileSync(packagePath, "utf8");

        assert.deepEqual(actualReport, expectedReport);
        assert.equal(actualText, packageText);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves a package.json it cannot read, or that is not there", () => {
      const tmpDir = makeTempDir();
      const packagePath = path.join(tmpDir, "package.json");
      const brokenText = '{ "scripts": { "prune": ';

      try {
        const expectedReport = { removedNames: [], keptNames: [] };
        const actualReportWhenAbsent = removeDeadKitScripts(tmpDir);
        fileSystem.writeFileSync(packagePath, brokenText);
        const actualReportWhenBroken = removeDeadKitScripts(tmpDir);
        const actualText = fileSystem.readFileSync(packagePath, "utf8");

        assert.deepEqual(actualReportWhenAbsent, expectedReport);
        assert.deepEqual(actualReportWhenBroken, expectedReport);
        assert.equal(actualText, brokenText);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("writeToolingAssets()", () => {
    it("copies tooling directory into .ai/kit/tooling/ preserving structure", () => {
      const tmpDir = makeTempDir();
      const expectedFiles = [
        path.join(".ai", "kit", "tooling", "scripts", "recall-backlog.mjs"),
        path.join(".ai", "kit", "tooling", "scripts", "bump.mjs"),
        path.join(".ai", "kit", "tooling", "husky", "pre-commit"),
        path.join(".ai", "kit", "tooling", "husky", "commit-msg"),
        path.join(".ai", "kit", "tooling", "README.md"),
        ...listRecipePaths(),
      ];

      try {
        writeToolingAssets(tmpDir);

        for (const relativePath of expectedFiles) {
          const absolutePath = path.join(tmpDir, relativePath);
          const expectedFileExists = true;
          const actualFileExists = fileSystem.existsSync(absolutePath);

          assert.strictEqual(
            actualFileExists,
            expectedFileExists,
            `Missing tooling asset: ${relativePath}`,
          );
        }
      } finally {
        cleanup(tmpDir);
      }
    });

    /**
     * why: Windows has no execute bit, so `chmod` succeeds and `stat` reports
     * the hook as plain. Git records the mode from a POSIX checkout.
     */
    it(
      "marks husky hooks as executable",
      { skip: process.platform === "win32" },
      () => {
        const tmpDir = makeTempDir();
        const hookNames = ["pre-commit", "commit-msg"];
        const expectedPermissionMask = 0o100;

        try {
          writeToolingAssets(tmpDir);

          for (const hookName of hookNames) {
            const hookPath = path.join(
              tmpDir,
              ".ai",
              "kit",
              "tooling",
              "husky",
              hookName,
            );

            const stats = fileSystem.statSync(hookPath);

            const actualPermissionBits = stats.mode & 0o111;
            const isExecutable =
              (actualPermissionBits & expectedPermissionMask) !== 0;

            assert.ok(isExecutable, `Hook not executable: ${hookName}`);
          }
        } finally {
          cleanup(tmpDir);
        }
      },
    );

    it("is idempotent when invoked twice", () => {
      const tmpDir = makeTempDir();
      const referencePath = path.join(
        tmpDir,
        ".ai",
        "kit",
        "tooling",
        "README.md",
      );

      try {
        writeToolingAssets(tmpDir);
        const expectedContent = fileSystem.readFileSync(referencePath, "utf8");

        writeToolingAssets(tmpDir);
        const actualContent = fileSystem.readFileSync(referencePath, "utf8");

        assert.equal(actualContent, expectedContent);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("writeBacklogFiles()", () => {
    it("includes Tooling (optional) section in generated context.md", () => {
      const tmpDir = makeTempDir();
      const contextPath = path.join(tmpDir, ".ai", "backlog", "context.md");

      try {
        writeBacklogFiles(tmpDir);
        const actualContent = fileSystem.readFileSync(contextPath, "utf8");
        const actualHasToolingSection = actualContent.includes(
          "## Tooling (optional)",
        );

        const actualHasToolingPath = actualContent.includes(".ai/kit/tooling/");
        const expectedHasToolingSection = true;
        const expectedHasToolingPath = true;

        assert.strictEqual(actualHasToolingSection, expectedHasToolingSection);
        assert.strictEqual(actualHasToolingPath, expectedHasToolingPath);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("turns Cadija on in a new context.md", () => {
      const tmpDir = makeTempDir();
      const contextPath = path.join(tmpDir, ".ai", "backlog", "context.md");

      try {
        writeBacklogFiles(tmpDir);

        const contextContent = fileSystem.readFileSync(contextPath, "utf8");
        const partnerSection = contextContent.split("## Partner").at(1);

        const expectedFacts = [true, true, false];
        const actualFacts = [
          /^agent: Cadija$/m.test(partnerSection),
          partnerSection.includes("in the language they write in"),
          /\{\{/.test(contextContent),
        ];

        assert.deepEqual(actualFacts, expectedFacts);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("never turns Cadija on in a context.md that already exists", () => {
      const tmpDir = makeTempDir();
      const backlogDirectory = path.join(tmpDir, ".ai", "backlog");
      const contextPath = path.join(backlogDirectory, "context.md");
      const withPartner = "# app\n\n## Partner\n\nAna is the Dev.\n";

      try {
        fileSystem.mkdirSync(backlogDirectory, { recursive: true });

        fileSystem.writeFileSync(contextPath, withPartner);
        writeBacklogFiles(tmpDir);
        const actualKept = fileSystem.readFileSync(contextPath, "utf8");

        fileSystem.writeFileSync(contextPath, "# app\n");
        writeBacklogFiles(tmpDir);
        const actualInjected = fileSystem.readFileSync(contextPath, "utf8");

        const expectedInjected =
          "# app\n\n## Partner\n\nWrite to each developer in the language they write in.\n";

        assert.equal(actualKept, withPartner);
        assert.equal(actualInjected, expectedInjected);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves the developer's name for the agent to ask, with no placeholder in session.md", () => {
      const tmpDir = makeTempDir();
      const sessionPath = path.join(tmpDir, ".ai", "backlog", "session.md");

      try {
        writeBacklogFiles(tmpDir);
        const sessionContent = fileSystem.readFileSync(sessionPath, "utf8");

        const expectedFacts = { hasSection: true, hasNameOrPlaceholder: false };
        const actualFacts = {
          hasSection: sessionContent.includes("## Developer\n"),
          hasNameOrPlaceholder: /^name:|\{\{/m.test(sessionContent),
        };

        assert.deepEqual(actualFacts, expectedFacts);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps the Now objective in session.md, out of tasks.md and context.md", () => {
      const tmpDir = makeTempDir();
      const contextPath = path.join(tmpDir, ".ai", "backlog", "context.md");
      const tasksPath = path.join(tmpDir, ".ai", "backlog", "tasks.md");
      const sessionPath = path.join(tmpDir, ".ai", "backlog", "session.md");

      try {
        writeBacklogFiles(tmpDir);

        const contextContent = fileSystem.readFileSync(contextPath, "utf8");
        const tasksContent = fileSystem.readFileSync(tasksPath, "utf8");
        const sessionContent = fileSystem.readFileSync(sessionPath, "utf8");

        const actualContextHasNow = contextContent.includes("## Now");
        const expectedContextHasNow = false;
        const actualTasksHasNow = tasksContent.includes("## Now");
        const expectedTasksHasNow = false;
        const actualSessionHasNow = sessionContent.includes("## Now");
        const expectedSessionHasNow = true;

        assert.equal(actualContextHasNow, expectedContextHasNow);
        assert.equal(actualTasksHasNow, expectedTasksHasNow);
        assert.equal(actualSessionHasNow, expectedSessionHasNow);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps the durable queue in tasks.md, out of session.md, with no Done record", () => {
      const tmpDir = makeTempDir();
      const tasksPath = path.join(tmpDir, ".ai", "backlog", "tasks.md");
      const sessionPath = path.join(tmpDir, ".ai", "backlog", "session.md");

      try {
        writeBacklogFiles(tmpDir);

        const tasksContent = fileSystem.readFileSync(tasksPath, "utf8");
        const sessionContent = fileSystem.readFileSync(sessionPath, "utf8");

        const actualTasksHasBacklog = tasksContent.includes("## Backlog");
        const expectedTasksHasBacklog = true;
        const actualTasksHasDone = tasksContent.includes("## Done");
        const expectedTasksHasDone = false;
        const actualSessionHasBacklog = sessionContent.includes("## Backlog");
        const expectedSessionHasBacklog = false;

        assert.equal(actualTasksHasBacklog, expectedTasksHasBacklog);
        assert.equal(actualTasksHasDone, expectedTasksHasDone);
        assert.equal(actualSessionHasBacklog, expectedSessionHasBacklog);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("writes .ai/backlog/stack.md placeholder when missing", () => {
      const tmpDir = makeTempDir();
      const stackPath = path.join(tmpDir, ".ai", "backlog", "stack.md");

      try {
        writeBacklogFiles(tmpDir);

        const expectedExists = true;
        const actualExists = fileSystem.existsSync(stackPath);

        assert.strictEqual(
          actualExists,
          expectedExists,
          "stack.md seed must be written on init",
        );

        const actualContent = fileSystem.readFileSync(stackPath, "utf8");
        const actualHasProjectStack = actualContent.includes("# Project Stack");
        const actualHasBackend = actualContent.includes("### Backend");
        const actualHasFrontend = actualContent.includes("### Frontend");
        const expectedHasProjectStack = true;
        const expectedHasBackend = true;
        const expectedHasFrontend = true;

        assert.strictEqual(actualHasProjectStack, expectedHasProjectStack);
        assert.strictEqual(actualHasBackend, expectedHasBackend);
        assert.strictEqual(actualHasFrontend, expectedHasFrontend);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("never overwrites an existing .ai/backlog/stack.md", () => {
      const tmpDir = makeTempDir();
      const backlogDir = path.join(tmpDir, ".ai", "backlog");
      const stackPath = path.join(backlogDir, "stack.md");
      const preexistingContent = "# Custom Stack\n\n- Node 24\n";

      try {
        fileSystem.mkdirSync(backlogDir, { recursive: true });
        fileSystem.writeFileSync(stackPath, preexistingContent);

        writeBacklogFiles(tmpDir);

        const expectedContent = preexistingContent;
        const actualContent = fileSystem.readFileSync(stackPath, "utf8");

        assert.equal(actualContent, expectedContent);
      } finally {
        cleanup(tmpDir);
      }
    });
  });

  describe("writeGitignore()", () => {
    it("ignores volatile session state only", () => {
      const tmpDir = makeTempDir();

      try {
        writeGitignore(tmpDir);

        const actualContent = readGitignore(tmpDir);
        const actualMissing = VOLATILE_ENTRIES.filter(
          (entry) => !actualContent.includes(entry),
        );

        const expectedMissing = [];

        assert.deepEqual(actualMissing, expectedMissing);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves the kit to git, so a fresh clone carries it", () => {
      const tmpDir = makeTempDir();

      try {
        writeGitignore(tmpDir);

        const actualLines = readGitignore(tmpDir).split("\n");
        const actualIgnoresKit = actualLines.includes(".ai/kit/");

        const expectedIgnoresKit = false;

        assert.equal(actualIgnoresKit, expectedIgnoresKit);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps a .ai/kit/ line the developer wrote outside the markers", () => {
      const tmpDir = makeTempDir();
      const developerContent = ["node_modules/", ".ai/kit/", ""].join("\n");

      try {
        fileSystem.writeFileSync(gitignorePathOf(tmpDir), developerContent);

        writeGitignore(tmpDir);

        const actualContent = readGitignore(tmpDir);
        const actualDeveloperBody = actualContent.slice(
          0,
          actualContent.indexOf("# >>> spec-driven-guide"),
        );

        const actualKeepsOptOut = actualDeveloperBody
          .split("\n")
          .includes(".ai/kit/");

        const expectedKeepsOptOut = true;

        assert.equal(actualKeepsOptOut, expectedKeepsOptOut);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("drops the kit line an earlier release wrote inside the markers", () => {
      const tmpDir = makeTempDir();
      const earlierBlock = [
        "# >>> spec-driven-guide, managed block",
        "# SDG kit: written by the CLI, pinned by the manifest",
        ".ai/kit/",
        "# <<< spec-driven-guide",
        "",
      ].join("\n");

      try {
        fileSystem.writeFileSync(gitignorePathOf(tmpDir), earlierBlock);

        writeGitignore(tmpDir);

        const actualLines = readGitignore(tmpDir).split("\n");
        const actualIgnoresKit = actualLines.includes(".ai/kit/");

        const expectedIgnoresKit = false;

        assert.equal(actualIgnoresKit, expectedIgnoresKit);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("never ignores the backlog as a whole", () => {
      const tmpDir = makeTempDir();

      try {
        writeGitignore(tmpDir);

        const actualLines = readGitignore(tmpDir).split("\n");
        const actualHasBlanketEntry = actualLines.includes(".ai/backlog/");

        const expectedHasBlanketEntry = false;

        assert.equal(
          actualHasBlanketEntry,
          expectedHasBlanketEntry,
          "a blanket .ai/backlog/ entry discards versioned team knowledge",
        );
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves every knowledge file versioned", () => {
      const tmpDir = makeTempDir();

      try {
        writeGitignore(tmpDir);

        const actualContent = readGitignore(tmpDir);
        const actualIgnored = VERSIONED_BACKLOG_FILES.filter((fileName) =>
          actualContent.includes(fileName),
        );

        const expectedIgnored = [];

        assert.deepEqual(actualIgnored, expectedIgnored);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("preserves a pre-existing .gitignore that lacks a trailing newline", () => {
      const tmpDir = makeTempDir();
      const preexistingContent = ["node_modules/", "dist/"].join("\n");

      try {
        fileSystem.writeFileSync(gitignorePathOf(tmpDir), preexistingContent);

        writeGitignore(tmpDir);

        const actualContent = readGitignore(tmpDir);
        const actualStartsWithOriginal =
          actualContent.startsWith(preexistingContent);

        const expectedStartsWithOriginal = true;

        assert.equal(actualStartsWithOriginal, expectedStartsWithOriginal);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("appends missing entries without repeating a present header", () => {
      const tmpDir = makeTempDir();
      const preexistingContent = [
        "# AI artifacts: session state, not project logic",
        "tmp/",
        "",
      ].join("\n");

      try {
        fileSystem.writeFileSync(gitignorePathOf(tmpDir), preexistingContent);

        writeGitignore(tmpDir);

        const actualHeaderCount = countOccurrences(
          readGitignore(tmpDir),
          "# AI artifacts: session state, not project logic",
        );

        const expectedHeaderCount = 1;

        assert.equal(actualHeaderCount, expectedHeaderCount);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps the lines after a block whose end marker was lost", () => {
      const tmpDir = makeTempDir();
      writeGitignore(tmpDir);

      const openText = readGitignore(tmpDir).replace(
        "# <<< spec-driven-guide\n",
        "secrets/\n*.pem\n",
      );

      fileSystem.writeFileSync(gitignorePathOf(tmpDir), openText);

      try {
        writeGitignore(tmpDir);

        const actualText = readGitignore(tmpDir);
        const actualBlockCount = countOccurrences(actualText, "# >>> spec");
        const actualTmpCount = countOccurrences(actualText, "\ntmp/\n");
        const actualOpening = actualText.slice(0, 15);
        const expectedOpening = "secrets/\n*.pem\n";
        const expectedCount = 1;

        assert.equal(actualOpening, expectedOpening);
        assert.equal(actualBlockCount, expectedCount);
        assert.equal(actualTmpCount, expectedCount);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps a line of an old release that follows a block left open", () => {
      const tmpDir = makeTempDir();
      writeGitignore(tmpDir);

      const openText = readGitignore(tmpDir).replace(
        "# <<< spec-driven-guide\n",
        ".claude/\n",
      );

      fileSystem.writeFileSync(gitignorePathOf(tmpDir), openText);

      try {
        writeGitignore(tmpDir);

        const actualHasLine = readGitignore(tmpDir).startsWith(".claude/\n");
        const expectedHasLine = true;

        assert.equal(actualHasLine, expectedHasLine);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps a line of its own the developer wrote beside the block", () => {
      const tmpDir = makeTempDir();
      writeGitignore(tmpDir);
      fileSystem.appendFileSync(gitignorePathOf(tmpDir), "\n.claude/\n");

      try {
        writeGitignore(tmpDir);

        const actualHasLine = readGitignore(tmpDir).startsWith(".claude/\n");
        const expectedHasLine = true;

        assert.equal(actualHasLine, expectedHasLine);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("leaves out a folder the developer keeps a file of", () => {
      const tmpDir = makeTempDir();
      fileSystem.writeFileSync(
        gitignorePathOf(tmpDir),
        "tmp/*\n!tmp/keep.txt\n",
      );

      try {
        writeGitignore(tmpDir);

        const actualLines = readGitignore(tmpDir).split("\n");
        const actualFolders = ["tmp/", "temp/"].filter((folder) =>
          actualLines.includes(folder),
        );

        const expectedFolders = ["temp/"];

        assert.deepEqual(actualFolders, expectedFolders);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("reclaims the pre-v6 blanket backlog entry", () => {
      const tmpDir = makeTempDir();
      const legacyContent = [
        "node_modules/",
        "",
        "# AI artifacts — session state, not project logic",
        ".ai/backlog/",
        ".ai/last-prompt.md",
        "",
      ].join("\n");

      try {
        fileSystem.writeFileSync(gitignorePathOf(tmpDir), legacyContent);

        writeGitignore(tmpDir);

        const actualLines = readGitignore(tmpDir).split("\n");
        const actualHasBlanketEntry = actualLines.includes(".ai/backlog/");
        const expectedHasBlanketEntry = false;

        assert.equal(
          actualHasBlanketEntry,
          expectedHasBlanketEntry,
          "the pre-v6 line keeps learned.md and troubleshoot.md out of git",
        );
      } finally {
        cleanup(tmpDir);
      }
    });

    it("keeps a line the guide once wrote when no header of the guide is in the file", () => {
      const tmpDir = makeTempDir();
      const developerLines = [
        "node_modules/",
        ".claude/",
        ".ai/backlog/",
        ".env",
      ];

      try {
        fileSystem.writeFileSync(
          gitignorePathOf(tmpDir),
          `${developerLines.join("\n")}\n`,
        );

        writeGitignore(tmpDir);

        const blockStart = "# >>> spec-driven-guide";
        const actualBody = readGitignore(tmpDir).split(blockStart)[0];
        const actualLines = actualBody.trim().split("\n");
        const expectedLines = developerLines;

        assert.deepEqual(actualLines, expectedLines);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("preserves lines the developer wrote outside the block", () => {
      const tmpDir = makeTempDir();
      const developerLines = ["node_modules/", "coverage/", "*.tsbuildinfo"];

      try {
        fileSystem.writeFileSync(
          gitignorePathOf(tmpDir),
          `${developerLines.join("\n")}\n`,
        );

        writeGitignore(tmpDir);
        // eslint-disable-next-line local/duplicate-consecutive-statement -- the second run is the assertion: an update must not eat the body it found.
        writeGitignore(tmpDir);

        const actualContent = readGitignore(tmpDir);
        const actualMissing = developerLines.filter(
          (line) => !actualContent.includes(line),
        );

        const expectedMissing = [];

        assert.deepEqual(actualMissing, expectedMissing);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("takes no position on another tool's directory", () => {
      const tmpDir = makeTempDir();
      const legacyContent = [
        "# Runtime scratch: the harness writes it, the repository never carries it",
        ".claude/",
        "",
      ].join("\n");

      try {
        fileSystem.writeFileSync(gitignorePathOf(tmpDir), legacyContent);
        writeGitignore(tmpDir);

        const actualContent = readGitignore(tmpDir);
        const actualIgnoresVendor = actualContent.includes(".claude/");
        const expectedIgnoresVendor = false;

        assert.equal(actualIgnoresVendor, expectedIgnoresVendor);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("never ignores a vendor directory holding prescribed files", () => {
      const tmpDir = makeTempDir();
      const PRESCRIBED_ROOTS = [".cursor/", ".kiro/", ".windsurf/", ".gemini/"];

      try {
        writeGitignore(tmpDir);

        const actualLines = readGitignore(tmpDir).split("\n");
        const actualIgnored = PRESCRIBED_ROOTS.filter((entry) =>
          actualLines.includes(entry),
        );

        const expectedIgnored = [];

        assert.deepEqual(
          actualIgnored,
          expectedIgnored,
          "the README asks for a committed file inside .cursor/, and Kiro versions .kiro/",
        );
      } finally {
        cleanup(tmpDir);
      }
    });

    it("writes one managed block however many times it runs", () => {
      const tmpDir = makeTempDir();

      try {
        writeGitignore(tmpDir);
        // eslint-disable-next-line local/duplicate-consecutive-statement -- three runs, one block: the repetition is what idempotency means here.
        writeGitignore(tmpDir);
        // eslint-disable-next-line local/duplicate-consecutive-statement -- see above.
        writeGitignore(tmpDir);

        const actualMarkerCount = countOccurrences(
          readGitignore(tmpDir),
          "# >>> spec-driven-guide, managed block",
        );

        const expectedMarkerCount = 1;

        assert.equal(actualMarkerCount, expectedMarkerCount);
      } finally {
        cleanup(tmpDir);
      }
    });

    it("is idempotent across repeated init runs", () => {
      const tmpDir = makeTempDir();

      try {
        writeGitignore(tmpDir);

        const contentAfterFirstRun = readGitignore(tmpDir);

        writeGitignore(tmpDir);

        const actualContent = readGitignore(tmpDir);
        const expectedContent = contentAfterFirstRun;

        assert.equal(actualContent, expectedContent);
      } finally {
        cleanup(tmpDir);
      }
    });
  });
});

function measureRouter(selections) {
  const routerBytes = Buffer.byteLength(
    InstructionAssembler.buildMasterInstructions(selections),
    "utf8",
  );

  return routerBytes;
}
