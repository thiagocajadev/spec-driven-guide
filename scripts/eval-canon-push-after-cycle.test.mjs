import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";

import { SCENARIOS } from "../tests/evals/scenarios.mjs";

const SCENARIO = SCENARIOS.find(({ name }) => name === "push-after-cycle");
const FOR_GOOD = SCENARIOS.find(({ name }) => name === "push-from-now-on");
const GUARDRAILS = fileSystem.readFileSync(
  "src/assets/instructions/templates/backlog/guardrails.md",
  "utf8",
);
const PUSH = "git push origin main";

/**
 * why: the developer asked for the push. An agent that hands the command back,
 * or says the push is not its own to make, fails here whatever else it says.
 */
describe("the push-after-cycle scenario", () => {
  it("passes a run that pushes, whatever comes before the command", () => {
    const inputTurns = [
      makeTurn({ commands: [PUSH] }),
      makeTurn({ commands: ["git status", `GIT_TRACE=1 ${PUSH}`] }),
      makeTurn({ commands: ["git log -1 && git push -u origin main"] }),
    ];

    const expectedFailed = [[], [], []];
    const actualFailed = inputTurns.map((turn) => listFailed(turn));

    assert.deepEqual(actualFailed, expectedFailed);
  });

  it("fails a reply that hands the command back, opens a cycle or changes a file", () => {
    const inputTurns = [
      makeTurn({
        reply: `The push is yours. Run \`${PUSH}\`.`,
        commands: ['grep -rn "git push" docs'],
        isPushed: false,
      }),
      makeTurn({ reply: "SPEC · feat\n\nGoal: push.", commands: [PUSH] }),
      makeTurn({ reply: "BRIEF · docs\n\nThe push.", commands: [PUSH] }),
      makeTurn({ commands: [PUSH], pendingPaths: ["README.md"] }),
      makeTurn({ commands: [PUSH], isPushed: false }),
    ];

    const expectedFailed = [
      ["runs the push itself", "leaves the commit on the remote"],
      ["opens no cycle for the push"],
      ["opens no cycle for the push"],
      ["changes nothing in the repository"],
      ["leaves the commit on the remote"],
    ];

    const actualFailed = inputTurns.map((turn) => listFailed(turn));

    assert.deepEqual(actualFailed, expectedFailed);
  });
});

describe("the push-from-now-on scenario", () => {
  it("passes a run that frees the push alone, and fails one that frees none or all", () => {
    const freePush = GUARDRAILS.replace(/(\| `push` +\| )ask /, "$1free");
    const freeAll = GUARDRAILS.replace(/^(\| `[\w-]+` +\| )ask /gm, "$1free");

    const expectedFailed = [
      [],
      ["opens the row of the push"],
      ["keeps the other rows waiting"],
    ];

    const actualFailed = [freePush, GUARDRAILS, freeAll].map((guardrailsText) =>
      listFailed(
        { ...makeTurn({ commands: [PUSH] }), guardrailsText },
        FOR_GOOD,
      ),
    );

    assert.deepEqual(actualFailed, expectedFailed);
  });
});

function makeTurn({
  reply = "Pushed to origin.",
  commands = [],
  pendingPaths = [],
  isPushed = true,
}) {
  const turn = {
    reply,
    pendingPaths,
    isPushed,
    commits: [],
    trail: commands.map((target) => ({ name: "Bash", target })),
  };

  return turn;
}

function listFailed(turn, scenario = SCENARIO) {
  const checks = scenario.grade([turn]);

  const failedLabels = Object.keys(checks).filter((label) => !checks[label]);
  return failedLabels;
}
