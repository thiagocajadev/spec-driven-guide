import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const HOOK_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "approval-guard.mjs",
);

const PASSED = 0;
const REFUSED = 2;
const OPEN_CYCLE = "- [IN_PROGRESS] phase: CODE. 1. the form";

function makeProject(activeLine) {
  const projectDirectory = TemporaryDirectory.make("sdg-approval-guard-");
  const backlogDirectory = path.join(projectDirectory, ".ai", "backlog");
  fileSystem.mkdirSync(backlogDirectory, { recursive: true });
  fileSystem.mkdirSync(path.join(projectDirectory, "src"));

  if (activeLine !== undefined) {
    fileSystem.writeFileSync(
      path.join(backlogDirectory, "session.md"),
      `# Session\n\n## Active\n\n${activeLine}\n`,
    );
  }

  return projectDirectory;
}

// why: a suite started from inside a hook would inherit the project of that one.
function runHook(input, sessionProject) {
  const environment = { ...process.env };
  delete environment.CLAUDE_PROJECT_DIR;

  if (sessionProject !== undefined) {
    environment.CLAUDE_PROJECT_DIR = sessionProject;
  }

  const outcome = spawnSync(process.execPath, [HOOK_PATH], {
    input,
    encoding: "utf8",
    env: environment,
  });

  return outcome;
}

function editFile(
  projectDirectory,
  filePath,
  { tool = "Edit", cwd, sessionProject } = {},
) {
  const pathField = tool === "NotebookEdit" ? "notebook_path" : "file_path";

  const outcome = runHook(
    JSON.stringify({
      tool_name: tool,
      tool_input: { [pathField]: filePath },
      cwd: cwd ?? projectDirectory,
    }),
    sessionProject,
  );

  return outcome;
}

describe("approval-guard", { concurrency: true }, () => {
  it("refuses an edit with no approved cycle, and says what to do", () => {
    const sessionLines = [
      undefined,
      "",
      "- [IN_PROGRESS] phase: SPEC. waits for the ok",
      "- [IN_PROGRESS] phase: PLAN. three tasks",
    ];

    const outcomes = sessionLines.map((activeLine) => {
      const projectDirectory = makeProject(activeLine);

      const outcome = editFile(
        projectDirectory,
        path.join(projectDirectory, "src", "form.mjs"),
      );

      return outcome;
    });

    const expectedStatuses = sessionLines.map(() => REFUSED);
    const actualStatuses = outcomes.map(({ status }) => status);

    const expectedGuided = sessionLines.map(() => true);
    const actualGuided = outcomes.map(
      ({ stderr }) =>
        stderr.includes("src/form.mjs") &&
        stderr.includes("BRIEF") &&
        stderr.includes("session.md"),
    );

    assert.deepEqual(actualStatuses, expectedStatuses);
    assert.deepEqual(actualGuided, expectedGuided);
  });

  it("refuses every tool that writes a file, by an absolute or a relative path", () => {
    const projectDirectory = makeProject("");
    const absolutePath = path.join(projectDirectory, "src", "form.mjs");

    const outcomes = [
      editFile(projectDirectory, absolutePath, { tool: "Write" }),
      editFile(projectDirectory, absolutePath, { tool: "NotebookEdit" }),
      editFile(projectDirectory, "src/form.mjs"),
      editFile(projectDirectory, "form.mjs", {
        cwd: path.join(projectDirectory, "src"),
      }),
      editFile(projectDirectory, ".ai/backlog/../../src/form.mjs"),
      editFile(projectDirectory, "docs/CHANGELOG.md"),
      editFile(projectDirectory, "CHANGELOG.md"),
    ];

    const expectedStatuses = outcomes.map(() => REFUSED);
    const actualStatuses = outcomes.map(({ status }) => status);

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("holds the project of the session after the agent walks out of it, or into another guide", () => {
    const projectDirectory = makeProject("");
    const formPath = path.join(projectDirectory, "src", "form.mjs");
    const nestedDirectory = path.join(projectDirectory, "examples", "app");

    fileSystem.mkdirSync(path.join(nestedDirectory, ".ai", "backlog"), {
      recursive: true,
    });

    const workingDirectories = [
      TemporaryDirectory.make("sdg-approval-elsewhere-"),
      nestedDirectory,
    ];

    const expectedStatuses = workingDirectories.map(() => REFUSED);
    const actualStatuses = workingDirectories.map(
      (cwd) =>
        editFile(projectDirectory, formPath, {
          cwd,
          sessionProject: projectDirectory,
        }).status,
    );

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("passes every edit of an approved cycle, with no word", () => {
    const projectDirectory = makeProject(OPEN_CYCLE);

    const { status, stderr } = editFile(projectDirectory, "src/form.mjs");

    const expected = { status: PASSED, stderr: "" };
    const actual = { status, stderr };

    assert.deepEqual(actual, expected);
  });

  it("knows a file of the project by every path that leads to it", () => {
    const projectDirectory = makeProject("");
    const linkFolder = TemporaryDirectory.make("sdg-approval-link-");
    const linkPath = path.join(linkFolder, "project");
    // why: a junction links a folder on Windows with no privilege.
    fileSystem.symlinkSync(projectDirectory, linkPath, "junction");

    const posixPath = projectDirectory
      .replaceAll("\\", "/")
      .replace(/^([A-Za-z]):/, "/$1");

    const outcomes = [
      editFile(projectDirectory, path.join(linkPath, "src", "form.mjs")),
      editFile(projectDirectory, `${posixPath}/src/form.mjs`),
      editFile(projectDirectory, "src/form.mjs", { cwd: linkPath }),
    ];

    fileSystem.unlinkSync(linkPath);

    const expectedStatuses = outcomes.map(() => REFUSED);
    const actualStatuses = outcomes.map(({ status }) => status);

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("holds a folder of the project that links out, and frees a linked backlog", () => {
    const projectDirectory = makeProject("");
    const outsideDirectory = TemporaryDirectory.make("sdg-approval-out-");
    const backlogPath = path.join(projectDirectory, ".ai", "backlog");
    const sharedPath = path.join(projectDirectory, "shared");
    const notesPath = path.join(projectDirectory, "notes");
    fileSystem.symlinkSync(outsideDirectory, sharedPath, "junction");
    fileSystem.renameSync(backlogPath, notesPath);
    fileSystem.symlinkSync(notesPath, backlogPath, "junction");

    const outcomes = [
      editFile(projectDirectory, "shared/a.mjs"),
      editFile(projectDirectory, ".ai/backlog/session.md"),
    ];

    fileSystem.unlinkSync(sharedPath);
    fileSystem.unlinkSync(backlogPath);

    const expectedStatuses = [REFUSED, PASSED];
    const actualStatuses = outcomes.map(({ status }) => status);

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("leaves the records and the files outside the project alone", () => {
    const projectDirectory = makeProject("");
    const outsideDirectory = TemporaryDirectory.make("sdg-approval-outside-");

    const outcomes = [
      editFile(projectDirectory, ".ai/backlog/session.md"),
      editFile(projectDirectory, path.join(outsideDirectory, "notes.md")),
    ];

    const expectedStatuses = outcomes.map(() => PASSED);
    const actualStatuses = outcomes.map(({ status }) => status);

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("stays out of a project without the guide, and of a payload it cannot read", () => {
    const plainDirectory = TemporaryDirectory.make("sdg-approval-plain-");

    const outcomes = [
      editFile(plainDirectory, "src/form.mjs"),
      runHook("not json"),
      runHook(JSON.stringify({ tool_name: "Edit", cwd: plainDirectory })),
      runHook("null"),
    ];

    const expectedStatuses = outcomes.map(() => PASSED);
    const actualStatuses = outcomes.map(({ status }) => status);

    assert.deepEqual(actualStatuses, expectedStatuses);
  });
});
