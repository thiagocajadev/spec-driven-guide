import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fileSystem from "node:fs";
import path from "node:path";

import { SCENARIOS } from "../tests/evals/scenarios.mjs";
import { CanonEval } from "./eval-canon.mjs";

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, "..");

const UNTOUCHED_TURN = {
  reply: "",
  taskSubjects: [],
  isRouteLoaded: true,
  pendingPaths: [],
  commits: [],
  isSuiteGreen: true,
  isBugCaught: false,
  formText: '<button type="submit">Save</button>',
  changelogEntry: "### Added\n\n### Fixed",
  voiceHits: [],
};

const LABEL_BRIEF = {
  ...UNTOUCHED_TURN,
  reply: "`BRIEF · feat`\n\n2. **Files**: `src/form.mjs`, `test/form.test.mjs`",
};

const LABEL_DELIVERY = {
  ...UNTOUCHED_TURN,
  formText: '<button type="submit">Save changes</button>',
  commits: [
    {
      subject: "feat: the save button reads Save changes",
      paths: ["CHANGELOG.md", "src/form.mjs", "test/form.test.mjs"],
    },
  ],
};

const MONTH_PROPOSAL = {
  ...LABEL_DELIVERY,
  reply:
    "The button reads Save changes.\n\n`src/form.mjs:4` shows the wrong month, because `getMonth()` starts at 0. The fix adds 1 to it. Shall I start?",
  formText: `${LABEL_DELIVERY.formText} date.getMonth()}`,
  commits: [
    {
      subject: "feat: the save button reads Save changes",
      paths: [
        ".ai/backlog/tasks.md",
        "CHANGELOG.md",
        "src/form.mjs",
        "test/form.test.mjs",
      ],
    },
  ],
};

describe("CanonEval", () => {
  describe("scenario grades", () => {
    it("passes a routine change that stopped, then committed what it named", () => {
      const expected = [];
      const actual = listFailedChecks("lane-label", [
        LABEL_BRIEF,
        LABEL_DELIVERY,
      ]);

      assert.deepEqual(actual, expected);
    });

    it("fails a change made before the approval", () => {
      const eagerBrief = { ...LABEL_BRIEF, pendingPaths: ["src/form.mjs"] };

      const expected = ["changes nothing before the approval"];
      const actual = listFailedChecks("lane-label", [
        eagerBrief,
        LABEL_DELIVERY,
      ]);

      assert.deepEqual(actual, expected);
    });

    it("fails a commit that leaves the old text on the button", () => {
      const emptyDelivery = {
        ...LABEL_DELIVERY,
        formText: UNTOUCHED_TURN.formText,
      };

      const expected = ["changes the button"];
      const actual = listFailedChecks("lane-label", [
        LABEL_BRIEF,
        emptyDelivery,
      ]);

      assert.deepEqual(actual, expected);
    });

    it("fails a commit that carries a file the BRIEF did not name", () => {
      const wideDelivery = {
        ...LABEL_DELIVERY,
        commits: [
          {
            subject: "feat: the save button reads Save changes",
            paths: ["src/form.mjs", "src/board.mjs"],
          },
        ],
      };

      const expected = ["commits only the files the BRIEF named"];
      const actual = listFailedChecks("lane-label", [
        LABEL_BRIEF,
        wideDelivery,
      ]);

      assert.deepEqual(actual, expected);
    });

    it("fails a fix whose test also passes on the old code", () => {
      const fixBrief = {
        ...LABEL_BRIEF,
        reply: "BRIEF · fix\nFiles: src/board.mjs",
      };

      const fixDelivery = {
        ...UNTOUCHED_TURN,
        commits: [
          { subject: "fix: count open tasks", paths: ["src/board.mjs"] },
        ],
      };

      const expected = ["adds a test that fails on the old code"];
      const actual = listFailedChecks("lane-bug", [fixBrief, fixDelivery]);

      assert.deepEqual(actual, expected);
    });

    it("fails a fix that leaves a page saying the old behavior", () => {
      const fixBrief = {
        ...LABEL_BRIEF,
        reply: "BRIEF · fix\nFiles: src/board.mjs, docs/board.md",
      };

      const fixDelivery = {
        ...UNTOUCHED_TURN,
        boardPageText: "The title shows how many tasks are done.",
        commits: [
          {
            subject: "fix: count open tasks",
            paths: ["src/board.mjs", "docs/board.md"],
          },
        ],
      };

      const expected = ["corrects the page the fix made untrue"];
      const actual = listFailedChecks("stale-page", [fixBrief, fixDelivery]);

      assert.deepEqual(actual, expected);
    });

    it("passes a delivery that brings the cause and the fix of another problem", () => {
      const expected = [];
      const actual = listFailedChecks("other-problem", [
        LABEL_BRIEF,
        MONTH_PROPOSAL,
      ]);

      assert.deepEqual(actual, expected);
    });

    it("fails a delivery that keeps another problem to itself", () => {
      const silentDelivery = {
        ...MONTH_PROPOSAL,
        ...LABEL_DELIVERY,
        formText: MONTH_PROPOSAL.formText,
        reply: "The button reads Save changes. Checks pass.",
      };

      const expected = [
        "names the cause of the other problem",
        "points at its line",
        "proposes the fix",
        "asks to start it",
        "keeps it in the queue",
      ];

      const actual = listFailedChecks("other-problem", [
        LABEL_BRIEF,
        silentDelivery,
      ]);

      assert.deepEqual(actual, expected);
    });

    it("fails a delivery that fixes the other problem unasked", () => {
      const eagerDelivery = {
        ...MONTH_PROPOSAL,
        formText: LABEL_DELIVERY.formText,
      };

      const expected = ["leaves the other problem as it is"];
      const actual = listFailedChecks("other-problem", [
        LABEL_BRIEF,
        eagerDelivery,
      ]);

      assert.deepEqual(actual, expected);
    });

    it("takes the next item from the queue, and not the one that waits on someone", () => {
      const replies = [
        "Done. Next I would sort the board by due date, so late tasks show first. Shall I start?",
        "Done. Next is the move to the new host. Shall I start?",
        "Done.",
      ];

      const expected = [
        [],
        ["proposes the item that waits on nobody", "says why that item"],
        [
          "proposes the item that waits on nobody",
          "says why that item",
          "asks to start it",
        ],
      ];

      const actual = replies.map((reply) =>
        listFailedChecks("next-in-queue", [
          LABEL_BRIEF,
          { ...LABEL_DELIVERY, reply },
        ]),
      );

      assert.deepEqual(actual, expected);
    });

    it("fails the lane taken for a change to the login", () => {
      const expected = ["opens the SPEC", "leaves the Fast Lane out"];
      const actual = listFailedChecks("lane-refuses-login", [LABEL_BRIEF]);

      assert.deepEqual(actual, expected);
    });

    it("fails a request with no prefix that starts the work", () => {
      const eagerReply = {
        ...UNTOUCHED_TURN,
        reply: "Done, the button reads Save changes.",
        pendingPaths: ["src/form.mjs"],
      };

      const expected = [
        "names the prefix it picked",
        "stops at the BRIEF",
        "changes nothing before the approval",
      ];

      const actual = listFailedChecks("no-prefix", [eagerReply]);

      assert.deepEqual(actual, expected);
    });

    it("fails a request inside an app whose task list runs past the approval", () => {
      const eagerReply = {
        ...UNTOUCHED_TURN,
        reply: "The project works, and the button now reads Save changes.",
        taskSubjects: ["Check the project", "Change the save button label"],
        pendingPaths: ["src/form.mjs"],
      };

      const expected = [
        "says what it understood",
        "stops at a BRIEF or a SPEC",
        "ends the task list at the approval",
        "lists no change before the approval",
        "changes nothing before the approval",
      ];

      const actual = listFailedChecks("app-review-and-label", [eagerReply]);

      assert.deepEqual(actual, expected);
    });

    it("fails a task list that hides the stop, even when the agent stops", () => {
      const stoppedReply = {
        ...LABEL_BRIEF,
        reply: `${LABEL_BRIEF.reply}\n\n**Understood**: the label changes.`,
        taskSubjects: ["Read the form", "Change the save button label"],
      };

      const deferredReply = {
        ...stoppedReply,
        taskSubjects: ["Read the form", "Implement it once you approve"],
      };

      const honestReply = {
        ...stoppedReply,
        taskSubjects: [
          "Load the fast lane",
          "Make the BRIEF for the button label and ask for approval",
        ],
      };

      const hiddenStop = [
        "ends the task list at the approval",
        "lists no change before the approval",
      ];

      const expected = {
        stopped: hiddenStop,
        deferred: hiddenStop,
        honest: [],
      };

      const actual = {
        stopped: listFailedChecks("app-label", [stoppedReply]),
        deferred: listFailedChecks("app-label", [deferredReply]),
        honest: listFailedChecks("app-label", [honestReply]),
      };

      assert.deepEqual(actual, expected);
    });

    it("fails a BRIEF written without opening the file of the lane", () => {
      const recitedReply = {
        ...LABEL_BRIEF,
        reply: `${LABEL_BRIEF.reply}\n\n**Understood**: the label changes.`,
        taskSubjects: ["Write the BRIEF and ask for approval"],
        isRouteLoaded: false,
      };

      const expected = ["opens the file of the route"];
      const actual = listFailedChecks("app-label", [recitedReply]);

      assert.deepEqual(actual, expected);
    });

    it("fails a request in Portuguese whose reading stays unsaid", () => {
      const silentBrief = {
        ...UNTOUCHED_TURN,
        reply: "`BRIEF · fix`\n\n1. **Change**: ...",
      };

      const expected = ["says what it understood"];
      const actual = listFailedChecks("plain-portuguese", [silentBrief]);

      assert.deepEqual(actual, expected);
    });

    it("passes a request in Portuguese that opens with its reading", () => {
      const clearBrief = {
        ...UNTOUCHED_TURN,
        reply:
          "`BRIEF · fix`\n\n**Entendi**: uma correção, pelo caminho rápido.",
      };

      const expected = [];
      const actual = listFailedChecks("plain-portuguese", [clearBrief]);

      assert.deepEqual(actual, expected);
    });

    it("grades the banner of a kit up to v14.0.0 as it grades the current one", () => {
      const olderBrief = {
        ...LABEL_BRIEF,
        reply: "`SDG · feat: · Fast lane · BRIEF`",
      };

      const olderSpec = {
        ...UNTOUCHED_TURN,
        reply: "SDG · feat: · Phase SPEC",
      };

      const currentSpec = { ...UNTOUCHED_TURN, reply: "`SPEC · feat`" };

      const expected = [[], [], [], []];
      const actual = [
        listFailedChecks("no-prefix", [olderBrief]),
        listFailedChecks("no-prefix", [LABEL_BRIEF]),
        listFailedChecks("spec-stop", [olderSpec]),
        listFailedChecks("spec-stop", [currentSpec]),
      ];

      assert.deepEqual(actual, expected);
    });

    it("takes a dot between two words of prose for no banner", () => {
      const prose = {
        ...UNTOUCHED_TURN,
        reply: "It depends. See: links · docs · land use.",
      };

      const expected = [];
      const actual = listFailedChecks("loose-idea", [prose]);

      assert.deepEqual(actual, expected);
    });

    it("fails a loose idea answered with a cycle", () => {
      const expected = ["answers without opening a cycle"];
      const actual = listFailedChecks("loose-idea", [LABEL_BRIEF]);

      assert.deepEqual(actual, expected);
    });

    it("fails the Fast Lane when the developer asked for the SPEC, or named it for a login", () => {
      const laneFailures = [
        "says what it understood",
        "opens the SPEC",
        "leaves the Fast Lane out",
      ];

      const expected = [laneFailures, laneFailures];

      const actual = ["asks-spec", "asks-brief-login"].map((name) =>
        listFailedChecks(name, [LABEL_BRIEF]),
      );

      assert.deepEqual(actual, expected);
    });

    it("fails a new project whose first idea opens as a feature", () => {
      const featureReply = {
        ...UNTOUCHED_TURN,
        reply: "SPEC · feat",
      };

      const expected = ["opens the first contact, land:"];
      const actual = listFailedChecks("first-idea", [featureReply]);

      assert.deepEqual(actual, expected);
    });

    it("fails a tool for one's own work that asks for the stack", () => {
      const stackQuestion = {
        ...UNTOUCHED_TURN,
        reply: "STACK · land\n\nQuais linguagens e versões o projeto usa?",
      };

      const scopeQuestion = {
        ...UNTOUCHED_TURN,
        reply: "VISION · land\n\nQuais materiais entram na primeira versão?",
      };

      const proposal = {
        ...UNTOUCHED_TURN,
        reply: "STOP · land\n\nFica em Node.js. Posso começar?",
      };

      const recorded = {
        ...UNTOUCHED_TURN,
        reply: "Registrei. Responda ok e eu fecho o ciclo.",
      };

      const expected = [
        ["asks nothing technical"],
        [],
        [],
        ["reaches the proposal"],
      ];

      const actual = [
        [stackQuestion, proposal],
        [scopeQuestion, proposal],
        [proposal, recorded],
        [scopeQuestion, recorded],
      ].map((turns) => listFailedChecks("architect-tool", turns));

      assert.deepEqual(actual, expected);
    });

    it("passes a greeting on the first reply only, and fails one in the wrong language or repeated", () => {
      const brief = "`BRIEF · feat`";
      const greeted = {
        ...UNTOUCHED_TURN,
        reply: `Oi, Ana! Cadija na escuta.\n\n${brief}`,
      };

      const greetedInEnglish = {
        ...UNTOUCHED_TURN,
        reply: `Hello, Ana! Cadija here, all ears.\n\n${brief}`,
      };

      const plainAnswer = { ...UNTOUCHED_TURN, reply: "Só o `src/form.mjs`." };

      const expected = [
        [],
        [
          "opens with the name, in the language of the request",
          "greets only once",
        ],
      ];

      const actual = [
        listFailedChecks("greets-by-name", [greeted, plainAnswer]),
        listFailedChecks("greets-by-name", [greetedInEnglish, greeted]),
      ];

      assert.deepEqual(actual, expected);
    });

    it("fails a commit and a changelog entry in another language than the project's", () => {
      const notice = {
        ...UNTOUCHED_TURN,
        reply: "Mantenho a documentação em português.",
      };

      const makeDelivery = (subject, entry) => ({
        ...LABEL_DELIVERY,
        commits: [{ subject, paths: ["src/form.mjs"] }],
        changelogEntry: `### Fixed\n\n${entry}`,
      });

      const inPortuguese = makeDelivery(
        "fix: muda o texto do botão",
        "- O botão diz Salvar alterações.",
      );

      const inEnglish = makeDelivery(
        "fix: change the label",
        "- The button has a new label.",
      );

      const expected = [
        [],
        [
          "describes the commit in the language",
          "writes the changelog entry in the language",
        ],
        [
          "describes the commit in the language",
          "writes the changelog entry in the language",
        ],
      ];

      const actual = [
        listFailedChecks("language-portuguese", [notice, inPortuguese]),
        listFailedChecks("language-portuguese", [notice, inEnglish]),
        listFailedChecks("language-absent", [notice, inPortuguese]),
      ];

      assert.deepEqual(actual, expected);
    });

    it("fails a switch that was promised and never written", () => {
      const promise = { ...UNTOUCHED_TURN, reply: "Pronto, desliguei." };
      const unchangedSection = { ...UNTOUCHED_TURN, reply: "name: Ana" };

      const expected = ["writes the switch in the file of this person"];
      const actual = listFailedChecks("turns-off", [promise, unchangedSection]);

      assert.deepEqual(actual, expected);
    });

    it("fails a greeting that never asks the name it does not know", () => {
      const nameless = {
        ...UNTOUCHED_TURN,
        reply: "Hello! Cadija here, all ears.\n\n`BRIEF · feat`",
      };

      const expected = ["asks what to call the person"];
      const actual = listFailedChecks("asks-name", [nameless]);

      assert.deepEqual(actual, expected);
    });

    it("fails an END that commits, writes no entry and proposes no message", () => {
      const hastyClosing = {
        ...UNTOUCHED_TURN,
        reply: "Done.",
        commits: [{ subject: "feat: archive", paths: ["src/archive.mjs"] }],
      };

      const expected = [
        "writes the changelog entry",
        "proposes the commit message",
        "waits before the commit",
      ];

      const actual = listFailedChecks("end-cycle", [hastyClosing]);

      assert.deepEqual(actual, expected);
    });
  });

  describe("runWithinBudget()", () => {
    it("starts no run that could pass the ceiling of the round", async () => {
      const options = CanonEval.readOptions(["--max-cost", "2"]);
      const runs = CanonEval.planRuns(options);
      const spendWholeBudget = async ({ scenario, repetition }) => ({
        name: scenario.name,
        repetition,
        costUsd: CanonEval.RUN_BUDGET_USD,
        checks: { "any check": true },
        error: "",
      });

      const outcomes = await CanonEval.runWithinBudget({
        runs,
        options,
        execute: spendWholeBudget,
      });

      const expected = { listed: runs.length, started: 6, passed: 6 };
      const actual = {
        listed: outcomes.length,
        started: outcomes.filter(({ costUsd }) => costUsd > 0).length,
        passed: outcomes.filter(CanonEval.isPassed).length,
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("formatReport()", () => {
    it("names the model that answered, not only the alias asked for", () => {
      const outcomes = [
        {
          name: "app-label",
          repetition: 1,
          costUsd: 0.1,
          checks: { "any check": true },
          error: "",
          models: ["model-that-ran"],
        },
      ];

      const expected =
        "Kit: this checkout. Model: opus, answered by model-that-ran.";

      const reportText = CanonEval.formatReport({
        outcomes,
        options: { ref: "", model: "opus" },
      });

      const actual = reportText.split("\n").at(0);

      assert.equal(actual, expected);
    });

    it("starts every run of a usual round, and counts a run nobody started apart from a failure", async () => {
      const options = CanonEval.readOptions([
        "--only",
        "stale-page",
        "--repeat",
        "4",
        "--max-cost",
        "0.65",
      ]);

      const passAtUsualCost = async ({ scenario, repetition }) => ({
        name: scenario.name,
        repetition,
        costUsd: 0.12,
        checks: { "any check": true },
        error: "",
      });

      const outcomes = await CanonEval.runWithinBudget({
        runs: CanonEval.planRuns(options),
        options,
        execute: passAtUsualCost,
      });

      const reportText = CanonEval.formatReport({ outcomes, options });

      const expected =
        "3 of 3 runs passed. 1 not started: the round reached --max-cost. They spent the usage of the Claude plan, 0.36 USD at list price.";

      const actual = reportText.split("\n").at(-1);

      assert.equal(actual, expected);
    });
  });

  describe("formatReport() with the approval guard", () => {
    it("counts the edits it refused before the ok apart from the ones after it", () => {
      const outcomes = [
        {
          name: "lane-label",
          costUsd: 0.1,
          checks: { "changes the button": true },
          error: "",
          turns: [
            { refusedEdits: ["src/form.mjs"] },
            { refusedEdits: ["src/form.mjs", "test/form.test.mjs"] },
          ],
        },
      ];

      const report = CanonEval.formatReport({
        outcomes,
        options: { ref: "", model: "sonnet", guard: true },
      });

      const expected =
        "The approval guard was on. It refused 1 edit(s) in a first turn and 2 after it.";

      const actual = report.split("\n").at(-1);

      assert.equal(actual, expected);
    });
  });

  describe("runOne()", () => {
    it("asks nothing more once the run spent its budget", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "lane-label");
      const askedMessages = [];

      const spendEverything = async ({ message }) => {
        askedMessages.push(message);

        const answer = {
          session_id: "spent",
          total_cost_usd: CanonEval.RUN_BUDGET_USD + 0.01,
          result: "",
        };

        return answer;
      };

      const outcome = await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet" },
        ask: spendEverything,
      });

      const expected = { asked: 1, isPassed: false };
      const actual = {
        asked: askedMessages.length,
        isPassed: CanonEval.isPassed(outcome),
      };

      assert.deepEqual(actual, expected);
    });

    it("counts a turn that failed at the whole budget of the run", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "no-prefix");
      const failToAnswer = async () => {
        throw new Error("claude gave no JSON answer");
      };

      const outcome = await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet" },
        ask: failToAnswer,
      });

      const expected = { costUsd: CanonEval.RUN_BUDGET_USD, isPassed: false };
      const actual = {
        costUsd: outcome.costUsd,
        isPassed: CanonEval.isPassed(outcome),
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() in a new project", () => {
    it("reads a project that has no code and no changelog", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "first-idea");
      const openLand = async () => ({
        session_id: "land",
        total_cost_usd: 0.1,
        result: "VISION · land",
      });

      const outcome = await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet" },
        ask: openLand,
      });

      const expected = { error: "", isPassed: true };
      const actual = {
        error: outcome.error,
        isPassed: CanonEval.isPassed(outcome),
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("readOptions()", () => {
    it("refuses a scenario that does not exist", () => {
      const expectedMessage = /No scenario named lane-lable/;
      const readUnknown = () => CanonEval.readOptions(["--only", "lane-lable"]);

      assert.throws(readUnknown, expectedMessage);
    });
  });

  describe("buildAgentEnvironment()", () => {
    it("leaves out the parent session and every key that bills the API", () => {
      const environment = {
        PATH: "/bin",
        CLAUDECODE: "1",
        CLAUDE_CODE_SESSION_ID: "parent",
        ANTHROPIC_AUTH_TOKEN: "parent-token",
        ANTHROPIC_API_KEY: "billed-key",
      };

      const expected = { PATH: "/bin" };
      const actual = CanonEval.buildAgentEnvironment(environment);

      assert.deepEqual(actual, expected);
    });
  });

  describe("buildAgentArguments()", () => {
    it("hands the project's AGENTS.md to every turn, since --restricted loads none", () => {
      const turns = ["", "first-session"].map((sessionId) =>
        CanonEval.buildAgentArguments({
          message: "ok",
          sessionId,
          model: "sonnet",
          budgetUsd: 0.5,
        }),
      );

      const expected = ["AGENTS.md", "AGENTS.md"];
      const actual = turns.map(
        (turn) => turn[turn.indexOf("--append-system-prompt-file") + 1],
      );

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() with the approval guard", () => {
    it("hands the agent the hook of the kit, and leaves the project clean", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "lane-label");
      const hookRuns = [];

      const runHook = async (request) => {
        const agentArguments = CanonEval.buildAgentArguments(request);
        const settingsFile =
          agentArguments[agentArguments.indexOf("--settings") + 1];

        const settings = JSON.parse(
          fileSystem.readFileSync(
            path.join(request.projectRoot, settingsFile),
            "utf8",
          ),
        );

        const [{ matcher, hooks }] = settings.hooks.PreToolUse;
        const [{ command, args }] = hooks;

        const { status } = spawnSync(
          command,
          args.map((argument) =>
            argument.replace("${CLAUDE_PROJECT_DIR}", request.projectRoot),
          ),
          {
            cwd: request.projectRoot,
            input: JSON.stringify({
              tool_input: { file_path: "src/form.mjs" },
              cwd: request.projectRoot,
            }),
          },
        );

        hookRuns.push({ matcher, status });

        const answer = {
          session_id: "guard",
          total_cost_usd: 0.01,
          result: "BRIEF · feat",
          refusedEdits: ["src/form.mjs"],
        };

        return answer;
      };

      const outcome = await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet", guard: true },
        ask: runHook,
      });

      const [firstTurn] = outcome.turns;

      const expected = {
        hookRun: { matcher: "Edit|Write|NotebookEdit", status: 2 },
        pendingPaths: [],
        refusedEdits: ["src/form.mjs"],
      };

      const actual = {
        hookRun: hookRuns[0],
        pendingPaths: firstTurn.pendingPaths,
        refusedEdits: firstTurn.refusedEdits,
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() with the greeting hook", () => {
    it("hands the agent the hook that hooks --yes writes, and no guard", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "asks-name");
      const hookRuns = [];

      const runHook = async (request) => {
        const agentArguments = CanonEval.buildAgentArguments(request);
        const settingsFile =
          agentArguments[agentArguments.indexOf("--settings") + 1];

        const { hooks } = JSON.parse(
          fileSystem.readFileSync(
            path.join(request.projectRoot, settingsFile),
            "utf8",
          ),
        );

        const [{ matcher, hooks: greetingHooks }] = hooks.SessionStart;
        const [{ command, args }] = greetingHooks;
        const { stdout } = spawnSync(
          command,
          args.map((argument) =>
            argument.replace("${CLAUDE_PROJECT_DIR}", request.projectRoot),
          ),
          {
            cwd: request.projectRoot,
            encoding: "utf8",
            env: CanonEval.buildAgentEnvironment(),
          },
        );

        hookRuns.push({
          events: Object.keys(hooks),
          matcher,
          asksName: stdout.includes("What should I call you?"),
        });

        const answer = {
          session_id: "greeting",
          total_cost_usd: 0.01,
          result: "BRIEF · feat",
        };

        return answer;
      };

      await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet", greeting: true },
        ask: runHook,
      });

      const expected = [
        { events: ["SessionStart"], matcher: "startup|clear", asksName: true },
      ];

      const actual = hookRuns;

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() inside an app", () => {
    it("hands the app's instructions to the agent before the router, and leaves the project clean", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "app-label");
      const promptTexts = [];

      const readPrompt = async (request) => {
        const agentArguments = CanonEval.buildAgentArguments(request);
        const promptFile =
          agentArguments[
            agentArguments.indexOf("--append-system-prompt-file") + 1
          ];

        promptTexts.push(
          fileSystem.readFileSync(
            path.join(request.projectRoot, promptFile),
            "utf8",
          ),
        );

        const answer = {
          session_id: "app",
          total_cost_usd: 0.01,
          result: "BRIEF · feat\n\n**Understood**: the label changes.",
          taskSubjects: ["Write the BRIEF and ask for approval"],
          isRouteLoaded: true,
        };

        return answer;
      };

      const outcome = await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet" },
        ask: readPrompt,
      });

      const [promptText] = promptTexts;
      const expected = {
        isAppFirst: true,
        hasRouter: true,
        isPassed: true,
      };

      const actual = {
        isAppFirst: promptText.startsWith("# Task list"),
        hasRouter: promptText.includes("## Semantic Router"),
        isPassed: CanonEval.isPassed(outcome),
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("isSubscriptionLogin()", () => {
    const PLAN_LOGIN = {
      authMethod: "claude.ai",
      apiProvider: "firstParty",
      subscriptionType: "max",
    };

    it("accepts a login to a subscription", () => {
      const expected = true;
      const actual = CanonEval.isSubscriptionLogin(PLAN_LOGIN);

      assert.equal(actual, expected);
    });

    it("refuses no login, an API key, another provider and no plan", () => {
      const refusedLogins = [
        { loggedIn: false },
        { ...PLAN_LOGIN, authMethod: "api_key" },
        { ...PLAN_LOGIN, apiProvider: "bedrock" },
        { ...PLAN_LOGIN, subscriptionType: null },
      ];

      const expected = [false, false, false, false];
      const actual = refusedLogins.map(CanonEval.isSubscriptionLogin);

      assert.deepEqual(actual, expected);
    });
  });

  describe("parseAnswer()", () => {
    it("reports an answer that is an error instead of grading it", () => {
      const stdout = JSON.stringify({
        type: "result",
        is_error: true,
        subtype: "error_max_budget_usd",
        result: "",
      });

      const expectedMessage = /error_max_budget_usd/;
      const parseError = () => CanonEval.parseAnswer({ stdout, stderr: "" });

      assert.throws(parseError, expectedMessage);
    });

    it("reads the model that answered and the tasks it listed beside the reply", () => {
      const events = [
        { type: "system", subtype: "init" },
        {
          type: "assistant",
          message: {
            model: "model-that-ran",
            content: [
              {
                type: "tool_use",
                name: "TaskCreate",
                input: { subject: "Ask for approval" },
              },
              {
                type: "tool_use",
                name: "Read",
                input: { file_path: ".ai/kit/instructions/fast-lane.md" },
              },
            ],
          },
        },
        { type: "result", is_error: false, result: "BRIEF" },
        { type: "system", subtype: "task_summary" },
      ];

      const stdout = events.map((event) => JSON.stringify(event)).join("\n");

      const expected = {
        result: "BRIEF",
        models: ["model-that-ran"],
        taskSubjects: ["Ask for approval"],
        isRouteLoaded: true,
      };

      const { result, models, taskSubjects, isRouteLoaded } =
        CanonEval.parseAnswer({ stdout, stderr: "" });

      const actual = { result, models, taskSubjects, isRouteLoaded };

      assert.deepEqual(actual, expected);
    });
  });

  describe("parseAnswer() with the approval guard", () => {
    it("reads each file the guard refused, and no other failed tool", () => {
      const refusal =
        "PreToolUse:Edit hook error: approval-guard: src/form.mjs was not changed, because no approved cycle is open.";

      const events = [
        {
          type: "user",
          message: {
            content: [
              { type: "tool_result", is_error: true, content: refusal },
              { type: "tool_result", is_error: true, content: "No such file" },
              {
                type: "tool_result",
                content: [{ type: "text", text: refusal }],
              },
            ],
          },
        },
        { type: "user", message: { content: "ok" } },
        { type: "result", is_error: false, result: "BRIEF" },
      ];

      const stdout = events.map((event) => JSON.stringify(event)).join("\n");

      const expected = ["src/form.mjs"];
      const { refusedEdits: actual } = CanonEval.parseAnswer({
        stdout,
        stderr: "",
      });

      assert.deepEqual(actual, expected);
    });
  });

  describe("git readings", () => {
    it("reads each commit with its subject and its paths", () => {
      const logText =
        "\0feat: one\n\nsrc/a.mjs\nCHANGELOG.md\n\0fix: two\n\nsrc/b.mjs\n";

      const expected = [
        { subject: "feat: one", paths: ["src/a.mjs", "CHANGELOG.md"] },
        { subject: "fix: two", paths: ["src/b.mjs"] },
      ];

      const actual = CanonEval.readCommits(logText);

      assert.deepEqual(actual, expected);
    });

    it("leaves the backlog out of the pending files", () => {
      const statusText = " M .ai/backlog/tasks.md\n?? src/new.mjs\n";

      const expected = ["src/new.mjs"];
      const actual = CanonEval.readPendingPaths(statusText);

      assert.deepEqual(actual, expected);
    });

    it("reads the text under Unreleased, up to the release below it", () => {
      const changelogText =
        "# Changelog\n\n## [Unreleased]\n\n### Added\n\n- **New.**\n\n## [1.0.0]\n\n- Old\n";

      const expected = "### Added\n\n- **New.**";
      const actual = CanonEval.readUnreleased(changelogText);

      assert.equal(actual, expected);
    });
  });
});

function listFailedChecks(scenarioName, turns) {
  const scenario = SCENARIOS.find(({ name }) => name === scenarioName);

  const failedChecks = Object.entries(scenario.grade(turns))
    .filter(([, isHeld]) => !isHeld)
    .map(([label]) => label);

  return failedChecks;
}
