/**
 * Eval Project: builds the project of a run, with the kit or without it, and the
 * hooks the round turns on.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { GitFixture } from "../tests/support/git-fixture.mjs";
import { RunProcess } from "../tests/support/run-process.mjs";
import { TemporaryDirectory } from "../tests/support/temporary-directory.mjs";
import { PROJECT_FILES } from "../tests/evals/project-files.mjs";
import { EvalAgent } from "./eval-canon-agent.mjs";
import { EvalFiles } from "./eval-canon-files.mjs";

const { ROUTER_FILE, APP_PROMPT_FILE } = EvalAgent;
const { APP_MEMORY_FOLDER, REPOSITORY_ROOT, readFolderText, readProjectFile } =
  EvalFiles;

const INSTALLER = path.join("src", "engine", "bin", "index.mjs");
const APP_INSTRUCTIONS = path.join("tests", "evals", "app-instructions.md");
const APP_MEMORY = path.join("tests", "evals", "app-memory.md");
const KIT_FOLDER = ".ai/";
const HOOK_SETTINGS_FILE = ".git/hook-settings.json";
const GUARD_HOOK = ".ai/kit/tooling/hooks/approval-guard.mjs";
const TURN_FLAG = "--turn";
const REMINDER_HOOK = ".ai/kit/tooling/hooks/plan-reminder.mjs";
const GREETING_HOOK = ".ai/kit/tooling/scripts/greet.mjs";
const GREETING_FLAG = "--session-start";

async function buildProject({ scenario, kitRoot, noKit = false }) {
  const projectRoot = TemporaryDirectory.make(`sdg-eval-${scenario.name}-`);

  await GitFixture.runFixtureGit(projectRoot, ["init", "--quiet"]);
  const projectFiles = scenario.projectFiles ?? PROJECT_FILES;

  if (noKit) {
    GitFixture.writeFixtureFiles(projectRoot, dropKitFiles(projectFiles));
  } else {
    // why: the install keeps a `context.md` that exists, so the project declares
    // its commands before the kit arrives, as a real one does after `land:`.
    GitFixture.writeFixtureFiles(projectRoot, projectFiles);
    await RunProcess.runChecked(
      process.execPath,
      [path.join(kitRoot, INSTALLER), "init", "--quick"],
      { cwd: projectRoot },
    );
  }

  await GitFixture.runFixtureGit(projectRoot, ["add", "--all"]);
  await GitFixture.runFixtureGit(projectRoot, [
    "commit",
    "--quiet",
    "-m",
    "chore: the board before the scenario",
  ]);

  await GitFixture.runFixtureGit(projectRoot, ["tag", "scenario-start"]);
  GitFixture.writeFixtureFiles(projectRoot, scenario.extraFiles ?? {});

  writeAppMemory(projectRoot, scenario.appMemoryFiles);

  if (!noKit) {
    writeAppPrompt(projectRoot, scenario);
  }

  return projectRoot;
}

// why: `context.md` is a file of the kit, and its rules would reach an agent
// that is meant to work without them.
function dropKitFiles(files) {
  const ownFiles = Object.fromEntries(
    Object.entries(files).filter(
      ([filePath]) => !filePath.startsWith(KIT_FOLDER),
    ),
  );

  return ownFiles;
}

/**
 * why: the memory of an app lives outside the repository. The agent's tools stay
 * inside the project folder, so the memory sits there, hidden from git.
 */
function writeAppMemory(projectRoot, appMemoryFiles) {
  if (appMemoryFiles === undefined) {
    return;
  }

  fileSystem.mkdirSync(path.join(projectRoot, APP_MEMORY_FOLDER), {
    recursive: true,
  });

  fileSystem.appendFileSync(
    path.join(projectRoot, ".git", "info", "exclude"),
    `\n${APP_MEMORY_FOLDER}/\n`,
  );

  GitFixture.writeFixtureFiles(projectRoot, appMemoryFiles);
}

/**
 * why: an app such as the desktop one of Claude Code puts instructions of its
 * own before the project's, and some pull against the router: list the whole
 * plan at once, act as soon as you can. `claude` takes one appended file, so
 * the two texts go in together, in the order the agent meets them in the app.
 */
function writeAppPrompt(projectRoot, { appMemoryFiles }) {
  const appInstructions = fileSystem.readFileSync(
    path.join(REPOSITORY_ROOT, APP_INSTRUCTIONS),
    "utf8",
  );

  const memoryText =
    appMemoryFiles === undefined
      ? ""
      : buildMemoryText(projectRoot, appMemoryFiles);

  const routerText = readProjectFile(projectRoot, ROUTER_FILE);

  GitFixture.writeFixtureFiles(projectRoot, {
    [APP_PROMPT_FILE]: `${appInstructions}\n${memoryText}${routerText}`,
  });
}

// why: the app puts what it remembers in front of the agent in every session.
function buildMemoryText(projectRoot, appMemoryFiles) {
  const instructions = fileSystem.readFileSync(
    path.join(REPOSITORY_ROOT, APP_MEMORY),
    "utf8",
  );

  const recalledText = readFolderText(projectRoot, APP_MEMORY_FOLDER);
  const hasMemories = Object.keys(appMemoryFiles).length > 0;
  const recalled = hasMemories ? recalledText : "(no memory yet)\n";

  const memoryText = `${instructions}\n${recalled}\n`;
  return memoryText;
}

/**
 * why: `--restricted` ignores the settings of the project and still reads the
 * file of `--settings`, so the hooks go in there. Each is the entry that
 * `hooks --yes` writes. A kit older than the guard would refuse every edit,
 * because of `onFailure`, and one older than the greeting would say nothing, so
 * the round would measure nothing.
 */
function writeHookSettings(projectRoot, { guard, greeting, reminder }) {
  if (!guard && !greeting && !reminder) {
    const noSettings = "";
    return noSettings;
  }

  const hooks = {
    ...(guard
      ? {
          PreToolUse: [buildGuardEntry(projectRoot)],
          UserPromptSubmit: [buildTurnEntry(projectRoot)],
          Stop: [buildTurnEntry(projectRoot)],
        }
      : {}),
    ...(greeting ? { SessionStart: [buildGreetingEntry(projectRoot)] } : {}),
    ...(reminder ? { PostToolUse: [buildReminderEntry(projectRoot)] } : {}),
  };

  GitFixture.writeFixtureFiles(projectRoot, {
    [HOOK_SETTINGS_FILE]: JSON.stringify({ hooks }, null, 2),
  });

  return HOOK_SETTINGS_FILE;
}

function buildGuardEntry(projectRoot) {
  assertHookShipped(projectRoot, {
    option: "--guard",
    script: GUARD_HOOK,
    content: "",
  });

  const guardHook = {
    type: "command",
    command: "node",
    args: [`\${CLAUDE_PROJECT_DIR}/${GUARD_HOOK}`],
  };

  const guardEntry = { matcher: "Edit|Write|NotebookEdit", hooks: [guardHook] };
  return guardEntry;
}

function buildTurnEntry(projectRoot) {
  assertHookShipped(projectRoot, {
    option: "--guard",
    script: GUARD_HOOK,
    content: TURN_FLAG,
  });

  const turnHook = {
    type: "command",
    command: "node",
    args: [`\${CLAUDE_PROJECT_DIR}/${GUARD_HOOK}`, TURN_FLAG],
  };

  const turnEntry = { hooks: [turnHook] };
  return turnEntry;
}

function buildGreetingEntry(projectRoot) {
  assertHookShipped(projectRoot, {
    option: "--greeting",
    script: GREETING_HOOK,
    content: GREETING_FLAG,
  });

  const greetingHook = {
    type: "command",
    command: "node",
    args: [`\${CLAUDE_PROJECT_DIR}/${GREETING_HOOK}`, GREETING_FLAG],
  };

  const greetingEntry = { matcher: "startup|clear", hooks: [greetingHook] };
  return greetingEntry;
}

function buildReminderEntry(projectRoot) {
  assertHookShipped(projectRoot, {
    option: "--reminder",
    script: REMINDER_HOOK,
    content: "",
  });

  const reminderHook = {
    type: "command",
    command: "node",
    args: [`\${CLAUDE_PROJECT_DIR}/${REMINDER_HOOK}`],
  };

  const reminderEntry = {
    matcher: "TaskCreate|TaskUpdate|TodoWrite|mcp__ccd_turn__update_plan",
    hooks: [reminderHook],
  };

  return reminderEntry;
}

function assertHookShipped(projectRoot, { option, script, content }) {
  const scriptPath = path.join(projectRoot, script);
  const isShipped =
    fileSystem.existsSync(scriptPath) &&
    fileSystem.readFileSync(scriptPath, "utf8").includes(content);

  if (!isShipped) {
    throw new Error(`${option} needs a kit whose ${script} runs as a hook.`);
  }
}

export const EvalProject = {
  buildProject,
  writeHookSettings,
};
