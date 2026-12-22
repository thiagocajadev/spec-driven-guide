import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const CLI_PATH = path.join(import.meta.dirname, "../index.mjs");
const SESSION_FILE = ".ai/backlog/session.md";
const KIT_FILE = ".ai/kit/skills/code-style.md";
const ROUTER_FILE = "AGENTS.md";
const OWN_FILE = "src/main.js";

let projectRoot;

function writeFile(relativePath, content) {
  const filePath = path.join(projectRoot, relativePath);
  fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
  fileSystem.writeFileSync(filePath, content);
}

function callCli(cliArguments) {
  const outcome = spawnSync(process.execPath, [CLI_PATH, ...cliArguments], {
    cwd: projectRoot,
    encoding: "utf8",
  });

  return outcome;
}

function readPresence(relativePaths) {
  const presence = Object.fromEntries(
    relativePaths.map((relativePath) => [
      relativePath,
      fileSystem.existsSync(path.join(projectRoot, relativePath)),
    ]),
  );

  return presence;
}

describe("clear", () => {
  beforeEach(() => {
    projectRoot = fileSystem.mkdtempSync(path.join(os.tmpdir(), "sdg-clear-"));
    writeFile(OWN_FILE, "main();\n");
    callCli(["init"]);
  });

  afterEach(() => {
    fileSystem.rmSync(projectRoot, { recursive: true, force: true });
  });

  it("lists what would go and removes nothing without --yes", () => {
    const outcome = callCli(["clear"]);

    const expected = {
      status: 0,
      isListed: true,
      presence: { [KIT_FILE]: true, [SESSION_FILE]: true, [ROUTER_FILE]: true },
    };

    const actual = {
      status: outcome.status,
      isListed: outcome.stdout.includes("    .ai/kit\n"),
      presence: readPresence([KIT_FILE, SESSION_FILE, ROUTER_FILE]),
    };

    assert.deepEqual(actual, expected);
  });

  it("removes the guide with --yes and keeps the backlog and the project's own files", () => {
    callCli(["clear", "--yes"]);

    const expected = {
      [KIT_FILE]: false,
      [ROUTER_FILE]: false,
      ".ai/.sdg-manifest.json": false,
      [SESSION_FILE]: true,
      [OWN_FILE]: true,
    };

    const actual = readPresence(Object.keys(expected));

    assert.deepEqual(actual, expected);
  });

  it("removes the backlog only when --with-backlog says so", () => {
    callCli(["clear", "--yes", "--with-backlog"]);

    const expected = { ".ai": false, [ROUTER_FILE]: false, [OWN_FILE]: true };
    const actual = readPresence(Object.keys(expected));

    assert.deepEqual(actual, expected);
  });

  it("removes nothing when --dry-run, in any spelling, stands beside --yes", () => {
    const spellings = ["--dry-run", "--dry-run=true", "--dryrun"];

    for (const spelling of spellings) {
      callCli(["clear", "--yes", "--with-backlog", spelling]);
    }

    const expected = { [KIT_FILE]: true, [SESSION_FILE]: true };
    const actual = readPresence(Object.keys(expected));

    assert.deepEqual(actual, expected);
  });

  it("prints the folder it was given in the command that applies the plan", () => {
    const outcome = spawnSync(
      process.execPath,
      [CLI_PATH, "clear", projectRoot],
      {
        cwd: os.tmpdir(),
        encoding: "utf8",
      },
    );

    const expected = true;
    const actual = outcome.stdout.includes(`clear "${projectRoot}" --yes`);

    assert.equal(actual, expected);
  });

  it("keeps the backlog of each package of a monorepo", () => {
    writeFile("packages/api/.ai/backlog/tasks.md", "# Tasks\n");
    writeFile("packages/api/.ai/instructions/old.md", "# old\n");
    callCli(["clear", "--yes"]);

    const expected = {
      "packages/api/.ai/backlog/tasks.md": true,
      "packages/api/.ai/instructions": false,
    };

    const actual = readPresence(Object.keys(expected));

    assert.deepEqual(actual, expected);
  });

  it("leaves a router the developer wrote", () => {
    writeFile(ROUTER_FILE, "# Ours\n");
    callCli(["clear", "--yes"]);

    const expected = { [ROUTER_FILE]: true };
    const actual = readPresence([ROUTER_FILE]);

    assert.deepEqual(actual, expected);
  });
});
