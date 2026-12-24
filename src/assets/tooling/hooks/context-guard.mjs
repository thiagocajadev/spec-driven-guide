#!/usr/bin/env node
/**
 * context-guard: warning hook for conversations that grow too long.
 *
 * Every request sends the whole conversation again, so a long one spends most
 * of its tokens on being reread. This hook reads the size of the conversation
 * from Claude Code's transcript and, past the limit, tells the agent to finish
 * the step in progress, write a short handoff and continue in a new session.
 *
 * It runs on `UserPromptSubmit` and `PostToolUse`, warns once at the limit and
 * again at each `REPEAT_EVERY_TOKENS` above it. A compaction that brings the
 * conversation back under the limit arms the warning again. A subagent has a
 * context of its own and hands nothing over, so its calls are ignored.
 *
 * The limit is `DEFAULT_LIMIT_TOKENS`, or the whole number of tokens in
 * `SDG_CONTEXT_LIMIT`. It never blocks: a payload, a transcript or a state
 * file it cannot read means no warning.
 *
 * Inert by default. The recipe is in `tooling/recipes/context-guard.md`, Activate
 * context-guard hook.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { TextFile } from "../scripts/text-file.mjs";

const DEFAULT_LIMIT_TOKENS = 300_000;
const REPEAT_EVERY_TOKENS = 100_000;
const WHOLE_NUMBER = /^[1-9]\d{0,8}$/;
const FIRST_TAIL_BYTES = 256 * 1024;
const TAIL_GROWTH = 4;
const MAX_TAIL_BYTES = 32 * 1024 * 1024;
const STATE_DIRECTORY = path.join(os.tmpdir(), "sdg-context-guard");
const UNSAFE_FILE_CHARACTER = /[^\w-]/g;
const NOT_WARNED = -1;

async function run() {
  await warnLongConversation();
}

async function warnLongConversation() {
  const payload = await readHookPayload();
  const limitTokens = readLimitTokens(process.env.SDG_CONTEXT_LIMIT);
  const warning = evaluateConversation({ payload, limitTokens });

  if (warning === null) {
    return;
  }

  const hookAnswer = {
    hookSpecificOutput: {
      hookEventName: payload.hook_event_name,
      additionalContext: formatWarning(warning),
    },
  };

  process.stdout.write(JSON.stringify(hookAnswer));
}

async function readHookPayload() {
  let raw = "";
  process.stdin.setEncoding("utf8");

  for await (const chunk of process.stdin) {
    raw += chunk;
  }

  try {
    const payload = JSON.parse(raw);
    return payload;
  } catch {
    const malformedPayload = null;
    return malformedPayload;
  }
}

function readLimitTokens(configuredLimit) {
  const isWholeNumber = WHOLE_NUMBER.test(configuredLimit ?? "");

  const limitTokens = isWholeNumber
    ? Number(configuredLimit)
    : DEFAULT_LIMIT_TOKENS;

  return limitTokens;
}

/**
 * why: the hook runs after every tool call, so whatever it fails to read or
 * write ends as no warning and never as an error in the conversation.
 */
function evaluateConversation({
  payload,
  limitTokens,
  stateDirectory = STATE_DIRECTORY,
}) {
  const isMainConversation = Boolean(payload?.session_id) && !payload.agent_id;

  if (!isMainConversation) {
    const noConversation = null;
    return noConversation;
  }

  try {
    const contextTokens = readContextTokens(payload.transcript_path);
    const statePath = resolveStatePath(stateDirectory, payload.session_id);
    const isNewLevel = recordLevel({ contextTokens, limitTokens, statePath });

    const warning = isNewLevel ? { contextTokens, limitTokens } : null;
    return warning;
  } catch {
    const unreadableConversation = null;
    return unreadableConversation;
  }
}

/**
 * why: the usage of the last answer is the real size of the context. A long
 * transcript passes tens of megabytes, so the read starts at its end and grows
 * only while no usage is found. `null` means none was found.
 */
function readContextTokens(transcriptPath) {
  const { size: fileBytes } = fileSystem.statSync(transcriptPath);
  const maxTailBytes = Math.min(fileBytes, MAX_TAIL_BYTES);
  let tailBytes = Math.min(FIRST_TAIL_BYTES, maxTailBytes);
  let contextTokens = findLastUsage(
    readTail({ transcriptPath, fileBytes, tailBytes }),
  );

  while (contextTokens === null && tailBytes < maxTailBytes) {
    tailBytes = Math.min(tailBytes * TAIL_GROWTH, maxTailBytes);
    contextTokens = findLastUsage(
      readTail({ transcriptPath, fileBytes, tailBytes }),
    );
  }

  return contextTokens;
}

function readTail({ transcriptPath, fileBytes, tailBytes }) {
  const buffer = Buffer.alloc(tailBytes);
  const transcriptFile = fileSystem.openSync(transcriptPath, "r");

  try {
    const readBytes = fileSystem.readSync(
      transcriptFile,
      buffer,
      0,
      tailBytes,
      fileBytes - tailBytes,
    );

    const tailText = TextFile.normalize(buffer.toString("utf8", 0, readBytes));
    return tailText;
  } finally {
    fileSystem.closeSync(transcriptFile);
  }
}

function findLastUsage(tailText) {
  for (const line of tailText.split("\n").reverse()) {
    const lineTokens = readAnswerTokens(line);

    if (lineTokens > 0) {
      return lineTokens;
    }
  }

  const noUsage = null;
  return noUsage;
}

/**
 * why: the first line of a tail is usually cut in half, so a line that does
 * not parse counts as no answer. So does an error Claude Code writes as an
 * answer of its own, whose usage is all zeros.
 */
function readAnswerTokens(line) {
  const NO_ANSWER = 0;

  if (!line.includes('"usage"')) {
    return NO_ANSWER;
  }

  try {
    const entry = JSON.parse(line);
    const isMainAnswer = entry.type === "assistant" && !entry.isSidechain;
    const usage = isMainAnswer ? entry.message?.usage : null;

    const answerTokens =
      (usage?.input_tokens ?? 0) +
      (usage?.cache_read_input_tokens ?? 0) +
      (usage?.cache_creation_input_tokens ?? 0);

    return answerTokens;
  } catch {
    return NO_ANSWER;
  }
}

function resolveStatePath(stateDirectory, sessionId) {
  const fileName = `${String(sessionId).replace(UNSAFE_FILE_CHARACTER, "")}.txt`;

  const statePath = path.join(stateDirectory, fileName);
  return statePath;
}

function recordLevel({ contextTokens, limitTokens, statePath }) {
  if (contextTokens === null) {
    const noReading = false;
    return noReading;
  }

  if (contextTokens < limitTokens) {
    fileSystem.rmSync(statePath, { force: true });

    const underLimit = false;
    return underLimit;
  }

  const level = Math.floor((contextTokens - limitTokens) / REPEAT_EVERY_TOKENS);
  const isNewLevel = level > readWarnedLevel(statePath);

  if (isNewLevel) {
    fileSystem.mkdirSync(path.dirname(statePath), { recursive: true });
    TextFile.write(statePath, String(level));
  }

  return isNewLevel;
}

function readWarnedLevel(statePath) {
  if (!fileSystem.existsSync(statePath)) {
    return NOT_WARNED;
  }

  const savedLevel = Number.parseInt(TextFile.read(statePath), 10);

  const warnedLevel = Number.isNaN(savedLevel) ? NOT_WARNED : savedLevel;
  return warnedLevel;
}

function formatWarning({ contextTokens, limitTokens }) {
  const warningLines = [
    `This conversation holds ${formatThousands(contextTokens)} thousand tokens, past the developer's limit of ${formatThousands(limitTokens)} thousand (context-guard hook, which the developer turned on). Every request sends all of it again. Finish only the step in progress, then hand over:`,
    "1. Write the handoff in `.ai/backlog/session.md`, 60 lines at most: the objective, the state, the decisions taken and pending, the next step, and the exact files and lines to read. Point at files, never copy them.",
    "2. Continue in a new session that reads that handoff and only what it names. Open it yourself if this harness and the developer's instructions let you; if not, ask the developer to open it.",
    "3. Say where the work continues and edit nothing else here.",
    "If this conversation was already handed over, ignore this warning.",
  ];

  const warningText = warningLines.join("\n");
  return warningText;
}

function formatThousands(tokens) {
  const thousands = String(Math.round(tokens / 1000));
  return thousands;
}

export const ContextGuard = {
  DEFAULT_LIMIT_TOKENS,
  readLimitTokens,
  evaluateConversation,
  readContextTokens,
  formatWarning,
};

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
  run();
}
