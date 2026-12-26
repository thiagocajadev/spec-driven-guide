import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

// why: the hook knows the router by a sentence only the router says.
const ROUTER_TEXT =
  "# Router\n\n> All cycle triggers load `workflow.md` first.\n";

const HOOK_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "guide-first.mjs",
);

function makeProject(files) {
  const projectDirectory = TemporaryDirectory.make("sdg-guide-first-");

  for (const [fileName, text] of Object.entries(files)) {
    fileSystem.writeFileSync(path.join(projectDirectory, fileName), text);
  }

  return projectDirectory;
}

function openConversation(projectDirectory, input = "{}") {
  const hookRun = spawnSync(process.execPath, [HOOK_PATH], {
    cwd: projectDirectory,
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDirectory },
    input,
  });

  return hookRun;
}

describe("guide-first", { concurrency: true }, () => {
  it("points a conversation at the router, and at the memory rule inside it", () => {
    const projectDirectory = makeProject({ "AGENTS.md": ROUTER_TEXT });

    const expected = { status: 0, namesRouter: true, namesPolicy: true };

    const { status, stdout } = openConversation(projectDirectory);
    const actual = {
      status,
      namesRouter: stdout.includes("Read AGENTS.md at the project root now"),
      namesPolicy: stdout.includes("Persistence Policy"),
    };

    assert.deepEqual(actual, expected);
  });

  it("names the sidecar where the developer has an AGENTS.md of their own", () => {
    const projectDirectory = makeProject({
      "AGENTS.md": "# Ours\n",
      "AGENTS.sdg.md": ROUTER_TEXT,
    });

    const expectedPointer = /Read AGENTS\.sdg\.md at the project root/;
    const { stdout: actualPointer } = openConversation(projectDirectory);

    assert.match(actualPointer, expectedPointer);
  });

  it("prefers the live router to a sidecar an older install left behind", () => {
    const projectDirectory = makeProject({
      "AGENTS.md": ROUTER_TEXT,
      "AGENTS.sdg.md": ROUTER_TEXT,
    });

    const expectedPointer = /Read AGENTS\.md at the project root/;
    const { stdout: actualPointer } = openConversation(projectDirectory);

    assert.match(actualPointer, expectedPointer);
  });

  it("says nothing, and blocks nothing, where the AGENTS.md is not the guide's", () => {
    const projectDirectory = makeProject({ "AGENTS.md": "# Ours\n" });

    const expected = { status: 0, stdout: "", stderr: "" };

    const { status, stdout, stderr } = openConversation(projectDirectory);
    const actual = { status, stdout, stderr };

    assert.deepEqual(actual, expected);
  });

  it("still points at the router when it cannot read what the app sent", () => {
    const projectDirectory = makeProject({ "AGENTS.md": ROUTER_TEXT });

    const expectedPointer = /Read AGENTS\.md at the project root/;
    const { stdout: actualPointer } = openConversation(
      projectDirectory,
      "not json",
    );

    assert.match(actualPointer, expectedPointer);
  });
});
