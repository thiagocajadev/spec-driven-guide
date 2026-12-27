import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { LoadMeasure } from "./load-measure.mjs";

/**
 * why: Phase CODE was the only load with a ceiling, while `end:`, `land:` and
 * `docs:` each loaded more. Every routed cycle starts with the router plus
 * the files its command names on the "Load now" line, so each prefix gets a
 * ceiling, set at its measured size, rounded up to the next ten, on
 * 2026-12-12. `fix:` also prints the recall output, which
 * `OUTPUT_BUDGET_BYTES` caps on its own. A raise needs the developer's
 * approval by name, in a `Ceiling-Approved:` trailer the ratchet reads.
 *
 * why: every ceiling raised by the router's update route (133 bytes) on
 * 2026-12-12, with the developer's approval by name. `update:` joins the
 * table: the request to update loads the router and `sdg-update.md`, and
 * runs no cycle, so it is the one route without `workflow.md`.
 *
 * why: re-measured after epic E of the same run, with the developer's
 * approval by name. `workflow.md` grew 122 bytes (Backlog Sync names the
 * header each backlog entry follows), which every cycle loads. Each ceiling
 * is its measure, rounded up to the next ten: audit 19740, docs 44461, end
 * 48473, feat 18736, fix 19224, land 48681. `sdg-update.md` now names the
 * `npm test` line `init` adds to `.husky/pre-push`, which its list of files
 * outside `.ai/` had left out: `update:` 5784, rounded up to 5790.
 *
 * why: re-measured after epic 6 of the anti-slop gaps run (2026-12-13), with
 * the developer's approval by name. The Guardrails Evidence row of
 * `workflow.md` names `check-citations` and widens the table's last column
 * (216 bytes in every cycle): audit 19956, docs 44677, end 48689, feat 18952,
 * fix 19440, land 48897, each rounded up to the next ten. `update:` does not
 * load `workflow.md`.
 *
 * why: re-measured after epic 7 of the same run, with the developer's
 * approval by name. The Scope lock row says `check-scope` warns in a guided
 * cycle and widens the column by two (12 bytes): audit 19968, docs 44689,
 * end 48701, feat 18964, fix 19452, land 48909, each rounded up to the next ten.
 *
 * why: re-measured by the auto-update run (2026-12-13), with the developer's
 * approval by name. The router's Session Start step 4 runs the update check
 * (160 bytes in every route): audit 20128, docs 44849, end 48861, feat 19124,
 * fix 19612, land 49069. `sdg-update.md` gained its At session start section,
 * the rules for the check's verdicts: `update:` 7489. Each is rounded up to
 * the next ten.
 *
 * why: `land:` re-measured by the cli-future run's E3 (2026-12-13), under the
 * developer's standing approval for growth that improves the product
 * (`context.md`, Ceilings rise with the product): Phase SECURITY, Phase
 * ARCHITECTURE and the allow-list as its own section, 52062; E6 names the
 * `hexagonal` evidence in Phase ARCHITECTURE, 52165, rounded up.
 *
 * why: every route re-measured by the same run's E8, under the same standing
 * approval: the router lists the `refactoring.md` skill (one line in every
 * route): audit 20185, docs 44906, end 48918, feat 19181, fix 19669, land
 * 52250, update 7556, each rounded up to the next ten.
 *
 * why: every route re-measured by the E12 fix run (2026-12-13), under the
 * same standing approval: the router's first line covers a kit that is
 * committed or kept out, and `workflow.md` maps `refactor:` and states where
 * END writes `tasks.md`: audit 20508, docs 44942, end 48968, feat 19217, fix
 * 19705, update 7573. `audit:` also reads `## Security baseline` (the 20508)
 * and `land:` closes with the commit of the manifest and the router, and
 * confirms the line endings `init` declared instead of offering a recipe: land
 * 52866. Each is rounded up to the next ten.
 *
 * why: `feat:` and `fix:` re-measured by the ambitious-performance run
 * (2026-12-15), with the developer's approval by name. `sdg-feat.md` asks the
 * SPEC for the hot path, its complexity and its budget, or `none`: feat
 * 19578. `sdg-fix.md` notes the slowness the root-cause analysis meets as
 * findings for a cycle of their own: fix 19990. Each is rounded up to the
 * next ten.
 *
 * why: every route re-measured by the fast-lane run (2026-12-18), with the
 * developer's approval by name. The router and `workflow.md` route a routine
 * change to `fast-lane.md`, and `sdg-end.md` gains the release the developer
 * asks for, with the batch of breaking changes in `versioning.md`: audit
 * 21196, docs 45630, end 51937, feat 20266, fix 20665, land 53593, update
 * 7890, each rounded up to the next ten. The lane itself loads 8136, the
 * router and one file.
 *
 * why: every cycle re-measured by the context-guard run (2026-12-18), under
 * the standing approval (`context.md`, Ceilings rise with the product). The
 * Task Handoff rule of `workflow.md` caps the checkpoint and says what the new
 * session reads (152 bytes): audit 21347, docs 45781, end 52019, feat 20417,
 * fix 20816, land 53744, each rounded up to the next ten.
 *
 * why: `end:` lowered by the queue run (2026-12-19). It loaded the two writing
 * skills, 23945 bytes, for one changelog entry and one commit body.
 * `sdg-end.md` now carries the voice of an entry and runs `writing-lint` on
 * it, and END loads the skills only to write a README, a guide or a migration:
 * end 28926, rounded up to the next ten. The canon evaluation holds the result.
 *
 * why: every cycle re-measured by the hooks-that-hold run (2026-12-19), under
 * the standing approval. The TEST report of `workflow.md` shows the evidence
 * of each checklist item: audit 21492, docs 45932, end 29063, feat 20562, fix
 * 20961, land 53895, each rounded up to the next ten.
 *
 * why: every route re-measured by the say-what-you-want run (2026-12-20), with
 * the developer's approval by name. The router reads a message with no prefix,
 * and every stop of `workflow.md` says what comes next: audit 22936, docs
 * 47376, end 30507, feat 22006, fix 22405, land 55339, update 9044, the lane
 * 9284, each rounded up to the next ten.
 *
 * why: `update` re-measured by the fix to what an update reports (2026-12-20),
 * under the standing approval. `sdg-update.md` says how to read its last lines
 * and its exit code: 9169, rounded up to the next ten.
 *
 * why: every route re-measured by the Cadija-greets run (2026-12-20), with the
 * developer's approval by name. The router runs the greeting at session start,
 * and `workflow.md` puts it above the banner of the first reply: audit 23081,
 * docs 47521, end 30652, feat 22151, fix 22550, land 55484, update 9270, the
 * lane 9385, each rounded up to the next ten.
 *
 * why: `docs` and `land` re-measured by the project-language run (2026-12-20),
 * with the developer's approval by name. `writing-soul.md` says what follows
 * the language a project declares, and `land:` declares it when the greeting
 * is off: docs 47852, land 56144, each rounded up to the next ten.
 *
 * why: `docs`, `end` and `land` re-measured by the lean-readme run
 * (2026-12-21), with the developer's approval by name. `writing-soul.md` sets
 * three lines as the limit of a block and a shape for each content, and
 * `sdg-end.md` holds a changelog entry to the same limit: docs 49146, end
 * 30738, land 57438, each rounded up to the next ten.
 *
 * why: every cycle re-measured by the chat-shapes run (2026-12-21), with the
 * developer's approval by name. `workflow.md` carries the shape of what the
 * developer reads, since the soul loads only with public text: audit 23776,
 * docs 49842, end 31433, feat 22846, fix 23245, land 58133, each rounded up
 * to the next ten.
 *
 * why: every cycle and the lane re-measured by the chat-headings run
 * (2026-12-21), under the standing approval in `context.md`. Both lanes say
 * how headings and one note segment what the developer reads: audit
 * 24024, docs 50090, end 31681, feat 23094, fix 23493, land 58381, the lane
 * 9484, each rounded up to the next ten.
 *
 * why: re-measured by the plain-chat run (2026-12-21), with the developer's
 * approval. The rule that dropped articles left, and the agent says its plan
 * before it starts: audit 24212, docs 50438, end 31869, feat 23282,
 * fix 23681, land 58729, the lane 9506, each rounded up to the next ten.
 *
 * why: every cycle re-measured by the divider between groups (2026-12-21),
 * with the developer's approval: audit 24287, docs 50513, end 31944, feat
 * 23357, fix 23756, land 58804, each rounded up to the next ten.
 *
 * why: every cycle re-measured by the chat-hierarchy run (2026-12-21), with
 * the developer's approval by name. The banner got shorter, and a SPEC got
 * three levels: audit 24884, docs 51110, end 32541, feat 23954, fix
 * 24353, land 59387, the lane 9535, each rounded up to the
 * next ten.
 *
 * why: every route re-measured by the resolve-first run (2026-12-21), with the
 * developer's approval by name. The router states Resolve First for every lane,
 * and `workflow.md` holds the whole rule: audit 26356, docs 52582, end 34022,
 * feat 25426, fix 25825, land 60859, update 9523, the lane 9788, each rounded
 * up to the next ten.
 *
 * why: every cycle and the lane re-measured by the banner-type fix
 * (2026-12-23), with the developer's approval. The banner lists the types of
 * change in place of a placeholder: audit 26374, docs 52600, end 34040, feat
 * 25444, fix 25843, land 60877, the lane 9802, each rounded up to the next
 * ten.
 *
 * why: every cycle and the lane re-measured by the approval-guard run
 * (2026-12-23), with the developer's approval. Both lanes record the ok before
 * any edit: audit 26439, docs 52665, end 34105, feat 25509, fix 25908, land
 * 60942, the lane 9857, each rounded up to the next ten.
 *
 * why: every cycle and the lane re-measured by the next-fix run (2026-12-23),
 * with the developer's approval by name. Every close proposes one next step:
 * audit 27213, docs 53439, end 34879, feat 26283, fix 26682, land 61716, the
 * lane 10405, each rounded up to the next ten.
 *
 * why: `land:` re-measured by the greeting-and-land run (2026-12-23), with the
 * developer's approval by name. One reply takes it to the proposal, and the
 * agent chooses what the developer left open: 62290.
 *
 * why: `land:` re-measured by the smaller-recipes run (2026-12-24), with the
 * developer's approval by name. The rules name the file of the recipe, a
 * longer path that saves reading 82 KB: 62309, rounded up to the next ten.
 *
 * why: every cycle re-measured by the list-and-title run (2026-12-24), with
 * the developer's approval by name. Phase SPEC opens by giving the
 * conversation its title: audit 27260, docs 53486, end 34923, feat 26330, fix
 * 26729, land 62357, each rounded up to the next ten.
 *
 * why: `land:` re-measured by the tool-for-one run (2026-12-24), with the
 * developer's approval by name. A tool one person asks for themselves comes
 * whole in the first task: 63382, rounded up to the next ten.
 *
 * why: `land:` re-measured by the plain-scripts run (2026-12-24), with the
 * developer's approval by name. The scripts of a page keep their names apart:
 * 63604, rounded up to the next ten.
 *
 * why: `docs:` and `land:` re-measured by the three-levels run (2026-12-24),
 * under the standing approval in `context.md`. The writing skills say what
 * stays on the page, what goes inside `<details>` and what goes to a linked
 * document: docs 53807, land 63925, each rounded up to the next ten.
 *
 * why: every cycle and the lane re-measured by the project-before-memory run
 * (2026-12-24), under the standing approval in `context.md`. The router says
 * where a rule the developer gives is written, and that the memory of the app
 * skips no stop: audit 27515, docs 54061, end 35178, feat 26585, fix 26984,
 * land 64179, update 9760, the lane 10660, each rounded up to the next ten.
 *
 * why: the lane re-measured by the guard-counts-the-turn run (2026-12-24), under
 * the same approval. It records the BRIEF before it is shown, so that
 * `approval-guard` can tell a plan that waits from no plan: 10766, rounded up
 * to the next ten.
 *
 * why: every cycle re-measured by the guardrails-by-default run (2026-12-24),
 * under the same approval. `workflow.md` says that `approval-guard` comes on
 * with the install, and that an AI-Driven run fixes what it finds: audit 27577,
 * docs 54123, end 35240, feat 26647, fix 27046, land 64241, each rounded up to
 * the next ten.
 *
 * why: `update:` re-measured on the same day, with the developer's approval by
 * name. The command names the hooks among what an update writes: 9809, rounded
 * up to the next ten.
 *
 * why: every cycle and the lane re-measured by the guide-first run (2026-12-25),
 * under the standing approval in `context.md`. The router says that no memory,
 * old conversation or global rule skips a stop or widens the work:
 * audit 27971, docs 54631, end 35634, feat 27041, fix 27440, land 64713, update
 * 10331, the lane 11117, each rounded up to the next ten.
 *
 * why: the same loads re-measured by the same run. The router names the one write
 * to `context.md` with no ok first, the cleanup of the app memory: audit 28084,
 * docs 54744, end 35747, feat 27154, fix 27553, land 64826, update 10444, the lane
 * 11230, each rounded up to the next ten.
 *
 * why: lowered by the necessary-load run (2026-12-26), with the developer's
 * approval of its SPEC. The table that explains the guardrails left
 * `workflow.md` for the concept guide, and `land:`, which writes no page, opens
 * without the voice skills: audit 24944, docs 51654, end 32607, feat 24014, fix
 * 24413, land 35560, each rounded up to the next ten.
 *
 * why: `land:` raised by the package of the lighter guide (2026-12-26), approved
 * by the developer. It opens with the voice skills again: without them the older
 * text won 5 of 6 blind pairs. With them back, a second reading tied, 3 to 3
 * (`docs/reference/CANON-EVAL.md`, The two corrections of the lighter guide):
 * land 61671, rounded up to the next ten.
 *
 * why: raised by the plan beside the question (2026-12-26), which the developer
 * approved after its test. Phase SPEC of `workflow.md` says when one stop is
 * enough and when two stay: audit 25866, docs 52576, end 33529, feat 24936, fix
 * 25335, land 62588, each rounded up to the next ten.
 *
 * why: every cycle and the lane raised by the outside-change run (2026-12-27),
 * under the standing approval in `context.md`. `workflow.md` says that a change
 * outside the repository waits for the plan, that an ok is asked only at a gate
 * and that a cycle is on record from its SPEC, and the lane says such a change
 * never enters: audit 26751, docs 53461, end 34414, feat 25821, fix 26220, land
 * 63473, the lane 11317, each rounded up to the next ten.
 *
 * why: every load raised by the router line of 2026-12-27, which the developer
 * approved with its ceilings. Without it, 2 of 5 runs changed a live account in
 * their first reply; with it, 5 of 5 opened the cycle and waited
 * (`docs/reference/CANON-EVAL.md`, A change outside the repository): audit 26968,
 * docs 53678, end 34631, feat 26038, fix 26437, land 63690, update 10662, the lane
 * 11534, each rounded up to the next ten.
 */
const AUDIT_LOAD_BUDGET_BYTES = 26970;
const DOCS_LOAD_BUDGET_BYTES = 53680;
const END_LOAD_BUDGET_BYTES = 34640;
const FAST_LANE_LOAD_BUDGET_BYTES = 11540;
const FEAT_LOAD_BUDGET_BYTES = 26040;
const FIX_LOAD_BUDGET_BYTES = 26440;
const LAND_LOAD_BUDGET_BYTES = 63690;
const UPDATE_LOAD_BUDGET_BYTES = 10670;

const CYCLE_LOAD_BUDGETS = {
  audit: AUDIT_LOAD_BUDGET_BYTES,
  docs: DOCS_LOAD_BUDGET_BYTES,
  end: END_LOAD_BUDGET_BYTES,
  feat: FEAT_LOAD_BUDGET_BYTES,
  fix: FIX_LOAD_BUDGET_BYTES,
  land: LAND_LOAD_BUDGET_BYTES,
};

const ROUTED_LOAD_BUDGETS = {
  ...CYCLE_LOAD_BUDGETS,
  update: UPDATE_LOAD_BUDGET_BYTES,
};

describe("Fast lane load budget", () => {
  it(`loads at most ${FAST_LANE_LOAD_BUDGET_BYTES} bytes for a routine change`, () => {
    const expectedMaxBytes = FAST_LANE_LOAD_BUDGET_BYTES;
    const actualBytes = LoadMeasure.measureFastLaneLoad();

    const isWithinBudget = actualBytes <= expectedMaxBytes;
    const budgetMessage = `The fast lane loads ${actualBytes} bytes (budget: ${expectedMaxBytes}).`;

    assert.ok(isWithinBudget, budgetMessage);
  });

  it("costs less than half of any Spec Lane opening", () => {
    const laneBytes = LoadMeasure.measureFastLaneLoad();

    const expectedHeavier = ["feat", "fix", "docs"];
    const actualHeavier = expectedHeavier.filter(
      (prefix) => LoadMeasure.measureRoutedLoad(prefix) > laneBytes * 2,
    );

    assert.deepEqual(actualHeavier, expectedHeavier);
  });
});

describe("Routed load budgets", () => {
  for (const [prefix, budgetBytes] of Object.entries(ROUTED_LOAD_BUDGETS)) {
    it(`loads at most ${budgetBytes} bytes on \`${prefix}:\``, () => {
      const expectedMaxBytes = budgetBytes;
      const actualBytes = LoadMeasure.measureRoutedLoad(prefix);

      const isWithinBudget = actualBytes <= expectedMaxBytes;
      const budgetMessage = `\`${prefix}:\` loads ${actualBytes} bytes (budget: ${expectedMaxBytes}).`;

      assert.ok(isWithinBudget, budgetMessage);
    });
  }

  it("finds workflow.md on every cycle command's Load now line", () => {
    const expectedPrefixes = Object.keys(CYCLE_LOAD_BUDGETS);
    const actualPrefixes = expectedPrefixes.filter((prefix) =>
      LoadMeasure.readRoutedFiles(prefix).some((filePath) =>
        filePath.endsWith("workflow.md"),
      ),
    );

    assert.deepEqual(actualPrefixes, expectedPrefixes);
  });

  /**
   * why: the two voice skills are 26 KB, so only the cycles whose result is read
   * as text open with them: a page, and the first plan of a product.
   */
  it("opens with the voice skills only on the cycles read as text", () => {
    const expectedPrefixes = ["docs", "land"];
    const actualPrefixes = Object.keys(CYCLE_LOAD_BUDGETS).filter((prefix) =>
      LoadMeasure.readRoutedFiles(prefix).some((filePath) =>
        filePath.endsWith("-soul.md"),
      ),
    );

    assert.deepEqual(actualPrefixes, expectedPrefixes);
  });

  it("reads every markdown file a Load now line names, and no script", () => {
    const commandText =
      "> **Load now**: `.ai/kit/instructions/templates/workflow.md`, `.ai/kit/skills/versioning.md`, then run `node .ai/kit/tooling/scripts/recall-backlog.mjs <paths>`, which prints from `.ai/kit/tooling/scripts/recall-backlog.mjs`.";

    const expectedFiles = [
      "instructions/templates/workflow.md",
      "skills/versioning.md",
    ];

    const actualFiles = LoadMeasure.readLoadNowFiles(commandText).map(
      (filePath) =>
        filePath
          .split(/[\\/]assets[\\/]/)
          .at(1)
          .replaceAll("\\", "/"),
    );

    assert.deepEqual(actualFiles, expectedFiles);
  });

  it("maps an installed command path to its source", () => {
    const commandText = "> **Load now**: `.ai/kit/commands/sdg-end.md`";

    const expectedFile = "instructions/commands/sdg-end.md";
    const actualFile = LoadMeasure.readLoadNowFiles(commandText)
      .at(0)
      .split(/[\\/]assets[\\/]/)
      .at(1)
      .replaceAll("\\", "/");

    assert.equal(actualFile, expectedFile);
  });
});
