/**
 * approval-turn: keeps, for `approval-guard`, how each turn of a conversation
 * started, so an approval the agent records opens no edit in the same turn.
 *
 * A turn starts when a message reaches the agent, and the harness says so, not
 * the agent. The state says whether that message found a cycle with no plan, a
 * plan waiting for the developer, or an approved one. A message nobody typed,
 * such as the report of a background task, starts a turn too: the harness
 * marks no difference.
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

import { SessionMode } from "../scripts/session-mode.mjs";
import { TextFile } from "../scripts/text-file.mjs";

const { CYCLE_STATES, readCycleState } = SessionMode;

const STATE_DIRECTORY = path.join(os.tmpdir(), "sdg-approval-guard");
const UNSAFE_FILE_CHARACTER = /[^\w-]/g;
// why: the banner of a plan keeps these words in every language.
const PLAN_BANNER = /\b(?:BRIEF|SPEC|PLAN)\b/;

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

function endTurn({ sessionId, lastMessage }) {
  const currentTurn = readTurn(sessionId);

  if (currentTurn === null) {
    return;
  }

  writeTurn(resolveStatePath(sessionId), {
    ...currentTurn,
    // why: the report of a delivery may name its BRIEF, and it asks for nothing.
    isPlanShown: !currentTurn.hasEdit && PLAN_BANNER.test(lastMessage ?? ""),
  });
}

/**
 * why: the developer may answer a plan the agent forgot to record. A refusal in
 * the turn before says the agent already stopped once, so their next message
 * opens the edits and nobody is asked a third time.
 */
function isOpenForEdits(sessionId) {
  const currentTurn = readTurn(sessionId);

  if (currentTurn === null) {
    const isRecordEnough = true;
    return isRecordEnough;
  }

  const { turn, cycleAtStart, isPlanAnswered, refusedTurn } = currentTurn;

  const isOpen =
    cycleAtStart !== CYCLE_STATES.none ||
    isPlanAnswered ||
    refusedTurn === turn - 1;

  return isOpen;
}

function markRefusal(sessionId) {
  updateTurn(sessionId, ({ turn }) => ({ refusedTurn: turn }));
}

function markEdit(sessionId) {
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

function writeTurn(statePath, turn) {
  fileSystem.mkdirSync(path.dirname(statePath), { recursive: true });
  fileSystem.writeFileSync(statePath, JSON.stringify(turn));
}

function resolveStatePath(sessionId) {
  const fileName = `${String(sessionId).replace(UNSAFE_FILE_CHARACTER, "")}.json`;

  const statePath = path.join(STATE_DIRECTORY, fileName);
  return statePath;
}

export const ApprovalTurn = {
  STATE_DIRECTORY,
  startTurn,
  endTurn,
  isOpenForEdits,
  markRefusal,
  markEdit,
  resolveStatePath,
};
