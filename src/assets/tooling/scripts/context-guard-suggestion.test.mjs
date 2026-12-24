import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ContextGuardSuggestion } from "./context-guard-suggestion.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const CHECK_UPDATE_PATH = fileURLToPath(
  new URL("./check-update.mjs", import.meta.url),
);

const WIRED_SETTINGS = JSON.stringify({
  hooks: {
    PostToolUse: [
      {
        hooks: [
          {
            type: "command",
            command: "node .ai/kit/tooling/hooks/context-guard.mjs",
          },
        ],
      },
    ],
  },
});

const OPEN_SESSION = "# Session\n\n## Now\n\n## Mode\n\n## Active\n";

function makeProject(projectFiles = {}) {
  const workFolder = TemporaryDirectory.make("sdg-guard-suggestion-");
  const projectRoot = path.join(workFolder, "project");
  const userDirectory = path.join(workFolder, "user");

  const files = {
    "project/.ai/.sdg-manifest.json": '{"version":"1.0.0"}',
    "project/.ai/backlog/session.md": OPEN_SESSION,
    ...projectFiles,
  };

  for (const [relativePath, text] of Object.entries(files)) {
    const filePath = path.join(workFolder, relativePath);
    fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
    fileSystem.writeFileSync(filePath, text);
  }

  const environment = { CLAUDECODE: "1", CLAUDE_CONFIG_DIR: userDirectory };
  const project = { projectRoot, environment };
  return project;
}

function countSuggestions(project) {
  const suggestionCount = ContextGuardSuggestion.suggest(project).length;
  return suggestionCount;
}

describe("context-guard-suggestion.suggest", () => {
  it("offers the hook in one line, with its recipe and how to record a no", () => {
    const suggestionLines = ContextGuardSuggestion.suggest(makeProject());

    const expectedMentions = [true];
    const actualMentions = suggestionLines.map(
      (line) =>
        line.includes(".ai/kit/tooling/recipes/context-guard.md") &&
        line.includes("context-guard: declined"),
    );

    assert.deepEqual(actualMentions, expectedMentions);
  });

  it("stays silent once the hook is in any settings file", () => {
    const inputFiles = [
      "project/.claude/settings.json",
      "project/.claude/settings.local.json",
      "user/settings.json",
    ];

    const expectedCounts = [0, 0, 0];
    const actualCounts = inputFiles.map((settingsFile) =>
      countSuggestions(makeProject({ [settingsFile]: WIRED_SETTINGS })),
    );

    assert.deepEqual(actualCounts, expectedCounts);
  });

  it("stays silent after a refusal and while a task is in progress", () => {
    const inputSessions = [
      "## Mode\n\ncontext-guard: declined, 2026-12-18\n",
      "## Mode\n\n## Active\n\n- [IN_PROGRESS] Phase CODE: 1\n",
    ];

    const expectedCounts = [0, 0];
    const actualCounts = inputSessions.map((sessionText) =>
      countSuggestions(
        makeProject({ "project/.ai/backlog/session.md": sessionText }),
      ),
    );

    assert.deepEqual(actualCounts, expectedCounts);
  });

  it("stays silent outside Claude Code and outside an installed project", () => {
    const project = makeProject();
    const inputProjects = [
      { ...project, environment: {} },
      { ...project, projectRoot: null },
    ];

    const expectedCounts = [0, 0];
    const actualCounts = inputProjects.map((input) => countSuggestions(input));

    assert.deepEqual(actualCounts, expectedCounts);
  });
});

describe("context-guard-suggestion at session start", () => {
  it("prints after the update check, and never inside --json", () => {
    const { projectRoot, environment } = makeProject();
    const inputArguments = [[], ["--json"]];

    const outputs = inputArguments.map((scriptArguments) => {
      const scriptRun = spawnSync(
        process.execPath,
        [CHECK_UPDATE_PATH, ...scriptArguments],
        {
          cwd: projectRoot,
          encoding: "utf8",
          env: { ...process.env, ...environment, SDG_AUTO_UPDATE: "off" },
        },
      );

      return scriptRun.stdout;
    });

    const expectedMentions = [true, false];
    const actualMentions = outputs.map((output) =>
      output.includes("\nSuggestion: the context-guard hook"),
    );

    assert.deepEqual(actualMentions, expectedMentions);
  });
});
