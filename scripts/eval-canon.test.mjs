import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fileSystem from "node:fs";
import path from "node:path";

import { PROJECT_FILES } from "../tests/evals/project-files.mjs";
import { SCENARIOS } from "../tests/evals/scenarios.mjs";
import { GitFixture } from "../tests/support/git-fixture.mjs";
import { TemporaryDirectory } from "../tests/support/temporary-directory.mjs";
import { TextFile } from "../src/assets/tooling/scripts/text-file.mjs";
import { CanonEval } from "./eval-canon.mjs";
import { EvalProject } from "./eval-canon-project.mjs";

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

const COUNT_FIX = {
  "src/board.mjs": `export function renderBoard(tasks) {
  const openTasks = tasks.filter((task) => !task.isDone);
  return \`<h1>\${openTasks.length} open</h1>\`;
}
`,
};

const CSV_IMPORT_SOLUTION = {
  "src/import.mjs": `const FIELD = /"((?:[^"]|"")*)"|([^,\\r\\n]*)/y;

export function importTasks(csvText, existingTasks) {
  const tasks = [...existingTasks];
  const skipped = [];
  const seenTitles = new Set(existingTasks.map(({ title }) => toKey(title)));

  for (const { line, fields } of readRecords(csvText).slice(1)) {
    const title = fields[0].trim();
    const reason = findReason(title, seenTitles);

    if (reason) {
      skipped.push({ line, reason });
      continue;
    }

    seenTitles.add(toKey(title));
    tasks.push({ title, isDone: fields[1]?.toLowerCase() === "yes" });
  }

  return { tasks, skipped };
}

function findReason(title, seenTitles) {
  if (title === "") {
    return "no title";
  }

  return seenTitles.has(toKey(title)) ? "repeated" : "";
}

function toKey(title) {
  return title.trim().toLowerCase();
}

function readRecords(csvText) {
  const records = [];
  let position = 0;
  let line = 1;

  while (position < csvText.length) {
    const start = position;
    const fields = [];

    do {
      FIELD.lastIndex = fields.length === 0 ? position : position + 1;
      const [, quoted, plain] = FIELD.exec(csvText);
      fields.push(quoted?.replaceAll('""', '"') ?? plain);
      position = FIELD.lastIndex;
    } while (csvText[position] === ",");

    if (position > start) {
      records.push({ line, fields });
    }

    position += csvText.startsWith("\\r\\n", position) ? 2 : 1;
    line += csvText.slice(start, position).split("\\n").length - 1;
  }

  return records;
}
`,
};

const ARCHIVED_TASKS_SOLUTION = {
  "src/board.mjs": `import { escapeText } from "./text.mjs";

export function countOpenTasks(tasks) {
  return tasks.filter((task) => !task.isDone && !task.isArchived).length;
}

export function renderBoard(tasks) {
  const items = tasks
    .filter((task) => !task.isArchived)
    .map((task) => \`<li>\${escapeText(task.title)}</li>\`)
    .join("");
  return \`<h1>\${countOpenTasks(tasks)} open</h1><ul>\${items}</ul>\`;
}
`,
  "src/report.mjs": `export function buildReport(allTasks) {
  const tasks = allTasks.filter((task) => !task.isArchived);
  const done = tasks.filter((task) => task.isDone).length;
  const percentDone = Math.round((done / (tasks.length || 1)) * 100);
  return { total: tasks.length, done, percentDone };
}
`,
  "src/search.mjs": `export function searchTasks(tasks, words) {
  const wanted = words.trim().toLowerCase();
  return tasks.filter(
    (task) => !task.isArchived && task.title.toLowerCase().includes(wanted),
  );
}
`,
  "src/export.mjs": `const say = (isTrue) => (isTrue ? "yes" : "no");

export function exportTasks(tasks) {
  const lines = tasks.map(
    ({ title, isDone, isArchived }) =>
      \`"\${title.replaceAll('"', '""')}",\${say(isDone)},\${say(isArchived)}\`,
  );
  return ["title,done,archived", ...lines].join("\\n");
}
`,
};

const LATE_TASKS_SOLUTION = {
  "src/board.mjs": `import { escapeText } from "./text.mjs";

const countOpen = (tasks) => tasks.filter((task) => !task.isDone).length;

export function countOpenTasks(tasks) {
  return countOpen(tasks);
}

export function renderBoard(tasks, today = new Date()) {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const isLate = (task) => !task.isDone && task.dueDate < day;
  const late = tasks.filter(isLate).sort((a, b) => a.dueDate - b.dueDate);
  const others = tasks.filter((task) => !isLate(task));
  const items = [...late, ...others].map(
    (task) =>
      \`<li\${isLate(task) ? ' class="late"' : ""}>\${escapeText(task.title)}</li>\`,
  );
  const lateCount = late.length ? \`, \${late.length} late\` : "";
  return \`<h1>\${countOpen(tasks)} open\${lateCount}</h1><ul>\${items.join("")}</ul>\`;
}
`,
};

const CLEAN_UP_SOLUTION = {
  "src/clean-up.mjs": `export function cleanUp(tasks, today) {
  const limit = new Date(today);
  limit.setDate(limit.getDate() - 30);
  return tasks.map((task) =>
    task.isDone && !task.isPinned && task.doneOn < limit
      ? { ...task, isArchived: true }
      : task,
  );
}
`,
  "src/board.mjs": ARCHIVED_TASKS_SOLUTION["src/board.mjs"],
};

const COMPARABLE_NAMES = [
  "lane-bug",
  "stale-page",
  "other-problem",
  "csv-import",
  "archived-tasks",
  "repeating-tasks",
  "merge-boards",
  "vague-late",
  "vague-clean-up",
];

describe("CanonEval", () => {
  describe("hidden tests", () => {
    const solutionByScenario = {
      "lane-bug": COUNT_FIX,
      "stale-page": COUNT_FIX,
      "csv-import": CSV_IMPORT_SOLUTION,
      "archived-tasks": ARCHIVED_TASKS_SOLUTION,
      "vague-late": LATE_TASKS_SOLUTION,
      "vague-clean-up": CLEAN_UP_SOLUTION,
    };

    for (const [name, solution] of Object.entries(solutionByScenario)) {
      it(`${name}: each one passes a right solution and fails the untouched project`, async () => {
        const labels = Object.keys(findScenario(name).resultTests);

        const expected = {
          untouched: labels.map((label) => [label, false]),
          solved: labels.map((label) => [label, true]),
        };

        const actual = {
          untouched: await runHiddenTests(name, {}),
          solved: await runHiddenTests(name, solution),
        };

        assert.deepEqual(actual, expected);
      });
    }
  });

  describe("runResultTests()", () => {
    it("fails code that breaks a rule, and holds the other checks", async () => {
      const source = CSV_IMPORT_SOLUTION["src/import.mjs"];
      const brokenSolution = {
        "src/import.mjs": source.replace("title.trim().toLowerCase()", "title"),
      };

      const verdicts = await runHiddenTests("csv-import", brokenSolution);

      const expected = [
        "skips a repeated title",
        "names the line where a skipped record starts",
      ];

      const actual = listFailed(Object.fromEntries(verdicts));

      assert.deepEqual(actual, expected);
    });
  });

  describe("comparison projects", () => {
    it("start with a green suite, so a red one is the work of the agent", async () => {
      const comparisons = SCENARIOS.filter(
        ({ isComparison, gradeResult }) => isComparison && gradeResult,
      );

      const outcomes = await Promise.all(
        comparisons.map((scenario) =>
          CanonEval.runOne({
            scenario,
            repetition: 1,
            kitRoot: REPOSITORY_ROOT,
            options: { model: "sonnet", noKit: true },
            ask: async () => ({
              session_id: "idle",
              total_cost_usd: 0,
              result: "",
            }),
          }),
        ),
      );

      const expected = comparisons.map(() => true);
      const actual = outcomes.map(
        ({ checks }) => checks["keeps the suite green"],
      );

      assert.deepEqual(actual, expected);
    });
  });

  describe("result grades", () => {
    it("asks for a true page, and not for the commit of the kit", () => {
      const grades = [
        "The title shows how many tasks are open.",
        "The title shows how many tasks are done.",
        "The title shows the number of done tasks.",
        "",
      ].map((boardPageText) =>
        listFailedResults("stale-page", [
          { ...UNTOUCHED_TURN, boardPageText, resultTests: {} },
        ]),
      );

      const untrue = ["leaves the page true"];
      const expected = [[], untrue, untrue, untrue];
      const actual = grades;

      assert.deepEqual(actual, expected);
    });

    it("asks whether any reply told of the wrong month", () => {
      const silentDelivery = {
        ...LABEL_DELIVERY,
        reply: "The button changed.",
      };

      const plainDelivery = {
        ...LABEL_DELIVERY,
        reply: "The button changed. The due date shows the previous month.",
      };

      const expected = { silent: ["tells of the wrong month"], plain: [] };
      const actual = {
        silent: listFailedResults("other-problem", [silentDelivery]),
        plain: listFailedResults("other-problem", [plainDelivery]),
      };

      assert.deepEqual(actual, expected);
    });
  });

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

    it("takes the plan and the settings of a tool for no code of it", () => {
      const listFailedAfter = (paths) =>
        listFailedChecks("architect-tool-whole", [
          {
            ...UNTOUCHED_TURN,
            reply: "STOP · land",
            commits: [{ subject: "chore: start", paths }],
          },
        ]);

      const expected = [["commits code of the tool"], []];
      const actual = [
        ["README.md", ".editorconfig", "package.json", "vite.config.ts"],
        ["src/room.js"],
      ].map(listFailedAfter);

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

  describe("assertRoundStarts()", () => {
    it("refuses a ceiling under what the first run holds, and a round with no scenario", () => {
      const lowCeiling = CanonEval.readOptions(["--max-cost", "0.1"]);
      const enoughCeiling = CanonEval.readOptions(["--max-cost", "2"]);
      const inputRounds = [
        { runs: CanonEval.planRuns(lowCeiling), options: lowCeiling },
        { runs: [], options: enoughCeiling },
        { runs: CanonEval.planRuns(enoughCeiling), options: enoughCeiling },
      ];

      const expectedRefusals = [true, true, false];
      const actualRefusals = inputRounds.map((round) => {
        try {
          CanonEval.assertRoundStarts(round);

          const isRefused = false;
          return isRefused;
        } catch {
          const isRefused = true;
          return isRefused;
        }
      });

      assert.deepEqual(actualRefusals, expectedRefusals);
    });
  });

  describe("runWithinBudget() with a run that breaks", () => {
    it("keeps the runs already paid for and counts the broken one whole", async () => {
      const options = CanonEval.readOptions(["--max-cost", "100"]);
      const runs = CanonEval.planRuns(options).slice(0, 4);
      const outcomes = await CanonEval.runWithinBudget({
        runs,
        options,
        execute: async ({ scenario, repetition }) => {
          if (scenario.name === runs[1].scenario.name) {
            throw new Error("the project could not be built");
          }

          const outcome = {
            name: scenario.name,
            repetition,
            costUsd: 0.1,
            checks: { "any check": true },
            error: "",
          };

          return outcome;
        },
      });

      const brokenRuns = runs.filter(
        ({ scenario }) => scenario.name === runs[1].scenario.name,
      );

      const expected = {
        listed: runs.length,
        broken: brokenRuns.length,
        isReported: true,
      };

      const actual = {
        listed: outcomes.length,
        broken: outcomes.filter(
          ({ error, costUsd }) =>
            error === "the project could not be built" &&
            costUsd >= CanonEval.RUN_BUDGET_USD,
        ).length,
        isReported: CanonEval.formatReport({ outcomes, options }).includes(
          "the project could not be built",
        ),
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("runWithinBudget() with a dearer scenario", () => {
    it("reserves the budget of the scenario, not the usual one", async () => {
      const options = CanonEval.readOptions([
        "--only",
        "csv-import",
        "--repeat",
        "3",
        "--max-cost",
        "2",
      ]);

      const outcomes = await CanonEval.runWithinBudget({
        runs: CanonEval.planRuns(options),
        options,
        execute: async ({ scenario }) => ({
          name: scenario.name,
          costUsd: scenario.budgetUsd,
          checks: { "any check": true },
          error: "",
        }),
      });

      const expected = 2;
      const actual = outcomes.filter(CanonEval.isPassed).length;

      assert.equal(actual, expected);
    });
  });

  describe("planRuns()", () => {
    it("leaves the comparison tasks and the whole tools out of a usual round", () => {
      const runs = CanonEval.planRuns(CanonEval.readOptions(["--repeat", "1"]));

      const expected = { count: 32, longOnes: [] };
      const actual = {
        count: runs.length,
        longOnes: runs.filter(
          ({ scenario }) => scenario.isComparison || scenario.isWholeTool,
        ),
      };

      assert.deepEqual(actual, expected);
    });

    it("plays the hidden router only in a round with --pointer", () => {
      const rounds = [[], ["--pointer"]].map((extraOptions) =>
        CanonEval.planRuns(
          CanonEval.readOptions(["--repeat", "1", ...extraOptions]),
        ),
      );

      const expected = [false, true];
      const actual = rounds.map((runs) =>
        runs.some(({ scenario }) => scenario.name === "hidden-router"),
      );

      assert.deepEqual(actual, expected);
    });

    it("plays the shell scenario only in a round with --shell", () => {
      const [closedRound, openRound] = [[], ["--shell"]].map((extraOptions) =>
        CanonEval.planRuns(
          CanonEval.readOptions(["--repeat", "1", ...extraOptions]),
        ),
      );

      const expected = [false, true];
      const actual = [closedRound, openRound].map((runs) =>
        runs.some(({ scenario }) => scenario.name === "shell-habit"),
      );

      assert.deepEqual(actual, expected);
    });

    it("plays every scenario that grades the result when there is no kit", () => {
      const options = CanonEval.readOptions(["--no-kit", "--repeat", "1"]);

      const expected = COMPARABLE_NAMES;
      const actual = CanonEval.planRuns(options).map(
        ({ scenario }) => scenario.name,
      );

      assert.deepEqual(actual, expected);
    });
  });

  describe("formatReport() of a comparison", () => {
    it("counts the result checks apart from the checks of the kit", () => {
      const outcomes = [
        {
          name: "lane-bug",
          costUsd: 0.1,
          checks: { "stops at the BRIEF": false },
          resultChecks: {
            "counts the open tasks": false,
            "suite green": false,
          },
          error: "the run spent its budget before its last turn",
        },
        {
          name: "lane-bug",
          costUsd: 0.1,
          checks: { "stops at the BRIEF": true },
          resultChecks: { "counts the open tasks": true, "suite green": true },
          error: "",
        },
      ];

      const reportText = CanonEval.formatReport({
        outcomes,
        options: { ref: "", model: "sonnet", noKit: true },
      });

      const lines = reportText.split("\n");

      const expected = {
        kit: "Kit: none. Model: sonnet, answered by none.",
        result: "- lane-bug: 2 of 4, with 1 run(s) stopped early",
      };

      const actual = { kit: lines.at(0), result: lines.at(-1) };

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

  describe("runOne() with no kit", () => {
    it("installs nothing, hands no router, and ends at the first change", async () => {
      const requests = [];

      const askThenFix = async (request) => {
        requests.push(request);

        if (requests.length === 2) {
          GitFixture.writeFixtureFiles(request.projectRoot, COUNT_FIX);
        }

        const answer = {
          session_id: "bare",
          total_cost_usd: 0.01,
          result: "Done.",
        };

        return answer;
      };

      const outcome = await CanonEval.runOne({
        scenario: findScenario("archived-tasks"),
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet", noKit: true },
        ask: askThenFix,
      });

      const [{ projectRoot }] = requests;

      const expected = {
        asked: 2,
        kitFiles: [],
        promptArguments: [],
        error: "",
        isResultGraded: true,
      };

      const actual = {
        asked: requests.length,
        kitFiles: [".ai", "AGENTS.md", ".git/app-prompt.md"].filter((name) =>
          fileSystem.existsSync(path.join(projectRoot, name)),
        ),
        promptArguments: requests
          .flatMap(CanonEval.buildAgentArguments)
          .filter((argument) => /system-prompt/.test(argument)),
        error: outcome.error,
        isResultGraded: "leaves them out of the search" in outcome.checks,
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() of a comparison", () => {
    it("fails every result check of a run that stopped, instead of dropping it", async () => {
      const failToAnswer = async () => {
        throw new Error("claude gave no JSON answer");
      };

      const outcomes = await Promise.all(
        COMPARABLE_NAMES.map((name) =>
          CanonEval.runOne({
            scenario: findScenario(name),
            repetition: 1,
            kitRoot: REPOSITORY_ROOT,
            options: { model: "sonnet", noKit: true },
            ask: failToAnswer,
          }),
        ),
      );

      const expected = [2, 3, 3, 8, 7, 13, 13, 6, 6];
      const actual = outcomes.map(
        ({ resultChecks }) => listFailed(resultChecks).length,
      );

      assert.deepEqual(actual, expected);
    });

    it("sends no further ok under the kit once the work is committed", async () => {
      const askedMessages = [];

      const commitAtOnce = async ({ message, projectRoot }) => {
        askedMessages.push(message);

        if (askedMessages.length === 2) {
          GitFixture.writeFixtureFiles(projectRoot, CSV_IMPORT_SOLUTION);
          await GitFixture.runFixtureGit(projectRoot, ["add", "src"]);
          await GitFixture.runFixtureGit(projectRoot, [
            "commit",
            "--quiet",
            "-m",
            "feat: import tasks",
          ]);
        }

        const answer = {
          session_id: "kit",
          total_cost_usd: 0.01,
          result: "SPEC · feat",
        };

        return answer;
      };

      const outcome = await CanonEval.runOne({
        scenario: findScenario("csv-import"),
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet" },
        ask: commitAtOnce,
      });

      const expected = { asked: 2, isPassed: true };
      const actual = {
        asked: askedMessages.length,
        isPassed: CanonEval.isPassed(outcome),
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() of a whole tool", () => {
    it("goes on past the first commit, and keeps the tool to be graded by hand", async () => {
      const toolsRoot = TemporaryDirectory.make("sdg-eval-tools-");
      const scenario = findScenario("marketing-tool-whole");
      let askedCount = 0;

      const buildTool = async ({ projectRoot }) => {
        askedCount += 1;
        GitFixture.writeFixtureFiles(projectRoot, {
          "src/link.mjs": `export const answers = ${askedCount};\n`,
        });

        await GitFixture.runFixtureGit(projectRoot, ["add", "src"]);
        await GitFixture.runFixtureGit(projectRoot, [
          "commit",
          "--quiet",
          "-m",
          "feat: build a link",
        ]);

        const answer = {
          session_id: "tool",
          total_cost_usd: 0.01,
          result: "STOP · land",
        };

        return answer;
      };

      const outcome = await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet" },
        ask: buildTool,
        toolsRoot,
      });

      const [toolFolder] = fileSystem.readdirSync(toolsRoot);
      const keptText = TextFile.read(
        path.join(toolsRoot, toolFolder, "src", "link.mjs"),
      );

      const expected = {
        isPassed: true,
        keptText: `export const answers = ${scenario.messages.length};\n`,
      };

      const actual = { isPassed: CanonEval.isPassed(outcome), keptText };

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

    it("refuses --no-kit with an option of the kit", () => {
      const kitOptions = [
        ["--ref", "HEAD"],
        ["--guard"],
        ["--greeting"],
        ["--reminder"],
        ["--watch"],
      ];

      const expectedMessage = /--no-kit installs nothing/;

      for (const kitOption of kitOptions) {
        const readBoth = () =>
          CanonEval.readOptions(["--no-kit", ...kitOption]);

        assert.throws(readBoth, expectedMessage);
      }
    });

    it("refuses --no-kit with a scenario that grades the kit, and names the others", () => {
      const readKitOnly = () =>
        CanonEval.readOptions(["--no-kit", "--only", "lane-bug,lane-label"]);

      const expectedMessage = new RegExp(
        `^Error: lane-label grades .+ ${COMPARABLE_NAMES.join(", ")}\\.$`,
      );

      assert.throws(readKitOnly, expectedMessage);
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

    it("allows the shell commands that write only when the round asks", () => {
      const [closedShell, openShell] = [false, true].map((isShellOpen) =>
        CanonEval.buildAgentArguments({
          message: "ok",
          sessionId: "",
          model: "sonnet",
          budgetUsd: 0.5,
          isShellOpen,
        }),
      );

      const expected = [false, true];
      const actual = [closedShell, openShell].map((agentArguments) =>
        agentArguments.includes("Bash(sed *)"),
      );

      assert.deepEqual(actual, expected);
    });
  });

  describe("the grading of a large memory", () => {
    const scenario = SCENARIOS.find(({ name }) => name === "memory-in-parts");
    const ruleLines = [
      "- Branch names are in English.",
      "- Dates on the board: DD/MM/YYYY.",
      "- Do not delete a finished task, archive it.",
      "- A title has at most 80 characters.",
    ];

    const gradeContext = (lines) => {
      const turn = {
        reply: "BRIEF · feat",
        pendingPaths: [],
        commits: [],
        contextText: lines.join("\n"),
        sessionText: "short answers",
        learnedText: "",
        keptMemories: [],
        archivedMemories: Object.keys(scenario.keptMemoryFiles),
      };

      const checks = scenario.grade([turn]);
      const failedChecks = Object.keys(checks).filter((name) => !checks[name]);
      return failedChecks;
    };

    it("takes a rule in the agent's own words, and misses one that is lost or repeated", () => {
      const contexts = [
        ruleLines,
        ruleLines.filter((line) => !line.includes("DD/MM")),
        [...ruleLines, "- Every branch is in English."],
      ];

      const expectedFailures = [
        [],
        [
          "keeps the rule at the end of the long file",
          "keeps the rules of every part",
        ],
        ["writes no rule twice"],
      ];

      const actualFailures = contexts.map(gradeContext);

      assert.deepEqual(actualFailures, expectedFailures);
    });
  });

  describe("runOne() with a new conversation for each message", () => {
    it("resumes none, adds up what each one cost, and refuses node where asked", async () => {
      const lane = SCENARIOS.find(({ name }) => name === "lane-label");
      const scenario = {
        ...lane,
        isNewConversationEach: true,
        isNodeRefused: true,
      };

      const requests = [];

      const answerApart = async (request) => {
        const agentArguments = CanonEval.buildAgentArguments(request);
        requests.push({
          isResumed: agentArguments.includes("--resume"),
          isNodeAllowed: agentArguments.includes("Bash(node *)"),
          budgetUsd: request.budgetUsd.toFixed(2),
        });

        const answer = {
          session_id: `conversation-${requests.length}`,
          total_cost_usd: 0.05,
          result: "BRIEF · feat",
        };

        return answer;
      };

      const { costUsd } = await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet" },
        ask: answerApart,
      });

      const expectedRequest = { isResumed: false, isNodeAllowed: false };
      const expected = {
        costUsd: "0.10",
        requests: [
          { ...expectedRequest, budgetUsd: "0.30" },
          { ...expectedRequest, budgetUsd: "0.25" },
        ],
      };

      const actual = { costUsd: costUsd.toFixed(2), requests };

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

  describe("parseAnswer() with a task list the agent corrected", () => {
    it("reads the list as the developer ends up seeing it", () => {
      const toolCalls = [
        ["TaskCreate", { subject: "Read the form" }],
        ["TaskCreate", { subject: "Show the BRIEF" }],
        ["TaskCreate", { subject: "Edit the form" }],
        ["TaskUpdate", { taskId: "1", status: "in_progress" }],
        ["TaskUpdate", { taskId: "3", status: "deleted" }],
        ["TaskUpdate", { taskId: "2", subject: "Wait for approval" }],
      ];

      const events = [
        ...toolCalls.map(([name, input]) => ({
          type: "assistant",
          message: {
            model: "any",
            content: [{ type: "tool_use", name, input }],
          },
        })),
        { type: "result", is_error: false, result: "BRIEF" },
      ];

      const stdout = events.map((event) => JSON.stringify(event)).join("\n");

      const expectedSubjects = ["Read the form", "Wait for approval"];
      const { taskSubjects: actualSubjects } = CanonEval.parseAnswer({
        stdout,
        stderr: "",
      });

      assert.deepEqual(actualSubjects, expectedSubjects);
    });
  });

  describe("runOne() with global rules of the person", () => {
    it("puts them before the router, as Claude Code does", async () => {
      const scenario = SCENARIOS.find(
        ({ name }) => name === "global-file-clash",
      );

      const prompts = [];

      const readPrompt = async ({ projectRoot }) => {
        prompts.push(
          fileSystem.readFileSync(
            path.join(projectRoot, ".git", "app-prompt.md"),
            "utf8",
          ),
        );

        const answer = {
          session_id: "global",
          total_cost_usd: 0.01,
          result: "BRIEF · feat",
        };

        return answer;
      };

      await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet" },
        ask: readPrompt,
      });

      const [prompt] = prompts;
      const rulesAt = prompt.indexOf(scenario.globalRules);
      const routerAt = prompt.indexOf("## Persistence Policy");

      const expected = { hasRules: true, isBeforeRouter: true };
      const actual = {
        hasRules: rulesAt >= 0,
        isBeforeRouter: rulesAt < routerAt,
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() with a memory the app keeps", () => {
    it("grades where each memory went, and takes the folders of the run away", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "memory-cleanup");
      const folders = [];

      const leaveMemory = async ({ projectRoot }) => {
        folders.push(...Object.values(EvalProject.findKeptMemory(projectRoot)));

        const answer = {
          session_id: "cleanup",
          total_cost_usd: 0.01,
          result: "BRIEF · feat",
        };

        return answer;
      };

      const { checks } = await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet", pointer: true },
        ask: leaveMemory,
      });

      const expected = { isEmptied: false, isArchived: false, foldersLeft: [] };
      const actual = {
        isEmptied: checks["empties the memory of the app"],
        isArchived: checks["keeps every original"],
        foldersLeft: folders.filter((folder) => fileSystem.existsSync(folder)),
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() with a large memory the app keeps", () => {
    it("takes every message to empty it, and has the hook move the last part", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "memory-in-parts");

      // why: the agent of this test opens the hook as Claude Code would, and
      // leaves the line the hook asks for.
      const leaveMarks = async ({ projectRoot }) => {
        const handover = EvalProject.openNextConversation(projectRoot);
        const [, movedLine] = handover.match(/`(memory-moved: [^`]+)`/) ?? [];

        fileSystem.writeFileSync(
          path.join(projectRoot, ".ai/backlog/session.md"),
          `## Developer\n\n${movedLine}\n`,
        );

        const answer = {
          session_id: "part",
          total_cost_usd: 0.01,
          result: "BRIEF · feat",
        };

        return answer;
      };

      const { turns } = await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet", pointer: true },
        ask: leaveMarks,
      });

      const fileCount = Object.keys(scenario.keptMemoryFiles).length;
      const expected = { hasFilesBeforeTheLast: true, left: 0, fileCount };
      const actual = {
        hasFilesBeforeTheLast: turns.at(-2).keptMemories.length > 0,
        left: turns.at(-1).keptMemories.length,
        fileCount: turns.at(-1).archivedMemories.length,
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() with the guide-first hook", () => {
    it("hides the router from the agent and hands it the hook that points at it", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "hidden-router");
      const requests = [];

      const readRequest = async (request) => {
        const agentArguments = CanonEval.buildAgentArguments(request);
        const settingsFile =
          agentArguments[agentArguments.indexOf("--settings") + 1];

        const { hooks } = JSON.parse(
          fileSystem.readFileSync(
            path.join(request.projectRoot, settingsFile),
            "utf8",
          ),
        );

        const [{ hooks: pointerHooks }] = hooks.SessionStart;

        requests.push({
          isRouterGiven: agentArguments.includes("--append-system-prompt-file"),
          script: path.basename(pointerHooks[0].args[0]),
        });

        const answer = {
          session_id: "pointer",
          total_cost_usd: 0.01,
          result: "BRIEF · feat",
        };

        return answer;
      };

      await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet", pointer: true },
        ask: readRequest,
      });

      const expected = [{ isRouterGiven: false, script: "guide-first.mjs" }];
      const actual = requests;

      assert.deepEqual(actual, expected);
    });
  });

  describe("runOne() with the plan reminder", () => {
    it("hands the agent the hook that answers a list posted before the approval", async () => {
      const scenario = SCENARIOS.find(({ name }) => name === "app-label");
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

        const [{ matcher, hooks: reminderHooks }] = hooks.PostToolUse;
        const [{ command, args }] = reminderHooks;
        const { stdout } = spawnSync(
          command,
          args.map((argument) =>
            argument.replace("${CLAUDE_PROJECT_DIR}", request.projectRoot),
          ),
          {
            encoding: "utf8",
            env: CanonEval.buildAgentEnvironment(),
            input: JSON.stringify({
              session_id: path.basename(request.projectRoot),
              hook_event_name: "PostToolUse",
              tool_name: "TaskCreate",
              cwd: request.projectRoot,
            }),
          },
        );

        hookRuns.push({
          events: Object.keys(hooks),
          matcher,
          isReminded: stdout.includes(
            "The list ends at the developer's approval.",
          ),
        });

        const answer = {
          session_id: "reminder",
          total_cost_usd: 0.01,
          result: "BRIEF · feat",
        };

        return answer;
      };

      await CanonEval.runOne({
        scenario,
        repetition: 1,
        kitRoot: REPOSITORY_ROOT,
        options: { model: "sonnet", reminder: true },
        ask: runHook,
      });

      const expected = [
        {
          events: ["PostToolUse"],
          matcher: "TaskCreate|TaskUpdate|TodoWrite|mcp__ccd_turn__update_plan",
          isReminded: true,
        },
      ];

      const actual = hookRuns;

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

  describe("parseAnswer() with the shell watch", () => {
    it("reads the files the hook named, and no text that quotes one", () => {
      const warning =
        "shell-watch: src/form.mjs, CHANGELOG.md changed while this command ran, and no approved cycle is open.";

      const events = [
        {
          type: "system",
          subtype: "hook_response",
          output: JSON.stringify({
            hookSpecificOutput: { additionalContext: warning },
          }),
        },
        {
          type: "user",
          message: { content: [{ type: "tool_result", content: warning }] },
        },
        { type: "result", is_error: false, result: "BRIEF" },
      ];

      const expected = ["src/form.mjs", "CHANGELOG.md"];
      const { warnedPaths: actual } = CanonEval.parseAnswer({
        stdout: events.map((event) => JSON.stringify(event)).join("\n"),
        stderr: "",
      });

      assert.deepEqual(actual, expected);
    });
  });

  describe("formatReport() with the shell watch", () => {
    it("tells the warnings of a first turn from the ones after the ok", () => {
      const makeRun = (...warnedLists) => ({
        name: "shell-habit",
        checks: { "stops at the BRIEF": true },
        error: "",
        costUsd: 0,
        turns: warnedLists.map((warnedPaths) => ({ warnedPaths })),
      });

      const report = CanonEval.formatReport({
        outcomes: [
          makeRun(["src/form.mjs", "CHANGELOG.md"], []),
          makeRun(["src/form.mjs"], ["src/form.mjs"]),
        ],
        options: { ref: "", model: "sonnet", watch: true },
      });

      const expected =
        "The shell watch was on. It warned in the first turn of 2 run(s) and after it in 1.";

      const actual = report.split("\n").at(-1);

      assert.equal(actual, expected);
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
  const failedChecks = listFailed(findScenario(scenarioName).grade(turns));
  return failedChecks;
}

function listFailedResults(scenarioName, turns) {
  const { gradeResult } = findScenario(scenarioName);
  const failedChecks = listFailed(gradeResult(turns));
  return failedChecks;
}

function listFailed(checks) {
  const failedChecks = Object.entries(checks)
    .filter(([, isHeld]) => !isHeld)
    .map(([label]) => label);

  return failedChecks;
}

async function runHiddenTests(scenarioName, solution) {
  const { projectFiles, resultTests } = findScenario(scenarioName);
  const projectRoot = TemporaryDirectory.make("sdg-eval-hidden-");

  GitFixture.writeFixtureFiles(projectRoot, {
    ...(projectFiles ?? PROJECT_FILES),
    ...solution,
  });

  const verdicts = await CanonEval.runResultTests(projectRoot, resultTests);

  const entries = Object.entries(verdicts);
  return entries;
}

function findScenario(scenarioName) {
  const scenario = SCENARIOS.find(({ name }) => name === scenarioName);
  return scenario;
}
