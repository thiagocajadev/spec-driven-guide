import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { GitFixture } from "../../../../tests/support/git-fixture.mjs";
import { RunProcess } from "../../../../tests/support/run-process.mjs";
import { AdapterCatalog } from "../../../assets/tooling/guardrails/adapters/adapter-catalog.mjs";

const { FIXTURE_GIT_ENVIRONMENT, makeTemplate, copyTemplate } = GitFixture;
const { ADAPTERS } = AdapterCatalog;

const CLI_ENTRY = fileURLToPath(new URL("../index.mjs", import.meta.url));
const GUARDRAILS_FILE = ".ai/backlog/guardrails.md";
const APP_FOLDERS = ADAPTERS.map(({ settingsFile }) =>
  path.dirname(settingsFile),
);

let kitProject;

before(async () => {
  kitProject = await makeTemplate();
  await runCli(kitProject, ["init"]);
});

/**
 * why: up to v14 the install wired guards into one app, and one of them refused
 * a push its developer had authorized. No install may write in the folder of an
 * app again.
 */
describe("an install", { concurrency: true }, () => {
  it("writes nothing in the folder of any app, whatever the command", async () => {
    const projectDirectory = copyTemplate(kitProject);

    for (const command of [["init"], ["restore"], ["update", "--yes"]]) {
      await runCli(projectDirectory, command);
    }

    const expectedFolders = [];
    const actualFolders = APP_FOLDERS.filter((folder) =>
      isPresent(projectDirectory, folder),
    );

    assert.deepEqual(actualFolders, expectedFolders);
  });

  it("writes the rules once, and keeps what the developer changed in them", async () => {
    const projectDirectory = copyTemplate(kitProject);
    const openedRules = readText(projectDirectory, GUARDRAILS_FILE).replace(
      "| `push`        | ask ",
      "| `push`        | free",
    );

    writeText(projectDirectory, GUARDRAILS_FILE, openedRules);

    for (const command of [["init"], ["restore"], ["update", "--yes"]]) {
      await runCli(projectDirectory, command);
    }

    const actualRules = readText(projectDirectory, GUARDRAILS_FILE);

    const expectedRow = /`push` +\| free/;

    assert.match(openedRules, expectedRow);
    assert.equal(actualRules, openedRules);
  });

  it("takes out the hooks an older release wired, and leaves the developer's own", async () => {
    const [{ settingsFile }] = ADAPTERS;
    const ownHook = { type: "command", command: "node scripts/mine.mjs" };
    const oldHook = {
      type: "command",
      command: "node",
      args: ["${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/approval-guard.mjs"],
      onFailure: "block",
    };

    const oldGreeting = {
      type: "command",
      command: "node .ai/kit/tooling/scripts/greet.mjs --session-start",
    };

    const projectDirectory = copyTemplate(kitProject);
    writeText(
      projectDirectory,
      settingsFile,
      JSON.stringify({
        model: "any",
        hooks: {
          PreToolUse: [{ matcher: "Edit", hooks: [oldHook, ownHook] }],
          SessionStart: [{ hooks: [oldGreeting] }],
        },
      }),
    );

    const preview = await runCli(projectDirectory, ["init", "--dry-run"]);
    const outcome = await runCli(projectDirectory, ["init"]);

    const expected = {
      status: 0,
      isPreviewWaited: false,
      isToldSo: true,
      isWaited: true,
      settings: {
        model: "any",
        hooks: { PreToolUse: [{ matcher: "Edit", hooks: [ownHook] }] },
      },
    };

    const actual = {
      status: outcome.status,
      isPreviewWaited: preview.stdout.includes("Waiting for the app"),
      isToldSo: outcome.stdout.includes(`left ${settingsFile}`),
      isWaited: outcome.stdout.includes("Waiting for the app"),
      settings: JSON.parse(readText(projectDirectory, settingsFile)),
    };

    assert.deepEqual(actual, expected);
  });

  const oldCall = "node .ai/kit/tooling/hooks/git-guard.mjs";
  const lockedSettings = {
    "is no JSON": `{ "hooks": ${oldCall}`,
    "runs a script of the developer in the same line": JSON.stringify({
      hooks: {
        PreToolUse: [
          { hooks: [{ type: "command", command: `${oldCall} & mine.cmd` }] },
        ],
      },
    }),
  };

  for (const [reason, settingsText] of Object.entries(lockedSettings)) {
    it(`touches nothing while a settings file calls an old hook and ${reason}`, async () => {
      const [{ settingsFile }] = ADAPTERS;
      const projectDirectory = copyTemplate(kitProject);
      writeText(projectDirectory, settingsFile, settingsText);
      writeText(projectDirectory, ".ai/kit/marker.md", "mine\n");

      const outcome = await runCli(projectDirectory, ["init"]);

      const expected = {
        status: 1,
        isNamed: true,
        isKitUntouched: true,
        settingsText,
      };

      const actual = {
        status: outcome.status,
        isNamed: outcome.stderr.includes(settingsFile),
        isKitUntouched: isPresent(projectDirectory, ".ai/kit/marker.md"),
        settingsText: readText(projectDirectory, settingsFile),
      };

      assert.deepEqual(actual, expected);
    });
  }
});

describe("hooks --for", { concurrency: true }, () => {
  for (const { name, settingsFile, event } of ADAPTERS) {
    it(`turns the one hook on, survives an update, and goes off again (${name})`, async () => {
      const ownSettings = {
        hooks: { [event]: [{ hooks: [{ type: "command", command: "mine" }] }] },
      };

      const projectDirectory = copyTemplate(kitProject);
      writeText(projectDirectory, settingsFile, JSON.stringify(ownSettings));

      const countEntries = () =>
        JSON.parse(readText(projectDirectory, settingsFile)).hooks[event]
          .length;

      const counts = [];

      for (const command of [
        ["hooks", "--for", name],
        ["hooks", "--for", name],
        ["init"],
        ["hooks", "--for", name, "--off"],
      ]) {
        await runCli(projectDirectory, command);
        counts.push(countEntries());
      }

      const expectedCounts = [2, 2, 2, 1];
      const actualSettings = JSON.parse(
        readText(projectDirectory, settingsFile),
      );

      assert.deepEqual(counts, expectedCounts);
      assert.deepEqual(actualSettings, ownSettings);
    });

    it(`leaves a settings file it cannot read as it is (${name})`, async () => {
      const brokenText = "{ // mine\n}";
      const projectDirectory = copyTemplate(kitProject);
      writeText(projectDirectory, settingsFile, brokenText);

      const outcome = await runCli(projectDirectory, ["hooks", "--for", name]);

      const expected = { status: 1, text: brokenText };
      const actual = {
        status: outcome.status,
        text: readText(projectDirectory, settingsFile),
      };

      assert.deepEqual(actual, expected);
    });
  }

  it("refuses --off with no app, and Codex below the top of the repository", async () => {
    const projectDirectory = copyTemplate(kitProject);
    fileSystem.rmSync(path.join(projectDirectory, ".git"), {
      recursive: true,
      force: true,
    });

    const offOutcome = await runCli(projectDirectory, [
      "hooks",
      "--off",
      "--yes",
    ]);

    const codexOutcome = await runCli(projectDirectory, [
      "hooks",
      "--for",
      "codex",
    ]);

    const expected = { statuses: [1, 1], areBothTold: true, hasEntry: false };
    const actual = {
      statuses: [offOutcome.status, codexOutcome.status],
      areBothTold:
        offOutcome.stderr.includes("--for") &&
        codexOutcome.stderr.includes("top of a git repository"),
      hasEntry: isPresent(projectDirectory, ".codex/hooks.json"),
    };

    assert.deepEqual(actual, expected);
  });

  it("refuses an app nobody tried it in, and names the ones it knows", async () => {
    const { status, stderr } = await runCli(kitProject, [
      "hooks",
      "--for",
      "some-app",
    ]);

    const expected = { status: 1, areNamed: true };
    const actual = {
      status,
      areNamed: ADAPTERS.every(({ name }) => stderr.includes(name)),
    };

    assert.deepEqual(actual, expected);
  });
});

async function runCli(projectDirectory, cliArguments) {
  const outcome = await RunProcess.runProcess(
    process.execPath,
    [CLI_ENTRY, ...cliArguments],
    { cwd: projectDirectory, env: FIXTURE_GIT_ENVIRONMENT },
  );

  return outcome;
}

function isPresent(projectDirectory, relativePath) {
  const exists = fileSystem.existsSync(
    path.join(projectDirectory, relativePath),
  );

  return exists;
}

function readText(projectDirectory, relativePath) {
  const text = fileSystem.readFileSync(
    path.join(projectDirectory, relativePath),
    "utf8",
  );

  return text;
}

function writeText(projectDirectory, relativePath, text) {
  const filePath = path.join(projectDirectory, relativePath);
  fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
  fileSystem.writeFileSync(filePath, text);
}
