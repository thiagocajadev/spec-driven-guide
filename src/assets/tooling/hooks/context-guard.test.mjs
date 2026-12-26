import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ContextGuard } from "./context-guard.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const {
  DEFAULT_LIMIT_TOKENS,
  readLimitTokens,
  evaluateConversation,
  readContextTokens,
} = ContextGuard;

const HOOK_PATH = fileURLToPath(
  new URL("./context-guard.mjs", import.meta.url),
);

function buildAnswer(contextTokens, entryFields = {}) {
  const answer = {
    type: "assistant",
    message: {
      usage: {
        input_tokens: 1,
        cache_read_input_tokens: contextTokens - 3,
        cache_creation_input_tokens: 2,
        output_tokens: 900,
      },
    },
    ...entryFields,
  };

  const answerLine = JSON.stringify(answer);
  return answerLine;
}

function makeConversation() {
  const directory = TemporaryDirectory.make("sdg-context-guard-");
  const transcriptPath = path.join(directory, "transcript.jsonl");
  const stateDirectory = path.join(directory, "state");
  const payload = { session_id: "session-1", transcript_path: transcriptPath };

  const warnAt = (contextTokens, payloadFields = {}) => {
    fileSystem.writeFileSync(transcriptPath, buildAnswer(contextTokens));

    const warning = evaluateConversation({
      payload: { ...payload, ...payloadFields },
      limitTokens: 300_000,
      stateDirectory,
    });

    const change = warning?.change ?? null;
    return change;
  };

  const conversation = { transcriptPath, stateDirectory, warnAt };
  return conversation;
}

describe("context-guard.evaluateConversation", () => {
  it("warns at the limit, then once at each 100 thousand tokens above it", () => {
    const { warnAt } = makeConversation();
    const inputSizes = [299_999, 300_000, 350_000, 399_999, 400_000, 620_000];

    const expectedWarnings = [null, "grown", null, null, "grown", "grown"];
    const actualWarnings = inputSizes.map((size) => warnAt(size));

    assert.deepEqual(actualWarnings, expectedWarnings);
  });

  it("tells of a compaction once, and warns again when the conversation grows back", () => {
    const { warnAt } = makeConversation();
    const inputSizes = [90_000, 310_000, 90_000, 120_000, 310_000];

    const expectedWarnings = [null, "grown", "compacted", null, "grown"];
    const actualWarnings = inputSizes.map((size) => warnAt(size));

    assert.deepEqual(actualWarnings, expectedWarnings);
  });

  it("warns when its own state file is damaged", () => {
    const { stateDirectory, warnAt } = makeConversation();
    fileSystem.mkdirSync(stateDirectory);
    fileSystem.writeFileSync(path.join(stateDirectory, "session-1.txt"), "?");

    const expectedWarnings = ["grown", null];
    const actualWarnings = [warnAt(310_000), warnAt(310_000)];

    assert.deepEqual(actualWarnings, expectedWarnings);
  });

  it("stays silent inside a subagent", () => {
    const { warnAt } = makeConversation();

    const expectedWarning = null;
    const actualWarning = warnAt(500_000, { agent_id: "reviewer-1" });

    assert.equal(actualWarning, expectedWarning);
  });

  it("stays silent on a payload or a transcript it cannot read", () => {
    const inputPayloads = [
      null,
      {},
      { session_id: "session-1" },
      { session_id: "session-1", transcript_path: "missing.jsonl" },
    ];

    const expectedWarnings = [null, null, null, null];
    const actualWarnings = inputPayloads.map((payload) =>
      evaluateConversation({ payload, limitTokens: 1 }),
    );

    assert.deepEqual(actualWarnings, expectedWarnings);
  });
});

describe("context-guard.readContextTokens", () => {
  it("reads the last answer of the main conversation", () => {
    const { transcriptPath } = makeConversation();
    const transcriptLines = [
      buildAnswer(120_000),
      buildAnswer(250_000),
      buildAnswer(900_000, { isSidechain: true }),
      buildAnswer(3, { message: { usage: { input_tokens: 0 } } }),
      '{"type":"user","message":{"content":"the word \\"usage\\" alone"}}',
      '{"usage": cut in half',
    ];

    fileSystem.writeFileSync(transcriptPath, transcriptLines.join("\r\n"));

    const expectedTokens = 250_000;
    const actualTokens = readContextTokens(transcriptPath);

    assert.equal(actualTokens, expectedTokens);
  });

  it("looks further back when the end of the transcript holds no answer", () => {
    const { transcriptPath } = makeConversation();
    const longResult = JSON.stringify({ output: "x".repeat(600 * 1024) });
    const transcriptText = [buildAnswer(310_000), longResult].join("\n");

    fileSystem.writeFileSync(transcriptPath, transcriptText);

    const expectedTokens = 310_000;
    const actualTokens = readContextTokens(transcriptPath);

    assert.equal(actualTokens, expectedTokens);
  });

  it("reads no size from a conversation with no answer yet", () => {
    const { transcriptPath } = makeConversation();
    fileSystem.writeFileSync(transcriptPath, '{"type":"user"}\n');

    const expectedTokens = null;
    const actualTokens = readContextTokens(transcriptPath);

    assert.equal(actualTokens, expectedTokens);
  });
});

describe("context-guard.readLimitTokens", () => {
  it("takes a whole number of tokens and ignores anything else", () => {
    const inputLimits = ["150000", undefined, "", "0", "-5", "300k", "1e5"];

    const expectedLimits = [150_000, ...Array(6).fill(DEFAULT_LIMIT_TOKENS)];
    const actualLimits = inputLimits.map((limit) => readLimitTokens(limit));

    assert.deepEqual(actualLimits, expectedLimits);
  });
});

describe("context-guard command line", () => {
  function spawnHook(
    input,
    limit = "",
    temporaryFolder = TemporaryDirectory.make("sdg-context-guard-"),
  ) {
    const hookRun = spawnSync(process.execPath, [HOOK_PATH], {
      input,
      encoding: "utf8",
      env: {
        ...process.env,
        SDG_CONTEXT_LIMIT: limit,
        TEMP: temporaryFolder,
        TMP: temporaryFolder,
        TMPDIR: temporaryFolder,
      },
    });

    return hookRun;
  }

  it("answers the event that called it, and keeps the work in the conversation", () => {
    const { transcriptPath } = makeConversation();
    fileSystem.writeFileSync(transcriptPath, buildAnswer(152_000));

    const payload = {
      session_id: "session-1",
      transcript_path: transcriptPath,
      hook_event_name: "PostToolUse",
    };

    const hookRun = spawnHook(JSON.stringify(payload), "150000");
    const { hookSpecificOutput } = JSON.parse(hookRun.stdout);

    const warningParts = [
      "152 thousand tokens",
      "limit of 150 thousand",
      "session.md",
      "Go on with the work here",
    ];

    const expectedEvent = "PostToolUse";
    const actualEvent = hookSpecificOutput.hookEventName;
    const expectedParts = warningParts;
    const actualParts = warningParts.filter((part) =>
      hookSpecificOutput.additionalContext.includes(part),
    );

    assert.equal(actualEvent, expectedEvent);
    assert.deepEqual(actualParts, expectedParts);
  });

  it("sends the agent back to its checkpoint after a compaction", () => {
    const { transcriptPath } = makeConversation();
    const temporaryFolder = TemporaryDirectory.make("sdg-context-guard-");
    const payload = JSON.stringify({
      session_id: "session-1",
      transcript_path: transcriptPath,
      hook_event_name: "UserPromptSubmit",
    });

    fileSystem.writeFileSync(transcriptPath, buildAnswer(152_000));
    spawnHook(payload, "150000", temporaryFolder);
    fileSystem.writeFileSync(transcriptPath, buildAnswer(40_000));

    const hookRun = spawnHook(payload, "150000", temporaryFolder);
    const { additionalContext } = JSON.parse(hookRun.stdout).hookSpecificOutput;

    const expectedParts = ["just compacted", "read the checkpoint"];
    const actualParts = expectedParts.filter((part) =>
      additionalContext.includes(part),
    );

    assert.deepEqual(actualParts, expectedParts);
  });

  it("keeps its notes in a folder of each user, on a machine with several", () => {
    const { transcriptPath } = makeConversation();
    const temporaryFolder = TemporaryDirectory.make("sdg-context-guard-");
    const asUser = "--import=data:text/javascript,process.getuid=()=>4242";
    const projectDirectory = TemporaryDirectory.make("sdg-context-guard-");
    fileSystem.mkdirSync(path.join(projectDirectory, ".ai", "backlog"), {
      recursive: true,
    });

    fileSystem.writeFileSync(transcriptPath, buildAnswer(152_000));

    for (const hookName of ["context-guard.mjs", "plan-reminder.mjs"]) {
      spawnSync(
        process.execPath,
        [asUser, path.join(import.meta.dirname, hookName)],
        {
          input: JSON.stringify({
            session_id: "session-1",
            transcript_path: transcriptPath,
            hook_event_name: "PostToolUse",
            tool_name: "TaskCreate",
            cwd: projectDirectory,
          }),
          env: {
            ...process.env,
            SDG_CONTEXT_LIMIT: "150000",
            CLAUDE_PROJECT_DIR: projectDirectory,
            TEMP: temporaryFolder,
            TMP: temporaryFolder,
            TMPDIR: temporaryFolder,
          },
        },
      );
    }

    const expectedFolders = ["sdg-context-guard4242", "sdg-plan-reminder4242"];
    const actualFolders = fileSystem.readdirSync(temporaryFolder).sort();

    assert.deepEqual(actualFolders, expectedFolders);
  });

  it("exits 0 with no output on a malformed payload", () => {
    const hookRun = spawnHook("not json");

    const expectedRun = { status: 0, stdout: "" };
    const actualRun = { status: hookRun.status, stdout: hookRun.stdout };

    assert.deepEqual(actualRun, expectedRun);
  });
});
