#!/usr/bin/env node
/**
 * Installs Spec-Driven Guide in the current project, from the copy of the kit
 * that ships inside this plugin. It downloads nothing.
 *
 *   node install.mjs             a new project: a folder or a repository with no files and no commits
 *   node install.mjs --existing  any other project, when the developer asked for the guide in it
 *
 * It prints one outcome. Exit 0: installed, or the guide was already there.
 * Exit 1: refused, with the reason, and no file was written.
 */

// why: an old Node.js must get as far as the refusal, so this file keeps to
// names and syntax it can read: no `node:` prefix, no `??`.
import fileSystem from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath, pathToFileURL } from "url";

const KIT_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../kit",
);

const INSTALLER_PATH = path.join(
  KIT_ROOT,
  "src/engine/bin/init/build-bundle.mjs",
);
const MANIFEST_PATH = ".ai/.sdg-manifest.json";
const ROUTER_FILE = "AGENTS.md";
const SIDECAR_FILE = "AGENTS.sdg.md";
const EXISTING_FLAG = "--existing";

// why: what `init --quick` passes, so the manifest comes out the same.
const QUICK_SELECTIONS = {
  mode: "quick",
  flavor: null,
  track: null,
  bump: true,
  autoUpdate: null,
};

// why: git, Claude Code and file managers leave these in a folder nobody has
// written in yet.
const IGNORED_ENTRIES = new Set([
  ".git",
  ".claude",
  ".DS_Store",
  "Thumbs.db",
  "desktop.ini",
]);

async function run() {
  await installGuide();
}

async function installGuide() {
  const directory = resolveRealPath(process.cwd());
  const project = findProject(directory);
  const isRequested = process.argv.includes(EXISTING_FLAG);

  const guidedFolder = [directory, project.root].find((folder) =>
    hasEntry(folder, MANIFEST_PATH),
  );

  if (guidedFolder !== undefined) {
    const routerPath = path.join(guidedFolder, findRouterFile(guidedFolder));
    console.log(
      `This project already has the guide. Nothing was written. Read ${routerPath} and follow it.`,
    );

    return;
  }

  const refusal = findRefusal(project, isRequested);
  if (refusal !== null) {
    console.error(`Not installed, no file was written: ${refusal}`);
    process.exitCode = 1;
    return;
  }

  await writeGuide(project.root);
}

/**
 * why: beside an `AGENTS.md` the developer wrote, the installer leaves the
 * router under another name.
 */
function findRouterFile(projectRoot) {
  const routerFile = hasEntry(projectRoot, SIDECAR_FILE)
    ? SIDECAR_FILE
    : ROUTER_FILE;

  return routerFile;
}

/**
 * why: a home folder kept in git (dotfiles) is the top level of every folder
 * below it that has no repository of its own, and is the project of none.
 */
function findProject(directory) {
  const topLevel = askGit(directory, ["rev-parse", "--show-toplevel"]);
  const repositoryRoot = topLevel === null ? null : resolveRealPath(topLevel);
  const isRepository =
    repositoryRoot !== null && !isSharedFolder(repositoryRoot);

  const project = {
    root: isRepository ? repositoryRoot : directory,
    isRepository,
  };

  return project;
}

/**
 * why: outside a repository, or with git absent, the answer is the same: there
 * is no repository to read.
 */
function askGit(directory, gitArguments) {
  try {
    const answer = execFileSync("git", gitArguments, {
      cwd: directory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

    const trimmedAnswer = answer.trim();
    return trimmedAnswer;
  } catch {
    return null;
  }
}

function hasEntry(projectRoot, entryPath) {
  const isPresent = fileSystem.existsSync(path.join(projectRoot, entryPath));
  return isPresent;
}

function findRefusal(project, isRequested) {
  const minimumMajor = readMinimumNodeMajor();
  const currentMajor = Number.parseInt(process.versions.node, 10);

  if (currentMajor < minimumMajor) {
    const nodeRefusal = `the guide needs Node.js ${minimumMajor} or newer, and this is ${process.versions.node}. Install it from https://nodejs.org and ask again.`;
    return nodeRefusal;
  }

  if (isSharedFolder(project.root)) {
    const folderRefusal = `${project.root} is the home folder or the root of a drive. Open the folder of one project and ask again.`;
    return folderRefusal;
  }

  // why: the installer rebuilds folders inside `.ai/` and writes the sidecar
  // whole, and one it did not write may hold the only copy of someone's work.
  const foreignEntry = [".ai", SIDECAR_FILE].find((entryPath) =>
    hasEntry(project.root, entryPath),
  );

  if (foreignEntry !== undefined) {
    const foreignRefusal = `this project has its own ${foreignEntry}, which the guide did not write and installing could replace. Rename it and ask again.`;
    return foreignRefusal;
  }

  if (!isRequested && !isNewProject(project)) {
    const existingRefusal = `this project already has files or commits. Run it again with ${EXISTING_FLAG} only if the developer asked for the guide here.`;
    return existingRefusal;
  }

  return null;
}

function readMinimumNodeMajor() {
  const packagePath = path.join(KIT_ROOT, "package.json");
  const { engines } = JSON.parse(fileSystem.readFileSync(packagePath, "utf8"));

  const minimumMajor = Number.parseInt(engines.node.replace(/^\D+/, ""), 10);
  return minimumMajor;
}

function isSharedFolder(folder) {
  const homeFolder = resolveRealPath(os.homedir());
  const driveRoot = path.parse(folder).root;

  const isShared = folder === homeFolder || folder === driveRoot;
  return isShared;
}

// why: a home folder that does not exist (a service account) has no real path.
function resolveRealPath(folder) {
  try {
    const realPath = fileSystem.realpathSync.native(folder);
    return realPath;
  } catch {
    return folder;
  }
}

/**
 * why: every branch is asked, since a branch just made with `--orphan` has no
 * commit, and may have no file, in a repository full of both.
 */
function isNewProject({ root, isRepository }) {
  const isEmpty = fileSystem
    .readdirSync(root)
    .every((entryName) => IGNORED_ENTRIES.has(entryName));

  if (!isEmpty || !isRepository) {
    return isEmpty;
  }

  const anyCommit = askGit(root, ["rev-list", "-n", "1", "--all"]);
  const isUncommitted = anyCommit === "";
  return isUncommitted;
}

/**
 * why: the kit is imported only here, so an old Node.js reads the refusal
 * above instead of a syntax error.
 */
async function writeGuide(projectRoot) {
  try {
    const installerUrl = pathToFileURL(INSTALLER_PATH).href;
    const { SDG: SpecDrivenGuide } = await import(installerUrl);

    await SpecDrivenGuide.run(projectRoot, { selections: QUICK_SELECTIONS });
  } catch (error) {
    console.error(
      `The install stopped midway: ${error.message}. Tell the developer. Before another try, fix the cause and remove the .ai/ folder it had started to write.`,
    );

    process.exitCode = 1;
    return;
  }

  printNextSteps(findRouterFile(projectRoot));
}

function printNextSteps(routerFile) {
  console.log(
    `Installed: ${routerFile} and the .ai/ folder. Tell the developer so now, in one line in their language, before you open any file.`,
  );

  console.log(`Then read ${routerFile} and follow it from Session Start.`);

  if (routerFile === SIDECAR_FILE) {
    console.log(
      "The project keeps its own AGENTS.md, so no later conversation loads the guide yet. Ask the developer whether to add a line to AGENTS.md that points at AGENTS.sdg.md.",
    );
  }
}

run();
