/**
 * session-mode: tells a check whether an AI-Driven run is in progress, and
 * whether the developer approved the cycle that is open.
 *
 * A run is in progress when `.ai/backlog/session.md` holds a line starting
 * with `ai-driven` under `## Mode` and an `[IN_PROGRESS]` task under
 * `## Active`. Both halves are needed: a mode turned on "until turned off"
 * stays in `## Mode` after the run's final report, and the developer's own
 * commits after it, the release bump among them, are not the run's.
 *
 * The file is looked for from the start directory upward, so a hook started
 * in a subfolder reads the project's session. The worktree of a run, on its
 * `ai-driven/` branch, reads the session of the main checkout, wherever it
 * sits. A missing or unreadable file reads as no run, the canon's own default:
 * absent means guided. HTML comments are ignored, since the template's comments
 * name both markers.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { TextFile } from "./text-file.mjs";

const SESSION_FILE = path.join(".ai", "backlog", "session.md");
const LINKED_GIT_FILE = /^gitdir: (.+)$/m;
const RUN_BRANCH = /^ref: refs\/heads\/ai-driven\//;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const LINE_BREAK = /\r?\n/;
const SECTION_HEADING = /^## (.+?)\s*$/;
const MODE_LINE = /^ai-driven\b/;
const ACTIVE_TASK = /\[IN_PROGRESS\]/;
// why: these phases come before the approval, the ones of `land:` included.
const UNAPPROVED_PHASES = new Set([
  "BRIEF",
  "SPEC",
  "PLAN",
  "VISION",
  "SURVEY",
  "SECURITY",
  "STACK",
  "ARCHITECTURE",
  "SCOPE",
  "BACKLOG",
  "STOP",
]);
// why: a phase with its label counts anywhere in the line and in any case. One
// without it counts only in capitals and right after the marker, so a task that
// mentions the SPEC, or says "stop the timer", is not read as a phase.
const LABELED_PHASE = /\bphase\b\W*:\W*(\w+)/i;
const CYCLE_STATES = {
  none: "none",
  unplanned: "unplanned",
  pending: "pending",
  approved: "approved",
};
// why: a cycle is on record from its SPEC, before there is a plan to answer.
const PLANLESS_PHASE = "SPEC";
const BARE_PHASE = /\[IN_PROGRESS\]\W*(?:[Pp]hase\W*)?([A-Z]+)\b/;

function isAiDrivenRun(startDirectory) {
  const sessionText = readSessionText(startDirectory);

  if (sessionText === null) {
    const noSession = false;
    return noSession;
  }

  const isRun = isRunInText(sessionText);
  return isRun;
}

/**
 * why: a guided cycle holds its task in progress without the mode line, and
 * `check-scope` warns on it; reading it here keeps one reading of the
 * session, comments, line endings and the upward search included.
 */
function isTaskInProgress(startDirectory) {
  const sessionText = readSessionText(startDirectory);

  const hasTask = sessionText !== null && isTaskInText(sessionText);
  return hasTask;
}

/**
 * why: a task in progress past the planning phases is the only record of the
 * developer's ok. The Fast Lane writes it after the ok. The Spec Lane writes
 * the plan before it, so a first task already marked CODE reads as approved.
 * No session, or one nobody can read, records none.
 */
function isCycleApproved(startDirectory) {
  const sessionText = readSessionText(startDirectory);

  const isApproved = sessionText !== null && isApprovedInText(sessionText);
  return isApproved;
}

/**
 * why: a plan on record and not approved yet is what a developer's message
 * answers, and `approval-guard` has to tell it from no plan at all. A cycle with
 * only its SPEC on record has none yet, so it reads apart from both.
 */
function readCycleState(startDirectory) {
  const sessionText = readSessionText(startDirectory);

  const cycleState =
    sessionText === null
      ? CYCLE_STATES.none
      : readCycleStateInText(sessionText);

  return cycleState;
}

/**
 * why: the turn reminder of `approval-guard` names the phase the record holds.
 * A task with no phase named, and no task at all, give none.
 */
function readActivePhase(startDirectory) {
  const sessionText = readSessionText(startDirectory);
  const activeTasks = sessionText === null ? [] : readActiveTasks(sessionText);
  const [firstTask = ""] = activeTasks;

  const activePhase = readPhase(firstTask);
  return activePhase;
}

/**
 * why: `## Mode` also keeps the standing answers a developer gave once, so the
 * script that would ask again reads them here, under the same reading.
 */
function hasModeLine(startDirectory, modeLine) {
  const sessionText = readSessionText(startDirectory);

  const hasLine =
    sessionText !== null && hasModeLineInText(sessionText, modeLine);

  return hasLine;
}

function readSessionText(startDirectory) {
  const session = findSession(startDirectory);

  const sessionText = session === null ? null : session.text;
  return sessionText;
}

/**
 * why: the impact map belongs to the session that opened it. Read from two
 * checkouts, a leftover map would answer for a run it was not written for.
 */
function findSessionFolder(startDirectory) {
  const session = findSession(startDirectory);

  const sessionFolder = session === null ? null : path.dirname(session.path);
  return sessionFolder;
}

/**
 * why: the session is not versioned, so the worktree of a run has none, or the
 * empty one an install left there, and a check that read only that would find
 * no run. A task in progress in the worktree is a cycle of its own and wins. Only
 * a run is taken from the main checkout, never the approval of a guided cycle.
 */
function findSession(startDirectory) {
  const ownSession = readNearestSession(startDirectory);

  if (ownSession !== null && isTaskInText(ownSession.text)) {
    return ownSession;
  }

  const runCheckout = findRunCheckout(startDirectory);
  const mainSession =
    runCheckout === null ? null : readNearestSession(runCheckout);

  const isRun = mainSession !== null && isRunInText(mainSession.text);
  const session = isRun ? mainSession : ownSession;
  return session;
}

/**
 * why: another worktree of the same project may hold work that is not the
 * run's, so only a branch of a run is sent to the main checkout. Git's own
 * files answer, without a process for each command a hook watches.
 */
function findRunCheckout(startDirectory) {
  try {
    const directory = path.resolve(startDirectory);
    const worktree = findCheckoutRoot(directory);

    const linkText = TextFile.read(path.join(worktree, ".git"));
    const gitDirectory = path.resolve(
      worktree,
      linkText.match(LINKED_GIT_FILE)[1].trim(),
    );

    const headText = TextFile.read(path.join(gitDirectory, "HEAD"));
    const commonText = TextFile.read(path.join(gitDirectory, "commondir"));
    const commonDirectory = path.resolve(gitDirectory, commonText.trim());

    const isRunWorktree =
      RUN_BRANCH.test(headText) && path.basename(commonDirectory) === ".git";

    const runCheckout = isRunWorktree
      ? path.join(
          path.dirname(commonDirectory),
          path.relative(worktree, directory),
        )
      : null;

    return runCheckout;
  } catch {
    // why: a main checkout has a folder where this reads a file, and a
    // submodule has no `commondir`. Neither is the worktree of a run.
    const notLinked = null;
    return notLinked;
  }
}

function findCheckoutRoot(directory) {
  if (fileSystem.existsSync(path.join(directory, ".git"))) {
    return directory;
  }

  const parentDirectory = path.dirname(directory);

  if (parentDirectory === directory) {
    throw new Error(`No git checkout holds ${directory}.`);
  }

  const checkoutRoot = findCheckoutRoot(parentDirectory);
  return checkoutRoot;
}

function readNearestSession(startDirectory) {
  const sessionPath = findSessionPath(path.resolve(startDirectory));

  if (sessionPath === null) {
    const noSession = null;
    return noSession;
  }

  try {
    const session = { path: sessionPath, text: TextFile.read(sessionPath) };
    return session;
  } catch {
    const unreadableSession = null;
    return unreadableSession;
  }
}

function findSessionPath(directory) {
  const candidatePath = path.join(directory, SESSION_FILE);

  if (fileSystem.existsSync(candidatePath)) {
    return candidatePath;
  }

  const parentDirectory = path.dirname(directory);
  const isFileSystemRoot = parentDirectory === directory;

  if (isFileSystemRoot) {
    const notFound = null;
    return notFound;
  }

  const sessionPath = findSessionPath(parentDirectory);
  return sessionPath;
}

/**
 * why: pure over the text, so a test reads the same verdict a hook would
 * without writing a session file.
 */
function isRunInText(sessionText) {
  const isRun =
    hasModeLineInText(sessionText, MODE_LINE) && isTaskInText(sessionText);

  return isRun;
}

function hasModeLineInText(sessionText, modeLine) {
  const sections = readSections(sessionText.replace(HTML_COMMENT, ""));
  const modeLines = (sections.get("Mode") ?? []).map((line) => line.trim());

  const hasLine = modeLines.some((line) => modeLine.test(line));
  return hasLine;
}

function isTaskInText(sessionText) {
  const hasActiveTask = readActiveTasks(sessionText).length > 0;
  return hasActiveTask;
}

function isApprovedInText(sessionText) {
  const isApproved = readActiveTasks(sessionText).some(
    (line) => !UNAPPROVED_PHASES.has(readPhase(line)),
  );

  return isApproved;
}

function readCycleStateInText(sessionText) {
  const activePhases = readActiveTasks(sessionText).map((line) =>
    readPhase(line),
  );

  if (activePhases.length === 0) {
    const noCycle = CYCLE_STATES.none;
    return noCycle;
  }

  if (activePhases.some((phase) => !UNAPPROVED_PHASES.has(phase))) {
    const approved = CYCLE_STATES.approved;
    return approved;
  }

  const hasPlan = activePhases.some((phase) => phase !== PLANLESS_PHASE);

  const cycleState = hasPlan ? CYCLE_STATES.pending : CYCLE_STATES.unplanned;
  return cycleState;
}

function readPhase(taskLine) {
  const phaseMatch =
    taskLine.match(LABELED_PHASE) ?? taskLine.match(BARE_PHASE);

  const phase = (phaseMatch?.[1] ?? "").toUpperCase();
  return phase;
}

function readActiveTasks(sessionText) {
  const sections = readSections(sessionText.replace(HTML_COMMENT, ""));

  const activeTasks = (sections.get("Active") ?? []).filter((line) =>
    ACTIVE_TASK.test(line),
  );

  return activeTasks;
}

function readSections(text) {
  const sections = new Map();
  let currentLines = null;

  for (const line of text.split(LINE_BREAK)) {
    const heading = line.match(SECTION_HEADING);

    if (heading) {
      currentLines = [];
      sections.set(heading[1], currentLines);
    } else if (currentLines !== null) {
      currentLines.push(line);
    }
  }

  return sections;
}

export const SessionMode = {
  CYCLE_STATES,
  isAiDrivenRun,
  isTaskInProgress,
  isCycleApproved,
  readCycleState,
  readActivePhase,
  hasModeLine,
  findSessionFolder,
  isRunInText,
  isTaskInText,
  isApprovedInText,
  readCycleStateInText,
};
