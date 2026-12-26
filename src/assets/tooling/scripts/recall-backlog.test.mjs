import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { RecallBacklog } from "./recall-backlog.mjs";

const { recallEntries, OUTPUT_BUDGET_BYTES } = RecallBacklog;

const SCRIPT_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "recall-backlog.mjs",
);

const LEARNED_FIXTURE = `# Lessons Learned

> Header text that names \`src/engine/bin/audit/audit-bundle.mjs\` and is no entry.

## Success Patterns

- **Audit pending on ai-driven** (2026-12-11, fix, tool): \`src/engine/bin/audit/audit-bundle.mjs\` reports a pending narrative.
- **Hooks on Windows** (2026-11-18, fix, tool): every hook under \`src/assets/tooling/hooks/\` normalizes backslashes.
- **Router budget** (2026-12-11, audit, tool): \`context-budget.test.mjs\` holds the largest flavor.
- **Bare hooks** (2026-11-19, fix, tool): every script under \`hooks/\` exits 0 on a bad payload.
- **Line reference** (2026-12-11, audit, model): \`git-guard.mjs:47\` in v11.1.2, e.g. the push rule.

## Research Findings

> A section note on \`src/engine/bin/audit/audit-bundle.mjs\` belongs to no entry.

- **Unrelated** (2026-11-01, docs, developer): \`README.md\` lists the skills.
`;

const TROUBLESHOOT_FIXTURE = `# Troubleshooting

## Failure Records (RCA)

- **2026-11-18 writing-lint silent on Windows**:
  - **Issue**: the hook never reported a hit.
  - **Root Cause**: \`isScopedPath\` in \`src\\assets\\tooling\\hooks\\writing-lint.mjs\` tested raw paths.
  - **Pinned by**: \`src/assets/tooling/hooks/writing-lint.test.mjs\`.

- **2026-11-20 prune drift**:
  - **Issue**: \`prune-backlog.mjs\` kept the wrong entries.
`;

const FIXTURE = {
  "learned.md": LEARNED_FIXTURE,
  "troubleshoot.md": TROUBLESHOOT_FIXTURE,
};

function recallTitles(queries) {
  const output = recallEntries({ backlogTexts: FIXTURE, queries });

  const titles = [...output.matchAll(/^- \*\*([^*]+)\*\*/gm)].map(
    (match) => match[1],
  );

  return titles;
}

describe("recall-backlog.recallEntries", () => {
  it("returns exactly the entries that name the file in play", () => {
    const actualTitles = recallTitles([
      "src/engine/bin/audit/audit-bundle.mjs",
    ]);

    const expectedTitles = ["Audit pending on ai-driven"];

    assert.deepEqual(actualTitles, expectedTitles);
  });

  it("matches a directory that holds the file, and a backslash path", () => {
    const actualTitles = recallTitles([
      "src/assets/tooling/hooks/writing-lint.mjs",
    ]);

    const expectedTitles = [
      "Hooks on Windows",
      "Bare hooks",
      "2026-11-18 writing-lint silent on Windows",
    ];

    assert.deepEqual(actualTitles, expectedTitles);
  });

  it("matches a file name followed by a line number", () => {
    const actualTitles = recallTitles([
      "src/assets/tooling/hooks/git-guard.mjs",
    ]);

    const expectedTitles = ["Hooks on Windows", "Bare hooks", "Line reference"];

    assert.deepEqual(actualTitles, expectedTitles);
  });

  it("reads an absolute path relative to the project", () => {
    const fixtureRoot = path.resolve("fixture-project");
    const output = recallEntries({
      backlogTexts: FIXTURE,
      queries: [
        path.join(
          fixtureRoot,
          "src",
          "engine",
          "bin",
          "audit",
          "audit-bundle.mjs",
        ),
      ],
      rootDirectory: fixtureRoot,
    });

    const actualTitles = [...output.matchAll(/^- \*\*([^*]+)\*\*/gm)].map(
      (match) => match[1],
    );

    const expectedTitles = ["Audit pending on ai-driven"];

    assert.deepEqual(actualTitles, expectedTitles);
  });

  it("matches the files inside a directory given as the path", () => {
    const actualTitles = recallTitles(["./src/assets/tooling/"]);

    const expectedTitles = [
      "Hooks on Windows",
      "2026-11-18 writing-lint silent on Windows",
    ];

    assert.deepEqual(actualTitles, expectedTitles);
  });

  it("matches a bare file name in an entry against a full path", () => {
    const actualTitles = recallTitles([
      "src/assets/tooling/scripts/prune-backlog.mjs",
      "src/engine/lib/domain/context-budget.test.mjs",
    ]);

    const expectedTitles = ["Router budget", "2026-11-20 prune drift"];

    assert.deepEqual(actualTitles, expectedTitles);
  });

  it("matches a file with no extension and a path with an accent", () => {
    const learnedText = [
      "- **Slim image**: `Dockerfile` builds in two stages.",
      "- **A word is no file**: the build ran twice.",
      "- **Accent**: `docs/instala\u00e7\u00e3o.md` lists the steps.",
      "",
    ].join("\n");

    const readTitles = (query) =>
      [
        ...recallEntries({
          backlogTexts: { "learned.md": learnedText },
          queries: [query],
        }).matchAll(/^- \*\*([^*]+)\*\*/gm),
      ].map((match) => match[1]);

    const expectedTitles = [["Slim image"], [], ["Accent"], ["Accent"]];
    const actualTitles = [
      "deploy/Dockerfile",
      "scripts/build",
      "docs/instala\u00e7\u00e3o.md",
      "docs/instala\u00e7\u00e3o.md".normalize("NFD"),
    ].map(readTitles);

    assert.deepEqual(actualTitles, expectedTitles);
  });

  it("prints nothing when no entry names the files", () => {
    const actualOutput = recallEntries({
      backlogTexts: FIXTURE,
      queries: ["src/engine/lib/domain/kit-emission.mjs"],
    });

    const expectedOutput = "";

    assert.equal(actualOutput, expectedOutput);
  });

  it("caps the output at 2 KB, listing by first line what did not fit", () => {
    const manyEntries = Array.from(
      { length: 40 },
      (_, index) =>
        `- **Entry ${index}** (2026-12-11, fix, tool): \`src/a.mjs\` ${"x".repeat(80)}`,
    ).join("\n");

    const output = recallEntries({
      backlogTexts: { "learned.md": manyEntries },
      queries: ["src/a.mjs"],
    });

    const shownCount = output.match(/^- \*\*Entry/gm).length;
    const leftOutCount = Number(
      output.match(/(\d+) more matching entries left out/)?.[1] ?? 0,
    );

    const actualBytes = Buffer.byteLength(output, "utf8");
    const isWithinCap = actualBytes <= OUTPUT_BUDGET_BYTES;
    const expectedAccountedCount = 40;
    const actualAccountedCount = shownCount + leftOutCount;

    assert.ok(isWithinCap, `${actualBytes} bytes`);
    assert.equal(actualAccountedCount, expectedAccountedCount);
  });

  it("lists a first entry longer than the cap by its first line", () => {
    const longEntry = `- **Long** (2026-12-11, fix, tool): \`src/a.mjs\`\n  ${"y".repeat(5000)}`;

    const actualOutput = recallEntries({
      backlogTexts: { "learned.md": longEntry },
      queries: ["src/a.mjs"],
    });

    const expectedOutput =
      "\nAlso matching, first line only (recall one path at a time for the whole entry):\n- **Long** (2026-12-11, fix, tool): `src/a.mjs`\n";

    assert.equal(actualOutput, expectedOutput);
  });
});

describe("recall-backlog as a script", () => {
  it("exits 0 with no output in a project with no backlog", () => {
    const emptyProject = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "recall-backlog-"),
    );

    const outcome = spawnSync(process.execPath, [SCRIPT_PATH, "src/a.mjs"], {
      cwd: emptyProject,
      encoding: "utf8",
    });

    fileSystem.rmSync(emptyProject, { recursive: true, force: true });

    const expectedStatus = 0;
    const expectedStdout = "";
    const actualStatus = outcome.status;
    const actualStdout = outcome.stdout;

    assert.equal(actualStatus, expectedStatus);
    assert.equal(actualStdout, expectedStdout);
  });

  it("exits 1 with the usage when no usable path is given", () => {
    const outcome = spawnSync(process.execPath, [SCRIPT_PATH, "."], {
      encoding: "utf8",
    });

    const expectedStatus = 1;
    const expectedStderr = /Usage: node/;
    const actualStatus = outcome.status;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStderr, expectedStderr);
  });
});
