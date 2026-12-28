import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { GuardrailActions } from "../../../assets/tooling/guardrails/guardrail-actions.mjs";

const { listCommandActions } = GuardrailActions;

const PROJECT_ROOT = fileURLToPath(new URL("../../../..", import.meta.url));
const TEXT_FOLDERS = ["src/assets/instructions", "src/assets/skills"];

// why: an ok given for good is lost when a text says that one mode alone may
// commit without asking, or names the stop and not the row that opens it.
const COMMIT_STOP =
  /no `git commit` until|never `git commit` without|stop until the developer approves that message\. This holds/i;
const SINGLE_EXCEPTION =
  /\b(?:one|only|single) exception\b.*\b(?:AI-Driven|approv|ok\b)|in every mode but one/i;
const FREE_EDIT = "`edit` on `free` in `.ai/backlog/guardrails.md`";

const PLAIN_COMMIT = 'git commit -m "feat: a title"';
const PUSH = "git push origin main";
const UNSEEN_COMMIT =
  /unseen: a plain commit|plain `git commit`[^.:]*pass unseen|not see a plain commit|não vê um commit comum/i;
const OK_GOES_ON =
  /guardrails hook is no such stop: if you gave the ok|hook dos guardrails não é uma parada dessas: se você já deu o ok/;
const CONCEPT_PAGES = [
  "docs/concepts/SPEC-DRIVEN-GUIDE.md",
  "docs/concepts/SPEC-DRIVEN-GUIDE.pt-BR.md",
];
const HOOK_PAGES = [
  "src/assets/instructions/templates/backlog/guardrails.md",
  "src/assets/tooling/recipes/guardrails.md",
  ...CONCEPT_PAGES,
];

describe("the texts about the commit and the row that opens it", () => {
  it("names the free row wherever it names the stop before a commit", () => {
    const expectedGaps = [];
    const actualGaps = listCommitStops()
      .filter(({ line }) => !line.includes(FREE_EDIT))
      .map(({ filePath }) => filePath);

    assert.deepEqual(actualGaps, expectedGaps);
  });

  it("leaves no text with a single exception to the ok", () => {
    const expectedFiles = [];
    const actualFiles = listTexts()
      .filter(({ text }) => SINGLE_EXCEPTION.test(text))
      .map(({ filePath }) => filePath);

    assert.deepEqual(actualFiles, expectedFiles);
  });

  it("finds the stop in the three texts that hold it", () => {
    const expectedNames = ["agent-roles.md", "versioning.md", "workflow.md"];
    const actualNames = listCommitStops()
      .map(({ filePath }) => path.basename(filePath))
      .sort();

    assert.deepEqual(actualNames, expectedNames);
  });
});

/**
 * why: a page that promises more than the hook sees leaves the developer
 * trusting a check that is not there. When the hook learns to see a plain
 * commit, this test asks for the pages.
 */
describe("the pages about the guardrails hook", () => {
  it("say that a plain commit passes unseen, as it does", () => {
    const expectedActions = [[], ["push"]];
    const actualActions = [PLAIN_COMMIT, PUSH].map((command) =>
      listCommandActions(command, { projectRoot: PROJECT_ROOT }),
    );

    const expectedSilentPages = [];
    const actualSilentPages = HOOK_PAGES.filter(
      (filePath) => !UNSEEN_COMMIT.test(readText(filePath)),
    );

    assert.deepEqual(actualActions, expectedActions);
    assert.deepEqual(actualSilentPages, expectedSilentPages);
  });

  it("say that an ok already given is recorded, and is no reason to stop", () => {
    const expectedSilentPages = [];
    const actualSilentPages = CONCEPT_PAGES.filter(
      (filePath) => !OK_GOES_ON.test(readText(filePath)),
    );

    assert.deepEqual(actualSilentPages, expectedSilentPages);
  });
});

function listCommitStops() {
  const commitStops = listTexts().flatMap(({ filePath, text }) =>
    text
      .split(/\r?\n/)
      .filter((line) => COMMIT_STOP.test(line))
      .map((line) => ({ filePath, line })),
  );

  return commitStops;
}

function listTexts() {
  const texts = TEXT_FOLDERS.flatMap((folder) =>
    fileSystem
      .readdirSync(path.join(PROJECT_ROOT, folder), { recursive: true })
      .filter((name) => name.endsWith(".md"))
      .map((name) => path.posix.join(folder, name.replaceAll(path.sep, "/"))),
  ).map((filePath) => ({ filePath, text: readText(filePath) }));

  return texts;
}

function readText(filePath) {
  const text = fileSystem.readFileSync(
    path.join(PROJECT_ROOT, filePath),
    "utf8",
  );

  return text;
}
