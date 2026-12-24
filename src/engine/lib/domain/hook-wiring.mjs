/**
 * Hook Wiring: plans and applies the pieces a project turns on by choice, the
 * hooks of Claude Code (two guards and the greeting) and the git commit hooks.
 * It also takes the Claude Code hooks back out, for the `clear` command.
 *
 * The plan reads and never writes, and names everything the apply will touch.
 * What the project already has is left as it is: a hook file, a `prepare`
 * script or a settings file this module cannot read is reported, never changed.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { FsUtils } from "../core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const { safeReadJson, writeJsonAtomic } = FsUtils;

const SETTINGS_FILE = ".claude/settings.json";
const LOCAL_SETTINGS_FILE = ".claude/settings.local.json";
const PACKAGE_FILE = "package.json";
const KIT_FOLDER = ".ai/kit/";
const KIT_GUARDS_FOLDER = ".ai/kit/tooling/hooks";
const KIT_HOOKS_FOLDER = ".ai/kit/tooling/husky";
const KIT_SCRIPTS_FOLDER = ".ai/kit/tooling/scripts/";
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

const GUARD_EVENT = "PreToolUse";
const GREETING_EVENT = "SessionStart";

const AGENT_HOOKS = [
  ...[
    { name: "git-guard", matcher: "Bash|PowerShell" },
    { name: "approval-guard", matcher: "Edit|Write|NotebookEdit" },
  ].map(({ name, matcher }) => ({
    name,
    event: GUARD_EVENT,
    script: `${KIT_GUARDS_FOLDER}/${name}.mjs`,
    signature: `${name}.mjs`,
    entry: buildGuardEntry({ name, matcher }),
  })),
  {
    name: "greeting",
    event: GREETING_EVENT,
    script: `${KIT_SCRIPTS_FOLDER}greet.mjs`,
    // why: a project may have a greeting script of its own.
    signature: "tooling/scripts/greet.mjs",
    entry: buildGreetingEntry(),
  },
];

/**
 * why: the path goes through the variable Claude Code fills in, since a
 * relative one stops resolving once the agent enters a subfolder. `onFailure`
 * refuses the call when the guard cannot run, which otherwise lets it pass.
 */
function buildGuardEntry({ name, matcher }) {
  const guardEntry = {
    matcher,
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${KIT_GUARDS_FOLDER}/${name}.mjs`],
        onFailure: "block",
      },
    ],
  };

  return guardEntry;
}

/**
 * why: a resumed or compacted conversation was already greeted, so only a new
 * one matches. With no `onFailure`, a greeting that cannot run costs its line
 * and never the conversation.
 */
function buildGreetingEntry() {
  const greetingEntry = {
    matcher: "startup|clear",
    hooks: [
      {
        type: "command",
        command: "node",
        args: [
          `\${CLAUDE_PROJECT_DIR}/${KIT_SCRIPTS_FOLDER}greet.mjs`,
          "--session-start",
        ],
      },
    ],
  };

  return greetingEntry;
}

function planWiring(projectDirectory) {
  const refusal = findRefusal(projectDirectory);

  if (refusal) {
    const refusedPlan = { refusal, agentHooks: [], commitHooks: null };
    return refusedPlan;
  }

  const plan = {
    refusal: null,
    agentHooks: AGENT_HOOKS.map((agentHook) =>
      planAgentHook(projectDirectory, agentHook),
    ),
    commitHooks: planCommitHooks(projectDirectory),
  };

  return plan;
}

function findRefusal(projectDirectory) {
  const requiredFiles = [
    ...AGENT_HOOKS.map(({ script }) => script),
    ...COMMIT_HOOKS.map(({ name }) => `${KIT_HOOKS_FOLDER}/${name}`),
  ];

  const isKitInstalled = requiredFiles.every((relativePath) =>
    fileSystem.existsSync(path.join(projectDirectory, relativePath)),
  );

  if (!isKitInstalled) {
    const missingKit =
      "the kit is not installed here; run `npx spec-driven-guide init` first";

    return missingKit;
  }

  const isRepository = readRepositoryRoot(projectDirectory) !== null;
  const refusal = isRepository ? null : "this folder is not a git repository";
  return refusal;
}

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

function planAgentHook(projectDirectory, { name, event, signature, entry }) {
  const isWired = [SETTINGS_FILE, LOCAL_SETTINGS_FILE].some((relativePath) =>
    hasHook(safeReadJson(path.join(projectDirectory, relativePath)), {
      event,
      signature,
    }),
  );

  if (isWired) {
    const wiredHook = { name, event, status: "wired" };
    return wiredHook;
  }

  if (!isInsideProject(projectDirectory, SETTINGS_FILE)) {
    const linkedHook = {
      name,
      event,
      status: "blocked",
      reason: `${SETTINGS_FILE} leads outside the project`,
      entry,
    };

    return linkedHook;
  }

  const settingsPath = path.join(projectDirectory, SETTINGS_FILE);
  const isPresent = fileSystem.existsSync(settingsPath);
  const settings = isPresent ? safeReadJson(settingsPath) : {};

  if (!isMergeable(settings, event)) {
    const unreadableHook = {
      name,
      event,
      status: "blocked",
      reason: `${SETTINGS_FILE} is not JSON this command can add to`,
      entry,
    };

    return unreadableHook;
  }

  const addedHook = {
    name,
    event,
    status: "add",
    file: SETTINGS_FILE,
    entry,
  };

  return addedHook;
}

function hasHook(settings, { event, signature }) {
  const entries = settings?.hooks?.[event];

  const isRegistered =
    Array.isArray(entries) && JSON.stringify(entries).includes(signature);

  return isRegistered;
}

function isMergeable(settings, event) {
  const hooks = settings?.hooks ?? {};
  const entries = hooks[event] ?? [];

  const canMerge =
    isPlainObject(settings) && isPlainObject(hooks) && Array.isArray(entries);

  return canMerge;
}

function isPlainObject(value) {
  const isPlain =
    typeof value === "object" && value !== null && !Array.isArray(value);

  return isPlain;
}

/**
 * why: a link at `.claude` or at the hooks folder would send the write out of
 * the repository. The nearest part of the path that exists is resolved, and a
 * link that resolves to nothing counts as outside.
 */
function isInsideProject(projectDirectory, relativePath) {
  const projectRoot = resolveRealPath(projectDirectory);
  let currentPath = path.resolve(projectDirectory, relativePath);

  while (!isOnDisk(currentPath) && currentPath !== path.dirname(currentPath)) {
    currentPath = path.dirname(currentPath);
  }

  const realPath = resolveRealPath(currentPath);
  const isInside =
    realPath !== null &&
    projectRoot !== null &&
    isWithin(projectRoot, realPath);

  return isInside;
}

function isOnDisk(filePath) {
  const entry = fileSystem.lstatSync(filePath, { throwIfNoEntry: false });
  const isPresent = entry !== undefined;
  return isPresent;
}

function resolveRealPath(filePath) {
  try {
    const realPath = fileSystem.realpathSync.native(filePath);
    return realPath;
  } catch {
    return null;
  }
}

function isWithin(parentPath, childPath) {
  const relativePath = path.relative(parentPath, childPath);

  const isWithinParent =
    relativePath !== ".." &&
    !relativePath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativePath);

  return isWithinParent;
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
  const line = `sh ${KIT_HOOKS_FOLDER}/${name}${hookArguments} || exit 1`;

  if (!isOnDisk(hookPath)) {
    const addedHook = { name, file, line, status: "add" };
    return addedHook;
  }

  const isWired = callsKit(hookPath, name);
  const presentHook = {
    name,
    file,
    line,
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

function applyWiring(projectDirectory, plan) {
  const newHooks = plan.agentHooks.filter(({ status }) => status === "add");

  if (newHooks.length > 0) {
    writeAgentHooks(projectDirectory, newHooks);
  }

  if (plan.commitHooks.status === "ready") {
    writeCommitHooks(projectDirectory, plan.commitHooks);
  }
}

function writeAgentHooks(projectDirectory, newHooks) {
  const settingsPath = path.join(projectDirectory, SETTINGS_FILE);
  const isPresent = fileSystem.existsSync(settingsPath);
  const originalText = isPresent ? TextFile.read(settingsPath) : null;
  const settings = isPresent ? JSON.parse(originalText) : {};

  const mergedHooks = newHooks.reduce(
    (hooks, { event, entry }) => ({
      ...hooks,
      [event]: [...(hooks[event] ?? []), entry],
    }),
    settings.hooks ?? {},
  );

  const mergedSettings = { ...settings, hooks: mergedHooks };

  fileSystem.mkdirSync(path.dirname(settingsPath), { recursive: true });
  writeCheckedJson(settingsPath, mergedSettings, originalText);
}

/**
 * why: `writeJsonAtomic` reports a failed write by returning false, and a guard
 * the developer believes is on has to say so when it is not.
 */
function writeCheckedJson(filePath, content, originalText) {
  const isWritten = writeJsonAtomic(filePath, content, originalText);

  if (!isWritten) {
    throw new Error(`could not write ${filePath}`);
  }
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
function writeHookFile(projectDirectory, { file, name, line }) {
  const hookPath = path.join(projectDirectory, file);
  const hookText = [
    "#!/usr/bin/env sh",
    "# Runs the commit hook of the spec-driven-guide kit, so an update of the kit",
    "# reaches it. A project without the kit skips it. Add your own checks below.",
    `if [ -f ${KIT_HOOKS_FOLDER}/${name} ]; then`,
    `  ${line}`,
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
 * why: `onFailure` makes Claude Code refuse every shell command and every edit
 * when a guard cannot run, so a kit removed under its hooks locks the agent.
 * Any hook that calls the kit counts, one wired by hand from a recipe too. The
 * git commit hooks stay: each one checks for the kit and skips without it.
 */
function planUnwiring(projectDirectory, folders = [""]) {
  const settingsFiles = folders
    .flatMap((folder) =>
      [SETTINGS_FILE, LOCAL_SETTINGS_FILE].map((file) => `${folder}${file}`),
    )
    .filter((file) => isOnDisk(path.join(projectDirectory, file)));

  const plans = dropLinkedTwins(projectDirectory, settingsFiles)
    .map((file) => planSettingsUnwiring(projectDirectory, file))
    .filter((plan) => plan !== null);

  return plans;
}

// why: two names of one file would be edited twice, the second time from a
// plan the first edit made untrue.
function dropLinkedTwins(projectDirectory, files) {
  const filesByRealPath = new Map();

  for (const file of files) {
    const filePath = path.join(projectDirectory, file);
    const realPath = resolveRealPath(filePath) ?? filePath;

    if (!filesByRealPath.has(realPath)) {
      filesByRealPath.set(realPath, file);
    }
  }

  const distinctFiles = [...filesByRealPath.values()];
  return distinctFiles;
}

function planSettingsUnwiring(projectDirectory, file) {
  const settingsPath = path.join(projectDirectory, file);
  const settings = safeReadJson(settingsPath);

  if (!hasReadableHooks(settings)) {
    const unreadablePlan = namesKit(readTextOrEmpty(settingsPath))
      ? { file, commands: [], blockedBy: "is not JSON this command can edit" }
      : null;

    return unreadablePlan;
  }

  const commands = listKitCommands(settings.hooks ?? {});

  if (commands.length === 0) {
    return null;
  }

  const blockedBy = isInsideProject(projectDirectory, file)
    ? null
    : "leads outside the project";

  const settingsPlan = { file, commands, blockedBy };
  return settingsPlan;
}

function hasReadableHooks(settings) {
  const hooks = settings?.hooks ?? {};
  const isReadable =
    isPlainObject(settings) &&
    isPlainObject(hooks) &&
    Object.values(hooks).every(Array.isArray);

  return isReadable;
}

function readTextOrEmpty(filePath) {
  try {
    const text = TextFile.read(filePath);
    return text;
  } catch {
    return "";
  }
}

function listKitCommands(hooks) {
  const commands = Object.values(hooks)
    .flat()
    .flatMap(listEntryHooks)
    .filter(isKitHook)
    .map(spellCommand);

  return commands;
}

// why: the file is the developer's, so an entry may have any shape.
function listEntryHooks(entry) {
  const entryHooks = Array.isArray(entry?.hooks) ? entry.hooks : [];
  return entryHooks;
}

// why: a prompt or a status message may name the kit and still be the
// project's own, so only what the hook runs is read.
function isKitHook(hook) {
  const isKit = namesKit(spellCommand(hook));
  return isKit;
}

function spellCommand(hook) {
  const commandArguments = Array.isArray(hook?.args) ? hook.args : [];
  const commandText = [hook?.command ?? "", ...commandArguments].join(" ");
  return commandText;
}

// why: a command typed on Windows may hold backslashes, doubled inside JSON.
function namesKit(text) {
  const isNamed = text.replace(/\\+/g, "/").includes(KIT_FOLDER);
  return isNamed;
}

function applyUnwiring(projectDirectory, { file }) {
  const settingsPath = path.join(projectDirectory, file);
  const originalText = TextFile.read(settingsPath);
  const { hooks, ...otherSettings } = JSON.parse(originalText);

  const keptEvents = Object.entries(hooks)
    .map(([event, entries]) => [event, dropKitHooks(entries)])
    .filter(([event, entries]) => entries.length > 0 || !hooks[event].length);

  const keptSettings =
    keptEvents.length === 0
      ? otherSettings
      : { ...otherSettings, hooks: Object.fromEntries(keptEvents) };

  writeCheckedJson(settingsPath, keptSettings, originalText);
}

// why: an entry may hold a hook of the project beside one of the kit, and it
// leaves whole only when nothing else is in it.
function dropKitHooks(entries) {
  const keptEntries = entries.flatMap((entry) => {
    const entryHooks = listEntryHooks(entry);
    const keptHooks = entryHooks.filter((hook) => !isKitHook(hook));

    if (keptHooks.length === entryHooks.length) {
      const untouchedEntry = [entry];
      return untouchedEntry;
    }

    const trimmedEntry =
      keptHooks.length === 0 ? [] : [{ ...entry, hooks: keptHooks }];

    return trimmedEntry;
  });

  return keptEntries;
}

export const HookWiring = {
  planWiring,
  applyWiring,
  planUnwiring,
  applyUnwiring,
};
