/**
 * Commit Hook Wiring: the git commit hooks of the kit, the folder git reads
 * them from and the `prepare` script that sets that folder in other clones.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { FsUtils } from "../core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { SettingsFile } from "./settings-file.mjs";

const { safeReadJson } = FsUtils;
const {
  KIT_FOLDER,
  KIT_SCRIPTS_FOLDER,
  isPlainObject,
  isInsideProject,
  isOnDisk,
  resolveRealPath,
  writeCheckedJson,
} = SettingsFile;

const PACKAGE_FILE = "package.json";
const KIT_HOOKS_FOLDER = `${KIT_FOLDER}tooling/husky`;
const HUSKY_FOLDER = ".husky";
// why: husky points git at a folder of its own runners, one level below the hooks a project writes.
const HUSKY_RUNNER_FOLDER = "_";
const NEW_HOOKS_FOLDER = ".githooks";
const HOOKS_PATH_KEY = "core.hooksPath";
const PREPARE_COMMAND = `git config ${HOOKS_PATH_KEY} ${NEW_HOOKS_FOLDER} || exit 0`;
const COMMIT_HOOKS = [
  { name: "pre-commit", hookArguments: "" },
  { name: "commit-msg", hookArguments: ' "$1"' },
];
const NOT_A_HOOK = /\.(?:sample|md|txt|bak|orig)$/i;
const COMMIT_HOOK_SCRIPTS = COMMIT_HOOKS.map(
  ({ name }) => `${KIT_HOOKS_FOLDER}/${name}`,
);

function readRepositoryRoot(projectDirectory) {
  const repositoryRoot = readGit(projectDirectory, [
    "rev-parse",
    "--show-toplevel",
  ]);

  return repositoryRoot;
}

/**
 * why: git answers a missing key with exit 1, so a failed read is "no answer".
 * The arguments travel as a list, with no shell to read them again.
 */
function readGit(projectDirectory, gitArguments) {
  try {
    const answer = execFileSync("git", gitArguments, {
      cwd: projectDirectory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();

    const reading = answer === "" ? null : answer;
    return reading;
  } catch {
    return null;
  }
}

function planCommitHooks(projectDirectory) {
  const folderPlan = findHooksFolder(projectDirectory);

  if (folderPlan.blockedBy) {
    const blockedHooks = { status: "blocked", reason: folderPlan.blockedBy };
    return blockedHooks;
  }

  const { folder, isNew } = folderPlan;

  const commitHooks = {
    status: "ready",
    folder,
    setsHooksPath: isNew,
    needsHuskyInstall: folderPlan.needsHuskyInstall ?? false,
    needsExecutableBit: folder !== HUSKY_FOLDER,
    hooks: COMMIT_HOOKS.map((hook) =>
      planHookFile(projectDirectory, folder, hook),
    ),
    prepare: isNew ? planPrepare(projectDirectory) : { status: "none" },
  };

  return commitHooks;
}

/**
 * The folder git reads its hooks from, as a path the project versions. Every
 * answer that would switch off a hook already running, or write where git does
 * not look, blocks instead.
 */
function findHooksFolder(projectDirectory) {
  const repositoryRoot = readRepositoryRoot(projectDirectory);

  if (resolveRealPath(repositoryRoot) !== resolveRealPath(projectDirectory)) {
    const nestedProject = {
      blockedBy: `git runs its hooks from ${repositoryRoot}, and the kit is in a folder below it`,
    };

    return nestedProject;
  }

  const hooksPath = readGit(projectDirectory, [
    "config",
    "--type=path",
    "--get",
    HOOKS_PATH_KEY,
  ]);

  const folderPlan =
    hooksPath === null
      ? findUnsetFolder(projectDirectory)
      : readConfiguredFolder(projectDirectory, hooksPath);

  return folderPlan;
}

function findUnsetFolder(projectDirectory) {
  const activeHooks = listActiveHooks(projectDirectory);

  if (activeHooks.length > 0) {
    const runningHooks = {
      blockedBy: `.git/hooks already runs ${activeHooks.join(", ")}, and a new hooks folder would switch it off`,
    };

    return runningHooks;
  }

  const hasHusky = isOnDisk(path.join(projectDirectory, HUSKY_FOLDER));
  if (hasHusky) {
    const huskyFolder = checkFolder(projectDirectory, HUSKY_FOLDER);
    const pendingHusky = { ...huskyFolder, needsHuskyInstall: true };
    return pendingHusky;
  }

  const hasDormantFolder = isOnDisk(
    path.join(projectDirectory, NEW_HOOKS_FOLDER),
  );

  const unsetFolder = hasDormantFolder
    ? {
        blockedBy: `${NEW_HOOKS_FOLDER}/ exists and git does not read it; turn it on with \`git config ${HOOKS_PATH_KEY} ${NEW_HOOKS_FOLDER}\` and run this again`,
      }
    : { folder: NEW_HOOKS_FOLDER, isNew: true };

  return unsetFolder;
}

function listActiveHooks(projectDirectory) {
  const defaultFolder = readGit(projectDirectory, [
    "rev-parse",
    "--git-path",
    "hooks",
  ]);

  const hooksDirectory = path.resolve(projectDirectory, defaultFolder ?? "");
  const hasFolder =
    defaultFolder !== null && fileSystem.existsSync(hooksDirectory);

  const activeHooks = hasFolder
    ? fileSystem
        .readdirSync(hooksDirectory)
        .filter((fileName) => !fileName.endsWith(".sample"))
    : [];

  return activeHooks;
}

function readConfiguredFolder(projectDirectory, hooksPath) {
  const absolutePath = path.resolve(projectDirectory, hooksPath);
  const isHuskyRunner = path.basename(absolutePath) === HUSKY_RUNNER_FOLDER;
  const folderPath = isHuskyRunner ? path.dirname(absolutePath) : absolutePath;

  const folder = path
    .relative(path.resolve(projectDirectory), folderPath)
    .replaceAll("\\", "/");

  const folderPlan = checkFolder(projectDirectory, folder);
  return folderPlan;
}

function checkFolder(projectDirectory, folder) {
  const isVersionable =
    folder !== "" &&
    folder !== ".git" &&
    !folder.startsWith(".git/") &&
    isInsideProject(projectDirectory, folder);

  const checkedFolder = isVersionable
    ? { folder, isNew: false }
    : {
        blockedBy: `git reads its hooks from "${folder}", which the project does not version`,
      };

  return checkedFolder;
}

/**
 * why: an entry of any kind at the hook's path, a broken link included, is the
 * project's. A file that already calls the kit needs nothing, whether it is the
 * one this command writes or a copy made from the older recipe.
 */
function planHookFile(projectDirectory, folder, { name, hookArguments }) {
  const file = `${folder}/${name}`;
  const hookPath = path.join(projectDirectory, file);
  const kitHook = `${KIT_HOOKS_FOLDER}/${name}`;
  const kitCall = `sh ${kitHook}${hookArguments} || exit 1`;
  // why: pasted in a hook of the project, it outlives the kit, and with no
  // check every commit would fail once `clear` takes the kit out.
  const line = `[ ! -f ${kitHook} ] || ${kitCall}`;

  if (!isOnDisk(hookPath)) {
    const addedHook = { name, file, line, kitCall, status: "add" };
    return addedHook;
  }

  const isWired = callsKit(hookPath, name);
  const presentHook = {
    name,
    file,
    line,
    kitCall,
    status: isWired ? "wired" : "own",
  };

  return presentHook;
}

function callsKit(hookPath, hookName) {
  try {
    const activeLines = TextFile.read(hookPath)
      .split("\n")
      .filter((line) => !line.trim().startsWith("#"))
      .join("\n");

    const isCalled =
      activeLines.includes(`${KIT_HOOKS_FOLDER}/${hookName}`) ||
      activeLines.includes(KIT_SCRIPTS_FOLDER);

    return isCalled;
  } catch {
    return false;
  }
}

/**
 * why: `core.hooksPath` belongs to one clone, so the `prepare` script, which
 * npm runs on install, sets it in the others. `|| exit 0` keeps an install
 * outside a repository, such as a container build, from failing.
 */
function planPrepare(projectDirectory) {
  const packagePath = path.join(projectDirectory, PACKAGE_FILE);
  const packageData = safeReadJson(packagePath);
  const scripts = packageData?.scripts ?? {};

  const canEdit =
    isPlainObject(packageData) &&
    isPlainObject(scripts) &&
    isInsideProject(projectDirectory, PACKAGE_FILE);

  if (!canEdit) {
    const noPackage = { status: "none" };
    return noPackage;
  }

  const prepare = {
    status: scripts.prepare === undefined ? "add" : "own",
    command: PREPARE_COMMAND,
  };

  return prepare;
}

/**
 * why: the files come first and the git setting last, so a write that fails
 * halfway leaves git reading the hooks it read before.
 */
function writeCommitHooks(projectDirectory, commitHooks) {
  const missingHooks = commitHooks.hooks.filter(
    ({ status }) => status === "add",
  );

  for (const hook of missingHooks) {
    writeHookFile(projectDirectory, hook);
  }

  if (commitHooks.prepare.status === "add") {
    writePrepare(projectDirectory);
  }

  if (commitHooks.setsHooksPath) {
    execFileSync("git", ["config", HOOKS_PATH_KEY, NEW_HOOKS_FOLDER], {
      cwd: projectDirectory,
      stdio: "pipe",
    });
  }
}

/**
 * why: the file calls the kit's hook instead of copying it, so a fix reaches
 * the project with the next update. `wx` refuses a file that appeared after
 * the plan was made.
 */
function writeHookFile(projectDirectory, { file, name, kitCall }) {
  const hookPath = path.join(projectDirectory, file);
  const hookText = [
    "#!/usr/bin/env sh",
    "# Runs the commit hook of the spec-driven-guide kit, so an update of the kit",
    "# reaches it. A project without the kit skips it. Add your own checks below.",
    `if [ -f ${KIT_HOOKS_FOLDER}/${name} ]; then`,
    `  ${kitCall}`,
    "fi",
    "",
  ].join("\n");

  fileSystem.mkdirSync(path.dirname(hookPath), { recursive: true });
  fileSystem.writeFileSync(hookPath, hookText, { flag: "wx", mode: 0o755 });
}

function writePrepare(projectDirectory) {
  const packagePath = path.join(projectDirectory, PACKAGE_FILE);
  const originalText = TextFile.read(packagePath);
  const packageData = JSON.parse(originalText);

  const preparedPackage = {
    ...packageData,
    scripts: { ...packageData.scripts, prepare: PREPARE_COMMAND },
  };

  writeCheckedJson(packagePath, preparedPackage, originalText);
}

/**
 * why: `--git-path hooks` answers with `core.hooksPath` where it is set. The
 * two versioned folders count even when this clone does not read them, since
 * another clone may.
 */
function listHookFiles(repositoryRoot) {
  const activeFolder = path.resolve(
    repositoryRoot,
    readGit(repositoryRoot, ["rev-parse", "--git-path", "hooks"]) ?? ".git",
  );

  const isHuskyRunner = path.basename(activeFolder) === HUSKY_RUNNER_FOLDER;

  const folders = new Set([
    isHuskyRunner ? path.dirname(activeFolder) : activeFolder,
    path.resolve(repositoryRoot, HUSKY_FOLDER),
    path.resolve(repositoryRoot, NEW_HOOKS_FOLDER),
  ]);

  const hookFiles = [...folders].filter(isFolder).flatMap((folder) =>
    fileSystem
      .readdirSync(folder)
      .filter((fileName) => !NOT_A_HOOK.test(fileName))
      .map((fileName) => path.join(folder, fileName)),
  );

  return hookFiles;
}

// why: `core.hooksPath=/dev/null` is a common way to switch the hooks off.
function isFolder(folderPath) {
  const entry = fileSystem.statSync(folderPath, { throwIfNoEntry: false });
  const isDirectory = entry?.isDirectory() ?? false;
  return isDirectory;
}

export const CommitHookWiring = {
  COMMIT_HOOK_SCRIPTS,
  readRepositoryRoot,
  planCommitHooks,
  writeCommitHooks,
  listHookFiles,
};
