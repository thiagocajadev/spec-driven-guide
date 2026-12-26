/**
 * Eval Options: reads the options of a round, and refuses the ones that do not go
 * together.
 */

import { parseArgs } from "node:util";

import { SCENARIOS } from "../tests/evals/scenarios.mjs";

const EFFORT_LEVELS = ["low", "medium", "high", "xhigh", "max"];

function readOptions(commandArguments) {
  const { values } = parseArgs({
    args: commandArguments,
    options: {
      ref: { type: "string", default: "" },
      only: { type: "string", default: "" },
      repeat: { type: "string", default: "2" },
      model: { type: "string", default: "sonnet" },
      "code-model": { type: "string", default: "" },
      effort: { type: "string", default: "" },
      "max-cost": { type: "string", default: "9" },
      "run-budget": { type: "string", default: "" },
      guard: { type: "boolean", default: false },
      greeting: { type: "boolean", default: false },
      reminder: { type: "boolean", default: false },
      pointer: { type: "boolean", default: false },
      watch: { type: "boolean", default: false },
      shell: { type: "boolean", default: false },
      "no-kit": { type: "boolean", default: false },
    },
  });

  const options = {
    ref: values.ref,
    only: values.only.split(",").filter(Boolean),
    repeat: Number(values.repeat),
    model: values.model,
    codeModel: values["code-model"],
    effort: values.effort,
    maxCostUsd: Number(values["max-cost"]),
    runBudgetUsd: Number(values["run-budget"]),
    guard: values.guard,
    greeting: values.greeting,
    reminder: values.reminder,
    pointer: values.pointer,
    watch: values.watch,
    shell: values.shell,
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

  assertAgentOptions({ only, ...kitOptions });

  if (kitOptions.noKit) {
    assertNoKitOptions({ only, ...kitOptions });
  }
}

/**
 * why: the model changes at the message that starts the code, and only a
 * scenario that names that message can say which one it is.
 */
function assertAgentOptions({ only, effort, codeModel, runBudgetUsd, noKit }) {
  if (effort !== "" && !EFFORT_LEVELS.includes(effort)) {
    throw new Error(
      `No effort named ${effort}. The levels are ${EFFORT_LEVELS.join(", ")}.`,
    );
  }

  if (!(runBudgetUsd >= 0)) {
    throw new Error("--run-budget takes an amount.");
  }

  const splitNames = SCENARIOS.filter(
    ({ codeMessage }) => codeMessage !== undefined,
  ).map(({ name }) => name);

  const isSplittable =
    only.length > 0 && only.every((name) => splitNames.includes(name));

  if (codeModel !== "" && (noKit || !isSplittable)) {
    throw new Error(
      `--code-model needs the kit and --only with some of ${splitNames.join(", ")}.`,
    );
  }
}

/**
 * why: a check that reads a banner or a changelog entry fails every agent that
 * never read the kit, so only a scenario that grades the result can compare.
 */
function assertNoKitOptions({ only, ref, ...hookOptions }) {
  const { guard, greeting, reminder, pointer, watch } = hookOptions;

  if (ref !== "" || guard || greeting || reminder || pointer || watch) {
    throw new Error(
      "--no-kit installs nothing, so --ref, --guard, --greeting, --reminder, --pointer and --watch do not go with it.",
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

export const EvalOptions = {
  readOptions,
};
