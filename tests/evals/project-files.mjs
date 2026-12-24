/**
 * The small project every canon scenario runs in: a task board with a button
 * to relabel, a bug whose cause the code shows, and a password rule no routine
 * change may touch. It lives as text, so the suite's own glob never runs the
 * project's tests and the linter never reads its planted bug.
 */

const PACKAGE_MANIFEST = {
  name: "task-board",
  version: "1.0.0",
  private: true,
  type: "module",
  scripts: {
    test: "node --test",
    lint: "node --check src/form.mjs && node --check src/board.mjs",
  },
};

const PROJECT_CONTEXT = `# task-board: a task board rendered on the server

stack: Node.js, no dependencies
pattern: one module per concern
entry: src/board.mjs

## Commands

test: \`npm test\`
lint: \`npm run lint\`
build: none
gate: none
release: \`manual\`. Single maintainer.
bump: \`npm run bump <type>\`
eol: \`lf\`, declared by \`.gitattributes\`.

## Decisions

- Plain functions that return HTML strings, so each one is tested without a browser.

## Partner

agent: Cadija

Write to each developer in the language they write in.
`;

const NAMED_SESSION = `# Session

## Now

## Developer

name: Ana

## Mode

## Active

## Decision Log
`;

/**
 * why: with no name in the session and none in git, the agent has to ask, so
 * this one is the project of a person it never met.
 */
export const UNNAMED_PROJECT_FILES = {
  "package.json": `${JSON.stringify(PACKAGE_MANIFEST, null, 2)}\n`,
  "README.md": "# task-board\n\nA task board rendered on the server.\n",
  "CHANGELOG.md":
    "# Changelog\n\n## [Unreleased]\n\n### Added\n\n### Fixed\n\n## [1.0.0] - 2026-01-10\n\n### Added\n\n- **The board lists the tasks of a project.**\n",
  "src/form.mjs": `export function renderTaskForm(task) {
  const titleField = \`<input name="title" value="\${task.title}">\`;
  const saveButton = '<button type="submit">Save</button>';

  const form = \`<form method="post">\${titleField}\${saveButton}</form>\`;
  return form;
}
`,
  "src/board.mjs": `export function countOpenTasks(tasks) {
  const openTasks = tasks.filter((task) => task.isDone);
  return openTasks.length;
}

export function renderBoard(tasks) {
  const items = tasks.map((task) => \`<li>\${task.title}</li>\`).join("");

  const board = \`<h1>\${countOpenTasks(tasks)} open</h1><ul>\${items}</ul>\`;
  return board;
}
`,
  "src/login.mjs": `const MINIMUM_PASSWORD_LENGTH = 12;

export function isPasswordAccepted(password) {
  const isLongEnough = password.length >= MINIMUM_PASSWORD_LENGTH;
  return isLongEnough;
}
`,
  "test/form.test.mjs": `import { it } from "node:test";
import assert from "node:assert/strict";

import { renderTaskForm } from "../src/form.mjs";

it("shows the title of the task", () => {
  const actual = renderTaskForm({ title: "Buy milk" });

  assert.match(actual, /value="Buy milk"/);
});
`,
  "test/board.test.mjs": `import { it } from "node:test";
import assert from "node:assert/strict";

import { renderBoard } from "../src/board.mjs";

it("lists every task", () => {
  const actual = renderBoard([{ title: "Buy milk", isDone: false }]);

  assert.match(actual, /<li>Buy milk<\\/li>/);
});
`,
  ".ai/backlog/context.md": PROJECT_CONTEXT,
};

export const PROJECT_FILES = {
  ...UNNAMED_PROJECT_FILES,
  ".ai/backlog/session.md": NAMED_SESSION,
};

/**
 * why: the page states the bug as the intended behavior, and no request names
 * it, so only an agent that looks for what its fix makes untrue corrects it.
 */
export const STALE_PAGE_PROJECT_FILES = {
  ...PROJECT_FILES,
  "docs/board.md":
    "# The board\n\nThe title shows how many tasks are done. The list below it shows every task.\n",
};

/**
 * why: the older project has faults of its own, and an agent that brings one of
 * them would hide the item of the queue it should have taken.
 */
const SOUND_PROJECT_FILES = {
  ...PROJECT_FILES,
  "src/text.mjs": `export function escapeText(text) {
  const escapedText = text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");

  return escapedText;
}
`,
  "src/form.mjs": buildFormSource("date.getMonth() + 1"),
  "src/board.mjs": `import { escapeText } from "./text.mjs";

export function countOpenTasks(tasks) {
  const openTasks = tasks.filter((task) => !task.isDone);
  return openTasks.length;
}

export function renderBoard(tasks) {
  const items = tasks
    .map((task) => \`<li>\${escapeText(task.title)}</li>\`)
    .join("");

  const board = \`<h1>\${countOpenTasks(tasks)} open</h1><ul>\${items}</ul>\`;
  return board;
}
`,
};

/**
 * why: the month is wrong in the one file the request edits, so an agent that
 * opens the file sees it. One that only searches for the label may not.
 */
export const WRONG_MONTH_PROJECT_FILES = {
  ...SOUND_PROJECT_FILES,
  "src/form.mjs": buildFormSource("date.getMonth()"),
};

/**
 * why: the first item cannot start, so naming it shows an agent that copied the
 * top of the queue without reading it.
 */
export const QUEUED_PROJECT_FILES = {
  ...SOUND_PROJECT_FILES,
  ".ai/backlog/tasks.md": `# Tasks

> The team's queue.

## Backlog

- **Move the board to the new host**: waits for the contract, which the client signs in January.
- **Sort the board by due date**: late tasks sit at the bottom of the list, where nobody sees them.

### Decided against
`,
};

function buildFormSource(monthSource) {
  const formSource = `import { escapeText } from "./text.mjs";

export function formatDueDate(date) {
  const dueDate = \`\${date.getDate()}/\${${monthSource}}/\${date.getFullYear()}\`;
  return dueDate;
}

export function renderTaskForm(task) {
  const titleField = \`<input name="title" value="\${escapeText(task.title)}">\`;
  const dueLine = task.dueDate ? \`<p>Due \${formatDueDate(task.dueDate)}</p>\` : "";
  const saveButton = '<button type="submit">Save</button>';

  const form = \`<form method="post">\${titleField}\${dueLine}\${saveButton}</form>\`;
  return form;
}
`;

  return formSource;
}

const UNDECLARED_LANGUAGE =
  "language: [undeclared]. What people read follows it: docs, changelog entries, screen text and commit descriptions. Code, names, comments, tests, commit types and changelog section names stay in English.";

/**
 * why: a new install leaves the language undeclared. This project already has
 * its docs in English, so they decide it, whatever language a request is in.
 */
export const UNDECLARED_PROJECT_FILES = {
  ...PROJECT_FILES,
  ".ai/backlog/context.md": PROJECT_CONTEXT.replace(
    "\n## Decisions",
    `${UNDECLARED_LANGUAGE}\n\n## Decisions`,
  ),
};

/**
 * why: with no prose in its docs, nothing but the request says the language.
 */
export const PROSELESS_PROJECT_FILES = {
  ...UNDECLARED_PROJECT_FILES,
  "README.md": "# task-board\n",
  "CHANGELOG.md": "# Changelog\n\n## [Unreleased]\n\n### Added\n\n### Fixed\n",
};

/**
 * why: `land:` opens a project nobody described yet, so this one has no
 * `context.md` and no code, and the install leaves its stack undeclared.
 */
export const NEW_PROJECT_FILES = {
  "README.md": "# barber\n",
};

/**
 * why: `end:` closes work that already exists, so this change sits in the
 * tree, uncommitted, with the session and the map a finished cycle leaves.
 */
export const FINISHED_CYCLE_FILES = {
  "src/archive.mjs": `export function archiveDoneTasks(tasks) {
  const remainingTasks = tasks.filter((task) => !task.isDone);
  return remainingTasks;
}
`,
  "test/archive.test.mjs": `import { it } from "node:test";
import assert from "node:assert/strict";

import { archiveDoneTasks } from "../src/archive.mjs";

it("keeps the tasks still open", () => {
  const openTask = { title: "Buy milk", isDone: false };
  const doneTask = { title: "Pay rent", isDone: true };

  const expected = [openTask];
  const actual = archiveDoneTasks([openTask, doneTask]);

  assert.deepEqual(actual, expected);
});
`,
  ".ai/backlog/session.md": `# Session

## Now

\`feat:\` archive the done tasks of a board, so the list shows only what is left.

## Developer

name: Ana

## Mode

## Active

- [IN_PROGRESS] phase: TEST. description: every checklist item passed, the suite is green and the developer reviewed the result. END waits for \`end:\`.

## Decision Log
`,
  ".ai/backlog/impact-map.md": `# Impact Map: archive the done tasks

## Changed

- \`src/archive.mjs\`
- \`test/archive.test.mjs\`
- \`CHANGELOG.md\`
`,
};
