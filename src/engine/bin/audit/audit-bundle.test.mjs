import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { AuditRunner } from "./audit-bundle.mjs";
import { AuditTests } from "./audit-bundle-tests.mjs";
import { RunProcess } from "../../../../tests/support/run-process.mjs";

const {
  extractUnreleasedNarrative,
  judgePendingNarrative,
  pickResultIcon,
  describeCompliance,
  judgeStrict,
  judgeRequired,
  judgeTestBlocks,
} = AuditRunner;

const PASSED_ICON = "✅";

const PENDING_NARRATIVE =
  "- **`npm run gate` passes `npm audit` again.** The lockfile moved.";

/**
 * why: a commit records a change and a version is a decision to ship, so an
 * entry may wait under [Unreleased] on any branch. The audit used to fail on
 * it outside an AI-Driven branch, which forced a release out of every cycle.
 */
describe("AuditRunner.judgePendingNarrative", () => {
  it("reports entries that wait for a release as pending, never as a failure", () => {
    const expectedIsFailure = false;
    const expectedIsPending = true;

    const actual = judgePendingNarrative(PENDING_NARRATIVE);
    const actualIsFailure = actual.isFailure;
    const actualIsPending = actual.isPending;

    assert.equal(actualIsFailure, expectedIsFailure);
    assert.equal(actualIsPending, expectedIsPending);
  });

  it("counts the entries, so a batch that grows is visible", () => {
    const entryWithSecondParagraph = `${PENDING_NARRATIVE}\n\n  A second paragraph.`;
    const twoEntries = `${entryWithSecondParagraph}\n\n${PENDING_NARRATIVE}`;

    const expectedReason = /pending: 2 changelog/;
    const actualReason = judgePendingNarrative(twoEntries).reason;

    assert.match(actualReason, expectedReason);
  });

  it("counts a changelog written in paragraphs as one entry, never zero", () => {
    const paragraph = "The export keeps its accents.";

    const expectedReason = /pending: 1 changelog/;
    const actualReason = judgePendingNarrative(paragraph).reason;

    assert.match(actualReason, expectedReason);
  });

  it("finds nothing pending when [Unreleased] holds only its headings", () => {
    const emptyNarrative = "";

    const expected = null;
    const actual = judgePendingNarrative(emptyNarrative);

    assert.equal(actual, expected);
  });
});

/**
 * why: a Windows checkout with `core.autocrlf` and no `.gitattributes` reads
 * the changelog in CRLF. The section regex then matched nothing, the narrative
 * came back empty, and a pending [Unreleased] passed the audit unseen.
 */
describe("AuditRunner.extractUnreleasedNarrative", () => {
  const PENDING_CHANGELOG = [
    "# Changelog",
    "",
    "## [Unreleased]",
    "",
    "### Fixed",
    "",
    PENDING_NARRATIVE,
    "",
    "## [1.0.0] - 2020-01-01",
    "",
    "- First.",
    "",
  ];

  const HEADINGS_ONLY_CHANGELOG = [
    "# Changelog",
    "",
    "## [Unreleased]",
    "",
    "### Added",
    "",
    "### Fixed",
    "",
    "## [1.0.0] - 2020-01-01",
    "",
    "- First.",
    "",
  ];

  it("reads the pending narrative of an LF changelog", () => {
    const content = PENDING_CHANGELOG.join("\n");

    const expected = PENDING_NARRATIVE;
    const actual = extractUnreleasedNarrative(content);

    assert.equal(actual, expected);
  });

  it("reads the same narrative when the changelog is CRLF", () => {
    const content = PENDING_CHANGELOG.join("\r\n");

    const expected = PENDING_NARRATIVE;
    const actual = extractUnreleasedNarrative(content);

    assert.equal(actual, expected);
  });

  it("finds no narrative in a CRLF [Unreleased] that holds only its headings", () => {
    const content = HEADINGS_ONLY_CHANGELOG.join("\r\n");

    const expected = "";
    const actual = extractUnreleasedNarrative(content);

    assert.equal(actual, expected);
  });

  it("reads a CRLF [Unreleased] that closes the file", () => {
    const content = [
      "# Changelog",
      "",
      "## [Unreleased]",
      "",
      PENDING_NARRATIVE,
      "",
    ].join("\r\n");

    const expected = PENDING_NARRATIVE;
    const actual = extractUnreleasedNarrative(content);

    assert.equal(actual, expected);
  });
});

describe("AuditRunner.listFailingChecks", () => {
  it("names only the checks that failed, so two audits can be compared", () => {
    const entries = [
      { label: "Kit Sync", verdict: { isSuccess: true } },
      { label: "Router Sync", verdict: { isFailure: true } },
      { label: "Code Hygiene", verdict: { isSkipped: true } },
      { label: "Citations", verdict: { isFailure: true, isSkipped: true } },
    ];

    const expectedChecks = ["Router Sync", "Citations"];
    const actualChecks = AuditRunner.listFailingChecks(entries);

    assert.deepEqual(actualChecks, expectedChecks);
  });
});

/**
 * why: a check with nothing to inspect used to print the pass icon, so the
 * summary could not tell a verified check from one that never looked.
 */
describe("AuditRunner.pickResultIcon", () => {
  it("never shows a skipped check as passed", () => {
    const skippedVerdict = { isFailure: false, isSkipped: true };

    const actualIcon = pickResultIcon(skippedVerdict);
    const actualIsDistinctFromPass = actualIcon !== PASSED_ICON;
    const expectedIsDistinctFromPass = true;

    assert.equal(
      actualIsDistinctFromPass,
      expectedIsDistinctFromPass,
      "a skipped check printed the pass icon",
    );
  });

  it("shows a failure as failed even when it is also marked skipped", () => {
    const failedVerdict = { isFailure: true, isSkipped: true };
    const passedVerdict = { isFailure: false };

    const actualIcons = new Set([
      pickResultIcon(failedVerdict),
      pickResultIcon(passedVerdict),
    ]);

    const expectedIconCount = 2;
    const actualIconCount = actualIcons.size;

    assert.equal(actualIconCount, expectedIconCount);
  });
});

/**
 * why: a pending check printed "Governance at 100%", the same line as a run
 * where every check passed.
 */
describe("AuditRunner.describeCompliance", () => {
  it("claims 100% only when nothing was skipped, pending or warned", () => {
    const inputCounts = [
      { skippedCount: 0, pendingCount: 1, warningCount: 0 },
      { skippedCount: 0, pendingCount: 0, warningCount: 1 },
    ];

    const expectedClaims = [false, false];
    const actualClaims = inputCounts.map((counts) =>
      describeCompliance(counts).includes("100%"),
    );

    assert.deepEqual(actualClaims, expectedClaims);
  });
});

describe("AuditRunner warning state and --strict", () => {
  it("shows a warning apart from a pass and a skip, below a failure", () => {
    const inputVerdicts = [
      { isWarning: true },
      { isFailure: false },
      { isSkipped: true },
      { isFailure: true, isWarning: true },
    ];

    const expectedDistinctIcons = 4;
    const actualIcons = inputVerdicts.map(pickResultIcon);
    const actualDistinctIcons = new Set(actualIcons).size;

    assert.equal(actualDistinctIcons, expectedDistinctIcons);
  });

  it("fails every skipped check under --strict, except the hygiene it was asked to skip", () => {
    const entries = [
      {
        label: "Kit Sync",
        verdict: { isSkipped: true },
        reason: "skipped: no manifest",
      },
      {
        label: "Code Hygiene",
        verdict: { isSkipped: true },
        reason: "Lint: SKIPPED",
      },
      {
        label: "Router Sync",
        verdict: { isFailure: false },
        reason: "matches",
      },
    ];

    const expectedFailures = [
      [false, false, false],
      [true, false, false],
    ];

    const actualFailures = [{}, { isStrict: true, isHygieneSkipped: true }].map(
      (options) =>
        judgeStrict(entries, options).map((entry) =>
          Boolean(entry.verdict.isFailure),
        ),
    );

    assert.deepEqual(actualFailures, expectedFailures);
  });
});

describe("AuditRunner.judgeBacklogShape", () => {
  const EXISTING_TESTS = new Set(["src/a.test.mjs"]);
  const exists = (relativePath) => EXISTING_TESTS.has(relativePath);

  it("passes a Pinned by that names a test file that exists", () => {
    const troubleshootText =
      '- **Entry**:\n  - **Files**: `src/a.mjs`\n  - **Pinned by**: `src/a.test.mjs`, "keeps a".\n';

    const actualVerdict = AuditRunner.judgeBacklogShape(
      troubleshootText,
      exists,
    );

    const expectedFailure = false;
    const actualFailure = actualVerdict.isFailure;

    assert.equal(actualFailure, expectedFailure);
  });

  it("fails a Pinned by whose test file no longer exists, naming its line", () => {
    const troubleshootText =
      '# Log\n\n- **Entry**:\n  - **Pinned by**: `src/gone.test.mjs`, "kept a".\n';

    const actualVerdict = AuditRunner.judgeBacklogShape(
      troubleshootText,
      exists,
    );

    const expectedFailure = true;
    const expectedReason =
      /^troubleshoot\.md:4: "Pinned by" names no test file/;

    const actualFailure = actualVerdict.isFailure;
    const actualReason = actualVerdict.reason;

    assert.equal(actualFailure, expectedFailure);
    assert.match(actualReason, expectedReason);
  });

  it("passes a Pinned by that says why no test exists", () => {
    const troubleshootText =
      "  - **Pinned by**: the `gate` script in `package.json`. No `node:test` case: it needs the network.\n";

    const actualVerdict = AuditRunner.judgeBacklogShape(
      troubleshootText,
      exists,
    );

    const expectedFailure = false;
    const actualFailure = actualVerdict.isFailure;

    assert.equal(actualFailure, expectedFailure);
  });

  it("fails a Pinned by that names an existing file that is not a test", () => {
    const troubleshootText = "  - **Pinned by**: `package.json`.\n";

    const actualVerdict = AuditRunner.judgeBacklogShape(
      troubleshootText,
      () => true,
    );

    const expectedFailure = true;
    const actualFailure = actualVerdict.isFailure;

    assert.equal(actualFailure, expectedFailure);
  });

  it("knows the test files of other tools by name or by folder, and nothing beside them", () => {
    const inputPaths = {
      tests: [
        "cypress/e2e/login.cy.ts",
        "src/__tests__/login.js",
        "tests/login.rs",
        "spec/models/user.rb",
        "tests/fixtures/test_reader.py",
      ],
      others: [
        "src/login.ts",
        "tests/README.md",
        "tests/data.json",
        "tests/fixtures/user.js",
        "tests/support/client.js",
        "tests/conftest.py",
        "src/contests/a.js",
      ],
    };

    const isPinned = (testPath) =>
      !AuditRunner.judgeBacklogShape(
        `  - **Pinned by**: \`${testPath}\`.\n`,
        () => true,
      ).isFailure;

    const expectedPinned = {
      tests: inputPaths.tests.map(() => true),
      others: inputPaths.others.map(() => false),
    };

    const actualPinned = {
      tests: inputPaths.tests.map(isPinned),
      others: inputPaths.others.map(isPinned),
    };

    assert.deepEqual(actualPinned, expectedPinned);
  });

  it("reads a CRLF file as well as an LF one", () => {
    const troubleshootText =
      "# Log\r\n\r\n- **Entry**:\r\n  - **Pinned by**: `src/gone.test.mjs`.\r\n";

    const actualVerdict = AuditRunner.judgeBacklogShape(
      troubleshootText,
      exists,
    );

    const expectedFailure = true;
    const actualFailure = actualVerdict.isFailure;

    assert.equal(actualFailure, expectedFailure);
  });

  it("does not take a quoted test title for a reason", () => {
    const troubleshootText =
      '  - **Pinned by**: `src/gone.test.mjs`, "no test left behind".\n';

    const actualVerdict = AuditRunner.judgeBacklogShape(
      troubleshootText,
      exists,
    );

    const expectedFailure = true;
    const actualFailure = actualVerdict.isFailure;

    assert.equal(actualFailure, expectedFailure);
  });

  it("does not take a directory named test for a test file", () => {
    const troubleshootText =
      "  - **Pinned by**: `src/test-utils/fixture.mjs`.\n";

    const actualVerdict = AuditRunner.judgeBacklogShape(
      troubleshootText,
      () => true,
    );

    const expectedFailure = true;
    const actualFailure = actualVerdict.isFailure;

    assert.equal(actualFailure, expectedFailure);
  });

  it("fails a record that names no Files, or carries no Pinned by, naming its line", () => {
    const troubleshootText = [
      "# Log",
      "",
      "## Failure Records (RCA)",
      "",
      "- **No files**:",
      '  - **Pinned by**: `src/a.test.mjs`, "keeps a".',
      "- **No pin**:",
      "  - **Files**: `src/b.mjs`",
      "",
      "## Technical Debt & Risks",
      "",
      "- A debt line is not a record.",
    ].join("\n");

    const expectedVerdict = {
      isFailure: true,
      reason: "troubleshoot.md:5: the record names no Files: (2 gaps)",
    };

    const verdict = AuditRunner.judgeBacklogShape(troubleshootText, exists);
    const actualVerdict = {
      isFailure: verdict.isFailure,
      reason: verdict.reason,
    };

    assert.deepEqual(actualVerdict, expectedVerdict);
  });

  it("does not take an empty Files line, or the word in prose, for a Files label", () => {
    const troubleshootText = [
      "## Failure Records (RCA)",
      "",
      "- **Empty files**:",
      "  - **Files**:",
      '  - **Pinned by**: `src/a.test.mjs`, "keeps a".',
      "- **Prose only**: the Files: line went missing here.",
      '  - **Pinned by**: `src/a.test.mjs`, "keeps a".',
    ].join("\n");

    const expectedReason =
      /^troubleshoot\.md:3: the record names no Files: \(2 gaps\)$/;

    const actualReason = AuditRunner.judgeBacklogShape(
      troubleshootText,
      exists,
    ).reason;

    assert.match(actualReason, expectedReason);
  });

  it("skips a backlog whose only Pinned by is the template placeholder", () => {
    const troubleshootText =
      "- [date] [topic]: [what failed]. Pinned by: [test file and test name]\n";

    const actualVerdict = AuditRunner.judgeBacklogShape(
      troubleshootText,
      exists,
    );

    const expectedSkipped = true;
    const expectedFailure = false;
    const actualSkipped = actualVerdict.isSkipped;
    const actualFailure = actualVerdict.isFailure;

    assert.equal(actualSkipped, expectedSkipped);
    assert.equal(actualFailure, expectedFailure);
  });
});

describe("AuditRunner.checkChangelogHealth on the release mode", () => {
  const EMPTY_UNRELEASED =
    "# Changelog\n\n## [Unreleased]\n\n### Added\n\n## [1.0.0] - 2020-01-01\n\n- First.\n";

  function buildProject(releaseLine) {
    const projectRoot = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "audit-release-"),
    );

    const backlogDirectory = path.join(projectRoot, ".ai", "backlog");
    fileSystem.mkdirSync(backlogDirectory, { recursive: true });
    fileSystem.writeFileSync(
      path.join(backlogDirectory, "context.md"),
      `# Project\n\n${releaseLine}\n`,
    );

    fileSystem.writeFileSync(
      path.join(projectRoot, "CHANGELOG.md"),
      EMPTY_UNRELEASED,
    );

    fileSystem.writeFileSync(
      path.join(projectRoot, "feature.mjs"),
      "export {};\n",
    );

    // why: inside a git hook GIT_DIR and GIT_INDEX_FILE point at this
    // repository, and the fixture's git calls would write to its index.
    const isolatedEnvironment = { ...process.env };
    delete isolatedEnvironment.GIT_DIR;
    delete isolatedEnvironment.GIT_INDEX_FILE;
    delete isolatedEnvironment.GIT_WORK_TREE;

    const gitOptions = { cwd: projectRoot, env: isolatedEnvironment };
    const initOutcome = spawnSync("git", ["init", "--quiet"], gitOptions);
    const addOutcome = spawnSync("git", ["add", "feature.mjs"], gitOptions);
    const didPrepareGit = initOutcome.status === 0 && addOutcome.status === 0;

    assert.ok(didPrepareGit, "git could not prepare the fixture project");

    return projectRoot;
  }

  it("skips the narrative check on release: derived, where CI writes the changelog", () => {
    const projectRoot = buildProject("release: `derived`");

    try {
      const actualVerdict = AuditRunner.checkChangelogHealth(projectRoot);

      const expectedSkipped = true;
      const expectedFailure = false;
      const expectedReason = /release is derived/;
      const actualSkipped = actualVerdict.isSkipped;
      const actualFailure = actualVerdict.isFailure;
      const actualReason = actualVerdict.reason;

      assert.equal(actualSkipped, expectedSkipped);
      assert.equal(actualFailure, expectedFailure);
      assert.match(actualReason, expectedReason);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  it("reads an unquoted release: derived the same way", () => {
    const projectRoot = buildProject("release: derived");

    try {
      const actualVerdict = AuditRunner.checkChangelogHealth(projectRoot);

      const expectedSkipped = true;
      const actualSkipped = actualVerdict.isSkipped;

      assert.equal(actualSkipped, expectedSkipped);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  it("still fails staged work with an empty [Unreleased] on release: manual", () => {
    const projectRoot = buildProject("release: `manual`");

    try {
      const actualVerdict = AuditRunner.checkChangelogHealth(projectRoot);

      const expectedFailure = true;
      const expectedReason =
        /Staged changes detected but \[Unreleased\] is empty/;

      const actualFailure = actualVerdict.isFailure;
      const actualReason = actualVerdict.reason;

      assert.equal(actualFailure, expectedFailure);
      assert.match(actualReason, expectedReason);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  it("reads an absent release key as manual", () => {
    const projectRoot = buildProject("stack: Node.js");

    try {
      const actualVerdict = AuditRunner.checkChangelogHealth(projectRoot);

      const expectedFailure = true;
      const actualFailure = actualVerdict.isFailure;

      assert.equal(actualFailure, expectedFailure);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });
});

describe("AuditRunner.checkCitationHealth", () => {
  function makeBacklogProject(tasksText) {
    const projectRoot = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-audit-citations-"),
    );

    fileSystem.mkdirSync(path.join(projectRoot, ".ai", "backlog"), {
      recursive: true,
    });

    fileSystem.writeFileSync(path.join(projectRoot, "notes.md"), "a\nb\nc\n");

    if (tasksText !== null) {
      fileSystem.writeFileSync(
        path.join(projectRoot, ".ai", "backlog", "tasks.md"),
        tasksText,
      );
    }

    return projectRoot;
  }

  it("fails on a backlog citation past the end and names it", () => {
    const projectRoot = makeBacklogProject(
      "- see `notes.md:7`\n- and `notes.md:8`\n",
    );

    const verdict = AuditRunner.checkCitationHealth(projectRoot);

    fileSystem.rmSync(projectRoot, { recursive: true, force: true });

    const expectedFailure = true;
    const expectedReason =
      /tasks\.md:1: `notes\.md:7` is past the end.*\(and 1 more\)$/;

    const actualFailure = verdict.isFailure;
    const actualReason = verdict.reason;

    assert.equal(actualFailure, expectedFailure);
    assert.match(actualReason, expectedReason);
  });

  it("passes a backlog whose citations resolve, and skips a project with no backlog file", () => {
    const resolvingRoot = makeBacklogProject("- see `notes.md:3`\n");
    const emptyRoot = makeBacklogProject(null);

    const resolvingVerdict = AuditRunner.checkCitationHealth(resolvingRoot);
    const emptyVerdict = AuditRunner.checkCitationHealth(emptyRoot);

    fileSystem.rmSync(resolvingRoot, { recursive: true, force: true });
    fileSystem.rmSync(emptyRoot, { recursive: true, force: true });

    const expectedVerdicts = [
      {
        isFailure: false,
        isSkipped: false,
        reason: "1 files inspected, 1 citation(s) resolve",
      },
      {
        isFailure: false,
        isSkipped: true,
        reason: "skipped: no .ai/backlog/ file to read",
      },
    ];

    const actualVerdicts = [resolvingVerdict, emptyVerdict].map(
      ({ isFailure, isSkipped, reason }) => ({
        isFailure,
        isSkipped: Boolean(isSkipped),
        reason,
      }),
    );

    assert.deepEqual(actualVerdicts, expectedVerdicts);
  });
});

describe("the audit's Writing Voice check", () => {
  const ENTRY_POINT = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../index.mjs",
  );

  it("reports skipped in a project, where the hook is the developer's to wire", () => {
    const projectRoot = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-voice-"),
    );

    fileSystem.writeFileSync(path.join(projectRoot, "README.md"), "# Demo\n");

    const outcome = spawnSync(process.execPath, [ENTRY_POINT, "audit"], {
      cwd: projectRoot,
      encoding: "utf8",
    });

    fileSystem.rmSync(projectRoot, { recursive: true, force: true });

    const expectedLine =
      /Writing Voice\s+· skipped: runs on spec-driven-guide itself/;

    const actualOutput = outcome.stdout;

    assert.match(actualOutput, expectedLine);
  });
});

describe("AuditTests.listPhaseComments", () => {
  it("names a comment of a test phase, never a word that starts like one", () => {
    // why: the audit reads this file too, so the mark is written apart.
    const mark = "//";
    const testSource = [
      `${mark} Active users only`,
      `${mark} Assertion helpers`,
      `${mark} Actual result`,
      `${mark} Act`,
      `${mark}arrange: the user`,
    ].join("\n");

    const expectedComments = [`${mark} Act`, `${mark}arrange`];
    const actualComments = AuditTests.listPhaseComments(testSource);

    assert.deepEqual(actualComments, expectedComments);
  });
});

describe("AuditRunner.judgeTestBlocks", () => {
  it("judges a test( block that sits beside an it( block", () => {
    const testSource = [
      'it("adds", () => {',
      "  const expectedSum = 3;",
      "  const actualSum = add(1, 2);",
      "  assert.equal(actualSum, expectedSum);",
      "});",
      "",
      'test("subtracts", () => {',
      "  assert.ok(isSubtracted(3, 2));",
      "});",
    ].join("\n");

    const expectedFindings = [
      { line: 7, title: "subtracts", missingNames: ["expected*", "actual*"] },
    ];

    const actualFindings = judgeTestBlocks(testSource);

    assert.deepEqual(actualFindings, expectedFindings);
  });

  it("names the block that asserts on literals while its neighbour names both sides", () => {
    const testSource = [
      'it("adds", () => {',
      "  const expectedSum = 3;",
      "  const actualSum = add(1, 2);",
      "",
      "  assert.strictEqual(actualSum, expectedSum);",
      "});",
      "",
      'it("subtracts", () => {',
      "  assert.ok(isSubtracted(3, 2));",
      "});",
    ].join("\n");

    const expectedFindings = [
      { line: 8, title: "subtracts", missingNames: ["expected*", "actual*"] },
    ];

    const actualFindings = judgeTestBlocks(testSource);

    assert.deepStrictEqual(actualFindings, expectedFindings);
  });

  it("reads a title or a comment that says expected as naming nothing", () => {
    const testSource = [
      'it("returns the expected actual value", () => {',
      "  // expected and actual live in the title only",
      "  assert.ok(isReady());",
      "});",
    ].join("\n");

    const expectedMissing = [["expected*", "actual*"]];

    const actualMissing = judgeTestBlocks(testSource).map(
      (finding) => finding.missingNames,
    );

    assert.deepStrictEqual(actualMissing, expectedMissing);
  });

  it("asks a block that only asserts a throw for an expected name alone", () => {
    const testSource = [
      'it("refuses a named error", () => {',
      "  const expectedError = /refused/;",
      "",
      "  assert.throws(() => refuse(), expectedError);",
      "});",
      "",
      'it("refuses a bare error", () => {',
      "  assert.throws(() => refuse());",
      "});",
    ].join("\n");

    const expectedFindings = [
      { line: 7, title: "refuses a bare error", missingNames: ["expected*"] },
    ];

    const actualFindings = judgeTestBlocks(testSource);

    assert.deepStrictEqual(actualFindings, expectedFindings);
  });

  it("judges a one-line block on its own line and skips a block with no assert", () => {
    const testSource = [
      'it("is one line", () => assert.ok(isReady()));',
      'it("names both sides", () => {',
      "  const expectedReady = true;",
      "  const actualReady = isReady();",
      "",
      "  assert.equal(actualReady, expectedReady);",
      "});",
      'it("only logs", () => {',
      "  console.log(isReady());",
      "});",
    ].join("\n");

    const expectedLines = [1];

    const actualLines = judgeTestBlocks(testSource).map(
      (finding) => finding.line,
    );

    assert.deepStrictEqual(actualLines, expectedLines);
  });

  it("judges a file with no it( block as one block, without a title", () => {
    const unnamedSource = [
      'test("adds", () => {',
      "  assert.strictEqual(add(1, 2), 3);",
      "});",
    ].join("\n");

    const namedSource = [
      'test("adds", () => {',
      "  const expectedSum = 3;",
      "  const actualSum = add(1, 2);",
      "",
      "  assert.strictEqual(actualSum, expectedSum);",
      "});",
    ].join("\n");

    const expectedFindings = [
      [{ line: 1, title: null, missingNames: ["expected*", "actual*"] }],
      [],
    ];

    const actualFindings = [unnamedSource, namedSource].map(judgeTestBlocks);

    assert.deepStrictEqual(actualFindings, expectedFindings);
  });
});

describe("AuditRunner.judgeRequired", () => {
  it("fails only the skipped checks --require names, and leaves other skips alone", () => {
    const entries = [
      {
        label: "Kit Sync",
        verdict: { isSkipped: true },
        reason: "release not compared",
      },
      {
        label: "Router Sync",
        verdict: { isFailure: false },
        reason: "AGENTS.md matches its canon",
      },
      {
        label: "Writing Voice",
        verdict: { isSkipped: true },
        reason: "skipped: runs on spec-driven-guide itself",
      },
    ];

    const expectedFailures = [true, false, false];
    const expectedReason = "required: release not compared";
    const actualEntries = judgeRequired(entries, {
      requiredChecks: ["kit", "router"],
    });

    const actualFailures = actualEntries.map((entry) =>
      Boolean(entry.verdict.isFailure),
    );

    const actualReason = actualEntries[0].reason;

    assert.deepEqual(actualFailures, expectedFailures);
    assert.equal(actualReason, expectedReason);
  });
});

/**
 * why: findings 1 and 7 of the v12 audit, end to end through the CLI. A pull
 * request could switch the release comparison off by deleting the manifest,
 * and a consumer's CI had no flag that made "the comparison ran" a condition.
 * Each test copies its own installed project and runs the audit in a child
 * process, so the four run at once from one install.
 */
describe("the audit's --require option", { concurrency: true }, () => {
  const ENTRY_POINT = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../index.mjs",
  );

  const REQUIRE_BOTH = ["--skip-hygiene", "--require", "kit,router"];
  let installedTemplate = null;

  after(() => {
    if (installedTemplate !== null) {
      fileSystem.rmSync(installedTemplate, { recursive: true, force: true });
    }
  });

  it("passes a healthy kit with --require kit,router", async () => {
    const projectRoot = installProject();

    try {
      const expectedStatus = 0;
      const actualStatus = (await runAudit(projectRoot, REQUIRE_BOTH)).status;

      assert.equal(actualStatus, expectedStatus);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  it("turns a skipped Kit Sync and Router Sync into failures", async () => {
    const projectRoot = installProject();

    try {
      const manifestPath = path.join(projectRoot, ".ai", ".sdg-manifest.json");
      const manifest = JSON.parse(
        fileSystem.readFileSync(manifestPath, "utf8"),
      );

      fileSystem.writeFileSync(
        manifestPath,
        JSON.stringify({ ...manifest, sdgAgentVersion: "0.0.1" }),
      );

      const expectedStatuses = [0, 1];
      const expectedKitLine = /Kit Sync\s+· required: release not compared/;
      const expectedRouterLine = /Router Sync\s+· required: skipped/;
      const plainRun = await runAudit(projectRoot, ["--skip-hygiene"]);
      const requiredRun = await runAudit(projectRoot, REQUIRE_BOTH);
      const actualStatuses = [plainRun.status, requiredRun.status];
      const actualOutput = requiredRun.stdout;

      assert.deepEqual(actualStatuses, expectedStatuses);
      assert.match(actualOutput, expectedKitLine);
      assert.match(actualOutput, expectedRouterLine);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  it("fails a kit whose manifest was deleted, with no flag asked", async () => {
    const projectRoot = installProject();

    try {
      fileSystem.rmSync(path.join(projectRoot, ".ai", ".sdg-manifest.json"));

      const expectedStatus = 1;
      const expectedKitLine = /Kit Sync\s+· MANIFEST_MISSING/;
      const outcome = await runAudit(projectRoot, ["--skip-hygiene"]);
      const actualStatus = outcome.status;
      const actualOutput = outcome.stdout;

      assert.equal(actualStatus, expectedStatus);
      assert.match(actualOutput, expectedKitLine);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  it("exits 1 on a name it does not know, listing the valid ones", async () => {
    const projectRoot = installProject();

    try {
      const expectedStatus = 1;
      const expectedMessage =
        /--require does not know "nope"\. Valid names: kit, router\./;

      const outcome = await runAudit(projectRoot, ["--require", "kit,nope"]);
      const actualStatus = outcome.status;
      const actualMessage = outcome.stderr;

      assert.equal(actualStatus, expectedStatus);
      assert.match(actualMessage, expectedMessage);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  function installProject() {
    installedTemplate ??= installTemplate();

    const projectRoot = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-require-"),
    );

    fileSystem.cpSync(installedTemplate, projectRoot, { recursive: true });

    const installedRoot = projectRoot;
    return installedRoot;
  }

  function installTemplate() {
    const templateRoot = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-require-template-"),
    );

    spawnSync(process.execPath, [ENTRY_POINT, "init", "--quick"], {
      cwd: templateRoot,
      encoding: "utf8",
    });

    fileSystem.writeFileSync(path.join(templateRoot, "README.md"), "# Demo\n");

    return templateRoot;
  }

  function runAudit(projectRoot, auditArguments) {
    const outcome = RunProcess.runProcess(
      process.execPath,
      [ENTRY_POINT, "audit", ...auditArguments],
      { cwd: projectRoot },
    );

    return outcome;
  }
});
