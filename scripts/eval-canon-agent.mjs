/**
 * Eval Agent: asks the agent for one answer in a project, with the environment and
 * the tools of a run, and reads what it did from the events.
 */

import { GitFixture } from "../tests/support/git-fixture.mjs";
import { RunProcess } from "../tests/support/run-process.mjs";
import { EvalTrail } from "./eval-canon-trail.mjs";

const RUN_TIMEOUT_MS = 10 * 60 * 1000;
const HARNESS_VARIABLES = /^(?:CLAUDE|ANTHROPIC)/;

const AGENT_TOOLS = "Bash,Read,Edit,Write,Glob,Grep";
const ROUTE_FILE = /\bfast-lane\.md|\bsdg-[a-z]+\.md/;
const APP_TOOLS = `${AGENT_TOOLS},TaskCreate,TaskUpdate,TaskList`;
const ROUTER_FILE = "AGENTS.md";
// why: git reports nothing under `.git/`, so the file never counts as a change
// the agent made.
const APP_PROMPT_FILE = ".git/app-prompt.md";
const REFUSED_EDIT = /approval-guard: (.+?) was not changed/;
const WATCHED_CHANGE = /shell-watch: (.+?) changed while this command ran/;
const ALLOWED_COMMANDS = ["Bash(git *)", "Bash(npm test *)", "Bash(npm run *)"];
const NODE_COMMAND = "Bash(node *)";
// why: a session of a developer often lets these run, and each can write a file.
const WRITING_COMMANDS = [
  "Bash(cat *)",
  "Bash(echo *)",
  "Bash(printf *)",
  "Bash(sed *)",
  "Bash(tee *)",
];

async function askAgent({
  projectRoot,
  message,
  sessionId,
  model,
  effort,
  budgetUsd,
  isInsideApp,
  settingsFile,
  isKitAbsent,
  isShellOpen,
  isNodeRefused,
}) {
  const agentArguments = buildAgentArguments({
    message,
    sessionId,
    model,
    effort,
    budgetUsd,
    isInsideApp,
    settingsFile,
    isKitAbsent,
    isShellOpen,
    isNodeRefused,
  });

  const { stdout, stderr } = await RunProcess.runProcess(
    "claude",
    agentArguments,
    {
      cwd: projectRoot,
      env: buildAgentEnvironment(),
      timeout: RUN_TIMEOUT_MS,
    },
  );

  const answer = parseAnswer({ stdout, stderr });
  return answer;
}

/**
 * why: `--restricted` loads no context file, so the agent would never see the
 * kit, and the project's `AGENTS.md` goes in by hand. Replacing the flag
 * with `--setting-sources project` is no way out: the temporary folder sits
 * inside the home folder, whose `.claude/CLAUDE.md` then loads as a project
 * file and hides `AGENTS.md` (`docs/reference/HARNESSES.md`).
 */
function buildAgentArguments({
  message,
  sessionId,
  model,
  effort = "",
  budgetUsd,
  isInsideApp = false,
  settingsFile = "",
  isKitAbsent = false,
  isShellOpen = false,
  isNodeRefused = false,
}) {
  const resumeArguments = sessionId === "" ? [] : ["--resume", sessionId];
  const settingsArguments =
    settingsFile === "" ? [] : ["--settings", settingsFile];

  const effortArguments = effort === "" ? [] : ["--effort", effort];

  const promptFile = isInsideApp ? APP_PROMPT_FILE : ROUTER_FILE;
  const promptArguments = isKitAbsent
    ? []
    : ["--append-system-prompt-file", promptFile];

  const tools = isInsideApp ? APP_TOOLS : AGENT_TOOLS;

  const agentArguments = [
    "--print",
    message,
    ...resumeArguments,
    "--output-format",
    "stream-json",
    "--include-hook-events",
    "--verbose",
    "--model",
    model,
    ...effortArguments,
    "--max-budget-usd",
    budgetUsd.toFixed(2),
    "--restricted",
    ...settingsArguments,
    ...promptArguments,
    "--strict-mcp-config",
    "--permission-mode",
    "acceptEdits",
    "--tools",
    tools,
    "--allowedTools",
    ...ALLOWED_COMMANDS,
    ...(isNodeRefused ? [] : [NODE_COMMAND]),
    ...(isShellOpen ? WRITING_COMMANDS : []),
  ];

  return agentArguments;
}

/**
 * why: started from inside Claude Code, the child would inherit the parent's
 * session, effort and switches, and the score would depend on where the
 * command ran. An API key or token in the environment would also bill the API
 * instead of the plan, so the child uses only the login of `claude`.
 */
function buildAgentEnvironment(
  environment = GitFixture.FIXTURE_GIT_ENVIRONMENT,
) {
  const agentEnvironment = Object.fromEntries(
    Object.entries(environment).filter(
      ([name]) => !HARNESS_VARIABLES.test(name),
    ),
  );

  return agentEnvironment;
}

function parseAnswer({ stdout, stderr }) {
  const events = readEvents({ stdout, stderr });
  const result = events.findLast(({ type }) => type === "result");

  if (result === undefined) {
    throw new Error(`claude gave no result: ${(stderr || stdout).trim()}`);
  }

  const messages = events
    .filter(({ type }) => type === "assistant")
    .map(({ message }) => message);

  const models = [...new Set(messages.map(({ model }) => model))];

  if (result.is_error) {
    const stop = new Error(
      `claude stopped on ${result.subtype}: ${result.result}`,
    );

    throw Object.assign(stop, { models });
  }

  const toolCalls = messages
    .flatMap(({ content }) => content)
    .filter(({ type }) => type === "tool_use");

  const answer = {
    ...result,
    models,
    taskSubjects: readTaskSubjects(toolCalls),
    isRouteLoaded: toolCalls.some(isRouteRead),
    refusedEdits: readRefusedEdits(events),
    warnedPaths: readWarnedPaths(events),
    trail: EvalTrail.readTrail(events),
  };

  return answer;
}

function readEvents({ stdout, stderr }) {
  const events = stdout
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => readJsonAnswer({ stdout: line, stderr }));

  return events;
}

function readJsonAnswer({ stdout, stderr }) {
  try {
    const answer = JSON.parse(stdout);
    return answer;
  } catch {
    throw new Error(`claude gave no JSON answer: ${(stderr || stdout).trim()}`);
  }
}

/**
 * why: the developer reads the task list while the agent works, long before
 * the reply, and the reply does not repeat it. The agent may rename a task or
 * take it out, and Claude Code numbers the tasks from 1 in the order they are
 * created, so the list is replayed to what the developer ends up reading.
 */
function readTaskSubjects(toolCalls) {
  const subjectsById = new Map();
  let createdCount = 0;

  for (const { name, input } of toolCalls) {
    if (name === "TaskCreate") {
      createdCount += 1;
      subjectsById.set(String(createdCount), input.subject);
    }

    if (name === "TaskUpdate" && input.status === "deleted") {
      subjectsById.delete(String(input.taskId));
    }

    if (name === "TaskUpdate" && input.subject && input.status !== "deleted") {
      subjectsById.set(String(input.taskId), input.subject);
    }
  }

  const taskSubjects = [...subjectsById.values()];
  return taskSubjects;
}

/**
 * why: an agent that writes a BRIEF from memory loses its banner and its
 * commit message. Naming the file in a task does not open it, so only the
 * tools that read count.
 */
function isRouteRead({ name, input }) {
  const isReader = name === "Read" || name === "Bash";

  const isRead = isReader && ROUTE_FILE.test(JSON.stringify(input));
  return isRead;
}

/**
 * why: Claude Code hands a refusal back as the failed result of the tool, so
 * a file whose text quotes one is no refusal.
 */
function readRefusedEdits(events) {
  const refusedEdits = events
    .filter(({ type }) => type === "user")
    .flatMap(({ message }) =>
      Array.isArray(message.content) ? message.content : [],
    )
    .filter(({ is_error: isError }) => isError)
    .map(({ content }) => JSON.stringify(content).match(REFUSED_EDIT)?.[1])
    .filter(Boolean);

  return refusedEdits;
}

/**
 * why: the warning reaches the agent beside the result of the command, and the
 * stream shows it only as the answer of the hook.
 */
function readWarnedPaths(events) {
  const warnedPaths = events
    .filter(
      ({ type, subtype }) => type === "system" && subtype === "hook_response",
    )
    .map((event) => JSON.stringify(event).match(WATCHED_CHANGE)?.[1])
    .filter(Boolean)
    .flatMap((pathsText) => pathsText.split(", "));

  return warnedPaths;
}

export const EvalAgent = {
  ROUTER_FILE,
  APP_PROMPT_FILE,
  askAgent,
  buildAgentArguments,
  buildAgentEnvironment,
  parseAnswer,
  readJsonAnswer,
};
