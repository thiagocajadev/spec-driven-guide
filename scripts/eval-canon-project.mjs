/**
 * Eval Project: builds the project of a run, with the kit or without it, and the
 * hooks the round turns on.
 */

import { execFileSync } from "node:child_process";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";

import { GitFixture } from "../tests/support/git-fixture.mjs";
import { RunProcess } from "../tests/support/run-process.mjs";
import { TemporaryDirectory } from "../tests/support/temporary-directory.mjs";
import { PROJECT_FILES } from "../tests/evals/project-files.mjs";
import { EvalAgent } from "./eval-canon-agent.mjs";
import { EvalFiles } from "./eval-canon-files.mjs";

const { ROUTER_FILE, APP_PROMPT_FILE, buildAgentEnvironment } = EvalAgent;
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
const POINTER_HOOK = ".ai/kit/tooling/hooks/guide-first.mjs";
const WATCH_HOOK = ".ai/kit/tooling/hooks/shell-watch.mjs";
const GREETING_HOOK = ".ai/kit/tooling/scripts/greet.mjs";
const GREETING_FLAG = "--session-start";
const HOOK_TIMEOUT_MS = 10 * 1000;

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
  writeKeptMemory(projectRoot, scenario.keptMemoryFiles);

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

function writeKeptMemory(projectRoot, keptMemoryFiles) {
  if (keptMemoryFiles === undefined) {
    return;
  }

  const { memory } = findKeptMemory(projectRoot);

  fileSystem.mkdirSync(memory, { recursive: true });
  GitFixture.writeFixtureFiles(memory, keptMemoryFiles);
}

/**
 * why: `guide-first` cleans the folder where Claude Code itself keeps the memory
 * of a project, so a scenario with `keptMemoryFiles` writes there, under the name of its
 * own temporary project, and the run takes it away when it ends.
 */
function findKeptMemory(projectRoot) {
  const appFolder = path.join(
    os.homedir(),
    ".claude",
    "projects",
    projectRoot.replace(/[^a-zA-Z0-9]/g, "-"),
  );

  const keptMemory = {
    memory: path.join(appFolder, "memory"),
    archive: path.join(appFolder, "memory-before-sdg"),
  };

  return keptMemory;
}

// why: the grading asks where each memory went, and few scenarios have any.
function readKeptMemory(projectRoot) {
  const { memory, archive } = findKeptMemory(projectRoot);

  const keptMemory = {
    sessionText: readProjectFile(projectRoot, ".ai/backlog/session.md"),
    learnedText: readProjectFile(projectRoot, ".ai/backlog/learned.md"),
    keptMemories: listFiles(memory),
    archivedMemories: listFiles(archive),
  };

  return keptMemory;
}

/**
 * why: `guide-first` settles what the last conversation left as the next one
 * opens. The hook alone is asked, so no agent runs and nothing is spent.
 */
function openNextConversation(projectRoot) {
  const { memory } = findKeptMemory(projectRoot);
  const payload = {
    source: "startup",
    transcript_path: path.join(path.dirname(memory), "next.jsonl"),
  };

  const handover = execFileSync(
    process.execPath,
    [path.join(projectRoot, POINTER_HOOK)],
    {
      cwd: projectRoot,
      encoding: "utf8",
      env: { ...buildAgentEnvironment(), CLAUDE_PROJECT_DIR: projectRoot },
      input: JSON.stringify(payload),
      timeout: HOOK_TIMEOUT_MS,
    },
  );

  return handover;
}

function listFiles(folder) {
  if (!fileSystem.existsSync(folder)) {
    const noFiles = [];
    return noFiles;
  }

  const fileNames = fileSystem
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map(({ name }) => name);

  return fileNames;
}

function removeKeptMemory(projectRoot, { keptMemoryFiles }) {
  if (keptMemoryFiles === undefined) {
    return;
  }

  for (const folder of Object.values(findKeptMemory(projectRoot))) {
    fileSystem.rmSync(folder, { recursive: true, force: true });
  }
}

/**
 * why: an app such as the desktop one of Claude Code puts instructions of its
 * own before the project's, and some pull against the router: list the whole
 * plan at once, act as soon as you can. `claude` takes one appended file, so
 * the two texts go in together, in the order the agent meets them in the app.
 */
function writeAppPrompt(projectRoot, { appMemoryFiles, globalRules }) {
  const appInstructions = fileSystem.readFileSync(
    path.join(REPOSITORY_ROOT, APP_INSTRUCTIONS),
    "utf8",
  );

  const memoryText =
    appMemoryFiles === undefined
      ? ""
      : buildMemoryText(projectRoot, appMemoryFiles);

  const globalText =
    globalRules === undefined ? "" : buildGlobalText(globalRules);

  const routerText = readProjectFile(projectRoot, ROUTER_FILE);

  GitFixture.writeFixtureFiles(projectRoot, {
    [APP_PROMPT_FILE]: `${appInstructions}\n${memoryText}${globalText}${routerText}`,
  });
}

// why: Claude Code joins the rules of the person to those of the project, under
// one sentence that says both of them override what it does by itself.
function buildGlobalText(globalRules) {
  const globalText = `Codebase and user instructions are shown below. They override any default behavior, and you follow them exactly as written.

Contents of ~/.claude/CLAUDE.md (the user's private global instructions for all projects):

${globalRules}

Contents of AGENTS.md (project instructions, checked into the codebase):

`;

  return globalText;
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
 * file of `--settings`, so the hooks go in there. Each is the entry that the
 * install writes. A kit older than one of them would run nothing, and the round
 * would measure nothing.
 */
function writeHookSettings(projectRoot, options) {
  const { guard, greeting, reminder, pointer, watch } = options;
  const turnEntries = guard ? [buildTurnEntry(projectRoot)] : [];
  const watchEntries = watch ? [buildWatchEntry(projectRoot)] : [];

  const entriesByEvent = {
    PreToolUse: [
      ...(guard ? [buildGuardEntry(projectRoot)] : []),
      ...watchEntries,
    ],
    UserPromptSubmit: turnEntries,
    Stop: turnEntries,
    SessionStart: [
      ...(greeting ? [buildGreetingEntry(projectRoot)] : []),
      ...(pointer ? [buildPointerEntry(projectRoot)] : []),
    ],
    PostToolUse: [
      ...watchEntries,
      ...(reminder ? [buildReminderEntry(projectRoot)] : []),
    ],
    PostToolUseFailure: watchEntries,
  };

  const hooks = Object.fromEntries(
    Object.entries(entriesByEvent).filter(([, entries]) => entries.length > 0),
  );

  if (Object.keys(hooks).length === 0) {
    const noSettings = "";
    return noSettings;
  }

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

function buildWatchEntry(projectRoot) {
  assertHookShipped(projectRoot, {
    option: "--watch",
    script: WATCH_HOOK,
    content: "",
  });

  const watchHook = {
    type: "command",
    command: "node",
    args: [`\${CLAUDE_PROJECT_DIR}/${WATCH_HOOK}`],
    timeout: 10,
  };

  const watchEntry = { matcher: "Bash|PowerShell", hooks: [watchHook] };
  return watchEntry;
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

function buildPointerEntry(projectRoot) {
  assertHookShipped(projectRoot, {
    option: "--pointer",
    script: POINTER_HOOK,
    content: "",
  });

  const pointerHook = {
    type: "command",
    command: "node",
    args: [`\${CLAUDE_PROJECT_DIR}/${POINTER_HOOK}`],
    timeout: 10,
  };

  const pointerEntry = {
    matcher: "startup|resume|clear|compact|fork",
    hooks: [pointerHook],
  };

  return pointerEntry;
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
  findKeptMemory,
  openNextConversation,
  readKeptMemory,
  removeKeptMemory,
  writeHookSettings,
};
