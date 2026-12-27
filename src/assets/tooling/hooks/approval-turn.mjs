/**
 * approval-turn: keeps, for `approval-guard`, how each turn of a conversation
 * started, so an approval the agent records opens no edit in the same turn.
 *
 * A turn starts when a message reaches the agent, and the harness says so, not
 * the agent. The state says whether that message found no plan, which a cycle
 * with only its SPEC on record still is, a plan waiting for the developer, or
 * an approved one. A message nobody typed,
 * such as the report of a background task, starts a turn too: the harness
 * marks no difference.
 *
 * An app may ask for the ok with buttons, and that answer starts no turn. The
 * harness reports the tool that asked, and it counts as the message where a plan
 * was waiting for the answer.
 *
 * When a turn ends, the state also keeps whether the agent's last message showed
 * a plan. An agent that showed the BRIEF and forgot to record it would
 * otherwise cost the developer a second ok.
 *
 * The state is one small file per conversation, in the temporary folder. With
 * no state, or one it cannot read, the caller falls back to the record alone.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

import { SessionMode } from "../scripts/session-mode.mjs";
import { TextFile } from "../scripts/text-file.mjs";

const { CYCLE_STATES, readCycleState } = SessionMode;

// why: on a shared machine the first user would own the folder, and the notes of
// every other one would fail. Windows gives no id, and a folder to each user.
const STATE_DIRECTORY = path.join(
  os.tmpdir(),
  `sdg-approval-guard${process.getuid?.() ?? ""}`,
);
const UNSAFE_FILE_CHARACTER = /[^\w-]/g;
// why: the banner of a plan keeps these words in every language, and opens its
// line. A sentence that names the SPEC-DRIVEN-GUIDE, or a past plan, is none.
const PLAN_BANNER = /(?:^[\s>#*`_]*|· (?:Phase )?)(?:BRIEF|PLAN)\b(?!-)/m;
// why: an agent may show the SPEC and the plan under the banner of the SPEC, so
// that banner counts too, unless the record says the cycle has no plan yet.
const SPEC_BANNER = /(?:^[\s>#*`_]*|· (?:Phase )?)SPEC\b(?!-)/m;
// why: this tool shows the plan itself, and is reported only once approved.
const PLAN_TOOL = "ExitPlanMode";

function startTurn({ sessionId, projectDirectory }) {
  const statePath = resolveStatePath(sessionId);
  const lastTurn = readTurn(sessionId);

  // why: a state left from the turn before could open an edit in this one, so
  // it goes first, and a write that fails leaves none.
  fileSystem.rmSync(statePath, { force: true });

  writeTurn(statePath, {
    turn: (lastTurn?.turn ?? 0) + 1,
    cycleAtStart: readCycleState(projectDirectory),
    isPlanAnswered: lastTurn?.isPlanShown ?? false,
    refusedTurn: lastTurn?.refusedTurn ?? null,
  });
}

function answerPlan({ sessionId, projectDirectory, toolName }) {
  const isPlanOnRecord =
    readCycleState(projectDirectory) === CYCLE_STATES.pending;

  updateTurn(sessionId, ({ turn, refusedTurn, isPlanAnswered }) => ({
    isPlanAnswered:
      isPlanAnswered ||
      isPlanOnRecord ||
      toolName === PLAN_TOOL ||
      // why: the refusal told the agent to ask once more, and this answers it.
      refusedTurn === turn,
  }));
}

function endTurn({ sessionId, lastMessage, projectDirectory }) {
  const currentTurn = readTurn(sessionId);

  if (currentTurn === null) {
    return;
  }

  writeTurn(resolveStatePath(sessionId), {
    ...currentTurn,
    // why: the report of a delivery may name its BRIEF, and it asks for nothing.
    isPlanShown:
      !currentTurn.hasEdit &&
      showsPlan({ reply: lastMessage ?? "", projectDirectory }),
  });
}

function showsPlan({ reply, projectDirectory }) {
  const isPlanless =
    readCycleState(projectDirectory) === CYCLE_STATES.unplanned;

  const hasPlan =
    PLAN_BANNER.test(reply) || (!isPlanless && SPEC_BANNER.test(reply));

  return hasPlan;
}

/**
 * why: the developer may answer a plan the agent forgot to record. A cycle marked
 * approved and refused in the turn before says they were already asked once
 * more, so their next message opens the edits and nobody is asked a third time.
 */
function isOpenForEdits(sessionId) {
  const currentTurn = readTurn(sessionId);

  if (currentTurn === null) {
    const isRecordEnough = true;
    return isRecordEnough;
  }

  const { turn, cycleAtStart, isPlanAnswered, refusedTurn } = currentTurn;

  // why: a SPEC on record is a cycle with no plan to answer, so it opens nothing.
  const didStartWithPlan =
    cycleAtStart === CYCLE_STATES.pending ||
    cycleAtStart === CYCLE_STATES.approved;

  const isOpen = didStartWithPlan || isPlanAnswered || refusedTurn === turn - 1;
  return isOpen;
}

/**
 * why: `plan-reminder` asks. A task list posted in the turn that answers a plan
 * is the list of the approved change, and the app wants it in the first call,
 * before the record moves.
 */
function isAnsweringPlan(sessionId) {
  const currentTurn = readTurn(sessionId);

  // why: a button or the plan tool may answer the plan in the turn that showed it.
  const isAnswering =
    currentTurn?.cycleAtStart === CYCLE_STATES.pending ||
    Boolean(currentTurn?.isPlanAnswered);

  return isAnswering;
}

function markRefusal(sessionId) {
  updateTurn(sessionId, ({ turn }) => ({ refusedTurn: turn }));
}

function markEdit(sessionId) {
  if (readTurn(sessionId)?.hasEdit) {
    return;
  }

  updateTurn(sessionId, () => ({ hasEdit: true }));
}

function updateTurn(sessionId, describeChange) {
  const currentTurn = readTurn(sessionId);

  if (currentTurn === null) {
    return;
  }

  writeTurn(resolveStatePath(sessionId), {
    ...currentTurn,
    ...describeChange(currentTurn),
  });
}

function readTurn(sessionId) {
  try {
    const turn = JSON.parse(TextFile.read(resolveStatePath(sessionId)));
    return turn;
  } catch {
    const noTurn = null;
    return noTurn;
  }
}

// why: two hooks may run at once, and one that read half a note would find none,
// which leaves the record alone to decide.
function writeTurn(statePath, turn) {
  const draftPath = `${statePath}.${process.pid}`;
  fileSystem.mkdirSync(path.dirname(statePath), { recursive: true });
  fileSystem.writeFileSync(draftPath, JSON.stringify(turn));
  fileSystem.renameSync(draftPath, statePath);
}

function resolveStatePath(sessionId) {
  const fileName = `${String(sessionId).replace(UNSAFE_FILE_CHARACTER, "")}.json`;

  const statePath = path.join(STATE_DIRECTORY, fileName);
  return statePath;
}

export const ApprovalTurn = {
  STATE_DIRECTORY,
  startTurn,
  answerPlan,
  endTurn,
  isOpenForEdits,
  isAnsweringPlan,
  markRefusal,
  markEdit,
  resolveStatePath,
};
