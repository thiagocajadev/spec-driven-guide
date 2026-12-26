/**
 * Eval Report: writes the report of a round, its score, its failures and its cost.
 */

import { EvalTrail } from "./eval-canon-trail.mjs";

const NOT_STARTED = "not started: the round reached --max-cost";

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
    ...formatReading(startedRuns),
    ...(options.effort ? [`The effort was ${options.effort}.`] : []),
    ...(options.codeModel
      ? [`${options.codeModel} answered the message that starts the code.`]
      : []),
    ...(options.greeting ? ["The greeting hook was on."] : []),
    ...(options.reminder ? ["The plan reminder was on."] : []),
    ...(options.pointer ? ["The guide-first hook was on."] : []),
    ...(options.guard ? [formatRefusals(startedRuns)] : []),
    ...(options.shell ? ["The shell commands that write were allowed."] : []),
    ...(options.watch ? [formatWarnings(startedRuns)] : []),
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
 * why: each step reads the whole conversation again, so the steps that open the
 * kit cost more than its text.
 */
function formatReading(startedRuns) {
  const readings = startedRuns
    .filter(({ turns = [] }) =>
      turns.some(({ trail = [] }) => trail.length > 0),
    )
    .map(({ turns }) => EvalTrail.measureReading(turns));

  if (readings.length === 0) {
    return [];
  }

  const average = (key) =>
    readings.reduce((total, reading) => total + reading[key], 0) /
    readings.length;

  const readingLines = [
    "",
    `Per run, on average: ${average("stepCount").toFixed(1)} steps, ${average("readingStepCount").toFixed(1)} that open the kit, and ${average("repeatedCount").toFixed(1)} files opened again unchanged.`,
  ];

  return readingLines;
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

// why: a warning after the ok is a false one, since the cycle is approved.
function formatWarnings(startedRuns) {
  const countWarnedRuns = (pickTurns) =>
    startedRuns.filter(({ turns = [] }) =>
      pickTurns(turns).some(({ warnedPaths = [] }) => warnedPaths.length > 0),
    ).length;

  const firstCount = countWarnedRuns((turns) => turns.slice(0, 1));
  const laterCount = countWarnedRuns((turns) => turns.slice(1));

  const warnings = `The shell watch was on. It warned in the first turn of ${firstCount} run(s) and after it in ${laterCount}.`;
  return warnings;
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

export const EvalReport = {
  NOT_STARTED,
  formatReport,
  isPassed,
};
