import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = fileURLToPath(new URL("../../../..", import.meta.url));
const SHIPPED_FOLDERS = ["src/assets", "src/engine"];
const ADAPTERS_FOLDER = "src/assets/tooling/guardrails/adapters/";
const APP_NAME =
  /\b(?:claude|codex|cursor (?:app|agent|cli)|copilot|gemini|opencode|windsurf|kiro)\b|\.(?:cursor|github\/agents)\//i;

/**
 * why: each of these reads or removes what is already there, and writes nothing
 * for an app. A file joins this list only with a reason of that kind.
 */
const NAMED_FOR_A_REASON = new Map([
  [
    "src/assets/instructions/commands/sdg-update.md",
    "says that an update removes the CLAUDE.md pointer of an older release",
  ],
  [
    "src/assets/instructions/templates/ai-driven.md",
    "holds a CLAUDE.md the developer wrote as governance",
  ],
  [
    "src/assets/tooling/recipes/guardrails.md",
    "shows the command that turns the optional hook on",
  ],
  [
    "src/assets/tooling/scripts/auto-update-policy.mjs",
    "counts what an older release wrote as files of the install",
  ],
  ["src/engine/lib/core/ui-utils.mjs", "names the apps of hooks --for"],
  [
    "src/engine/lib/domain/install-preview.mjs",
    "copies the files an install reads, to preview it",
  ],
  [
    "src/engine/lib/domain/install-target.mjs",
    "tells an empty folder from one with a project in it",
  ],
  [
    "src/engine/lib/domain/instruction-assembler-agent-config.mjs",
    "removes the old CLAUDE.md pointer and warns when one hides AGENTS.md",
  ],
  [
    "src/engine/lib/domain/instruction-assembler-gitignore.mjs",
    "takes the old .claude/ line out of .gitignore",
  ],
  [
    "src/engine/lib/domain/instruction-assembler-names.mjs",
    "recognizes the old CLAUDE.md pointer",
  ],
  [
    "src/engine/lib/domain/instruction-assembler-root-files.mjs",
    "finds the CLAUDE.md that would hide AGENTS.md",
  ],
]);

/**
 * why: the developer's rules live in `.ai/backlog/`, where any agent reads them.
 * A guard that lives in one app binds nobody in the next one, and one that
 * refuses what the developer allowed makes them uninstall the guide.
 */
describe("the guide and the apps that run it", () => {
  it("names an app in the adapters alone, or for a reason on the list", () => {
    const expectedFiles = [...NAMED_FOR_A_REASON.keys()].sort();
    const actualFiles = listFilesNamingAnApp();

    assert.deepEqual(actualFiles, expectedFiles);
  });

  it("sees an app named in a text", () => {
    const inputTexts = [
      "In Claude Code, run this.",
      "writes .codex/hooks.json",
      "a cursor-based page",
      "the cursor moves",
    ];

    const expectedMarks = [true, true, false, false];
    const actualMarks = inputTexts.map((text) => APP_NAME.test(text));

    assert.deepEqual(actualMarks, expectedMarks);
  });
});

function listFilesNamingAnApp() {
  const filePaths = SHIPPED_FOLDERS.flatMap(listFiles)
    .filter((filePath) => !filePath.endsWith(".test.mjs"))
    .filter((filePath) => !filePath.startsWith(ADAPTERS_FOLDER))
    .filter((filePath) => APP_NAME.test(readFile(filePath)))
    .sort();

  return filePaths;
}

function listFiles(folder) {
  const filePaths = fileSystem
    .readdirSync(path.join(PROJECT_ROOT, folder), {
      recursive: true,
      withFileTypes: true,
    })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(PROJECT_ROOT, path.join(entry.parentPath, entry.name))
        .replaceAll(path.sep, "/"),
    );

  return filePaths;
}

function readFile(filePath) {
  const content = fileSystem.readFileSync(
    path.join(PROJECT_ROOT, filePath),
    "utf8",
  );

  return content;
}
