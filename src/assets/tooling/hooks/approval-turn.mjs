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
 * An app may ask for the ok with buttons, and that answer starts no turn. The
 * harness reports the tool that asked, and with a plan on record it counts as
 * the message.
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
const PLAN_BANNER = /(?:^[\s>#*`_]*|· (?:Phase )?)(?:BRIEF|SPEC|PLAN)\b(?!-)/m;
const PLAN_NAME = /\b(?:BRIEF|SPEC|PLAN)\b(?!-)/;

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

function answerPlan({ sessionId, projectDirectory }) {
  if (readCycleState(projectDirectory) !== CYCLE_STATES.pending) {
    return;
  }

  updateTurn(sessionId, () => ({ isPlanAnswered: true }));
}

function endTurn({ sessionId, lastMessage }) {
  const currentTurn = readTurn(sessionId);

  if (currentTurn === null) {
    return;
  }

  writeTurn(resolveStatePath(sessionId), {
    ...currentTurn,
    // why: the report of a delivery may name its BRIEF, and it asks for nothing.
    isPlanShown: !currentTurn.hasEdit && isPlan(currentTurn, lastMessage),
  });
}

// why: an agent the guard refused may show the plan with no banner, and naming
// it is then enough.
function isPlan({ hasRefusal }, lastMessage) {
  const planMark = hasRefusal ? PLAN_NAME : PLAN_BANNER;
  const isShown = planMark.test(lastMessage ?? "");
  return isShown;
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

  const isOpen =
    cycleAtStart !== CYCLE_STATES.none ||
    isPlanAnswered ||
    refusedTurn === turn - 1;

  return isOpen;
}

function markRefusal(sessionId, { isSelfApproved }) {
  updateTurn(sessionId, ({ turn, refusedTurn }) => ({
    hasRefusal: true,
    refusedTurn: isSelfApproved ? turn : refusedTurn,
  }));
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
  markRefusal,
  markEdit,
  resolveStatePath,
};
