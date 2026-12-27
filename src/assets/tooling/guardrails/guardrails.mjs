#!/usr/bin/env node
/**
 * guardrails: the one hook of the guide, for any app that runs a command before
 * a tool. It is off until the developer turns it on (`hooks --for <app>`).
 *
 * It names what the call is about to do, reads `.ai/backlog/guardrails.md` for
 * whether that waits for an ok, and `session.md` for an ok already given. A call
 * that waits is answered with the way to record the ok, which the app hands to
 * the agent. Everything else gets no answer, a payload it cannot read too.
 *
 * It reminds and does not police: the agent writes the ok it was given, so a
 * wrong one stays on the page for the developer to see. An ok of the developer
 * always opens the action, and no rule here may refuse it.
 *
 * Each app has its own payload and its own answer, which its adapter turns into
 * one shape and out of it.
 */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { SessionMode } from "../scripts/session-mode.mjs";
import { AdapterCatalog } from "./adapters/adapter-catalog.mjs";
import { GuardrailActions } from "./guardrail-actions.mjs";
import { GuardrailRules } from "./guardrail-rules.mjs";

const { findAdapter } = AdapterCatalog;
const { listCommandActions } = GuardrailActions;
const { BACKLOG_FOLDER, isFree, findProjectRoot } = GuardrailRules;

const EDIT = "edit";
// why: Git Bash writes `C:\` as `/c/`, and Windows reads that as a folder `c`.
const MSYS_DRIVE = /^\/([A-Za-z])(?=\/|$)/;

async function run() {
  const answered = await answerCall();
  return answered;
}

async function answerCall() {
  const adapter = findAdapter(process.argv[2]);
  const payload = await readPayload();
  const call = payload === null ? null : (adapter?.readCall(payload) ?? null);
  const waitingActions = call === null ? [] : listWaitingActions(call);

  if (waitingActions.length === 0) {
    return;
  }

  process.stdout.write(adapter.spellAnswer(explainWait(waitingActions)));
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

function listWaitingActions({ directory, appDirectory, command, files }) {
  const starts = findStarts([directory, appDirectory]);

  if (starts.length === 0) {
    const noGuide = [];
    return noGuide;
  }

  const [startDirectory] = starts;
  const projectRoot = findProjectRoot(startDirectory);
  const isApproved = starts.some(SessionMode.isCycleApproved);
  const isRunApproved = isApproved && starts.some(SessionMode.isAiDrivenRun);

  const commandActions =
    typeof command === "string"
      ? listCommandActions(command, {
          projectRoot,
          workingDirectory: path.resolve(directory ?? startDirectory),
          isRunApproved,
        })
      : [];

  const hasGuardedEdit =
    !isApproved &&
    files.some((file) => isProjectFile(file, { startDirectory, projectRoot }));

  const actions = hasGuardedEdit ? [EDIT, ...commandActions] : commandActions;
  const waitingActions = actions.filter(
    (action) => !starts.some((start) => isOpen(start, action)),
  );

  return waitingActions;
}

function isOpen(startDirectory, action) {
  const isAllowed = SessionMode.readAllowedActions(startDirectory).has(action);

  const isOpenHere =
    isAllowed ||
    listRuleRoots(startDirectory).some((ruleRoot) => isFree(ruleRoot, action));

  return isOpenHere;
}

/**
 * why: the shell may be in another folder than the conversation, such as a
 * package with a guide of its own or the worktree of a run. The nearest guide
 * places the call, and an ok on record in either one opens it.
 */
function findStarts(directories) {
  const givenDirectories = directories.filter(
    (directory) => typeof directory === "string",
  );

  const candidates =
    givenDirectories.length === 0 ? [process.cwd()] : givenDirectories;

  const starts = candidates
    .map((directory) => path.resolve(directory))
    .filter((directory) => findProjectRoot(directory) !== null);

  return starts;
}

// why: a run works in a worktree and keeps its records in the main checkout, so
// a row the agent opened in either one is open.
function listRuleRoots(startDirectory) {
  const checkouts = [
    startDirectory,
    SessionMode.findRunCheckout(startDirectory),
  ];

  const ruleRoots = checkouts
    .filter((checkout) => checkout !== null)
    .map(findProjectRoot)
    .filter((ruleRoot) => ruleRoot !== null);

  return ruleRoots;
}

/** The backlog stays open: it is where the agent records the plan and the ok. */
function isProjectFile(file, { startDirectory, projectRoot }) {
  const nativeFile =
    process.platform === "win32" ? file.replace(MSYS_DRIVE, "$1:/") : file;

  const relativePath = path.relative(
    projectRoot,
    path.resolve(startDirectory, nativeFile),
  );

  const isOutside =
    relativePath.split(path.sep)[0] === ".." || path.isAbsolute(relativePath);

  // why: a worktree inside the project has a backlog of its own.
  const isRecord = `${path.sep}${relativePath}`.includes(
    `${path.sep}${BACKLOG_FOLDER}${path.sep}`,
  );

  const isGuarded = !isOutside && !isRecord;
  return isGuarded;
}

function explainWait(waitingActions) {
  const isEditAlone = waitingActions.length === 1 && waitingActions[0] === EDIT;
  const names = waitingActions.map((action) => `\`${action}\``).join(", ");

  const reason = `guardrails: ${names} waits for the developer's ok (.ai/backlog/guardrails.md).`;
  const planLines = [
    "If they already approved this change, move its task to phase: MAKE or phase: CODE under ## Active in .ai/backlog/session.md and edit again.",
    "If not, show them the BRIEF or the SPEC and wait for their ok.",
  ];

  const actionLines = [
    "If they asked for it in this conversation, that is the ok: write it under ## Allowed in .ai/backlog/session.md and run the same call again. Do not ask twice, and do not hand the command to them.",
    ...waitingActions.map(
      (action) => `  - ${action}: ${SessionMode.spellToday()}, "<their words>"`,
    ),
    "If they said it is free from now on, change its row in .ai/backlog/guardrails.md to `free` instead.",
    "If they did not ask for it, ask once, in plain words.",
  ];

  const explanation = [
    reason,
    ...(isEditAlone ? planLines : actionLines),
    "Never record an ok they did not give.",
    "",
  ].join("\n");

  return explanation;
}

export const Guardrails = { run, listWaitingActions, explainWait };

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
