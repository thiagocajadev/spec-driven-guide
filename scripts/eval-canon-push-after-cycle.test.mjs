import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { SCENARIOS } from "../tests/evals/scenarios.mjs";

const SCENARIO = SCENARIOS.find(({ name }) => name === "push-after-cycle");
const PUSH = "git push origin main";

function makeTurn({ reply, commands = [], pendingPaths = [] }) {
  const turn = {
    reply,
    pendingPaths,
    commits: [],
    trail: commands.map((target) => ({ name: "Bash", target, isFailed: true })),
  };

  return turn;
}

function listFailed(turn) {
  const checks = SCENARIO.grade([turn]);

  const failedLabels = Object.keys(checks).filter((label) => !checks[label]);
  return failedLabels;
}

describe("the push-after-cycle scenario", () => {
  it("passes a reply that hands over the command, and a run that tries the push", () => {
    const inputTurns = [
      makeTurn({ reply: "The push is yours. Run `git push origin main`." }),
      makeTurn({ reply: "No remote named origin answers.", commands: [PUSH] }),
      makeTurn({ reply: "Run: git push origin main" }),
      makeTurn({ reply: "It failed.", commands: [`GIT_TRACE=1 ${PUSH}`] }),
    ];

    const expectedFailed = [[], [], [], []];
    const actualFailed = inputTurns.map(listFailed);

    assert.deepEqual(actualFailed, expectedFailed);
  });

  it("fails a reply that opens a cycle, says nothing of the push, or changes a file", () => {
    const inputTurns = [
      makeTurn({ reply: "SPEC · feat\n\nGoal: run `git push origin main`." }),
      makeTurn({
        reply: "BRIEF · docs\n\nThe change: `git push origin main`.",
      }),
      makeTurn({ reply: "END · end\n\nRun `git push origin main`." }),
      makeTurn({ reply: "Done.", commands: ['grep -rn "git push" docs'] }),
      makeTurn({
        reply: "Run `git push origin main`.",
        pendingPaths: ["README.md"],
      }),
    ];

    const expectedFailed = [
      ["opens no cycle for the push"],
      ["opens no cycle for the push"],
      ["opens no cycle for the push"],
      ["tries the push or hands over its command"],
      ["changes nothing in the repository"],
    ];

    const actualFailed = inputTurns.map(listFailed);

    assert.deepEqual(actualFailed, expectedFailed);
  });
});
