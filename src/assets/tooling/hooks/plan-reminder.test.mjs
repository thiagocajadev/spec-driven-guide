import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";
import { ApprovalTurn } from "./approval-turn.mjs";
import { PlanReminder } from "./plan-reminder.mjs";

const HOOK_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "plan-reminder.mjs",
);

const OPEN_CYCLE = "- [IN_PROGRESS] phase: CODE. 1. the form";
const WAITING_CYCLE = "- [IN_PROGRESS] phase: PLAN. waits for the ok";

// why: a suite started from inside a hook would inherit the project of that one.
delete process.env.CLAUDE_PROJECT_DIR;

function makeProject(activeLine = "") {
  const projectDirectory = TemporaryDirectory.make("sdg-plan-reminder-");

  fileSystem.mkdirSync(path.join(projectDirectory, ".ai", "backlog"), {
    recursive: true,
  });

  recordTask(projectDirectory, activeLine);
  return projectDirectory;
}

function recordTask(projectDirectory, activeLine) {
  fileSystem.writeFileSync(
    path.join(projectDirectory, ".ai", "backlog", "session.md"),
    `# Session\n\n## Active\n\n${activeLine}\n`,
  );
}

function makeConversation(projectDirectory, changes = {}) {
  const stateDirectory = TemporaryDirectory.make("sdg-plan-reminder-state-");

  const conversation = {
    payload: {
      session_id: "one",
      tool_name: "TaskCreate",
      cwd: projectDirectory,
      ...changes,
    },
    stateDirectory,
  };

  return conversation;
}

function postLists(conversation, count) {
  const answers = Array.from({ length: count }, () =>
    PlanReminder.isReminderDue(conversation),
  );

  return answers;
}

async function runHook(input) {
  const hookProcess = spawn(process.execPath, [HOOK_PATH]);
  let output = "";

  hookProcess.stdout.on("data", (chunk) => {
    output += chunk;
  });

  hookProcess.stdin.end(input);
  await once(hookProcess, "close");

  return output;
}

describe("plan-reminder", { concurrency: true }, () => {
  it("reminds once while no cycle is approved, a plan that waits for the ok included", () => {
    const expectedAnswers = [
      [true, false, false],
      [true, false, false],
    ];

    const actualAnswers = ["", WAITING_CYCLE].map((activeLine) =>
      postLists(makeConversation(makeProject(activeLine)), 3),
    );

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("stays quiet in the turn that answers a plan on record, and keeps its reminder for later", (testContext) => {
    const projectDirectory = makeProject(WAITING_CYCLE);
    const sessionId = randomUUID();
    const conversation = makeConversation(projectDirectory, {
      session_id: sessionId,
    });

    testContext.after(() =>
      fileSystem.rmSync(ApprovalTurn.resolveStatePath(sessionId), {
        force: true,
      }),
    );

    ApprovalTurn.startTurn({ sessionId, projectDirectory });
    const afterTheOk = postLists(conversation, 2);
    recordTask(projectDirectory, "");
    ApprovalTurn.startTurn({ sessionId, projectDirectory });
    const nextRequest = postLists(conversation, 2);

    ApprovalTurn.answerPlan({
      sessionId,
      projectDirectory,
      toolName: "ExitPlanMode",
    });

    const afterTheButton = postLists(conversation, 1);

    const expectedAnswers = [false, false, true, false, false];
    const actualAnswers = [...afterTheOk, ...nextRequest, ...afterTheButton];

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("stays quiet in an approved cycle, and reminds again in the next one", () => {
    const projectDirectory = makeProject();
    const conversation = makeConversation(projectDirectory);
    const beforeTheOk = PlanReminder.isReminderDue(conversation);
    recordTask(projectDirectory, OPEN_CYCLE);
    const duringTheCycle = postLists(conversation, 2);
    recordTask(projectDirectory, "");
    const nextCycle = postLists(conversation, 2);

    const expectedAnswers = [true, false, false, true, false];
    const actualAnswers = [beforeTheOk, ...duringTheCycle, ...nextCycle];

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("answers a list with work left to do, in each tool that posts one", () => {
    const projectDirectory = makeProject();

    const listCalls = [
      { tool_name: "TaskCreate", tool_input: { subject: "the form" } },
      {
        tool_name: "TodoWrite",
        tool_input: { todos: [{ status: "in_progress" }] },
      },
      {
        tool_name: "mcp__ccd_turn__update_plan",
        tool_input: { items: [{ status: "pending" }] },
      },
    ];

    const expectedAnswers = [true, true, true];
    const actualAnswers = listCalls.map((listCall) =>
      PlanReminder.isReminderDue(makeConversation(projectDirectory, listCall)),
    );

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("stays quiet when the last step is completed after the cycle closed, and reminds in the next cycle", () => {
    const closingCalls = [
      { tool_name: "TaskUpdate", tool_input: { status: "completed" } },
      {
        tool_name: "TodoWrite",
        tool_input: { todos: [{ status: "completed" }] },
      },
      {
        tool_name: "mcp__ccd_turn__update_plan",
        tool_input: { advance: true },
      },
    ];

    const expectedAnswers = closingCalls.map(() => [true, false, false, true]);
    const actualAnswers = closingCalls.map((closingCall) => {
      const projectDirectory = makeProject();
      const conversation = makeConversation(projectDirectory);
      const closingPayload = { ...conversation.payload, ...closingCall };
      const closingStep = { ...conversation, payload: closingPayload };
      const firstList = PlanReminder.isReminderDue(conversation);
      recordTask(projectDirectory, OPEN_CYCLE);
      const duringTheCycle = PlanReminder.isReminderDue(closingStep);
      recordTask(projectDirectory, "");
      const afterTheCycle = PlanReminder.isReminderDue(closingStep);
      const nextCycle = PlanReminder.isReminderDue(conversation);

      const answers = [firstList, duringTheCycle, afterTheCycle, nextCycle];
      return answers;
    });

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("reminds once when several tasks are created at the same time", async () => {
    const projectDirectory = makeProject();

    const input = JSON.stringify({
      session_id: path.basename(projectDirectory),
      hook_event_name: "PostToolUse",
      tool_name: "TaskCreate",
      cwd: projectDirectory,
    });

    const expectedReminders = 1;
    const outputs = await Promise.all(
      Array.from({ length: 4 }, () => runHook(input)),
    );

    const actualReminders = outputs.filter((output) => output !== "").length;

    assert.equal(actualReminders, expectedReminders);
  });

  it("reminds each conversation of the same project", () => {
    const conversation = makeConversation(makeProject());
    const otherPayload = { ...conversation.payload, session_id: "two" };

    const expectedAnswers = [true, true];
    const actualAnswers = [
      PlanReminder.isReminderDue(conversation),
      PlanReminder.isReminderDue({ ...conversation, payload: otherPayload }),
    ];

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("says nothing to a subagent, without the guide, or to a payload it cannot read", () => {
    const projectDirectory = makeProject();
    const bareDirectory = TemporaryDirectory.make("sdg-plan-reminder-bare-");

    const conversations = [
      makeConversation(projectDirectory, { agent_id: "reviewer" }),
      makeConversation(projectDirectory, { session_id: undefined }),
      makeConversation(bareDirectory),
      { ...makeConversation(projectDirectory), payload: null },
    ];

    const expectedAnswers = [false, false, false, false];
    const actualAnswers = conversations.map((conversation) =>
      PlanReminder.isReminderDue(conversation),
    );

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("says nothing when it cannot keep its state", () => {
    const projectDirectory = makeProject();
    const blockedPath = path.join(projectDirectory, "not-a-folder");
    fileSystem.writeFileSync(blockedPath, "");

    const conversation = {
      ...makeConversation(projectDirectory),
      stateDirectory: blockedPath,
    };

    const expectedAnswer = false;
    const actualAnswer = PlanReminder.isReminderDue(conversation);

    assert.equal(actualAnswer, expectedAnswer);
  });

  it("hands Claude Code the reminder as context, and exits 0 on anything", () => {
    const sessionId = path.basename(makeProject());

    const listCall = JSON.stringify({
      session_id: sessionId,
      hook_event_name: "PostToolUse",
      tool_name: "mcp__ccd_turn__update_plan",
      tool_input: { items: [{ status: "in_progress" }] },
      cwd: makeProject(),
    });

    const outcomes = [listCall, "not json"].map((input) =>
      spawnSync(process.execPath, [HOOK_PATH], { input, encoding: "utf8" }),
    );

    const [listAnswer] = outcomes;

    const expectedAnswer = {
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: PlanReminder.REMINDER,
      },
    };

    const expectedExits = [
      { status: 0, isSilent: false },
      { status: 0, isSilent: true },
    ];

    const actualAnswer = JSON.parse(listAnswer.stdout);
    const actualExits = outcomes.map(({ status, stdout }) => ({
      status,
      isSilent: stdout === "",
    }));

    assert.deepEqual(actualAnswer, expectedAnswer);
    assert.deepEqual(actualExits, expectedExits);
  });

  it("asks for the approval as the last step, and for the title", () => {
    const expectedPhrases = [
      "The list ends at the developer's approval.",
      "Title the conversation when you show the BRIEF or the SPEC",
      "If the request changes no file, ignore this.",
    ];

    const actualPhrases = expectedPhrases.filter((phrase) =>
      PlanReminder.REMINDER.includes(phrase),
    );

    assert.deepEqual(actualPhrases, expectedPhrases);
  });
});
