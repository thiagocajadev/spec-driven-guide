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
 * in a subfolder reads the project's session. A missing or unreadable file
 * reads as no run, the canon's own default: absent means guided. HTML
 * comments are ignored, since the template's comments name both markers.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { TextFile } from "./text-file.mjs";

const SESSION_FILE = path.join(".ai", "backlog", "session.md");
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
  pending: "pending",
  approved: "approved",
};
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
 * answers, and `approval-guard` has to tell it from no plan at all.
 */
function readCycleState(startDirectory) {
  if (isCycleApproved(startDirectory)) {
    const approved = CYCLE_STATES.approved;
    return approved;
  }

  const cycleState = isTaskInProgress(startDirectory)
    ? CYCLE_STATES.pending
    : CYCLE_STATES.none;

  return cycleState;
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
  const sessionPath = findSessionPath(path.resolve(startDirectory));

  if (sessionPath === null) {
    const noSessionText = null;
    return noSessionText;
  }

  try {
    const sessionText = TextFile.read(sessionPath);
    return sessionText;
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
  hasModeLine,
  isRunInText,
  isTaskInText,
  isApprovedInText,
};
