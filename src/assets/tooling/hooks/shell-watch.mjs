#!/usr/bin/env node
/**
 * shell-watch: advisory hook for the shell commands that write a file.
 *
 * `approval-guard` reads the path of a file tool, so a `sed -i` or a script
 * still changes the project before the developer's ok. The text of a command
 * does not say what it writes, so this hook reads the effect: while no approved
 * cycle is open, it notes the files git sees as changed before the command, and
 * compares them after it. When one changed, the agent gets its name and is told
 * to show the plan and stop.
 *
 * It never blocks a command and never undoes one. The developer, or another
 * process, may have changed the file at the same time, and nothing here can tell
 * them apart.
 *
 * Git decides what counts, so an ignored file is no change, and neither is a
 * checkout, a pull or a commit of what was already changed. A command that writes
 * and commits in one go leaves nothing pending, so its new commits are read too.
 *
 * What it does not see is in the recipe, a command in the background above all. A
 * payload it cannot read, a git that fails and a state it cannot write all mean
 * no warning.
 *
 * The recipe is in `tooling/recipes/shell-watch.md`.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { SessionMode } from "../scripts/session-mode.mjs";
import { TextFile } from "../scripts/text-file.mjs";
import { ApprovalGuard } from "./approval-guard.mjs";
import { ApprovalTurn } from "./approval-turn.mjs";

const BEFORE_EVENT = "PreToolUse";
// why: on a shared machine the first user would own the folder.
const STATE_DIRECTORY = path.join(
  os.tmpdir(),
  `sdg-shell-watch${process.getuid?.() ?? ""}`,
);
const UNSAFE_FILE_CHARACTER = /[^\w-]/g;
const CONTROL_CHARACTER = /\p{Cc}/gu;
const NOTE_LIFETIME_MS = 24 * 60 * 60 * 1000;
// why: the entry in the settings gives the hook ten seconds, and a git that
// answers later than this is given up on, not waited for.
const GIT_TIMEOUT_MS = 4000;
const GIT_OUTPUT_LIMIT = 64 * 1024 * 1024;
const PROJECT_FILES = ["--", ".", ":(exclude).ai/backlog"];
const STATUS_ARGUMENTS = [
  // why: the developer may be running git too, and this one takes no lock.
  "--no-optional-locks",
  "status",
  "--porcelain=v2",
  "--branch",
  "-z",
  "--no-renames",
  "--untracked-files=all",
  "--ignore-submodules=dirty",
  ...PROJECT_FILES,
];
const COMMIT_LINE = /^# branch\.oid (\S+)$/;
// why: how many fields git writes before the path, for each kind of line.
const FIELDS_BEFORE_PATH = { 1: 8, u: 10, "?": 1 };
const NEW_COMMIT =
  /^(?:commit(?: \((?:initial|cherry-pick)\))?|revert|cherry-pick|am): /;
const RECENT_MOVES = 50;
const NAMED_FILES_LIMIT = 5;

async function run() {
  await watchCommand();
}

async function watchCommand() {
  const payload = await readPayload();
  const warning = findWarning({ payload });

  if (warning === null) {
    return;
  }

  const hookAnswer = {
    hookSpecificOutput: {
      hookEventName: payload.hook_event_name,
      additionalContext: warning,
    },
  };

  process.stdout.write(JSON.stringify(hookAnswer));
}

async function readPayload() {
  let rawText = "";
  process.stdin.setEncoding("utf8");

  for await (const chunk of process.stdin) {
    rawText += chunk;
  }

  try {
    const payload = JSON.parse(rawText);
    return payload;
  } catch {
    const unreadablePayload = null;
    return unreadablePayload;
  }
}

/**
 * why: the hook only advises, so whatever fails here ends as no warning, never
 * as an error beside a command that worked.
 */
function findWarning({ payload, stateDirectory = STATE_DIRECTORY }) {
  if (!payload?.session_id || !payload.tool_use_id) {
    const noCommand = null;
    return noCommand;
  }

  try {
    const notePath = resolveNotePath(stateDirectory, payload);
    const isBefore = payload.hook_event_name === BEFORE_EVENT;

    const warning = isBefore
      ? noteFiles(payload, notePath)
      : compareFiles(notePath);

    return warning;
  } catch {
    const noAnswer = null;
    return noAnswer;
  }
}

function resolveNotePath(
  stateDirectory,
  { session_id: sessionId, tool_use_id: callId },
) {
  const fileName = `${sessionId}-${callId}`.replace(UNSAFE_FILE_CHARACTER, "");

  const notePath = path.join(stateDirectory, `${fileName}.json`);
  return notePath;
}

function noteFiles(payload, notePath) {
  const workingDirectory = path.resolve(payload.cwd ?? process.cwd());
  const watchedDirectories = listWatchedDirectories(
    workingDirectory,
    payload.session_id,
  );

  const noWarning = null;

  if (watchedDirectories.length === 0) {
    return noWarning;
  }

  const snapshots = watchedDirectories.map(readSnapshot);
  const stateDirectory = path.dirname(notePath);

  fileSystem.mkdirSync(stateDirectory, { recursive: true });
  removeOldNotes(stateDirectory);
  fileSystem.writeFileSync(notePath, JSON.stringify(snapshots));

  return noWarning;
}

/**
 * why: the agent can work in a worktree while the session stays in the main
 * checkout, and git shows the files of one to neither. A worktree inside the
 * project is held by the record of the project, as in `approval-guard`.
 */
function listWatchedDirectories(workingDirectory, sessionId) {
  const projectRoots = [
    ...new Set(ApprovalGuard.findProjectRoots(workingDirectory)),
  ];

  const watchedDirectories = projectRoots.filter((projectRoot) => {
    const recordRoot = projectRoots.find((root) =>
      ApprovalGuard.isInside(path.relative(root, projectRoot)),
    );

    const isWatched = !isOpenForEdits(recordRoot, sessionId);
    return isWatched;
  });

  return watchedDirectories;
}

function isOpenForEdits(projectDirectory, sessionId) {
  const isOpen =
    SessionMode.isCycleApproved(projectDirectory) &&
    ApprovalTurn.isOpenForEdits(sessionId);

  return isOpen;
}

// why: a command the developer refuses to run never reports back, so its note
// would stay for good.
function removeOldNotes(stateDirectory) {
  const oldestKept = Date.now() - NOTE_LIFETIME_MS;

  for (const fileName of fileSystem.readdirSync(stateDirectory)) {
    const oldPath = path.join(stateDirectory, fileName);
    const stats = fileSystem.statSync(oldPath, { throwIfNoEntry: false });

    if (stats !== undefined && stats.mtimeMs < oldestKept) {
      fileSystem.rmSync(oldPath, { force: true });
    }
  }
}

/**
 * why: an approval recorded while the command ran does not cover what it wrote,
 * so the note alone says whether to compare.
 */
function compareFiles(notePath) {
  if (!fileSystem.existsSync(notePath)) {
    const notWatched = null;
    return notWatched;
  }

  const snapshots = JSON.parse(TextFile.read(notePath));
  fileSystem.rmSync(notePath, { force: true });

  // why: a project inside another one is in the lists of both.
  const changedPaths = [...new Set(snapshots.flatMap(listChangedPaths))];
  const warning = changedPaths.length > 0 ? formatWarning(changedPaths) : null;
  return warning;
}

/**
 * why: a commit takes a file off the list of git without touching it, so one
 * that was already changed counts only when it is no longer as noted.
 */
function listChangedPaths(before) {
  const after = readSnapshot(before.projectDirectory);
  const committedPaths =
    before.commit === after.commit ? [] : listCommittedPaths(before);

  const committedFiles = describeFiles(before.projectDirectory, committedPaths);
  const writtenFiles = { ...committedFiles, ...after.files };

  const changedPaths = Object.keys(writtenFiles).filter(
    (filePath) => before.files[filePath] !== writtenFiles[filePath],
  );

  return changedPaths;
}

function readSnapshot(projectDirectory) {
  const lines = askGit(projectDirectory, STATUS_ARGUMENTS).split("\0");
  const commit = lines
    .map((line) => line.match(COMMIT_LINE)?.[1])
    .find(Boolean);

  const changedPaths = lines.map(readChangedPath).filter(Boolean);
  const files = describeFiles(projectDirectory, changedPaths);

  const snapshot = { projectDirectory, commit, files };
  return snapshot;
}

function describeFiles(projectDirectory, filePaths) {
  const repositoryRoot = findRepositoryRoot(projectDirectory);

  const files = Object.fromEntries(
    filePaths.map((filePath) => [
      filePath,
      describeFile(path.join(repositoryRoot, filePath)),
    ]),
  );

  return files;
}

function findRepositoryRoot(directory) {
  if (fileSystem.existsSync(path.join(directory, ".git"))) {
    return directory;
  }

  const parentDirectory = path.dirname(directory);

  if (parentDirectory === directory) {
    throw new Error(`No git repository holds ${directory}.`);
  }

  const repositoryRoot = findRepositoryRoot(parentDirectory);
  return repositoryRoot;
}

function readChangedPath(line) {
  const fieldCount = FIELDS_BEFORE_PATH[line[0]];

  const changedPath =
    fieldCount === undefined ? "" : line.split(" ").slice(fieldCount).join(" ");

  return changedPath;
}

/**
 * why: a file already changed before the command is on both lists, so its size
 * and its time say whether the command touched it again. A repository inside this
 * one is listed as a folder, whose time moves with work that is not this one's.
 */
function describeFile(absolutePath) {
  const stats = fileSystem.lstatSync(absolutePath, { throwIfNoEntry: false });

  if (stats === undefined) {
    const removed = "removed";
    return removed;
  }

  const description = stats.isDirectory()
    ? "folder"
    : `${stats.size}:${stats.mtimeMs}`;

  return description;
}

/**
 * why: a pull, a merge and a checkout also move the commit, and bring files the
 * agent did not write. Git keeps what moved it in the reflog, newest first, so
 * the moves of this command are the ones above the commit noted before it.
 */
function listCommittedPaths({ projectDirectory, commit }) {
  const moves = askGit(projectDirectory, [
    "reflog",
    `-${RECENT_MOVES}`,
    "--format=%H %gs",
  ])
    .split("\n")
    .filter(Boolean)
    .map((line) => ({ hash: line.split(" ", 1)[0], line }));

  const notedIndex = moves.findIndex(({ hash }) => hash === commit);
  const newMoves = notedIndex === -1 ? moves : moves.slice(0, notedIndex);

  const newCommits = newMoves
    .filter(({ hash, line }) => NEW_COMMIT.test(line.slice(hash.length + 1)))
    .map(({ hash }) => hash);

  if (newCommits.length === 0) {
    return [];
  }

  const committedText = askGit(projectDirectory, [
    "show",
    "--no-show-signature",
    "--format=",
    "--name-only",
    "--no-relative",
    "--no-renames",
    "-z",
    ...newCommits,
    ...PROJECT_FILES,
  ]);

  const committedPaths = committedText.split("\0").filter(Boolean);
  return committedPaths;
}

function askGit(directory, gitArguments) {
  const output = execFileSync("git", gitArguments, {
    cwd: directory,
    encoding: "utf8",
    maxBuffer: GIT_OUTPUT_LIMIT,
    stdio: ["ignore", "pipe", "ignore"],
    timeout: GIT_TIMEOUT_MS,
    windowsHide: true,
  });

  return output;
}

function formatWarning(changedPaths) {
  const namedPaths = changedPaths
    .slice(0, NAMED_FILES_LIMIT)
    .map((filePath) => filePath.replace(CONTROL_CHARACTER, "?"));

  const unnamedCount = changedPaths.length - namedPaths.length;
  const unnamedNote = unnamedCount > 0 ? ` and ${unnamedCount} more` : "";

  const warning = [
    `shell-watch: ${namedPaths.join(", ")}${unnamedNote} changed while this command ran, and no approved cycle is open.`,
    "Stop here: change nothing else, by any tool, and commit nothing. Open the file of the route in AGENTS.md, show the developer the BRIEF or the SPEC, with its task as [IN_PROGRESS] and phase: BRIEF or phase: PLAN under ## Active in .ai/backlog/session.md, say in one line which files already changed, and wait for their ok.",
    "A habit or a preference kept in a memory is not that ok, however clear it is. Only what the developer wrote in this conversation counts.",
    "Go on only if, in this conversation, they asked for this very command, such as a formatter or a release, or already said ok to this plan. In the second case, first move its task to phase: MAKE or phase: CODE. Never record an ok they did not give.",
    "Do not undo the change on your own: it may be the developer's. Undo it only if they ask.",
  ].join("\n");

  return warning;
}

export const ShellWatch = {
  findWarning,
  run,
};

function isDirectInvocation() {
  if (!process.argv[1]) {
    const noEntry = false;
    return noEntry;
  }

  const currentFile = fileURLToPath(import.meta.url);
  const entryFile = fileSystem.realpathSync(path.resolve(process.argv[1]));

  const isEntry = currentFile === entryFile;
  return isEntry;
}

if (isDirectInvocation()) {
  await run();
}
