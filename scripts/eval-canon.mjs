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
 *                         [--reminder] [--pointer] [--watch] [--shell] [--no-kit]
 *                         [--effort <level>] [--code-model <name>]
 *                         [--run-budget <amount>]
 *
 * `--no-kit` plays the scenarios that grade the result alone, in a project with
 * no guide at all, to compare with the same scenarios under the kit.
 *
 * `--guard` turns the `approval-guard` hook of the kit on, and the report counts
 * the edits it refused. `--greeting` turns the greeting hook of the kit on,
 * and `--reminder` the one that answers a task list posted before the approval.
 * `--pointer` turns on `guide-first`, which sends the agent to the guide.
 * `--watch` turns on `shell-watch`, and the report counts the runs it warned.
 * `--shell` lets the agent run the commands that write a file, such as `sed`.
 *
 * `--effort` sets the effort of the agent. `--code-model` hands the message that
 * starts the code to another model, in the same conversation, and the rest stays
 * with `--model`. `--run-budget` takes the place of the budget of each run.
 *
 * It spends tokens on every run, so no hook and no CI job calls it. A run asks
 * `claude` to stop at RUN_BUDGET_USD, or at the budget of its scenario, and a round starts no run that could pass
 * `--max-cost`. It refuses to start unless `claude` is logged in to a subscription.
 *
 * The agent runs commands on this machine with nobody watching, so its reach is
 * small: a temporary folder, a repository with no remote, no settings or MCP
 * servers of the developer. Unasked, it runs `git`, `npm`, `node`, and the
 * read-only and file commands Claude Code allows inside that folder. A scenario
 * with `isNodeRefused` leaves `node` out. The method
 * and the dated scores are in `docs/reference/CANON-EVAL.md`.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { RunProcess } from "../tests/support/run-process.mjs";
import { SCENARIOS } from "../tests/evals/scenarios.mjs";
import { EvalOptions } from "./eval-canon-options.mjs";
import { EvalAgent } from "./eval-canon-agent.mjs";
import { EvalProject } from "./eval-canon-project.mjs";
import { EvalTurn } from "./eval-canon-turn.mjs";
import { EvalReport } from "./eval-canon-report.mjs";
import { EvalFiles } from "./eval-canon-files.mjs";

const { readOptions } = EvalOptions;
const {
  askAgent,
  buildAgentArguments,
  buildAgentEnvironment,
  parseAnswer,
  readJsonAnswer,
} = EvalAgent;
const {
  buildProject,
  openNextConversation,
  readKeptMemory,
  removeKeptMemory,
  writeHookSettings,
} = EvalProject;
const {
  readTurn,
  runResultTests,
  readPendingPaths,
  readCommits,
  readUnreleased,
  findVoiceHits,
} = EvalTurn;
const { NOT_STARTED, formatReport, isPassed } = EvalReport;
const { REPOSITORY_ROOT } = EvalFiles;

const OUTPUT_ROOT = path.join(REPOSITORY_ROOT, "tmp", "eval-canon");
const TOOLS_ROOT = path.join(OUTPUT_ROOT, "tools");
// why: every run holds this much of the round until it reports, so a budget far
// above what a run costs stops the round early. The dearest of the 166 runs
// measured until 2026-12-21 cost 0.185.
const RUN_BUDGET_USD = 0.3;
const PARALLEL_RUNS = 3;

async function run() {
  await evaluateCanon();
}

async function evaluateCanon() {
  const options = readOptions(process.argv.slice(2));
  const runs = planRuns(options);
  assertRoundStarts({ runs, options });
  await assertSubscriptionLogin();

  const kitRoot = await prepareKit(options.ref);

  const outcomes = await runWithinBudget({ runs, kitRoot, options });
  const report = formatReport({ outcomes, options });
  saveOutcomes({ outcomes, options, report });
  console.log(report);
}

/**
 * why: each run holds its whole budget until it reports, so a ceiling under
 * one budget starts nothing, and the round ended on "0 of 0 runs passed" with
 * exit 0, which reads as a round that ran.
 */
function assertRoundStarts({ runs, options }) {
  if (runs.length === 0) {
    throw new Error("No scenario matches --only, so no run would start.");
  }

  const firstBudgetUsd = findRunBudget(runs[0].scenario, options);

  if (firstBudgetUsd > options.maxCostUsd) {
    throw new Error(
      `--max-cost ${options.maxCostUsd} is under the ${firstBudgetUsd} USD the first run holds, so no run would start. Raise --max-cost, or lower what a run holds with --run-budget.`,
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
function planRuns({
  only,
  repeat,
  noKit = false,
  shell = false,
  pointer = false,
}) {
  const isChosen = ({ name, gradeResult, ...kind }) => {
    const { isComparison, isWholeTool, isShellOnly } = kind;
    const isPointerOnly = kind.isRouterHidden || Boolean(kind.keptMemoryFiles);
    const isWaiting = (isShellOnly && !shell) || (isPointerOnly && !pointer);
    const isUsual = !isComparison && !isWholeTool && !isWaiting;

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
      const runBudgetUsd = findRunBudget(waitingRuns[0].scenario, options);
      const canAfford =
        spentUsd + reservedUsd + runBudgetUsd <= options.maxCostUsd;

      if (!canAfford) {
        return;
      }

      const nextRun = waitingRuns.shift();
      reservedUsd += runBudgetUsd;

      const outcome = await execute({ ...nextRun, kitRoot, options }).catch(
        (failure) => describeCrash(nextRun, runBudgetUsd, failure),
      );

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

// why: the other runs were paid for, so one that breaks is a failed run and not
// the end of the round; what it spent is unknown, so it counts whole.
function describeCrash({ scenario, repetition }, runBudgetUsd, failure) {
  const crashedOutcome = {
    name: scenario.name,
    repetition,
    costUsd: runBudgetUsd,
    checks: {},
    error: failure.message,
    models: [],
    turns: [],
  };

  return crashedOutcome;
}

function findRunBudget({ budgetUsd = RUN_BUDGET_USD }, { runBudgetUsd }) {
  const chosenBudgetUsd = runBudgetUsd > 0 ? runBudgetUsd : budgetUsd;
  return chosenBudgetUsd;
}

/**
 * why: `total_cost_usd` of a resumed session already holds the earlier turns,
 * so the last answer is the cost of its conversation, and a run with several
 * adds them up. A turn that fails may report no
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
  const runBudgetUsd = findRunBudget(scenario, options);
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
    let earlierUsd = 0;

    for (const [index, message] of scenario.messages.entries()) {
      if (isDelivered({ turns, scenario, options })) {
        break;
      }

      if (costUsd >= runBudgetUsd) {
        throw new Error("the run spent its budget before its last turn");
      }

      if (scenario.isNewConversationEach) {
        sessionId = "";
        earlierUsd = costUsd;
      }

      const answer = await ask({
        projectRoot,
        message,
        sessionId,
        model: chooseModel({ scenario, index, options }),
        effort: options.effort,
        budgetUsd: runBudgetUsd - costUsd,
        isKitAbsent: options.noKit || Boolean(scenario.isRouterHidden),
        isInsideApp: scenario.isInsideApp,
        isShellOpen: options.shell,
        isNodeRefused: scenario.isNodeRefused,
        settingsFile,
      });

      sessionId = answer.session_id;
      costUsd = earlierUsd + answer.total_cost_usd;
      (answer.models ?? []).forEach((model) => models.add(model));

      const turn = await readTurn({
        projectRoot,
        reply: answer.result ?? "",
        taskSubjects: answer.taskSubjects ?? [],
        isRouteLoaded: answer.isRouteLoaded ?? false,
        refusedEdits: answer.refusedEdits ?? [],
        warnedPaths: answer.warnedPaths ?? [],
        trail: answer.trail ?? [],
        watchedPaths: scenario.watchedPaths,
        resultTests: scenario.resultTests,
      });

      turns.push({ ...turn, ...readKeptMemory(projectRoot) });
    }

    if (scenario.keptMemoryFiles && options.pointer) {
      openNextConversation(projectRoot);
      turns.push({ ...turns.pop(), ...readKeptMemory(projectRoot) });
    }
  } catch (failure) {
    (failure.models ?? []).forEach((model) => models.add(model));
    error = failure.message;
    costUsd = Math.max(costUsd, runBudgetUsd);
  }

  removeKeptMemory(projectRoot, scenario);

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

function chooseModel({ scenario, index, options }) {
  const isCodeTurn = index === scenario.codeMessage && options.codeModel;

  const model = isCodeTurn ? options.codeModel : options.model;
  return model;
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
  const isStopped = turns.length > 0 && Boolean(scenario.isOver?.(turns));

  const isEnded = isCommitted || isStopped;
  return isEnded;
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
  assertRoundStarts,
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
