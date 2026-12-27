import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { GitFixture } from "../../../../tests/support/git-fixture.mjs";
import { RunProcess } from "../../../../tests/support/run-process.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const { FIXTURE_GIT_ENVIRONMENT, makeTemplate, copyTemplate, runFixtureGit } =
  GitFixture;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI_ENTRY = path.join(HERE, "..", "index.mjs");
const GIT_GUARD_RECIPE = path.join(
  HERE,
  "../../../assets/tooling/recipes/git-guard.md",
);
const JSON_BLOCK = /```json\r?\n([\s\S]*?)```/g;
const SETTINGS_FILE = ".claude/settings.json";
const PREPARE_COMMAND = "git config core.hooksPath .githooks || exit 0";
// why: assembled here, so the scan of this repository's own commits does not read it as a credential.
const FAKE_CREDENTIAL = ["AKIA", "IOSFODNN7", "QWERTYU"].join("");

let kitProject;

before(async () => {
  kitProject = await makeTemplate();
  await runCli(kitProject, ["init", "--quick"]);
});

async function runCli(projectDirectory, cliArguments) {
  const outcome = await RunProcess.runProcess(
    process.execPath,
    [CLI_ENTRY, ...cliArguments],
    { cwd: projectDirectory, env: FIXTURE_GIT_ENVIRONMENT },
  );

  return outcome;
}

async function wire(projectDirectory) {
  const outcome = await runCli(projectDirectory, ["hooks", "--yes"]);
  return outcome;
}

function makeProject(files = {}) {
  const projectDirectory = copyTemplate(kitProject);
  GitFixture.writeFixtureFiles(projectDirectory, files);
  return projectDirectory;
}

function readText(projectDirectory, relativePath) {
  const text = fileSystem.readFileSync(
    path.join(projectDirectory, relativePath),
    "utf8",
  );

  return text;
}

function findEntry(entries, scriptName) {
  const entry = entries.find(({ hooks }) =>
    hooks[0].args?.[0].endsWith(`/${scriptName}.mjs`),
  );

  return entry;
}

function isPresent(projectDirectory, relativePath) {
  const exists = fileSystem.existsSync(
    path.join(projectDirectory, relativePath),
  );

  return exists;
}

function listMissing(output, mentions) {
  const missingMentions = mentions.filter(
    (mention) => !output.includes(mention),
  );

  return missingMentions;
}

async function readHooksPath(projectDirectory) {
  const outcome = await RunProcess.runProcess(
    "git",
    ["config", "--get", "core.hooksPath"],
    { cwd: projectDirectory, env: FIXTURE_GIT_ENVIRONMENT },
  );

  const hooksPath = outcome.stdout.trim();
  return hooksPath;
}

async function commit(projectDirectory, subject) {
  const outcome = await RunProcess.runProcess(
    "git",
    ["commit", "--quiet", "--allow-empty", "-m", subject],
    { cwd: projectDirectory, env: FIXTURE_GIT_ENVIRONMENT },
  );

  return outcome;
}

describe("hooks, what it writes", { concurrency: true }, () => {
  it("prints the plan and writes nothing without --yes", async () => {
    const projectDirectory = makeProject({ "package.json": "{}\n" });
    const settingsText = readText(projectDirectory, SETTINGS_FILE);

    const outcome = await runCli(projectDirectory, ["hooks"]);

    const expectedState = {
      status: 0,
      hooksPath: "",
      settingsText,
      hasHooks: false,
      packageText: "{}\n",
    };

    const actualState = {
      status: outcome.status,
      hooksPath: await readHooksPath(projectDirectory),
      settingsText: readText(projectDirectory, SETTINGS_FILE),
      hasHooks: isPresent(projectDirectory, ".githooks"),
      packageText: readText(projectDirectory, "package.json"),
    };

    const expectedMentions = [
      SETTINGS_FILE,
      ".githooks/pre-commit",
      ".githooks/commit-msg",
      "git config core.hooksPath .githooks",
      "Nothing was written.",
    ];

    const actualMentions = expectedMentions.filter((mention) =>
      outcome.stdout.includes(mention),
    );

    assert.deepEqual(actualState, expectedState);
    assert.deepEqual(actualMentions, expectedMentions);
  });

  it("names in the help each thing it wires", async () => {
    const outcome = await runCli(kitProject, ["--help"]);

    const helpLine = outcome.stdout
      .split("\n")
      .find((line) => line.trim().startsWith("hooks "));

    const expectedMissing = [];
    const actualMissing = listMissing(helpLine, [
      "guards",
      "greeting",
      "guide-first",
      "plan reminder",
      "commit hooks",
    ]);

    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("makes git refuse a credential and an untyped subject, and accept a good commit", async () => {
    const projectDirectory = makeProject();
    const leakPath = path.join(projectDirectory, "leak.txt");

    await wire(projectDirectory);

    fileSystem.writeFileSync(leakPath, `key = ${FAKE_CREDENTIAL}\n`);
    await runFixtureGit(projectDirectory, ["add", "leak.txt"]);
    const leakCommit = await commit(projectDirectory, "feat: a leak");

    fileSystem.writeFileSync(leakPath, "nothing secret\n");
    await runFixtureGit(projectDirectory, ["add", "leak.txt"]);
    const untypedCommit = await commit(projectDirectory, "some work");
    const goodCommit = await commit(projectDirectory, "feat: some work");

    const expectedStatuses = { leak: 1, untyped: 1, good: 0 };
    const actualStatuses = {
      leak: leakCommit.status,
      untyped: untypedCommit.status,
      good: goodCommit.status,
    };

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("registers a git-guard that refuses a push, from a subfolder too", async () => {
    const projectDirectory = makeProject();

    await wire(projectDirectory);

    const settings = JSON.parse(readText(projectDirectory, SETTINGS_FILE));
    const { matcher, hooks } = findEntry(
      settings.hooks.PreToolUse,
      "git-guard",
    );

    const [guardHook] = hooks;
    const guardArguments = guardHook.args.map((argument) =>
      argument.replace("${CLAUDE_PROJECT_DIR}", projectDirectory),
    );

    const guardRun = spawnSync(guardHook.command, guardArguments, {
      cwd: path.join(projectDirectory, ".ai"),
      encoding: "utf8",
      input: JSON.stringify({
        tool_name: "Bash",
        tool_input: { command: "git push" },
        cwd: projectDirectory,
      }),
    });

    const expectedMatcher = "Bash|PowerShell";
    const expectedStatus = 2;
    const expectedOnFailure = "block";
    const actualMatcher = matcher;
    const actualStatus = guardRun.status;
    const actualOnFailure = guardHook.onFailure;

    assert.equal(actualMatcher, expectedMatcher);
    assert.equal(actualStatus, expectedStatus);
    assert.equal(actualOnFailure, expectedOnFailure);
  });

  it("finds an approval-guard, on since init, that refuses an edit with no approved cycle, from a subfolder too", async () => {
    const projectDirectory = makeProject();

    const settings = JSON.parse(readText(projectDirectory, SETTINGS_FILE));
    const [{ matcher, hooks }] = settings.hooks.PreToolUse;
    const [guardHook] = hooks;
    const guardArguments = guardHook.args.map((argument) =>
      argument.replace("${CLAUDE_PROJECT_DIR}", projectDirectory),
    );

    const guardRun = spawnSync(guardHook.command, guardArguments, {
      cwd: path.join(projectDirectory, ".ai"),
      encoding: "utf8",
      input: JSON.stringify({
        tool_name: "Edit",
        tool_input: { file_path: "src/form.mjs" },
        cwd: projectDirectory,
      }),
    });

    const expected = {
      matcher: "Edit|Write|NotebookEdit",
      status: 2,
      onFailure: undefined,
    };

    const actual = {
      matcher,
      status: guardRun.status,
      onFailure: guardHook.onFailure,
    };

    assert.deepEqual(actual, expected);
  });

  it("registers a reminder that answers a list posted before the approval, and never blocks", async () => {
    const projectDirectory = makeProject();

    await wire(projectDirectory);

    const settings = JSON.parse(readText(projectDirectory, SETTINGS_FILE));
    const { matcher, hooks } = findEntry(
      settings.hooks.PostToolUse,
      "plan-reminder",
    );

    const [reminderHook] = hooks;
    const reminderArguments = reminderHook.args.map((argument) =>
      argument.replace("${CLAUDE_PROJECT_DIR}", projectDirectory),
    );

    const reminderRun = spawnSync(reminderHook.command, reminderArguments, {
      cwd: path.join(projectDirectory, ".ai"),
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: projectDirectory },
      input: JSON.stringify({
        session_id: path.basename(projectDirectory),
        hook_event_name: "PostToolUse",
        tool_name: "TaskCreate",
        cwd: projectDirectory,
      }),
    });

    const expected = {
      matcher: "TaskCreate|TaskUpdate|TodoWrite|mcp__ccd_turn__update_plan",
      status: 0,
      isReminded: true,
      onFailure: undefined,
    };

    const actual = {
      matcher,
      status: reminderRun.status,
      isReminded: reminderRun.stdout.includes(
        "ends at the developer's approval",
      ),
      onFailure: reminderHook.onFailure,
    };

    assert.deepEqual(actual, expected);
  });

  it("registers a watch on the browser calls that may act, which answers one and never blocks", async () => {
    const projectDirectory = makeProject();

    await wire(projectDirectory);

    const settings = JSON.parse(readText(projectDirectory, SETTINGS_FILE));
    const { matcher, hooks } = findEntry(
      settings.hooks.PostToolUse,
      "browser-watch",
    );

    const [watchHook] = hooks;
    const watchArguments = watchHook.args.map((argument) =>
      argument.replace("${CLAUDE_PROJECT_DIR}", projectDirectory),
    );

    const watchRun = spawnSync(watchHook.command, watchArguments, {
      cwd: path.join(projectDirectory, ".ai"),
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: projectDirectory },
      input: JSON.stringify({
        session_id: path.basename(projectDirectory),
        hook_event_name: "PostToolUse",
        tool_name: "mcp__Claude_Browser__form_input",
        cwd: projectDirectory,
      }),
    });

    const toolNames = [
      "mcp__Claude_Browser__computer",
      "mcp__claude-in-chrome__browser_batch",
      "mcp__remote-devices__Claude_Browser__form_input",
      "mcp__Claude_Browser__navigate",
      "mcp__claude-in-chrome__read_page",
      "mcp__other__computer",
      "Bash",
    ];

    const expected = {
      matched: [true, true, true, false, false, false, false],
      status: 0,
      isWarned: true,
      onFailure: undefined,
    };

    const actual = {
      matched: toolNames.map((toolName) => new RegExp(matcher).test(toolName)),
      status: watchRun.status,
      isWarned: watchRun.stdout.includes("acts in a browser"),
      onFailure: watchHook.onFailure,
    };

    assert.deepEqual(actual, expected);
  });

  it("finds a shell-watch, on since init, that warns of a file a failed command wrote", async () => {
    const projectDirectory = makeProject({ "src/form.mjs": "one\n" });
    const settings = JSON.parse(readText(projectDirectory, SETTINGS_FILE));

    const [beforeText, afterText] = ["PreToolUse", "PostToolUseFailure"].map(
      (eventName) => {
        const { hooks } = findEntry(settings.hooks[eventName], "shell-watch");
        const [{ command, args }] = hooks;
        const { stdout } = spawnSync(
          command,
          args.map((argument) =>
            argument.replace("${CLAUDE_PROJECT_DIR}", projectDirectory),
          ),
          {
            cwd: projectDirectory,
            encoding: "utf8",
            env: { ...process.env, CLAUDE_PROJECT_DIR: projectDirectory },
            input: JSON.stringify({
              session_id: path.basename(projectDirectory),
              tool_use_id: "toolu_1",
              hook_event_name: eventName,
              cwd: projectDirectory,
            }),
          },
        );

        fileSystem.writeFileSync(
          path.join(projectDirectory, "src", "form.mjs"),
          "one\ntwo\n",
        );

        return stdout;
      },
    );

    const expected = { beforeText: "", isWarned: true };
    const actual = {
      beforeText,
      isWarned: afterText.includes("src/form.mjs changed while"),
    };

    assert.deepEqual(actual, expected);
  });

  it("registers a greeting for a new conversation alone, whose line the agent reads again", async () => {
    const projectDirectory = makeProject({
      ".ai/backlog/context.md": "# app\n\n## Partner\n\nagent: Cadija\n",
      ".ai/backlog/session.md": "# Session\n\n## Developer\n\nname: Ana\n",
    });

    await wire(projectDirectory);

    const settings = JSON.parse(readText(projectDirectory, SETTINGS_FILE));
    const [{ matcher, hooks }] = settings.hooks.SessionStart;
    const [greetingHook] = hooks;
    const [scriptPath, ...flags] = greetingHook.args.map((argument) =>
      argument.replace("${CLAUDE_PROJECT_DIR}", projectDirectory),
    );

    const [hookRun, agentRun] = [[scriptPath, ...flags], [scriptPath]].map(
      (scriptArguments) =>
        spawnSync(greetingHook.command, scriptArguments, {
          cwd: projectDirectory,
          encoding: "utf8",
          input: JSON.stringify({ source: "startup" }),
        }),
    );

    const expected = {
      matcher: "startup|clear",
      onFailure: undefined,
      status: 0,
      hasGreeting: true,
      agentText: hookRun.stdout,
    };

    const actual = {
      matcher,
      onFailure: greetingHook.onFailure,
      status: hookRun.status,
      hasGreeting: hookRun.stdout.includes("Oi, Ana! "),
      agentText: agentRun.stdout,
    };

    assert.deepEqual(actual, expected);
  });

  it("registers a pointer to the guide each time a conversation opens, and never blocks", async () => {
    const projectDirectory = makeProject();

    await wire(projectDirectory);

    const settings = JSON.parse(readText(projectDirectory, SETTINGS_FILE));
    const { matcher, hooks } = findEntry(
      settings.hooks.SessionStart,
      "guide-first",
    );

    const [pointerHook] = hooks;
    const pointerArguments = pointerHook.args.map((argument) =>
      argument.replace("${CLAUDE_PROJECT_DIR}", projectDirectory),
    );

    const pointerRun = spawnSync(pointerHook.command, pointerArguments, {
      cwd: path.join(projectDirectory, ".ai"),
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: projectDirectory },
      input: JSON.stringify({ source: "compact" }),
    });

    const expected = {
      matcher: "startup|resume|clear|compact|fork",
      onFailure: undefined,
      status: 0,
      isPointing: true,
    };

    const actual = {
      matcher,
      onFailure: pointerHook.onFailure,
      status: pointerRun.status,
      isPointing: pointerRun.stdout.includes("Read AGENTS.md"),
    };

    assert.deepEqual(actual, expected);
  });

  it("adds prepare to package.json, keeps its other scripts, and changes nothing on a second run", async () => {
    const projectDirectory = makeProject({
      "package.json":
        '{\n  "scripts": {\n    "build": "node build.mjs"\n  }\n}\n',
    });

    await wire(projectDirectory);

    const writtenFiles = [
      SETTINGS_FILE,
      "package.json",
      ".githooks/pre-commit",
      ".githooks/commit-msg",
    ];

    const expectedTexts = writtenFiles.map((file) =>
      readText(projectDirectory, file),
    );

    const secondRun = await wire(projectDirectory);

    const expectedScripts = {
      build: "node build.mjs",
      prepare: PREPARE_COMMAND,
    };

    const actualScripts = JSON.parse(
      readText(projectDirectory, "package.json"),
    ).scripts;

    const actualTexts = writtenFiles.map((file) =>
      readText(projectDirectory, file),
    );

    const actualSaysNothingToAdd = secondRun.stdout.includes("Nothing to add.");

    assert.deepEqual(actualScripts, expectedScripts);
    assert.deepEqual(actualTexts, expectedTexts);
    assert.ok(actualSaysNothingToAdd);
  });

  it("writes into .husky/ where husky is there, and leaves git's setting and package.json alone", async () => {
    const packageText = '{\n  "scripts": {\n    "prepare": "husky"\n  }\n}\n';
    const projectDirectory = makeProject({
      "package.json": packageText,
      ".husky/_/h": "",
    });

    await runFixtureGit(projectDirectory, [
      "config",
      "core.hooksPath",
      ".husky/_",
    ]);

    await wire(projectDirectory);

    const expectedState = {
      hooksPath: ".husky/_",
      hasHooks: [true, true],
      hasNewFolder: false,
      packageText,
    };

    const actualState = {
      hooksPath: await readHooksPath(projectDirectory),
      hasHooks: [".husky/pre-commit", ".husky/commit-msg"].map((file) =>
        isPresent(projectDirectory, file),
      ),
      hasNewFolder: isPresent(projectDirectory, ".githooks"),
      packageText: readText(projectDirectory, "package.json"),
    };

    assert.deepEqual(actualState, expectedState);
  });
});

describe("the guardrails, on since the install", { concurrency: true }, () => {
  it("wires each hook that keeps the cycle, says so once, and leaves git-guard out", async () => {
    const projectDirectory = await makeTemplate();
    const firstRun = await runCli(projectDirectory, ["init"]);
    const firstText = readText(projectDirectory, SETTINGS_FILE);
    const secondRun = await runCli(projectDirectory, ["init"]);

    const { hooks } = JSON.parse(firstText);
    const scripts = Object.entries(hooks).map(([event, entries]) => [
      event,
      entries.map((entry) => path.basename(entry.hooks[0].args[0])),
    ]);

    const announcement = "Guardrails on in Claude Code";

    const expected = {
      scripts: {
        PreToolUse: ["approval-guard.mjs", "shell-watch.mjs"],
        UserPromptSubmit: ["approval-guard.mjs"],
        Stop: ["approval-guard.mjs"],
        SessionStart: ["greet.mjs", "guide-first.mjs"],
        PostToolUse: [
          "approval-guard.mjs",
          "shell-watch.mjs",
          "browser-watch.mjs",
          "plan-reminder.mjs",
        ],
        PostToolUseFailure: ["shell-watch.mjs"],
      },
      isAnnounced: [true, false],
      secondText: firstText,
    };

    const actual = {
      scripts: Object.fromEntries(scripts),
      isAnnounced: [firstRun, secondRun].map(({ stdout }) =>
        stdout.includes(announcement),
      ),
      secondText: readText(projectDirectory, SETTINGS_FILE),
    };

    assert.deepEqual(actual, expected);
  });

  it("holds a cycle approved in the same turn, and opens it after the next message", () => {
    const projectDirectory = makeProject();
    const { hooks } = JSON.parse(readText(projectDirectory, SETTINGS_FILE));
    const sessionId = path.basename(projectDirectory);

    const callHook = (event, payload) => {
      const [{ hooks: eventHooks }] = hooks[event];
      const [{ command, args }] = eventHooks;
      const { status } = spawnSync(
        command,
        args.map((argument) =>
          argument.replace("${CLAUDE_PROJECT_DIR}", projectDirectory),
        ),
        {
          cwd: projectDirectory,
          env: { ...process.env, CLAUDE_PROJECT_DIR: projectDirectory },
          input: JSON.stringify({
            session_id: sessionId,
            hook_event_name: event,
            cwd: projectDirectory,
            ...payload,
          }),
        },
      );

      return status;
    };

    const edit = { tool_input: { file_path: "src/form.mjs" } };

    callHook("UserPromptSubmit", { prompt: "change the button" });
    GitFixture.writeFixtureFiles(projectDirectory, {
      ".ai/backlog/session.md":
        "# Session\n\n## Active\n\n- [IN_PROGRESS] fast lane: the button. phase: MAKE\n",
    });

    const sameTurn = callHook("PreToolUse", edit);
    callHook("Stop", { last_assistant_message: "The plan is above." });
    callHook("UserPromptSubmit", { prompt: "ok" });
    const nextTurn = callHook("PreToolUse", edit);

    const expected = [2, 0];
    const actual = [sameTurn, nextTurn];

    assert.deepEqual(actual, expected);
  });

  // why: Claude Code refuses a call on exit 2, or on any failure of an entry
  // that has `onFailure`.
  it("holds no work where the kit is missing", () => {
    const projectDirectory = makeProject();
    const { hooks } = JSON.parse(readText(projectDirectory, SETTINGS_FILE));
    fileSystem.rmSync(path.join(projectDirectory, ".ai/kit"), {
      recursive: true,
    });

    const wiredHooks = Object.values(hooks).flatMap(([entry]) => entry.hooks);
    const expected = wiredHooks.map(() => false);
    const actual = wiredHooks.map(({ command, args, onFailure }) => {
      const { status } = spawnSync(
        command,
        args.map((argument) =>
          argument.replace("${CLAUDE_PROJECT_DIR}", projectDirectory),
        ),
        { cwd: projectDirectory, input: "{}" },
      );

      const isHeld = status === 2 || onFailure === "block";
      return isHeld;
    });

    assert.deepEqual(actual, expected);
  });

  it("installs beside a settings file it cannot read, which stays, and says what is missing", async () => {
    const commentedSettings = '{\n  // ours\n  "hooks": {}\n}\n';
    const projectDirectory = await makeTemplate();
    GitFixture.writeFixtureFiles(projectDirectory, {
      [SETTINGS_FILE]: commentedSettings,
    });

    const outcome = await runCli(projectDirectory, ["init"]);

    const expected = {
      status: 0,
      settingsText: commentedSettings,
      hasKit: true,
      isToldSo: true,
    };

    const actual = {
      status: outcome.status,
      settingsText: readText(projectDirectory, SETTINGS_FILE),
      hasKit: isPresent(projectDirectory, ".ai/kit"),
      isToldSo: outcome.stdout.includes("Guardrails not all on"),
    };

    assert.deepEqual(actual, expected);
  });
});

describe("the Stop recipe of git-guard", () => {
  it("refuses the end of a turn on a red suite only", async () => {
    const recipe = readStopRecipe();
    const redProject = makeProject({
      "package.json": '{"scripts":{"test":"exit 1"}}',
    });

    const greenProject = makeProject({
      "package.json": '{"scripts":{"test":"exit 0"}}',
    });

    const expectedStatuses = { red: 2, green: 0 };
    const actualStatuses = {
      red: spawnSync(recipe, { cwd: redProject, shell: true }).status,
      green: spawnSync(recipe, { cwd: greenProject, shell: true }).status,
    };

    assert.deepEqual(actualStatuses, expectedStatuses);
  });
});

function readStopRecipe() {
  const recipeText = fileSystem.readFileSync(GIT_GUARD_RECIPE, "utf8");
  const stopBlock = [...recipeText.matchAll(JSON_BLOCK)]
    .map(([, blockText]) => blockText)
    .find((blockText) => blockText.includes('"Stop"'));

  const [{ hooks }] = JSON.parse(stopBlock).hooks.Stop;
  const [{ command }] = hooks;
  return command;
}

describe("hooks, what it leaves alone", { concurrency: true }, () => {
  it("keeps the project's settings and adds one entry per hook beside its own hooks", async () => {
    const ownEntry = {
      matcher: "Write",
      hooks: [{ type: "command", command: "node lint.mjs" }],
    };

    const ownGreeting = {
      hooks: [{ type: "command", command: "node scripts/greet.mjs" }],
    };

    const ownSettings = {
      permissions: { deny: ["Bash(sudo:*)"] },
      hooks: {
        PreToolUse: [ownEntry],
        SessionStart: [ownGreeting],
        Stop: [],
      },
    };

    const projectDirectory = makeProject({
      [SETTINGS_FILE]: JSON.stringify(ownSettings),
    });

    await wire(projectDirectory);

    const settings = JSON.parse(readText(projectDirectory, SETTINGS_FILE));
    const [firstEntry, ...addedEntries] = settings.hooks.PreToolUse;

    const [firstOpening, ...addedOpenings] = settings.hooks.SessionStart;

    const {
      PostToolUse: addedAfterTools,
      PostToolUseFailure: addedAfterFailures,
      UserPromptSubmit: addedTurnStarts,
      Stop: addedTurnEnds,
      ...otherHooks
    } = settings.hooks;

    const expectedAddedCounts = {
      guards: 3,
      turns: [1, 1],
      openings: 2,
      afterTools: 4,
      afterFailures: 1,
    };

    const actualAddedCounts = {
      guards: addedEntries.length,
      turns: [addedTurnStarts.length, addedTurnEnds.length],
      openings: addedOpenings.length,
      afterTools: addedAfterTools.length,
      afterFailures: addedAfterFailures.length,
    };

    const expectedRest = ownSettings;

    const actualRest = {
      ...settings,
      hooks: {
        ...otherHooks,
        PreToolUse: [firstEntry],
        SessionStart: [firstOpening],
        Stop: [],
      },
    };

    assert.deepEqual(actualAddedCounts, expectedAddedCounts);
    assert.deepEqual(actualRest, expectedRest);
  });

  it("does not touch a settings file it cannot parse, and prints the entry", async () => {
    const commentedSettings = '{\n  // ours\n  "hooks": {}\n}\n';
    const projectDirectory = makeProject({
      [SETTINGS_FILE]: commentedSettings,
    });

    const outcome = await wire(projectDirectory);

    const actualSettings = readText(projectDirectory, SETTINGS_FILE);
    const output = outcome.stdout;
    const expectedMissing = [];
    const actualMissing = [
      ...listMissing(output, [
        "git-guard not wired",
        '"matcher": "Bash|PowerShell"',
        "approval-guard not wired",
        '"matcher": "Edit|Write|NotebookEdit"',
        "greeting not wired",
        "guide-first not wired",
        "under hooks.SessionStart",
        "plan-reminder not wired",
        "under hooks.PostToolUse",
      ]),
    ];

    assert.equal(actualSettings, commentedSettings);
    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("leaves an event whose entries are not a list, and wires the other one", async () => {
    const ownHooks = { PreToolUse: {} };
    const projectDirectory = makeProject({
      [SETTINGS_FILE]: JSON.stringify({ hooks: ownHooks }),
    });

    await wire(projectDirectory);

    const { hooks } = JSON.parse(readText(projectDirectory, SETTINGS_FILE));

    const expected = { ...ownHooks, openingCount: 2 };
    const actual = {
      PreToolUse: hooks.PreToolUse,
      openingCount: hooks.SessionStart.length,
    };

    assert.deepEqual(actual, expected);
  });

  it("sees a git-guard registered in the personal settings, and adds only the others", async () => {
    const localSettings = {
      hooks: {
        PreToolUse: [
          {
            matcher: "Bash",
            hooks: [
              {
                type: "command",
                command: "node .ai/kit/tooling/hooks/git-guard.mjs",
              },
            ],
          },
        ],
      },
    };

    const projectDirectory = makeProject({
      ".claude/settings.local.json": JSON.stringify(localSettings),
    });

    await wire(projectDirectory);

    const settings = JSON.parse(readText(projectDirectory, SETTINGS_FILE));

    const expectedScripts = ["approval-guard.mjs", "shell-watch.mjs"];
    const actualScripts = settings.hooks.PreToolUse.map(({ hooks }) =>
      path.basename(hooks[0].args[0]),
    );

    assert.deepEqual(actualScripts, expectedScripts);
  });

  it("keeps the project's own hook and prepare script, and prints the lines to add", async () => {
    const ownHook = "#!/usr/bin/env sh\nlint-staged\n";
    const projectDirectory = makeProject({
      ".husky/pre-commit": ownHook,
      ".husky/commit-msg": ownHook,
    });

    const outcome = await wire(projectDirectory);

    const ownPrepare = '{"scripts":{"prepare":"node setup.mjs"}}\n';
    const preparedProject = makeProject({ "package.json": ownPrepare });
    const preparedOutcome = await wire(preparedProject);

    const actualHook = readText(projectDirectory, ".husky/pre-commit");
    const actualPackage = readText(preparedProject, "package.json");
    const hookOutput = outcome.stdout;
    const prepareOutput = preparedOutcome.stdout;
    const expectedMissing = [];
    const actualMissing = [
      ...listMissing(hookOutput, [
        "          [ ! -f .ai/kit/tooling/husky/pre-commit ] || sh .ai/kit/tooling/husky/pre-commit || exit 1",
        '          [ ! -f .ai/kit/tooling/husky/commit-msg ] || sh .ai/kit/tooling/husky/commit-msg "$1" || exit 1',
      ]),
      ...listMissing(prepareOutput, ['has its own "prepare" script']),
    ];

    assert.equal(actualHook, ownHook);
    assert.equal(actualPackage, ownPrepare);

    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("reads a copied hook as wired, and a commented call as not", async () => {
    const copiedHook =
      "#!/usr/bin/env sh\nnode .ai/kit/tooling/scripts/check-secrets.mjs || exit 1\n";

    const commentedHook =
      "#!/usr/bin/env sh\n# sh .ai/kit/tooling/husky/commit-msg\n";

    const projectDirectory = makeProject({
      ".husky/pre-commit": copiedHook,
      ".husky/commit-msg": commentedHook,
    });

    const outcome = await wire(projectDirectory);

    const output = outcome.stdout;

    const expectedMissing = [];
    const actualMissing = [
      ...listMissing(output, [
        ".husky/pre-commit already runs",
        ".husky/commit-msg is yours",
      ]),
    ];

    assert.deepEqual(actualMissing, expectedMissing);
  });
});

describe("hooks, when it does not wire", { concurrency: true }, () => {
  it("prints the command for the folder it was given", async () => {
    const project = makeProject();
    const parentFolder = path.dirname(project);
    const { stdout } = await runCli(parentFolder, ["hooks", project]);

    const expectedCommand = `npx spec-driven-guide hooks "${project}" --yes`;
    const actualCommand = stdout.match(/npx spec-driven-guide hooks.*/)?.[0];

    assert.equal(actualCommand, expectedCommand);
  });

  it("refuses outside a git repository, and without the kit", async () => {
    const plainProject = TemporaryDirectory.make("sdg-hooks-");
    fileSystem.cpSync(
      path.join(kitProject, ".ai"),
      path.join(plainProject, ".ai"),
      { recursive: true },
    );

    const bareRepository = await makeTemplate();

    const plainOutcome = await wire(plainProject);
    const bareOutcome = await wire(bareRepository);

    const expectedStatuses = [1, 1];
    const actualStatuses = [plainOutcome.status, bareOutcome.status];
    const plainOutput = plainOutcome.stdout;
    const bareOutput = bareOutcome.stdout;
    const expectedMissing = [];
    const actualMissing = [
      ...listMissing(plainOutput, ["not a git repository"]),
      ...listMissing(bareOutput, ["the kit is not installed"]),
    ];

    assert.deepEqual(actualStatuses, expectedStatuses);
    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("leaves git's setting alone while .git/hooks or an unread .githooks/ holds a hook", async () => {
    const runningProject = makeProject({
      ".git/hooks/pre-push": "#!/usr/bin/env sh\n",
    });

    const dormantProject = makeProject({
      ".githooks/pre-push": "#!/usr/bin/env sh\n",
    });

    const runningOutcome = await wire(runningProject);
    const dormantOutcome = await wire(dormantProject);

    const expectedHooksPaths = ["", ""];
    const actualHooksPaths = [
      await readHooksPath(runningProject),
      await readHooksPath(dormantProject),
    ];

    const runningOutput = runningOutcome.stdout;
    const dormantOutput = dormantOutcome.stdout;
    const expectedMissing = [];
    const actualMissing = [
      ...listMissing(runningOutput, ["already runs pre-push"]),
      ...listMissing(dormantOutput, ["git does not read it"]),
    ];

    assert.deepEqual(actualHooksPaths, expectedHooksPaths);
    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("writes no hook outside the project: a foreign hooks path, or a kit below the git root", async () => {
    const foreignFolder = TemporaryDirectory.make("sdg-hooks-foreign-");
    const foreignProject = makeProject();
    await runFixtureGit(foreignProject, [
      "config",
      "core.hooksPath",
      foreignFolder,
    ]);

    const parentRepository = await makeTemplate();
    const nestedProject = path.join(parentRepository, "app");
    fileSystem.cpSync(
      path.join(kitProject, ".ai"),
      path.join(nestedProject, ".ai"),
      { recursive: true },
    );

    const foreignOutcome = await wire(foreignProject);
    const nestedOutcome = await wire(nestedProject);

    const expectedForeignFiles = [];
    const actualForeignFiles = fileSystem.readdirSync(foreignFolder);
    const foreignOutput = foreignOutcome.stdout;
    const nestedOutput = nestedOutcome.stdout;
    const expectedMissing = [];
    const actualMissing = [
      ...listMissing(foreignOutput, ["does not version"]),
      ...listMissing(nestedOutput, ["in a folder below it"]),
    ];

    assert.deepEqual(actualForeignFiles, expectedForeignFiles);
    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("writes nothing through a link that leads outside the project", async () => {
    const outsideFolder = TemporaryDirectory.make("sdg-hooks-outside-");
    const projectDirectory = makeProject();
    fileSystem.rmSync(path.join(projectDirectory, ".claude"), {
      recursive: true,
    });

    // why: a junction needs no privilege on Windows, and elsewhere the type is ignored.
    for (const linkName of [".claude", ".husky"]) {
      fileSystem.symlinkSync(
        outsideFolder,
        path.join(projectDirectory, linkName),
        "junction",
      );
    }

    const outcome = await wire(projectDirectory);

    const expectedOutsideFiles = [];
    const actualOutsideFiles = fileSystem.readdirSync(outsideFolder);
    const output = outcome.stdout;
    const expectedMissing = [];
    const actualMissing = [
      ...listMissing(output, [
        "leads outside the project",
        "Commit hooks not wired",
      ]),
    ];

    assert.deepEqual(actualOutsideFiles, expectedOutsideFiles);
    assert.deepEqual(actualMissing, expectedMissing);
  });
});
