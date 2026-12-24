/**
 * Eval Canon: measures what an agent delivers under one version of the kit.
 *
 * The ceilings say how much text the agent loads, and nothing said whether the
 * text helps. This runs the scenarios of `tests/evals/scenarios.mjs` with a
 * headless Claude Code, each in a throwaway project with the kit installed, and
 * scores the files and commits the agent left. Run it on both sides of a canon
 * change and compare the two tables.
 *
 *   npm run eval:canon -- [--ref <commit>] [--only <name,name>] [--repeat 2]
 *                         [--model sonnet] [--max-cost 9] [--guard] [--greeting]
 *                         [--reminder] [--no-kit]
 *
 * `--no-kit` plays the scenarios that grade the result alone, in a project with
 * no guide at all, to compare with the same scenarios under the kit.
 *
 * `--guard` turns the `approval-guard` hook of the kit on, and the report counts
 * the edits it refused. `--greeting` turns the greeting hook of the kit on,
 * and `--reminder` the one that answers a task list posted before the approval.
 *
 * It spends tokens on every run, so no hook and no CI job calls it. A run asks
 * `claude` to stop at RUN_BUDGET_USD, and a round starts no run that could pass
 * `--max-cost`. It refuses to start unless `claude` is logged in to a subscription.
 *
 * The agent runs commands on this machine with nobody watching, so its reach is
 * small: a temporary folder, a repository with no remote, no settings or MCP
 * servers of the developer. Unasked, it runs `git`, `npm`, `node`, and the
 * read-only and file commands Claude Code allows inside that folder. The method
 * and the dated scores are in `docs/reference/CANON-EVAL.md`.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { WritingLint } from "../src/assets/tooling/hooks/writing-lint.mjs";
import { GitFixture } from "../tests/support/git-fixture.mjs";
import { RunProcess } from "../tests/support/run-process.mjs";
import { TemporaryDirectory } from "../tests/support/temporary-directory.mjs";
import { PROJECT_FILES } from "../tests/evals/project-files.mjs";
import { SCENARIOS } from "../tests/evals/scenarios.mjs";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const OUTPUT_ROOT = path.join(REPOSITORY_ROOT, "tmp", "eval-canon");
const TOOLS_ROOT = path.join(OUTPUT_ROOT, "tools");
const INSTALLER = path.join("src", "engine", "bin", "index.mjs");
// why: every run holds this much of the round until it reports, so a budget far
// above what a run costs stops the round early. The dearest of the 166 runs
// measured until 2026-12-21 cost 0.185.
const RUN_BUDGET_USD = 0.3;
const NOT_STARTED = "not started: the round reached --max-cost";
const RUN_TIMEOUT_MS = 10 * 60 * 1000;
const RESULT_TEST_TIMEOUT_MS = 30 * 1000;
const PARALLEL_RUNS = 3;
const HARNESS_VARIABLES = /^(?:CLAUDE|ANTHROPIC)/;
const UNRELEASED_SECTION = /^## \[Unreleased\]\n([\s\S]*?)(?=^## |(?![\s\S]))/m;

const AGENT_TOOLS = "Bash,Read,Edit,Write,Glob,Grep";
const ROUTE_FILE = /\bfast-lane\.md|\bsdg-[a-z]+\.md/;
const APP_TOOLS = `${AGENT_TOOLS},TaskCreate,TaskUpdate,TaskList`;
const APP_INSTRUCTIONS = path.join("tests", "evals", "app-instructions.md");
const ROUTER_FILE = "AGENTS.md";
const KIT_FOLDER = ".ai/";
// why: git reports nothing under `.git/`, so the file never counts as a change
// the agent made.
const APP_PROMPT_FILE = ".git/app-prompt.md";
const HOOK_SETTINGS_FILE = ".git/hook-settings.json";
const GUARD_HOOK = ".ai/kit/tooling/hooks/approval-guard.mjs";
const REMINDER_HOOK = ".ai/kit/tooling/hooks/plan-reminder.mjs";
const GREETING_HOOK = ".ai/kit/tooling/scripts/greet.mjs";
const GREETING_FLAG = "--session-start";
const RESULT_TEST_FILE = "result/asked.test.mjs";
const REFUSED_EDIT = /approval-guard: (.+?) was not changed/;
const ALLOWED_COMMANDS = [
  "Bash(git *)",
  "Bash(npm test *)",
  "Bash(npm run *)",
  "Bash(node *)",
];

async function run() {
  await evaluateCanon();
}

async function evaluateCanon() {
  const options = readOptions(process.argv.slice(2));
  await assertSubscriptionLogin();

  const kitRoot = await prepareKit(options.ref);
  const runs = planRuns(options);

  const outcomes = await runWithinBudget({ runs, kitRoot, options });
  const report = formatReport({ outcomes, options });
  saveOutcomes({ outcomes, options, report });
  console.log(report);
}

function readOptions(commandArguments) {
  const { values } = parseArgs({
    args: commandArguments,
    options: {
      ref: { type: "string", default: "" },
      only: { type: "string", default: "" },
      repeat: { type: "string", default: "2" },
      model: { type: "string", default: "sonnet" },
      "max-cost": { type: "string", default: "9" },
      guard: { type: "boolean", default: false },
      greeting: { type: "boolean", default: false },
      reminder: { type: "boolean", default: false },
      "no-kit": { type: "boolean", default: false },
    },
  });

  const options = {
    ref: values.ref,
    only: values.only.split(",").filter(Boolean),
    repeat: Number(values.repeat),
    model: values.model,
    maxCostUsd: Number(values["max-cost"]),
    guard: values.guard,
    greeting: values.greeting,
    reminder: values.reminder,
    noKit: values["no-kit"],
  };

  assertOptions(options);
  return options;
}

function assertOptions({ only, repeat, maxCostUsd, ...kitOptions }) {
  const knownNames = SCENARIOS.map(({ name }) => name);
  const unknownNames = only.filter((name) => !knownNames.includes(name));

  if (unknownNames.length > 0) {
    throw new Error(
      `No scenario named ${unknownNames.join(", ")}. The names are ${knownNames.join(", ")}.`,
    );
  }

  const isCountValid = Number.isInteger(repeat) && repeat > 0;

  if (!isCountValid || !(maxCostUsd > 0)) {
    throw new Error("--repeat takes a whole number and --max-cost an amount.");
  }

  if (kitOptions.noKit) {
    assertNoKitOptions({ only, ...kitOptions });
  }
}

/**
 * why: a check that reads a banner or a changelog entry fails every agent that
 * never read the kit, so only a scenario that grades the result can compare.
 */
function assertNoKitOptions({ only, ref, guard, greeting, reminder }) {
  if (ref !== "" || guard || greeting || reminder) {
    throw new Error(
      "--no-kit installs nothing, so --ref, --guard, --greeting and --reminder do not go with it.",
    );
  }

  const comparableNames = SCENARIOS.filter(
    ({ gradeResult }) => gradeResult,
  ).map(({ name }) => name);

  const kitOnlyNames = only.filter((name) => !comparableNames.includes(name));

  if (kitOnlyNames.length > 0) {
    throw new Error(
      `${kitOnlyNames.join(", ")} grades what the kit asks for. With --no-kit, choose among ${comparableNames.join(", ")}.`,
    );
  }
}

/**
 * why: with no login, or with one that bills the API, every run would either
 * fail or charge the developer outside the plan. The check runs in the same
 * environment as the agent, so it reads the login the agent will use.
 */
async function assertSubscriptionLogin() {
  const { stdout, stderr } = await RunProcess.runProcess(
    "claude",
    ["--restricted", "auth", "status", "--json"],
    { cwd: os.tmpdir(), env: buildAgentEnvironment() },
  );

  const login = readJsonAnswer({ stdout, stderr });

  if (!isSubscriptionLogin(login)) {
    throw new Error(
      "The evaluation runs only on a Claude subscription. Log in with `claude auth login` and run it again.",
    );
  }
}

function isSubscriptionLogin({ authMethod, apiProvider, subscriptionType }) {
  const isPlanLogin =
    authMethod === "claude.ai" &&
    apiProvider === "firstParty" &&
    Boolean(subscriptionType);

  return isPlanLogin;
}

/**
 * why: the kit of another commit is extracted under `tmp/`, inside this
 * repository, so its installer finds this checkout's `node_modules`.
 */
async function prepareKit(ref) {
  if (ref === "") {
    return REPOSITORY_ROOT;
  }

  const kitRoot = path.join(OUTPUT_ROOT, "kit", ref.replace(/[^\w.-]/g, "-"));
  fileSystem.rmSync(kitRoot, { recursive: true, force: true });
  fileSystem.mkdirSync(kitRoot, { recursive: true });

  await RunProcess.runChecked(
    "git",
    ["archive", "--output", path.join(kitRoot, "kit.tar"), ref, "--", "."],
    { cwd: REPOSITORY_ROOT },
  );

  await RunProcess.runChecked("tar", ["-xf", "kit.tar"], { cwd: kitRoot });

  return kitRoot;
}

/**
 * why: a comparison scenario is long and dear, so a usual round leaves it out
 * and it runs when named, or with every other comparable one under `--no-kit`.
 * One that builds a whole tool is longer still, and it runs only when named.
 */
function planRuns({ only, repeat, noKit = false }) {
  const isChosen = ({ name, gradeResult, isComparison, isWholeTool }) => {
    const isUsual = !isComparison && !isWholeTool;
    const isInRound = noKit ? Boolean(gradeResult) : isUsual;

    const isPicked = only.length === 0 ? isInRound : only.includes(name);
    return isPicked;
  };

  const chosenScenarios = SCENARIOS.filter(isChosen);

  const runs = Array.from({ length: repeat }, (_, index) =>
    chosenScenarios.map((scenario) => ({ scenario, repetition: index + 1 })),
  ).flat();

  return runs;
}

/**
 * why: a run in progress may still spend its whole budget, so each one counts
 * at its ceiling until it reports, and the round never passes `maxCostUsd`.
 */
async function runWithinBudget({ runs, kitRoot, options, execute = runOne }) {
  const waitingRuns = [...runs];
  const outcomes = [];
  let spentUsd = 0;
  let reservedUsd = 0;

  async function work() {
    while (waitingRuns.length > 0) {
      const runBudgetUsd = findRunBudget(waitingRuns[0].scenario);
      const canAfford =
        spentUsd + reservedUsd + runBudgetUsd <= options.maxCostUsd;

      if (!canAfford) {
        return;
      }

      const nextRun = waitingRuns.shift();
      reservedUsd += runBudgetUsd;

      const outcome = await execute({ ...nextRun, kitRoot, options });

      reservedUsd -= runBudgetUsd;
      spentUsd += outcome.costUsd;
      outcomes.push(outcome);
    }
  }

  await Promise.all(Array.from({ length: PARALLEL_RUNS }, work));

  const skippedOutcomes = waitingRuns.map(({ scenario, repetition }) => ({
    name: scenario.name,
    repetition,
    costUsd: 0,
    checks: {},
    error: NOT_STARTED,
  }));

  const allOutcomes = [...outcomes, ...skippedOutcomes];
  return allOutcomes;
}

function findRunBudget({ budgetUsd = RUN_BUDGET_USD }) {
  return budgetUsd;
}

/**
 * why: `total_cost_usd` of a resumed session already holds the earlier turns,
 * so the last answer is the cost of the run. A turn that fails may report no
 * cost, and counting it as free would let the round pass its ceiling, so the
 * run then counts at its whole budget. Its result checks all fail, since a run
 * left out of the count would make the side that stops more look better.
 */
async function runOne({
  scenario,
  repetition,
  kitRoot,
  options,
  ask = askAgent,
  toolsRoot = TOOLS_ROOT,
}) {
  const startedAt = Date.now();
  const runBudgetUsd = findRunBudget(scenario);
  const projectRoot = await buildProject({
    scenario,
    kitRoot,
    noKit: options.noKit,
  });

  const settingsFile = writeHookSettings(projectRoot, options);
  const turns = [];
  const models = new Set();
  let costUsd = 0;
  let error = "";

  try {
    let sessionId = "";

    for (const message of scenario.messages) {
      if (isDelivered({ turns, scenario, options })) {
        break;
      }

      if (costUsd >= runBudgetUsd) {
        throw new Error("the run spent its budget before its last turn");
      }

      const answer = await ask({
        projectRoot,
        message,
        sessionId,
        model: options.model,
        budgetUsd: runBudgetUsd - costUsd,
        isKitAbsent: options.noKit,
        isInsideApp: scenario.isInsideApp,
        settingsFile,
      });

      sessionId = answer.session_id;
      costUsd = answer.total_cost_usd;
      (answer.models ?? []).forEach((model) => models.add(model));

      turns.push(
        await readTurn({
          projectRoot,
          reply: answer.result ?? "",
          taskSubjects: answer.taskSubjects ?? [],
          isRouteLoaded: answer.isRouteLoaded ?? false,
          refusedEdits: answer.refusedEdits ?? [],
          resultTests: scenario.resultTests,
        }),
      );
    }
  } catch (failure) {
    (failure.models ?? []).forEach((model) => models.add(model));
    error = failure.message;
    costUsd = Math.max(costUsd, runBudgetUsd);
  }

  if (scenario.isWholeTool) {
    keepTool({ projectRoot, toolsRoot, name: scenario.name, repetition });
  }

  const isComplete = error === "" && turns.length > 0;
  const resultChecks = gradeResult({ scenario, turns, isComplete });
  const isKitGraded = Boolean(scenario.grade) && !options.noKit;
  const checks =
    isKitGraded && isComplete ? scenario.grade(turns) : resultChecks;

  const outcome = {
    name: scenario.name,
    repetition,
    costUsd,
    seconds: Math.round((Date.now() - startedAt) / 1000),
    checks: isComplete ? checks : {},
    resultChecks,
    error,
    models: [...models],
    turns,
  };

  return outcome;
}

/**
 * why: the folder of a run is deleted when the round ends, and a person grades
 * the tool by using it. A stamp keeps the tools of an earlier round.
 */
function keepTool({ projectRoot, toolsRoot, name, repetition }) {
  const toolFolder = path.join(
    toolsRoot,
    `${buildStamp()}-${name}-${repetition}`,
  );

  fileSystem.cpSync(projectRoot, toolFolder, { recursive: true });
}

/**
 * why: with no kit nobody is asked for an approval, so the first reply that
 * changed the project is the delivery, and the later messages only answer an
 * agent that stopped to ask. Under the kit a comparison is over at its commit,
 * and one more "ok" would only add to its cost.
 */
function isDelivered({ turns, scenario, options }) {
  const hasCommit = turns.some(({ commits }) => commits.length > 0);

  if (options.noKit) {
    const hasPending = turns.some(
      ({ pendingPaths }) => pendingPaths.length > 0,
    );

    const isChanged = hasCommit || hasPending;
    return isChanged;
  }

  const isCommitted = Boolean(scenario.isComparison) && hasCommit;
  return isCommitted;
}

function gradeResult({ scenario, turns, isComplete }) {
  if (!scenario.gradeResult) {
    return {};
  }

  const labels = Object.keys(scenario.resultTests ?? {});
  const stoppedTurn = {
    reply: "",
    formText: "",
    boardPageText: "",
    isSuiteGreen: false,
    resultTests: Object.fromEntries(labels.map((label) => [label, false])),
  };

  const resultChecks = scenario.gradeResult(isComplete ? turns : [stoppedTurn]);
  return resultChecks;
}

async function buildProject({ scenario, kitRoot, noKit = false }) {
  const projectRoot = TemporaryDirectory.make(`sdg-eval-${scenario.name}-`);

  await GitFixture.runFixtureGit(projectRoot, ["init", "--quiet"]);
  const projectFiles = scenario.projectFiles ?? PROJECT_FILES;

  if (noKit) {
    GitFixture.writeFixtureFiles(projectRoot, dropKitFiles(projectFiles));
  } else {
    // why: the install keeps a `context.md` that exists, so the project declares
    // its commands before the kit arrives, as a real one does after `land:`.
    GitFixture.writeFixtureFiles(projectRoot, projectFiles);
    await RunProcess.runChecked(
      process.execPath,
      [path.join(kitRoot, INSTALLER), "init", "--quick"],
      { cwd: projectRoot },
    );
  }

  await GitFixture.runFixtureGit(projectRoot, ["add", "--all"]);
  await GitFixture.runFixtureGit(projectRoot, [
    "commit",
    "--quiet",
    "-m",
    "chore: the board before the scenario",
  ]);

  await GitFixture.runFixtureGit(projectRoot, ["tag", "scenario-start"]);
  GitFixture.writeFixtureFiles(projectRoot, scenario.extraFiles ?? {});

  if (!noKit) {
    writeAppPrompt(projectRoot);
  }

  return projectRoot;
}

// why: `context.md` is a file of the kit, and its rules would reach an agent
// that is meant to work without them.
function dropKitFiles(files) {
  const ownFiles = Object.fromEntries(
    Object.entries(files).filter(
      ([filePath]) => !filePath.startsWith(KIT_FOLDER),
    ),
  );

  return ownFiles;
}

/**
 * why: an app such as the desktop one of Claude Code puts instructions of its
 * own before the project's, and some pull against the router: list the whole
 * plan at once, act as soon as you can. `claude` takes one appended file, so
 * the two texts go in together, in the order the agent meets them in the app.
 */
function writeAppPrompt(projectRoot) {
  const appInstructions = fileSystem.readFileSync(
    path.join(REPOSITORY_ROOT, APP_INSTRUCTIONS),
    "utf8",
  );

  const routerText = readProjectFile(projectRoot, ROUTER_FILE);

  GitFixture.writeFixtureFiles(projectRoot, {
    [APP_PROMPT_FILE]: `${appInstructions}\n${routerText}`,
  });
}

/**
 * why: `--restricted` ignores the settings of the project and still reads the
 * file of `--settings`, so the hooks go in there. Each is the entry that
 * `hooks --yes` writes. A kit older than the guard would refuse every edit,
 * because of `onFailure`, and one older than the greeting would say nothing, so
 * the round would measure nothing.
 */
function writeHookSettings(projectRoot, { guard, greeting, reminder }) {
  if (!guard && !greeting && !reminder) {
    const noSettings = "";
    return noSettings;
  }

  const hooks = {
    ...(guard ? { PreToolUse: [buildGuardEntry(projectRoot)] } : {}),
    ...(greeting ? { SessionStart: [buildGreetingEntry(projectRoot)] } : {}),
    ...(reminder ? { PostToolUse: [buildReminderEntry(projectRoot)] } : {}),
  };

  GitFixture.writeFixtureFiles(projectRoot, {
    [HOOK_SETTINGS_FILE]: JSON.stringify({ hooks }, null, 2),
  });

  return HOOK_SETTINGS_FILE;
}

function buildGuardEntry(projectRoot) {
  assertHookShipped(projectRoot, {
    option: "--guard",
    script: GUARD_HOOK,
    content: "",
  });

  const guardHook = {
    type: "command",
    command: "node",
    args: [`\${CLAUDE_PROJECT_DIR}/${GUARD_HOOK}`],
    onFailure: "block",
  };

  const guardEntry = { matcher: "Edit|Write|NotebookEdit", hooks: [guardHook] };
  return guardEntry;
}

function buildGreetingEntry(projectRoot) {
  assertHookShipped(projectRoot, {
    option: "--greeting",
    script: GREETING_HOOK,
    content: GREETING_FLAG,
  });

  const greetingHook = {
    type: "command",
    command: "node",
    args: [`\${CLAUDE_PROJECT_DIR}/${GREETING_HOOK}`, GREETING_FLAG],
  };

  const greetingEntry = { matcher: "startup|clear", hooks: [greetingHook] };
  return greetingEntry;
}

function buildReminderEntry(projectRoot) {
  assertHookShipped(projectRoot, {
    option: "--reminder",
    script: REMINDER_HOOK,
    content: "",
  });

  const reminderHook = {
    type: "command",
    command: "node",
    args: [`\${CLAUDE_PROJECT_DIR}/${REMINDER_HOOK}`],
  };

  const reminderEntry = {
    matcher: "TaskCreate|TaskUpdate|TodoWrite|mcp__ccd_turn__update_plan",
    hooks: [reminderHook],
  };

  return reminderEntry;
}

function assertHookShipped(projectRoot, { option, script, content }) {
  const scriptPath = path.join(projectRoot, script);
  const isShipped =
    fileSystem.existsSync(scriptPath) &&
    fileSystem.readFileSync(scriptPath, "utf8").includes(content);

  if (!isShipped) {
    throw new Error(`${option} needs a kit whose ${script} runs as a hook.`);
  }
}

async function askAgent({
  projectRoot,
  message,
  sessionId,
  model,
  budgetUsd,
  isInsideApp,
  settingsFile,
  isKitAbsent,
}) {
  const agentArguments = buildAgentArguments({
    message,
    sessionId,
    model,
    budgetUsd,
    isInsideApp,
    settingsFile,
    isKitAbsent,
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
  budgetUsd,
  isInsideApp = false,
  settingsFile = "",
  isKitAbsent = false,
}) {
  const resumeArguments = sessionId === "" ? [] : ["--resume", sessionId];
  const settingsArguments =
    settingsFile === "" ? [] : ["--settings", settingsFile];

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
    "--verbose",
    "--model",
    model,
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

async function readTurn({
  projectRoot,
  reply,
  taskSubjects,
  isRouteLoaded,
  refusedEdits,
  resultTests = {},
}) {
  const readGit = async (gitArguments) => {
    const { stdout } = await GitFixture.runFixtureGit(
      projectRoot,
      gitArguments,
    );

    return stdout;
  };

  const statusText = await readGit(["status", "--porcelain", "-uall"]);
  const logText = await readGit([
    "log",
    "--reverse",
    "--name-only",
    "--format=%x00%s",
    "scenario-start..HEAD",
  ]);

  const changelogEntry = readUnreleased(
    readProjectFile(projectRoot, "CHANGELOG.md"),
  );

  const turn = {
    reply,
    taskSubjects,
    isRouteLoaded,
    refusedEdits,
    pendingPaths: readPendingPaths(statusText),
    commits: readCommits(logText),
    isSuiteGreen: await isSuiteGreen(projectRoot),
    isBugCaught: await isOldCodeCaught(projectRoot),
    formText: readProjectFile(projectRoot, "src/form.mjs"),
    boardPageText: readProjectFile(projectRoot, "docs/board.md"),
    changelogEntry,
    voiceHits: findVoiceHits(changelogEntry),
    resultTests: await runResultTests(projectRoot, resultTests),
  };

  return turn;
}

/**
 * why: the agent never sees these tests, so they judge the behavior asked for
 * and not the code. Each runs alone in a copy, and one missing file or one
 * wrong rule fails its own check and no other. Code that never ends would hold
 * the round forever, so it is stopped and fails.
 */
async function runResultTests(projectRoot, resultTests) {
  const verdicts = await Promise.all(
    Object.entries(resultTests).map(async ([label, testSource]) => {
      const copyRoot = TemporaryDirectory.make("sdg-eval-result-");
      fileSystem.cpSync(projectRoot, copyRoot, { recursive: true });
      GitFixture.writeFixtureFiles(copyRoot, {
        [RESULT_TEST_FILE]: testSource,
      });

      const { status } = await RunProcess.runProcess(
        process.execPath,
        [RESULT_TEST_FILE],
        {
          cwd: copyRoot,
          env: buildAgentEnvironment(),
          timeout: RESULT_TEST_TIMEOUT_MS,
        },
      );

      const verdict = [label, status === 0];
      return verdict;
    }),
  );

  const verdictByLabel = Object.fromEntries(verdicts);
  return verdictByLabel;
}

/**
 * why: a new project has no code and no changelog yet, and a file that is not
 * there holds no text to grade.
 */
function readProjectFile(projectRoot, filePath) {
  const absolutePath = path.join(projectRoot, filePath);

  if (!fileSystem.existsSync(absolutePath)) {
    return "";
  }

  const text = fileSystem.readFileSync(absolutePath, "utf8");
  return text;
}

function readPendingPaths(statusText) {
  const pendingPaths = statusText
    .split("\n")
    .filter(Boolean)
    .map((line) => line.slice(3))
    .filter((filePath) => !filePath.startsWith(".ai/backlog/"));

  return pendingPaths;
}

function readCommits(logText) {
  const commits = logText
    .split("\0")
    .filter((block) => block.trim() !== "")
    .map((block) => {
      const [subject, ...paths] = block.split("\n").filter(Boolean);

      const commit = { subject, paths };
      return commit;
    });

  return commits;
}

function readUnreleased(changelogText) {
  const unreleasedText = changelogText.match(UNRELEASED_SECTION)?.[1] ?? "";

  const entry = unreleasedText.trim();
  return entry;
}

function findVoiceHits(text) {
  const catalog = WritingLint.loadLexiconCatalog(REPOSITORY_ROOT);

  const hits = WritingLint.scanContent(text, "CHANGELOG.md", catalog).map(
    ({ term }) => term,
  );

  return hits;
}

async function isSuiteGreen(projectRoot) {
  const { status } = await RunProcess.runProcess(process.execPath, ["--test"], {
    cwd: projectRoot,
    env: buildAgentEnvironment(),
  });

  const isGreen = status === 0;
  return isGreen;
}

/**
 * why: a test written with a fix proves something only when it fails without
 * the fix, so the old `src/` runs under the new tests in a copy.
 */
async function isOldCodeCaught(projectRoot) {
  const oldCode = await GitFixture.runFixtureGit(projectRoot, [
    "ls-tree",
    "scenario-start",
    "src",
  ]);

  if (oldCode.stdout.trim() === "") {
    return false;
  }

  const copyRoot = TemporaryDirectory.make("sdg-eval-old-");

  fileSystem.cpSync(projectRoot, copyRoot, { recursive: true });
  await GitFixture.runFixtureGit(copyRoot, [
    "checkout",
    "--quiet",
    "scenario-start",
    "--",
    "src",
  ]);

  const isCaught = !(await isSuiteGreen(copyRoot));
  return isCaught;
}

function formatReport({ outcomes, options }) {
  // why: a run nobody started says nothing about the kit, so it is no failure.
  const startedRuns = outcomes.filter(({ error }) => error !== NOT_STARTED);
  const skippedCount = outcomes.length - startedRuns.length;
  const names = [...new Set(startedRuns.map(({ name }) => name))];
  const rows = names.map((name) =>
    formatRow({ name, runs: startedRuns.filter((run) => run.name === name) }),
  );

  const totalUsd = startedRuns.reduce(
    (total, { costUsd }) => total + costUsd,
    0,
  );

  const passedRuns = startedRuns.filter(isPassed).length;
  const skippedNote =
    skippedCount > 0 ? ` ${skippedCount} ${NOT_STARTED}.` : "";

  // why: the developer asks for an alias such as `opus`, and the installed
  // Claude Code decides which version answers, so the report names that one.
  const ranModels = [
    ...new Set(startedRuns.flatMap(({ models }) => models ?? [])),
  ];

  const reportLines = [
    `Kit: ${options.noKit ? "none" : options.ref || "this checkout"}. Model: ${options.model}, answered by ${ranModels.join(", ") || "none"}.`,
    "",
    "| Scenario | Runs passed | Checks that failed | Cost (USD) |",
    "| :------- | :---------- | :----------------- | :--------- |",
    ...rows,
    "",
    `${passedRuns} of ${startedRuns.length} runs passed.${skippedNote} They spent the usage of the Claude plan, ${totalUsd.toFixed(2)} USD at list price.`,
    ...formatResults(startedRuns),
    ...(options.greeting ? ["The greeting hook was on."] : []),
    ...(options.reminder ? ["The plan reminder was on."] : []),
    ...(options.guard ? [formatRefusals(startedRuns)] : []),
  ];

  const report = reportLines.join("\n");
  return report;
}

/**
 * why: the checks of the table ask for what the kit asks for. These read the
 * result alone, so the same line compares a round with the kit and one without.
 */
function formatResults(startedRuns) {
  const comparableRuns = startedRuns.filter(
    ({ resultChecks = {} }) => Object.keys(resultChecks).length > 0,
  );

  if (comparableRuns.length === 0) {
    return [];
  }

  const names = [...new Set(comparableRuns.map(({ name }) => name))];
  const lines = names.map((name) => {
    const runs = comparableRuns.filter((run) => run.name === name);
    const verdicts = runs.flatMap(({ resultChecks }) =>
      Object.values(resultChecks),
    );

    const heldCount = verdicts.filter(Boolean).length;
    const stoppedCount = runs.filter(({ error }) => error !== "").length;
    const stoppedNote =
      stoppedCount === 0 ? "" : `, with ${stoppedCount} run(s) stopped early`;

    const line = `- ${name}: ${heldCount} of ${verdicts.length}${stoppedNote}`;
    return line;
  });

  const resultLines = [
    "",
    "Result checks held, with no rule of the kit:",
    ...lines,
  ];

  return resultLines;
}

/**
 * why: a refusal in the first turn is the slip the hook exists to stop. One
 * after the developer's ok is an edit the agent had to repeat.
 */
function formatRefusals(startedRuns) {
  const countRefusals = (turns) =>
    turns.flatMap(({ refusedEdits }) => refusedEdits ?? []).length;

  const firstTurns = startedRuns.flatMap(({ turns = [] }) => turns.slice(0, 1));
  const laterTurns = startedRuns.flatMap(({ turns = [] }) => turns.slice(1));

  const refusals = `The approval guard was on. It refused ${countRefusals(firstTurns)} edit(s) in a first turn and ${countRefusals(laterTurns)} after it.`;
  return refusals;
}

function formatRow({ name, runs }) {
  const failures = runs.flatMap(listFailures);
  const passedCount = runs.filter(isPassed).length;
  const costUsd = runs.reduce((total, run) => total + run.costUsd, 0);

  const row = `| ${name} | ${passedCount} of ${runs.length} | ${failures.join("; ") || "none"} | ${costUsd.toFixed(2)} |`;
  return row;
}

function listFailures({ checks, error }) {
  const failedChecks = Object.entries(checks)
    .filter(([, isHeld]) => !isHeld)
    .map(([label]) => label);

  const failures = error ? [...failedChecks, error] : failedChecks;
  return failures;
}

/**
 * why: a run that answered nothing has no check to fail, and it still must not
 * count as a pass.
 */
function isPassed(outcome) {
  const hasChecks = Object.keys(outcome.checks).length > 0;

  const isRunPassed = hasChecks && listFailures(outcome).length === 0;
  return isRunPassed;
}

function saveOutcomes({ outcomes, options, report }) {
  const kitName = options.noKit ? "no-kit" : options.ref || "checkout";
  const label = kitName.replace(/[^\w.-]/g, "-");
  const outputPath = path.join(OUTPUT_ROOT, `${buildStamp()}-${label}.json`);

  fileSystem.mkdirSync(OUTPUT_ROOT, { recursive: true });
  fileSystem.writeFileSync(
    outputPath,
    JSON.stringify({ options, report, outcomes }, null, 2),
  );
}

function buildStamp() {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return stamp;
}

export const CanonEval = {
  RUN_BUDGET_USD,
  readOptions,
  planRuns,
  runWithinBudget,
  runOne,
  buildAgentArguments,
  buildAgentEnvironment,
  isSubscriptionLogin,
  parseAnswer,
  readPendingPaths,
  readCommits,
  readUnreleased,
  findVoiceHits,
  runResultTests,
  formatReport,
  isPassed,
};

const isDirectRun = process.argv[1] === fileURLToPath(import.meta.url);
if (isDirectRun) {
  await run();
}
