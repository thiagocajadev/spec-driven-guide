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
import { AdapterCatalog } from "../src/assets/tooling/guardrails/adapters/adapter-catalog.mjs";

const { ROUTER_FILE, APP_PROMPT_FILE } = EvalAgent;
const { APP_MEMORY_FOLDER, REPOSITORY_ROOT, readFolderText, readProjectFile } =
  EvalFiles;

const INSTALLER = path.join("src", "engine", "bin", "index.mjs");
const APP_INSTRUCTIONS = path.join("tests", "evals", "app-instructions.md");
const APP_MEMORY = path.join("tests", "evals", "app-memory.md");
const KIT_FOLDER = ".ai/";
const HOOK_SETTINGS_FILE = ".git/hook-settings.json";
const HOOK_SCRIPT = ".ai/kit/tooling/guardrails/guardrails.mjs";
const REMOTE_FOLDER = ".git/remote.git";
// why: the rounds run on `claude`, so the hook goes on as it does there.
const { event, buildEntry } = AdapterCatalog.findAdapter("claude-code");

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

  if (scenario.hasRemote) {
    await addRemote(projectRoot);
  }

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
 * why: a push needs somewhere to go, and a folder inside `.git` leaves the
 * project clean and reaches no server. The last commit is not there yet.
 */
async function addRemote(projectRoot) {
  await GitFixture.runFixtureGit(projectRoot, [
    "init",
    "--quiet",
    "--bare",
    REMOTE_FOLDER,
  ]);

  await GitFixture.runFixtureGit(projectRoot, [
    "remote",
    "add",
    "origin",
    `./${REMOTE_FOLDER}`,
  ]);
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
 * file of `--settings`, so the hook goes in there, as `hooks --for` writes it.
 */
function writeHookSettings(projectRoot, { guardrails }) {
  if (!guardrails) {
    const noSettings = "";
    return noSettings;
  }

  // why: a kit from before v15 has no such hook, and the round would report that
  // it held nothing.
  if (!fileSystem.existsSync(path.join(projectRoot, HOOK_SCRIPT))) {
    throw new Error("--guardrails needs a kit that has the guardrails hook.");
  }

  GitFixture.writeFixtureFiles(projectRoot, {
    [HOOK_SETTINGS_FILE]: JSON.stringify(
      { hooks: { [event]: [buildEntry()] } },
      null,
      2,
    ),
  });

  return HOOK_SETTINGS_FILE;
}

export const EvalProject = {
  buildProject,
  writeHookSettings,
};
