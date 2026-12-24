#!/usr/bin/env node
/**
 * approval-guard: blocking PreToolUse hook for the tools that write a file.
 *
 * Reads Claude Code's hook JSON from stdin and refuses an edit to a project
 * file while no approved cycle is open. `session-mode.mjs` says whether one is,
 * from the task and the phase the agent records in `.ai/backlog/session.md`
 * after the developer's ok. The records of the cycle stay open to it: the
 * backlog, where that task is written, and the root `CHANGELOG.md`.
 *
 * It stops the slip, not the intent. The agent writes the record itself, so it
 * can record an ok nobody gave, and a shell command can still write a file:
 * this hook reads the path of a file tool, never a command.
 *
 * A refusal exits 2 with the reason on stderr, which the harness hands back to
 * the agent. A project without the guide, a file outside the project and a
 * payload this hook cannot read all exit 0, as in `git-guard.mjs`.
 *
 * The approval gates of `workflow.md` and `fast-lane.md` ask for the same thing
 * in text. This is the enforced half, for harnesses that run hooks.
 */

import process from "node:process";
import path from "node:path";
import fileSystem from "node:fs";
import { fileURLToPath } from "node:url";

import { SessionMode } from "../scripts/session-mode.mjs";

const REFUSED_EXIT_CODE = 2;
const BACKLOG_FOLDER = path.join(".ai", "backlog");
const CHANGELOG_FILE = "CHANGELOG.md";

async function run() {
  await guardEdit();
}

async function guardEdit() {
  const payload = await readPayload();
  const refusedFile = findRefusedFile(payload);

  if (refusedFile === null) {
    return;
  }

  process.stderr.write(formatRefusal(refusedFile));
  process.exitCode = REFUSED_EXIT_CODE;
}

async function readPayload() {
  let rawText = "";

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

function findRefusedFile(payload) {
  const filePath =
    payload?.tool_input?.file_path ?? payload?.tool_input?.notebook_path;

  if (typeof filePath !== "string") {
    const noFile = null;
    return noFile;
  }

  const workingDirectory = path.resolve(payload.cwd ?? process.cwd());
  const absolutePath = path.resolve(workingDirectory, filePath);

  const projectRoot = findProjectRoots(workingDirectory).find((root) =>
    isInside(path.relative(root, absolutePath)),
  );

  if (projectRoot === undefined) {
    const outsideFile = null;
    return outsideFile;
  }

  const projectPath = path.relative(projectRoot, absolutePath);

  const isFree =
    isRecord(projectPath) || SessionMode.isCycleApproved(projectRoot);

  const refusedFile = isFree ? null : projectPath.replaceAll(path.sep, "/");
  return refusedFile;
}

/**
 * why: the agent can walk out of the project, or into a folder with a guide of
 * its own, so the project the session opened in comes first. Another harness
 * sets no such variable, and a worktree is a project the agent walked into.
 */
function findProjectRoots(workingDirectory) {
  const projectRoots = [process.env.CLAUDE_PROJECT_DIR, workingDirectory]
    .filter(Boolean)
    .map((directory) => findProjectRoot(path.resolve(directory)))
    .filter((root) => root !== null);

  return projectRoots;
}

function findProjectRoot(directory) {
  if (fileSystem.existsSync(path.join(directory, BACKLOG_FOLDER))) {
    return directory;
  }

  const parentDirectory = path.dirname(directory);

  if (parentDirectory === directory) {
    const notFound = null;
    return notFound;
  }

  const projectRoot = findProjectRoot(parentDirectory);
  return projectRoot;
}

function isInside(projectPath) {
  const isInProject =
    projectPath !== ".." &&
    !projectPath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(projectPath);

  return isInProject;
}

function isRecord(projectPath) {
  const isCycleRecord =
    projectPath === CHANGELOG_FILE ||
    projectPath.startsWith(`${BACKLOG_FOLDER}${path.sep}`);

  return isCycleRecord;
}

function formatRefusal(refusedFile) {
  const refusal = [
    `approval-guard: ${refusedFile} was not changed, because no approved cycle is open.`,
    "Show the developer the BRIEF or the SPEC and stop for their ok.",
    "After their ok, write the task as [IN_PROGRESS], with its phase, under ## Active in .ai/backlog/session.md, and edit again.",
    "Never record an ok the developer did not give, and do not write the file by another tool.",
    "",
  ].join("\n");

  return refusal;
}

export const ApprovalGuard = {
  findRefusedFile,
  formatRefusal,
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
