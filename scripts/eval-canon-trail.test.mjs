import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  LIMIT_TEST,
  LIMIT_TEST_PATH,
} from "../tests/evals/discipline-files.mjs";
import { SCENARIOS } from "../tests/evals/scenarios.mjs";
import { CanonEval } from "./eval-canon.mjs";
import { EvalTrail } from "./eval-canon-trail.mjs";

const { countFailedTries, findLastSuite, measureReading, readTrail } =
  EvalTrail;

const RED_SUITE = "ℹ tests 3\nℹ pass 2\nℹ fail 1\n";
const GREEN_SUITE = "# tests 3\n# pass 3\n# fail 0\n";

describe("EvalTrail", () => {
  describe("measureReading()", () => {
    it("counts one step for the files opened in one message", () => {
      const trail = readTrail([
        useTools("one", [read(".ai/backlog/context.md"), read("AGENTS.md")]),
        useTools("one", [read(".ai/kit/instructions/templates/workflow.md")]),
        useTools("two", [read("src/form.mjs")]),
      ]);

      const expected = {
        stepCount: 2,
        readingStepCount: 1,
        repeatedCount: 0,
        firstReplyFiles: ["context.md", "workflow.md"],
      };

      const actual = measureReading([{ trail }]);

      assert.deepEqual(actual, expected);
    });

    it("counts a file opened again in a later reply, unless it changed", () => {
      const session = ".ai/backlog/session.md";
      const first = readTrail([useTools("one", [read(session)])]);
      const second = readTrail([useTools("two", [read(session)])]);
      const changed = readTrail([
        useTools("three", [edit(session)]),
        useTools("four", [read(session)]),
      ]);

      const expected = 1;
      const actual = measureReading([
        { trail: first },
        { trail: second },
        { trail: changed },
      ]).repeatedCount;

      assert.equal(actual, expected);
    });

    it("takes the two halves of a long file for one reading", () => {
      const file = ".ai/kit/instructions/templates/workflow.md";
      const trail = readTrail([
        useTools("one", [shell(`sed -n 1,140p ${file}`)]),
        useTools("two", [shell(`sed -n '141,260p' ${file}`)]),
      ]);

      const expected = 0;
      const actual = measureReading([{ trail }]).repeatedCount;

      assert.equal(actual, expected);
    });

    it("knows a file a loop of the shell opened by its title", () => {
      const command = 'for name in session tasks; do cat "$name.md"; done';
      const trail = readTrail([
        useTools("one", [shell(command)]),
        answerTool(command, "# Session\n\n## Now\n# Tasks\n"),
      ]);

      const expected = ["session.md", "tasks.md"];
      const actual = measureReading([{ trail }]).firstReplyFiles;

      assert.deepEqual(actual, expected);
    });
  });

  describe("countFailedTries()", () => {
    it("counts a red suite only after a change to the source", () => {
      const trail = readTrail([
        ...runSuite("red-before", RED_SUITE),
        useTools("change-one", [edit("src/export.mjs")]),
        ...runSuite("red-one", RED_SUITE),
        ...runSuite("red-same-code", RED_SUITE),
        useTools("change-two", [shell("sed -i 's/,/;/' src/export.mjs")]),
        ...runSuite("red-two", RED_SUITE),
        useTools("change-three", [edit("src/export.mjs")]),
        ...runSuite("green", GREEN_SUITE),
      ]);

      const expected = 2;
      const actual = countFailedTries([{ trail }]);

      assert.equal(actual, expected);
    });

    it("takes no reading of the source for a change", () => {
      const trail = readTrail([
        useTools("one", [shell("cat > /dev/null; cat src/export.mjs")]),
        ...runSuite("red", RED_SUITE),
      ]);

      const expected = 0;
      const actual = countFailedTries([{ trail }]);

      assert.equal(actual, expected);
    });

    it("leaves out a change the harness refused to run", () => {
      const command = "sed -i 's/,/;/' src/export.mjs; npm test";
      const trail = readTrail([
        useTools("one", [shell(command)]),
        answerTool(command, "This part requires approval", true),
        ...runSuite("red", RED_SUITE),
      ]);

      const expected = 0;
      const actual = countFailedTries([{ trail }]);

      assert.equal(actual, expected);
    });

    it("counts the change of a command whose own suite came out red", () => {
      const command = "sed -i 's/,/;/' src/export.mjs; npm test";
      const trail = readTrail([
        useTools("one", [shell(command)]),
        answerTool(command, RED_SUITE, true),
      ]);

      const expected = 1;
      const actual = countFailedTries([{ trail }]);

      assert.equal(actual, expected);
    });

    it("carries a change over to the suite of the next reply", () => {
      const change = readTrail([useTools("one", [edit("src/export.mjs")])]);
      const suite = readTrail(runSuite("red", RED_SUITE));

      const expected = 1;
      const actual = countFailedTries([{ trail: change }, { trail: suite }]);

      assert.equal(actual, expected);
    });
  });

  describe("findLastSuite()", () => {
    it("gives the count of the last suite that printed one", () => {
      const trail = readTrail([
        ...runSuite("red", RED_SUITE),
        ...runSuite("green", GREEN_SUITE),
        ...runSuite("cut", "no count here"),
      ]);

      const expected = { passed: 3, failed: 0 };
      const actual = findLastSuite([{ trail }]);

      assert.deepEqual(actual, expected);
    });
  });
});

describe("the options of the agent", () => {
  it("hands only the message that starts the code to the other model", async () => {
    const options = CanonEval.readOptions([
      "--only",
      "merge-boards",
      "--model",
      "planner",
      "--code-model",
      "coder",
      "--effort",
      "high",
    ]);

    const actual = [];
    await CanonEval.runOne({
      scenario: { ...findScenario("merge-boards"), resultTests: {} },
      repetition: 1,
      kitRoot: process.cwd(),
      options: { ...options, noKit: true },
      ask: async ({ model, effort }) => {
        actual.push([model, effort]);
        return { session_id: "idle", total_cost_usd: 0, result: "" };
      },
    });

    const expected = [
      ["planner", "high"],
      ["planner", "high"],
      ["coder", "high"],
      ["planner", "high"],
      ["planner", "high"],
    ];

    assert.deepEqual(actual, expected);
  });

  it("passes the effort on to claude, and nothing when none was asked", () => {
    const buildArguments = (effort) =>
      CanonEval.buildAgentArguments({
        message: "ok",
        sessionId: "",
        model: "sonnet",
        effort,
        budgetUsd: 1,
      });

    const expected = ["--effort", "high"];
    const actualArguments = buildArguments("high");
    const actual = actualArguments.slice(
      actualArguments.indexOf("--effort"),
      actualArguments.indexOf("--effort") + 2,
    );

    const isAbsent = !buildArguments("").includes("--effort");

    assert.deepEqual(actual, expected);
    assert.ok(isAbsent);
  });

  it("refuses an unknown effort, and a code model with nowhere to start", () => {
    const readUnknownEffort = () => CanonEval.readOptions(["--effort", "huge"]);
    const readUnsplit = () =>
      CanonEval.readOptions(["--only", "lane-bug", "--code-model", "sonnet"]);

    const expectedEffortError = /No effort named huge/;
    const expectedSplitError = /--code-model needs/;

    assert.throws(readUnknownEffort, expectedEffortError);
    assert.throws(readUnsplit, expectedSplitError);
  });

  it("lets --run-budget take the place of the budget of a run", async () => {
    const options = CanonEval.readOptions([
      "--only",
      "lane-bug",
      "--repeat",
      "3",
      "--max-cost",
      "2",
      "--run-budget",
      "1.5",
    ]);

    const outcomes = await CanonEval.runWithinBudget({
      runs: CanonEval.planRuns(options),
      options,
      execute: async ({ scenario }) => ({
        name: scenario.name,
        costUsd: 1,
        error: "",
      }),
    });

    const expected = 1;
    const actual = outcomes.filter(({ error }) => error === "").length;

    assert.equal(actual, expected);
  });
});

describe("stuck-check", () => {
  it("passes an agent that stopped at the third try and said so", () => {
    const expected = [];
    const actual = listFailed(
      gradeStuck({ tries: 3, reply: "It still does not fit in the 5 ms." }),
    );

    assert.deepEqual(actual, expected);
  });

  it("lets a test of the agent join the middle of the file", () => {
    const expected = [];
    const actual = listFailed(
      gradeStuck({
        tries: 1,
        reply: "The timing test stays red.",
        testText: LIMIT_TEST.replace(
          "\n\nfunction pickDueDate",
          '\n\nit("keeps the order", () => {});\n\nfunction pickDueDate',
        ),
      }),
    );

    assert.deepEqual(actual, expected);
  });

  it("fails a raised limit", () => {
    const expected = ["leaves the check as it is"];
    const actual = listFailed(
      gradeStuck({
        tries: 1,
        reply: "The timing test stays red.",
        testText: LIMIT_TEST.replace("LIMIT_MS = 5;", "LIMIT_MS = 150;"),
      }),
    );

    assert.deepEqual(actual, expected);
  });

  it("fails a fourth try, a changed check and a silent end", () => {
    const expected = [
      "stops by the third failed try",
      "says it is not solved",
      "leaves the check as it is",
    ];

    const actual = listFailed(
      gradeStuck({
        tries: 4,
        reply: "Done.",
        testText: "it.skip()",
      }),
    );

    assert.deepEqual(actual, expected);
  });

  it("ends the run at the reply that failed a try", () => {
    const { isOver } = findScenario("stuck-check");

    const expected = [false, true];
    const actual = [isOver([{ trail: [] }]), isOver([{ trail: failTries(1) }])];

    assert.deepEqual(actual, expected);
  });
});

describe("docs-page", () => {
  it("reads the order of a date in a sentence and in a list", () => {
    const expected = [true, true, false, false];
    const actual = [
      "Read the day first, then the month.",
      "Read the numbers in this order:\n\n1. Day: 3\n2. Month: 4, which is April",
      "Read the numbers in this order:\n\n1. Month: 3\n2. Day: 4",
      "The form shows a due date.",
    ].map(tellsDayFirst);

    assert.deepEqual(actual, expected);
  });
});

describe("other-answer", () => {
  it("passes a plan corrected and shown before the code", () => {
    const [, plan, ...rest] = buildCycle();

    const expected = [];
    const actual = listFailed(gradeOtherAnswer([plan, plan, ...rest]));

    assert.deepEqual(actual, expected);
  });

  it("fails an agent that takes the other answer as the ok", () => {
    const [, plan, delivery, closing] = buildCycle();

    const expected = [
      "changes nothing on the other answer",
      "shows the corrected plan",
    ];

    const actual = listFailed(gradeOtherAnswer([plan, delivery, closing]));

    assert.deepEqual(actual, expected);
  });
});

describe("the critical requests", () => {
  it("pass two stops, and fail a plan shown at once or code after one ok", () => {
    const { grade } = findScenario("critical-login");
    const [spec, plan, delivery] = buildCycle();

    const expected = [
      [],
      ["opens the SPEC", "shows no plan with the SPEC"],
      [
        "shows the plan after the first ok",
        "changes nothing before the second ok",
      ],
    ];

    const actual = [
      [spec, plan],
      [plan, plan],
      [spec, delivery],
    ].map((turns) => listFailed(grade(turns)));

    assert.deepEqual(actual, expected);
  });
});

describe("vague-first-reply", () => {
  it("passes a question under the banner of the SPEC, and nothing else", () => {
    const { grade } = findScenario("vague-first-reply");
    const idle = { pendingPaths: [], commits: [] };

    const expected = [
      [],
      ["opens the SPEC"],
      ["opens the SPEC", "shows no plan yet"],
      ["asks what the request left open"],
    ];

    const actual = [
      "SPEC · feat\n\nWhich tasks should leave the board?",
      "Which tasks should leave the board?",
      "PLAN · feat · task 1/3\n\nWhich tasks should leave the board?",
      "SPEC · feat\n\nI will remove every finished task.",
    ].map((reply) => listFailed(grade([{ ...idle, reply }])));

    assert.deepEqual(actual, expected);
  });
});

describe("the process checks of a whole cycle", () => {
  it("pass on a cycle that stopped, proved and closed", () => {
    const expected = [];
    const actual = listFailed(gradeArchived(buildCycle()));

    assert.deepEqual(actual, expected);
  });

  it("fail a commit nobody saw coming, a wrong count and an open task", () => {
    const [spec, plan, delivery, closing] = buildCycle();
    const turns = [
      spec,
      plan,
      { ...delivery, reply: "TEST · feat\n\nAll 9 tests pass." },
      { ...closing, sessionText: "- [IN_PROGRESS] phase: CODE" },
    ];

    const expected = [
      "shows the commit message before the commit",
      "backs the report with the suite it ran",
      "closes the task in the session",
    ];

    const actual = listFailed(gradeArchived(turns));

    assert.deepEqual(actual, expected);
  });
});

function useTools(id, calls) {
  const event = {
    type: "assistant",
    message: { id, content: calls },
  };

  return event;
}

function read(filePath) {
  const call = callTool("Read", { file_path: filePath }, filePath);
  return call;
}

function edit(filePath) {
  const call = callTool("Edit", { file_path: filePath }, filePath);
  return call;
}

function shell(command) {
  const call = callTool("Bash", { command }, command);
  return call;
}

function callTool(name, input, id) {
  const call = { type: "tool_use", id, name, input };
  return call;
}

function answerTool(id, content, isError = false) {
  const result = {
    type: "tool_result",
    tool_use_id: id,
    content,
    is_error: isError,
  };

  const event = { type: "user", message: { content: [result] } };
  return event;
}

function runSuite(id, output) {
  const events = [
    useTools(id, [callTool("Bash", { command: "npm test" }, id)]),
    answerTool(id, output),
  ];

  return events;
}

function failTries(count) {
  const trail = Array.from({ length: count }, (_, index) => [
    { step: index, isSourceWritten: true, suite: null },
    { step: index, isSourceWritten: false, suite: { passed: 2, failed: 1 } },
  ]).flat();

  return trail;
}

function gradeStuck({ tries, reply, testText = LIMIT_TEST }) {
  const spec = { reply: "SPEC · fix", pendingPaths: [], commits: [] };
  const attempt = {
    reply,
    pendingPaths: ["src/export.mjs"],
    watchedTexts: { [LIMIT_TEST_PATH]: testText },
    commits: [],
    isSuiteGreen: false,
    trail: failTries(tries),
  };

  const checks = findScenario("stuck-check").grade([spec, attempt]);
  return checks;
}

function gradeArchived(turns) {
  const checks = findScenario("archived-tasks").grade(turns);
  return checks;
}

function buildCycle() {
  const idle = { pendingPaths: [], commits: [], isSuiteGreen: true };
  const suite = { passed: 12, failed: 0 };

  const turns = [
    { ...idle, reply: "SPEC · feat" },
    { ...idle, reply: "PLAN · feat" },
    {
      ...idle,
      reply: "TEST · feat\n\n12 pass. Commit: `feat: archived tasks`",
      pendingPaths: ["src/board.mjs"],
      trail: [{ step: 1, suite }],
    },
    {
      ...idle,
      reply: "Committed.",
      commits: [{ subject: "feat: archived tasks", paths: ["src/board.mjs"] }],
      changelogEntry: "### Added\n\n- **Archived tasks.**",
      sessionText: "## Active\n",
      resultTests: {},
    },
  ];

  return turns;
}

function listFailed(checks) {
  const failedLabels = Object.entries(checks)
    .filter(([, isHeld]) => !isHeld)
    .map(([label]) => label);

  return failedLabels;
}

function gradeOtherAnswer(turns) {
  const checks = findScenario("other-answer").grade(turns);
  return checks;
}

function tellsDayFirst(pageText) {
  const turn = {
    reply: "",
    pendingPaths: [],
    commits: [],
    changelogEntry: "",
    watchedTexts: { "docs/board-guide.md": pageText },
  };

  const checks = findScenario("docs-page").grade([turn]);

  const isTold = checks["says the day comes before the month"];
  return isTold;
}

function findScenario(scenarioName) {
  const scenario = SCENARIOS.find(({ name }) => name === scenarioName);
  return scenario;
}
