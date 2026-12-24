import { describe, it, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";
import { PermissionsRunner } from "./permissions-bundle.mjs";

const CONTEXT_FILE = ".ai/backlog/context.md";
const SETTINGS_FILE = ".claude/settings.json";

function makeProject(files) {
  const projectDirectory = TemporaryDirectory.make("sdg-permissions-");

  for (const [relativePath, content] of Object.entries(files)) {
    const filePath = path.join(projectDirectory, relativePath);
    fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
    fileSystem.writeFileSync(filePath, content);
  }

  return projectDirectory;
}

function showPermissions(projectDirectory) {
  const printedLines = [];
  mock.method(console, "log", (line) => printedLines.push(line));

  const outcome = PermissionsRunner.show(projectDirectory, {
    userFolder: path.join(projectDirectory, "no-user-folder"),
    platform: "linux",
  });

  mock.restoreAll();

  const shown = { outcome, text: printedLines.join("\n") };
  return shown;
}

function readTree(directory) {
  const tree = fileSystem
    .readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .sort()
    .map((filePath) => [filePath, fileSystem.readFileSync(filePath, "utf8")]);

  return tree;
}

function keepFound(text, phrases) {
  const foundPhrases = phrases.filter((phrase) => text.includes(phrase));
  return foundPhrases;
}

describe("PermissionsRunner.show()", () => {
  afterEach(() => {
    process.exitCode = undefined;
  });

  it("suggests the exact rule of each command with none, and leaves every file as it was", () => {
    const projectDirectory = makeProject({
      [CONTEXT_FILE]: "test: `npm test`\nlint: `npm run lint`\n",
      [SETTINGS_FILE]: '{ "permissions": { "allow": ["Bash(npm test)"] } }',
    });

    const treeBefore = readTree(projectDirectory);
    const { text, outcome } = showPermissions(projectDirectory);

    const expected = {
      isSuccess: true,
      suggested: ['"Bash(npm run lint)"'],
      tree: treeBefore,
    };

    const actual = {
      isSuccess: outcome.isSuccess,
      suggested: keepFound(text, ['"Bash(npm run lint)"', '"Bash(npm test)"']),
      tree: readTree(projectDirectory),
    };

    assert.deepEqual(actual, expected);
  });

  it("suggests nothing over a rule that refuses the command", () => {
    const { text } = showPermissions(
      makeProject({
        [CONTEXT_FILE]: "test: `npm test`\n",
        [SETTINGS_FILE]: '{ "permissions": { "deny": ["Bash(npm *)"] } }',
      }),
    );

    const phrases = ["⛔ refused", "by Bash(npm *)", "permissions.allow"];

    const expectedPhrases = ["⛔ refused", "by Bash(npm *)"];
    const actualPhrases = keepFound(text, phrases);

    assert.deepEqual(actualPhrases, expectedPhrases);
  });

  it("exits with an error and suggests nothing when a settings file does not parse", () => {
    const { text, outcome } = showPermissions(
      makeProject({
        [CONTEXT_FILE]: "test: `npm test`\n",
        [SETTINGS_FILE]: "{ broken",
      }),
    );

    const expected = {
      code: "PERMISSIONS_UNREADABLE",
      exit: 1,
      shown: ["❌ not read", "No command is judged"],
    };

    const actual = {
      code: outcome.error?.code,
      exit: process.exitCode,
      shown: keepFound(text, [
        "❌ not read",
        "No command is judged",
        "no rule  test",
        "permissions.allow",
      ]),
    };

    assert.deepEqual(actual, expected);
  });

  it("says that auto mode may judge a `run` command that a rule already allows", () => {
    const { text } = showPermissions(
      makeProject({
        [CONTEXT_FILE]: "lint: `npm run lint`\n",
        [SETTINGS_FILE]:
          '{ "permissions": { "allow": ["Bash(npm run lint)"] } }',
      }),
    );

    const phrases = ["✅ allowed", "Auto mode may still judge"];

    const expectedPhrases = phrases;
    const actualPhrases = keepFound(text, phrases);

    assert.deepEqual(actualPhrases, expectedPhrases);
  });

  it("names the file of the user by its path", () => {
    const projectDirectory = makeProject({});
    const { text } = showPermissions(projectDirectory);

    const expectedPaths = [path.join("no-user-folder", "settings.json")];
    const actualPaths = keepFound(text, expectedPaths);

    assert.deepEqual(actualPaths, expectedPaths);
  });

  it("hides a rule and a command that hold a credential", () => {
    const { text } = showPermissions(
      makeProject({
        [CONTEXT_FILE]: "test: `API_KEY=hunter2 npm test`\n",
        [SETTINGS_FILE]:
          '{ "permissions": { "allow": ["Bash(DB_PASSWORD=hunter2 npm test)"] } }',
      }),
    );

    const expectedPhrases = ["Bash(hidden", "no exact rule can name it"];
    const actualPhrases = keepFound(text, ["hunter2", ...expectedPhrases]);

    assert.deepEqual(actualPhrases, expectedPhrases);
  });

  it("says when auto mode ignores a rule, and when a project declares no command", () => {
    const { text } = showPermissions(
      makeProject({
        [SETTINGS_FILE]: '{ "permissions": { "allow": ["Bash(*)"] } }',
      }),
    );

    const expectedPhrases = [
      "auto mode ignores it",
      "declares no command for test, lint, build, gate",
      "This command wrote nothing.",
    ];

    const actualPhrases = keepFound(text, expectedPhrases);

    assert.deepEqual(actualPhrases, expectedPhrases);
  });
});
