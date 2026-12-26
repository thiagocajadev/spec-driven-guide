#!/usr/bin/env node
/**
 * guide-first: advisory SessionStart hook that puts the guide before what the
 * app remembers.
 *
 * Claude Code puts its own memory in front of the agent, and reads no
 * `AGENTS.md` while a `CLAUDE.md` sits in the project or above it. This hook
 * runs all the same, so it sends the agent to the router. It is a pointer: the
 * rule stays in the Persistence Policy, the one place that states it.
 *
 * As a conversation starts, it also hands the agent a part of what the app
 * remembers of this project, to move into the guide, and moves the files the
 * last conversation condensed (`guide-first-memory.mjs`).
 *
 * It runs again after a resume and a compaction, where the rules read at the
 * start may be gone. It never blocks: a project with no router gets no line, and
 * the exit code is always 0.
 *
 * The recipe is in `tooling/recipes/guide-first.md`.
 */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { TextFile } from "../scripts/text-file.mjs";
import { GuideFirstMemory } from "./guide-first-memory.mjs";

// why: an `AGENTS.md` of the developer's own sends the router to the sidecar,
// and a sidecar can outlive that file. The mark is a sentence only the router
// says, so the first file that holds it is the live one.
const ROUTER_FILES = ["AGENTS.md", "AGENTS.sdg.md"];
const ROUTER_MARK = "All cycle triggers load";
const NEW_CONVERSATION = "startup";

async function run() {
  await pointAtGuide();
}

async function pointAtGuide() {
  const payload = await readPayload();
  const projectDirectory = findProjectDirectory();
  const routerFile = findRouterFile(projectDirectory);

  if (routerFile === undefined) {
    return;
  }

  console.log(buildPointer(routerFile));

  const cleanup = cleanMemory({ projectDirectory, payload });

  if (cleanup !== null) {
    console.log(cleanup);
  }
}

// why: by hand, in a terminal, nobody writes the payload and the read would hang.
async function readPayload() {
  if (process.stdin.isTTY) {
    const noPayload = {};
    return noPayload;
  }

  let rawText = "";
  process.stdin.setEncoding("utf8");

  for await (const chunk of process.stdin) {
    rawText += chunk;
  }

  try {
    const payload = JSON.parse(rawText) ?? {};
    return payload;
  } catch {
    const unreadablePayload = {};
    return unreadablePayload;
  }
}

/**
 * why: with no transcript to compare, the hook cannot be sure which memory is the
 * project's. The pointer is already out, so whatever fails here costs only the
 * cleanup, which the next conversation tries again.
 */
function cleanMemory({ projectDirectory, payload }) {
  const { source, transcript_path: transcriptPath } = payload;

  if (source !== NEW_CONVERSATION || !transcriptPath) {
    const notNow = null;
    return notNow;
  }

  try {
    GuideFirstMemory.moveCondensed({ projectDirectory, transcriptPath });

    const cleanup = GuideFirstMemory.describeCleanup({
      projectDirectory,
      transcriptPath,
    });

    return cleanup;
  } catch {
    const unreadableMemory = null;
    return unreadableMemory;
  }
}

function findProjectDirectory() {
  const projectDirectory = path.resolve(
    process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  );

  return projectDirectory;
}

function findRouterFile(projectDirectory) {
  const routerFile = ROUTER_FILES.find((fileName) =>
    holdsRouter(path.join(projectDirectory, fileName)),
  );

  return routerFile;
}

function holdsRouter(filePath) {
  try {
    const hasMark = TextFile.read(filePath).includes(ROUTER_MARK);
    return hasMark;
  } catch {
    const isMissing = false;
    return isMissing;
  }
}

function buildPointer(routerFile) {
  const pointer = `This project runs on Spec-Driven Guide. Read ${routerFile} at the project root now if it is not already in your context, and follow its Persistence Policy before anything your memory says.`;
  return pointer;
}

export const GuideFirst = {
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
