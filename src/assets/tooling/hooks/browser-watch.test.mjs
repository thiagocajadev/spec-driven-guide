import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";
import { ApprovalTurn } from "./approval-turn.mjs";
import { BrowserWatch } from "./browser-watch.mjs";

const HOOK_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "browser-watch.mjs",
);

const OPEN_CYCLE = "- [IN_PROGRESS] phase: CODE. 1. the form";
const WAITING_CYCLE = "- [IN_PROGRESS] phase: PLAN. waits for the ok";
const SPEC_CYCLE = "- [IN_PROGRESS] feat: the form. phase: SPEC";
const CLICK = {
  tool_name: "mcp__Claude_Browser__computer",
  tool_input: { action: "left_click", coordinate: [10, 10] },
};
const usedSessions = [];

// why: a suite started from inside a hook would inherit the project of that one.
delete process.env.CLAUDE_PROJECT_DIR;

function makeProject(activeLine = "") {
  const projectDirectory = TemporaryDirectory.make("sdg-browser-watch-");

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
  const stateDirectory = TemporaryDirectory.make("sdg-browser-watch-state-");
  const sessionId = path.basename(stateDirectory);
  usedSessions.push(sessionId);

  const conversation = {
    payload: {
      session_id: sessionId,
      hook_event_name: "PostToolUse",
      cwd: projectDirectory,
      ...CLICK,
      ...changes,
    },
    stateDirectory,
  };

  return conversation;
}

function act(conversation, count = 1) {
  const answers = Array.from({ length: count }, () =>
    BrowserWatch.isWarningDue(conversation),
  );

  return answers;
}

function sendMessage({ payload }) {
  ApprovalTurn.startTurn({
    sessionId: payload.session_id,
    projectDirectory: payload.cwd,
  });
}

function withCall(conversation, call) {
  const otherCall = {
    ...conversation,
    payload: { ...conversation.payload, tool_input: undefined, ...call },
  };

  return otherCall;
}

after(() => {
  for (const sessionId of usedSessions) {
    fileSystem.rmSync(ApprovalTurn.resolveStatePath(sessionId), {
      force: true,
    });
  }
});

describe("browser-watch", { concurrency: true }, () => {
  it("warns once while no cycle is approved, with a SPEC or a plan that waits included", () => {
    const expectedAnswers = [
      [true, false, false],
      [true, false, false],
      [true, false, false],
    ];

    const actualAnswers = ["", SPEC_CYCLE, WAITING_CYCLE].map((activeLine) =>
      act(makeConversation(makeProject(activeLine)), 3),
    );

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("warns again in each turn the developer starts", () => {
    const conversation = makeConversation(makeProject());
    sendMessage(conversation);
    const firstTurn = act(conversation, 2);
    sendMessage(conversation);
    const secondTurn = act(conversation, 2);

    const expectedAnswers = [true, false, true, false];
    const actualAnswers = [...firstTurn, ...secondTurn];

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("warns a subagent and the main agent apart, in the same turn", () => {
    const conversation = makeConversation(makeProject());
    const subagent = withCall(conversation, { agent_id: "a1", ...CLICK });
    sendMessage(conversation);

    const expectedAnswers = [true, false, true, false];
    const actualAnswers = [...act(subagent, 2), ...act(conversation, 2)];

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("stays quiet in an approved cycle, and warns again once it closes", () => {
    const projectDirectory = makeProject();
    const conversation = makeConversation(projectDirectory);
    const beforeTheOk = act(conversation);
    recordTask(projectDirectory, OPEN_CYCLE);
    const duringTheCycle = act(conversation, 2);
    recordTask(projectDirectory, "");
    const afterTheCycle = act(conversation, 2);

    const expectedAnswers = [true, false, false, true, false];
    const actualAnswers = [...beforeTheOk, ...duringTheCycle, ...afterTheCycle];

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("takes for an action a click, a key, a text, a form, a file and a script, in both browsers", () => {
    const actingCalls = [
      {
        tool_name: "mcp__claude-in-chrome__computer",
        tool_input: { action: "type", text: "allow" },
      },
      {
        tool_name: "mcp__Claude_Browser__computer",
        tool_input: { action: "key", text: "Return" },
      },
      {
        tool_name: "mcp__remote-devices__Claude_Browser__computer",
        tool_input: { action: "left_click_drag" },
      },
      { tool_name: "mcp__Claude_Browser__form_input" },
      { tool_name: "mcp__Claude_Browser__file_upload" },
      { tool_name: "mcp__claude-in-chrome__upload_image" },
      { tool_name: "mcp__claude-in-chrome__javascript_tool" },
      {
        tool_name: "mcp__claude-in-chrome__browser_batch",
        tool_input: {
          actions: [
            { name: "navigate", input: { url: "https://example.com" } },
            { name: "computer", input: { action: "left_click" } },
          ],
        },
      },
      {
        tool_name: "mcp__Claude_Browser__browser_batch",
        tool_input: {
          actions: [{ name: "mcp__Claude_Browser__form_input", input: {} }],
        },
      },
    ];

    const expectedAnswers = actingCalls.map(() => true);
    const actualAnswers = actingCalls.map((actingCall) => {
      const conversation = makeConversation(makeProject());
      const [answer] = act(withCall(conversation, actingCall));
      return answer;
    });

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("says nothing of a call that only reads, or of a tool that is no browser", () => {
    const readingCalls = [
      {
        tool_name: "mcp__Claude_Browser__computer",
        tool_input: { action: "screenshot" },
      },
      {
        tool_name: "mcp__Claude_Browser__computer",
        tool_input: { action: "scroll" },
      },
      { tool_name: "mcp__Claude_Browser__navigate" },
      { tool_name: "mcp__Claude_Browser__read_page" },
      { tool_name: "mcp__claude-in-chrome__get_page_text" },
      {
        tool_name: "mcp__claude-in-chrome__browser_batch",
        tool_input: {
          actions: [
            { name: "navigate", input: { url: "https://example.com" } },
            { name: "computer", input: { action: "screenshot" } },
          ],
        },
      },
      { tool_name: "mcp__claude-in-chrome__browser_batch", tool_input: {} },
      { tool_name: "mcp__other__computer", tool_input: CLICK.tool_input },
      { tool_name: "Bash", tool_input: { command: "form_input" } },
      { tool_name: undefined },
    ];

    const expectedAnswers = readingCalls.map(() => false);
    const actualAnswers = readingCalls.map((readingCall) => {
      const conversation = makeConversation(makeProject());
      const [answer] = act(withCall(conversation, readingCall));
      return answer;
    });

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("says nothing without the guide, without a conversation, or to a payload it cannot read", () => {
    const bareDirectory = TemporaryDirectory.make("sdg-browser-watch-bare-");
    const conversation = makeConversation(makeProject());

    const quietCases = [
      makeConversation(bareDirectory),
      withCall(conversation, { session_id: undefined, ...CLICK }),
      { ...conversation, payload: null },
    ];

    const expectedAnswers = quietCases.map(() => false);
    const actualAnswers = quietCases.map((quietCase) =>
      BrowserWatch.isWarningDue(quietCase),
    );

    assert.deepEqual(actualAnswers, expectedAnswers);
  });

  it("prints the warning as context for the agent, and nothing on an unreadable input", () => {
    const projectDirectory = makeProject();
    const sessionId = path.basename(projectDirectory);

    const inputs = [
      JSON.stringify({
        session_id: sessionId,
        hook_event_name: "PostToolUse",
        cwd: projectDirectory,
        ...CLICK,
      }),
      "not json",
    ];

    const outcomes = inputs.map((input) =>
      spawnSync(process.execPath, [HOOK_PATH], { input, encoding: "utf8" }),
    );

    const expected = [
      [0, "PostToolUse", BrowserWatch.WARNING],
      [0, undefined, undefined],
    ];

    const actual = outcomes.map(({ status, stdout }) => {
      const answer = stdout === "" ? {} : JSON.parse(stdout);
      return [
        status,
        answer.hookSpecificOutput?.hookEventName,
        answer.hookSpecificOutput?.additionalContext,
      ];
    });

    assert.deepEqual(actual, expected);
  });
});
