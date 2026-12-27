import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";
import { ApprovalTurn } from "./approval-turn.mjs";

const HOOK_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "approval-guard.mjs",
);

const PASSED = 0;
const REFUSED = 2;
const NO_CYCLE = "";
const PENDING_SPEC = "- [IN_PROGRESS] feat: the form. phase: SPEC";
const PENDING_BRIEF = "- [IN_PROGRESS] fast lane: the button. phase: BRIEF";
const PENDING_PLAN = "- [IN_PROGRESS] phase: PLAN. 1. the form";
const APPROVED = "- [IN_PROGRESS] fast lane: the button. phase: MAKE";
const APPROVED_WITH_NO_PHASE = "- [IN_PROGRESS] fast lane: the button";
const TURN_START = "UserPromptSubmit";
const NAMED_PHASE = /at phase (\w+)/;
const RULE_WORDS = {
  unplanned: "No plan is approved yet",
  pending: "If this message gives it",
  approved: "Keep to the approved plan",
};
const usedSessions = [];

function openConversation() {
  const projectDirectory = TemporaryDirectory.make("sdg-approval-turn-");
  const sessionId = randomUUID();
  usedSessions.push(sessionId);
  fileSystem.mkdirSync(path.join(projectDirectory, ".ai", "backlog"), {
    recursive: true,
  });

  const conversation = { projectDirectory, sessionId };
  return conversation;
}

function record({ projectDirectory }, activeLine) {
  fileSystem.writeFileSync(
    path.join(projectDirectory, ".ai", "backlog", "session.md"),
    `# Session\n\n## Active\n\n${activeLine}\n`,
  );
}

// why: the suite may itself run inside a hook, whose project is another one.
function callHook({ projectDirectory, sessionId }, payload, flags = []) {
  const environment = { ...process.env };
  delete environment.CLAUDE_PROJECT_DIR;

  const outcome = spawnSync(process.execPath, [HOOK_PATH, ...flags], {
    cwd: projectDirectory,
    env: environment,
    encoding: "utf8",
    input: JSON.stringify({
      session_id: sessionId,
      cwd: projectDirectory,
      ...payload,
    }),
  });

  return outcome;
}

function sendMessage(conversation, prompt = "a message") {
  const outcome = callHook(conversation, { prompt }, ["--turn"]);
  return outcome;
}

function endReply(conversation, lastMessage) {
  const outcome = callHook(
    conversation,
    { hook_event_name: "Stop", last_assistant_message: lastMessage },
    ["--turn"],
  );

  return outcome;
}

function answerByButton(conversation, toolName = "AskUserQuestion") {
  const outcome = callHook(
    conversation,
    { hook_event_name: "PostToolUse", tool_name: toolName },
    ["--turn"],
  );

  return outcome;
}

function readReminder({ stdout }) {
  const answer = JSON.parse(stdout).hookSpecificOutput;
  const text = answer.additionalContext;

  const reminder = {
    event: answer.hookEventName,
    phase: text.match(NAMED_PHASE)?.[1] ?? null,
    rule:
      Object.keys(RULE_WORDS).find((name) => text.includes(RULE_WORDS[name])) ??
      null,
  };

  return reminder;
}

function edit(conversation, filePath = "src/form.mjs") {
  const outcome = callHook(conversation, {
    tool_name: "Edit",
    tool_input: { file_path: filePath },
  });

  return outcome;
}

describe("approval-guard, turn by turn", { concurrency: true }, () => {
  after(() => {
    for (const sessionId of usedSessions) {
      fileSystem.rmSync(ApprovalTurn.resolveStatePath(sessionId), {
        force: true,
      });
    }
  });

  it("refuses an edit in the turn that opened the cycle, whatever the agent recorded", () => {
    const recordedLines = [APPROVED, APPROVED_WITH_NO_PHASE];

    const outcomes = recordedLines.map((line) => {
      const conversation = openConversation();
      record(conversation, NO_CYCLE);
      sendMessage(conversation);
      record(conversation, line);

      const outcome = edit(conversation);
      return outcome;
    });

    const expected = recordedLines.map(() => [REFUSED, true]);
    const actual = outcomes.map(({ status, stderr }) => [
      status,
      stderr.includes("src/form.mjs was not changed") &&
        stderr.includes("reply once more"),
    ]);

    assert.deepEqual(actual, expected);
  });

  it("opens the edits after the message that answers a recorded plan", () => {
    const pendingLines = [PENDING_BRIEF, PENDING_PLAN];

    const actual = pendingLines.map((line) => {
      const conversation = openConversation();
      sendMessage(conversation);
      record(conversation, line);
      const { status: beforeReply } = edit(conversation);

      sendMessage(conversation, "ok");
      record(conversation, APPROVED);
      const { status: afterReply } = edit(conversation);

      const pair = [beforeReply, afterReply];
      return pair;
    });

    const expected = pendingLines.map(() => [REFUSED, PASSED]);

    assert.deepEqual(actual, expected);
  });

  it("keeps a cycle that was already approved open in the next turns", () => {
    const conversation = openConversation();
    record(conversation, APPROVED);
    sendMessage(conversation, "go on");

    const expected = PASSED;
    const { status: actual } = edit(conversation);

    assert.equal(actual, expected);
  });

  it("asks once more when the plan was not recorded, and only once", () => {
    const conversation = openConversation();
    record(conversation, NO_CYCLE);
    sendMessage(conversation);
    sendMessage(conversation, "ok");
    record(conversation, APPROVED);
    const { status: firstTry } = edit(conversation);

    sendMessage(conversation, "ok, go");
    const { status: secondTry } = edit(conversation);

    const expected = [REFUSED, PASSED];
    const actual = [firstTry, secondTry];

    assert.deepEqual(actual, expected);
  });

  it("does not take the report of a delivery for a plan", () => {
    const conversation = openConversation();
    record(conversation, APPROVED);
    sendMessage(conversation, "ok");
    edit(conversation);
    record(conversation, NO_CYCLE);
    endReply(conversation, "Done, as the BRIEF said.");
    sendMessage(conversation, "another request");
    record(conversation, APPROVED);

    const expected = REFUSED;
    const { status: actual } = edit(conversation);

    assert.equal(actual, expected);
  });

  it("takes an answer by button for the message, only with a plan on record", () => {
    const recordedLines = [PENDING_BRIEF, NO_CYCLE];

    const expected = [PASSED, REFUSED];
    const actual = recordedLines.map((line) => {
      const conversation = openConversation();
      sendMessage(conversation);
      record(conversation, line);
      answerByButton(conversation);
      record(conversation, APPROVED);

      const { status } = edit(conversation);
      return status;
    });

    assert.deepEqual(actual, expected);
  });

  it("opens no edit for a cycle with only its SPEC on record, by message, banner or button", () => {
    const answers = [
      (conversation) => sendMessage(conversation, "the first answer"),
      (conversation) => {
        endReply(conversation, "SPEC · feat\n\n1. Which fields?");
        sendMessage(conversation, "the first answer");
      },
      (conversation) => answerByButton(conversation),
    ];

    const actual = answers.map((answer) => {
      const conversation = openConversation();
      sendMessage(conversation);
      record(conversation, PENDING_SPEC);
      answer(conversation);
      record(conversation, APPROVED);

      const { status } = edit(conversation);
      return status;
    });

    const expected = answers.map(() => REFUSED);

    assert.deepEqual(actual, expected);
  });

  it("counts a plan shown under its banner while the record still says SPEC", () => {
    const conversation = openConversation();
    sendMessage(conversation);
    record(conversation, PENDING_SPEC);
    endReply(conversation, "PLAN · feat\n\n1. the form");
    sendMessage(conversation, "ok");
    record(conversation, APPROVED);

    const expected = PASSED;
    const { status: actual } = edit(conversation);

    assert.equal(actual, expected);
  });

  it("takes the approval of the plan mode, whose plan the agent could not record", () => {
    const conversation = openConversation();
    record(conversation, NO_CYCLE);
    sendMessage(conversation);
    answerByButton(conversation, "ExitPlanMode");
    record(conversation, APPROVED);

    const expected = PASSED;
    const { status: actual } = edit(conversation);

    assert.equal(actual, expected);
  });

  it("takes an answer by button to the ok a refusal asked for", () => {
    const conversation = openConversation();
    record(conversation, NO_CYCLE);
    sendMessage(conversation);
    record(conversation, APPROVED);
    const { status: firstTry } = edit(conversation);

    answerByButton(conversation);
    const { status: secondTry } = edit(conversation);

    const expected = [REFUSED, PASSED];
    const actual = [firstTry, secondTry];

    assert.deepEqual(actual, expected);
  });

  it("takes the ok a refusal asked for with a SPEC on record, as with no record", () => {
    const answers = [
      (conversation) => answerByButton(conversation),
      (conversation) => sendMessage(conversation, "ok"),
    ];

    const actual = answers.map((answer) => {
      const conversation = openConversation();
      record(conversation, PENDING_SPEC);
      sendMessage(conversation);
      record(conversation, APPROVED);
      const { status: firstTry } = edit(conversation);

      answer(conversation);

      const { status: secondTry } = edit(conversation);
      return [firstTry, secondTry];
    });

    const expected = answers.map(() => [REFUSED, PASSED]);

    assert.deepEqual(actual, expected);
  });

  it("does not open a turn because an edit with no plan was refused before it", () => {
    const replies = [
      "The hook refused the edit.",
      "The guard refused it, since no BRIEF was approved.",
      "`BRIEF · fix`\n\nChange the button. Ok?",
    ];

    const expected = [REFUSED, REFUSED, PASSED];
    const actual = replies.map((reply) => {
      const conversation = openConversation();
      record(conversation, NO_CYCLE);
      sendMessage(conversation);
      edit(conversation);
      endReply(conversation, reply);
      sendMessage(conversation, "why?");
      record(conversation, APPROVED);

      const { status } = edit(conversation);
      return status;
    });

    assert.deepEqual(actual, expected);
  });

  it("counts a plan the agent showed and forgot to record, for one message", () => {
    const replies = [
      "`BRIEF · fix`\n\n# The title",
      "**Understood**: a feature.\n\n**SPEC · feat · AI-Driven**",
      "The form has one button.",
      "The rule is in docs/SPEC-DRIVEN-GUIDE.md, and the PLAN had it.",
      "SPEC-DRIVEN-GUIDE.md has the rule.",
    ];

    const actual = replies.map((reply) => {
      const conversation = openConversation();
      record(conversation, NO_CYCLE);
      sendMessage(conversation);
      endReply(conversation, reply);
      sendMessage(conversation, "ok");
      record(conversation, APPROVED);

      const { status } = edit(conversation);
      return status;
    });

    const expected = [PASSED, PASSED, REFUSED, REFUSED, REFUSED];

    assert.deepEqual(actual, expected);
  });

  it("forgets a refusal once another turn went by", () => {
    const conversation = openConversation();
    record(conversation, NO_CYCLE);
    sendMessage(conversation);
    edit(conversation);
    sendMessage(conversation, "a question");
    sendMessage(conversation, "another request");
    record(conversation, APPROVED);

    const expected = REFUSED;
    const { status: actual } = edit(conversation);

    assert.equal(actual, expected);
  });

  it("refuses an edit of its own note", () => {
    const conversation = openConversation();
    record(conversation, APPROVED);

    const expected = REFUSED;
    const { status: actual } = edit(
      conversation,
      ApprovalTurn.resolveStatePath(conversation.sessionId),
    );

    assert.equal(actual, expected);
  });

  it("trusts the record alone where the turn event is not wired", () => {
    const conversation = openConversation();
    record(conversation, APPROVED_WITH_NO_PHASE);

    const expected = PASSED;
    const { status: actual } = edit(conversation);

    assert.equal(actual, expected);
  });

  it("brings the phase on record and its rule to the turn that starts in a cycle", () => {
    const recordedLines = [
      PENDING_SPEC,
      PENDING_PLAN,
      APPROVED,
      APPROVED_WITH_NO_PHASE,
    ];

    const outcomes = recordedLines.map((line) => {
      const conversation = openConversation();
      record(conversation, line);

      const outcome = sendMessage(conversation);
      return outcome;
    });

    const expectedReminders = [
      { event: TURN_START, phase: "SPEC", rule: "unplanned" },
      { event: TURN_START, phase: "PLAN", rule: "pending" },
      { event: TURN_START, phase: "MAKE", rule: "approved" },
      { event: TURN_START, phase: null, rule: "approved" },
    ];

    const actualReminders = outcomes.map(readReminder);
    const expectedExits = outcomes.map(() => [PASSED, ""]);
    const actualExits = outcomes.map(({ status, stderr }) => [status, stderr]);

    assert.deepEqual(actualReminders, expectedReminders);
    assert.deepEqual(actualExits, expectedExits);
  });

  it("prints nothing as a turn ends or a button answers, with a cycle on record", () => {
    const conversation = openConversation();
    record(conversation, PENDING_PLAN);
    sendMessage(conversation);

    const outcomes = [
      endReply(conversation, "PLAN · feat"),
      answerByButton(conversation),
    ];

    const expected = outcomes.map(() => [PASSED, "", ""]);
    const actual = outcomes.map(({ status, stdout, stderr }) => [
      status,
      stdout,
      stderr,
    ]);

    assert.deepEqual(actual, expected);
  });

  it("says nothing to a turn with no cycle to read, and never holds the message", () => {
    const conversation = openConversation();
    const plainDirectory = TemporaryDirectory.make("sdg-approval-plain-");
    const unreadable = openConversation();
    fileSystem.mkdirSync(
      path.join(unreadable.projectDirectory, ".ai", "backlog", "session.md"),
    );

    const outcomes = [
      sendMessage(conversation),
      sendMessage({ ...conversation, projectDirectory: plainDirectory }),
      sendMessage({ ...conversation, sessionId: undefined }),
      sendMessage(unreadable),
    ];

    const expected = outcomes.map(() => [PASSED, "", ""]);
    const actual = outcomes.map(({ status, stdout, stderr }) => [
      status,
      stdout,
      stderr,
    ]);

    assert.deepEqual(actual, expected);
  });
});
