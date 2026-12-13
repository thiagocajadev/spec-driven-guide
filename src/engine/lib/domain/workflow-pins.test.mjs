import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

/**
 * why: OpenSSF Scorecard checks that each action is pinned by commit and that
 * the workflow token is read-only by default (docs/research/ANTI-SLOP-SURVEY.md).
 * A tag moves; a commit cannot. The shipped template and this repository's CI
 * are both held to it, read as text so no YAML parser joins the dependencies.
 */
const WORKFLOW_FILES = [
  ".github/workflows/ci.yml",
  "src/assets/tooling/github-actions/release-please.yml",
  "src/assets/tooling/github-actions/kit-audit.yml",
];

// why: anchored at the indent, so a commented step (`# - uses:`) never matches.
const USES_LINE = /^\s*(?:-\s+)?uses:\s*(\S+)(.*)$/;
const PINNED_REFERENCE = /@[0-9a-f]{40}$/;
const TAG_COMMENT = /#\s*v\d+(?:\.\d+)*\s*$/;
const TOP_LEVEL_KEY = /^\S/;

function countActions(workflowText) {
  const actionCount = workflowText
    .split(/\r?\n/)
    .filter((line) => USES_LINE.test(line)).length;

  return actionCount;
}

function listUnpinnedActions(workflowText) {
  const unpinnedActions = workflowText
    .split(/\r?\n/)
    .map((line, index) => ({ line, lineNumber: index + 1 }))
    .map(({ line, lineNumber }) => ({
      match: line.match(USES_LINE),
      lineNumber,
    }))
    .filter(({ match }) => match !== null)
    .filter(
      ({ match }) =>
        !PINNED_REFERENCE.test(match[1]) || !TAG_COMMENT.test(match[2]),
    )
    .map(({ match, lineNumber }) => `${lineNumber}: ${match[1]}`);

  return unpinnedActions;
}

function readTopLevelPermissions(workflowText) {
  const lines = workflowText.split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith("permissions:"));

  if (start === -1) {
    const noPermissions = null;
    return noPermissions;
  }

  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => TOP_LEVEL_KEY.test(line));
  const blockLines = end === -1 ? rest : rest.slice(0, end);

  const permissionsText = [lines[start], ...blockLines].join("\n");
  return permissionsText;
}

function isReadOnlyByDefault(workflowText) {
  const permissionsText = readTopLevelPermissions(workflowText);
  const isReadOnly =
    permissionsText !== null && !/\bwrite\b/.test(permissionsText);

  return isReadOnly;
}

function readWorkflow(relativePath) {
  const workflowText = fileSystem.readFileSync(
    path.join(REPOSITORY_ROOT, relativePath),
    "utf8",
  );

  return workflowText;
}

describe("workflow pins", () => {
  for (const workflowFile of WORKFLOW_FILES) {
    it(`pins every action of ${workflowFile} by commit, with its tag`, () => {
      const workflowText = readWorkflow(workflowFile);
      const expectedUnpinned = [];
      const actualUnpinned = listUnpinnedActions(workflowText);
      const expectedHasActions = true;
      const actualHasActions = countActions(workflowText) > 0;

      assert.equal(actualHasActions, expectedHasActions, "no action to check");

      assert.deepEqual(actualUnpinned, expectedUnpinned);
    });

    it(`keeps the token of ${workflowFile} read-only by default`, () => {
      const expectedReadOnly = true;
      const actualReadOnly = isReadOnlyByDefault(readWorkflow(workflowFile));

      assert.equal(actualReadOnly, expectedReadOnly);
    });
  }

  it("reports an action pinned by tag, or by commit without its tag", () => {
    const sampleText = [
      "    steps:",
      "      - uses: actions/checkout@v4",
      "      - uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020",
    ].join("\n");

    const expectedUnpinned = [
      "2: actions/checkout@v4",
      "3: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020",
    ];

    const actualUnpinned = listUnpinnedActions(sampleText);

    assert.deepEqual(actualUnpinned, expectedUnpinned);
  });

  it("reads a commented action as text, not as a step", () => {
    const sampleText = "      # - uses: actions/checkout@v5\n";
    const expectedUnpinned = [];
    const actualUnpinned = listUnpinnedActions(sampleText);

    assert.deepEqual(actualUnpinned, expectedUnpinned);
  });

  it("reports a workflow that grants write to every job, or declares nothing", () => {
    const writeText = "on: push\npermissions:\n  contents: write\njobs:\n";
    const silentText =
      "on: push\njobs:\n  build:\n    permissions:\n      contents: read\n";

    const expectedReadOnly = [false, false];
    const actualReadOnly = [writeText, silentText].map(isReadOnlyByDefault);

    assert.deepEqual(actualReadOnly, expectedReadOnly);
  });
});
