import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { LoadMeasure } from "./load-measure.mjs";

/**
 * why: every Phase CODE starts with the same four files in the agent's
 * context, the router, `workflow.md`, `code-style.md` and the flavor's
 * principles, before a single domain skill or line of the project is read.
 * The router already has its own byte budget; this one measures the whole
 * default load, so the kit growing by a paragraph per release shows up as a
 * number someone has to raise on purpose, with a reason, here.
 *
 * Measured at 32762 bytes in v11.1.0, the largest flavor included. The cycle
 * that set it moved about 2600 bytes into the load: the Work Checklist
 * recitation left, and the Guardrails "Enforced by" column, the unattended-run
 * contract, the fresh-context review gate and waves for broad requests came
 * in. The last of them arrived after this test, which caught it at 687 bytes
 * over the first ceiling; the developer kept the feature and the ceiling rose.
 *
 * Raised to 33600 when the AI-Driven mode landed: the router line that loads
 * its template, a pointer paragraph in `workflow.md`, the commit gate's one
 * exception, and Phase PLAN's tasks naming what they produce and consume. The
 * load grew 838 bytes, from 32762 to 33600; the ceiling rose 800, since the
 * old one had 38 bytes to spare. The mode's own rules stay out of this load. The
 * developer asked for the mode first and the trimming after, so a backlog item
 * tracks bringing this back down.
 *
 * Raised to 33830 when the AI-Driven mode became persistent: the Phase Banner
 * names the mode, and the Guardrails paragraph loads the template from
 * `## Mode` in `session.md`. The load grew 221 bytes, from 33600 to 33821,
 * rounded to the next ten. The developer put performance and the solution
 * ahead of the byte cost, and the trimming is reassessed later.
 *
 * Raised to 33920 by the SSOT audit of 2026-12-11, which removed contradictions
 * between canon files: the router routes `ai-driven on` and `guided`, which
 * had no prefix to route by, and Phase TEST names review.md's full review
 * trigger, auth, data and money included. The load grew 98 bytes, to 33919.
 * The same run trims duplicated text afterwards and lowers this ceiling.
 *
 * Lowered to 33134 by the same audit, which removed text restated verbatim in
 * the same load: the checklist descriptions that repeated the Form tables, a
 * third statement of braced guards, a second of section banners, the
 * AI-Driven paragraph down to its load pointer, the Task Handoff sentence
 * that restated the Phase Banner's reason, and the router's note on
 * `stack.md`. The load fell 786 bytes, from 33919 to 33133. The ceiling is
 * that measurement plus the one spare byte the old ceiling had, not rounded
 * up to ten, so the whole cut stays locked in. Every flavor is measured and
 * the largest load is held, since the flavor's principles are part of it.
 *
 * Lowered to 32585 by the audit's second round, whose fresh reviewers found
 * more text restated in this load: Phase CODE's delegation step (the router
 * says it), the unattended-run sentence on continuations and pushes (the
 * Guardrails row and the commit step say it), the Task Handoff line on
 * `## Active`, folded into the Checkpoint line so every task keeps its
 * phase, and the Work Checklist intro. The load fell 549 bytes, to 32584;
 * the ceiling keeps one spare byte, as above.
 *
 * Raised to 32760 by package 2 of the same audit, at the developer's named
 * approval: Phase SPEC runs `recall-backlog.mjs` on the files in play and
 * reads only the `learned.md` and `troubleshoot.md` entries it prints, never
 * the whole files. The sentence costs 173 bytes, from 32584 to 32757, rounded
 * to the next ten; what it saves is every entry on other files, which grows
 * with each cycle.
 *
 * why: raised from 32760 by the AI-Driven improvements run of 2026-12-12,
 * with the developer's approval by name. The router gained the update route
 * (133 bytes), which every load carries: 32892 in the largest flavor, rounded
 * to the next ten.
 *
 * why: raised from 32900 by epic E of the same run, with the developer's
 * approval by name. `workflow.md`'s Backlog Sync names the header each
 * backlog entry follows (122 bytes), and `code-style.md` says the audit does
 * not check the linter table, which the recipe wires (4 bytes): 33018,
 * rounded to the next ten.
 *
 * why: raised from 33020 by epic 6 of the anti-slop gaps run (2026-12-13),
 * with the developer's approval by name. The Guardrails Evidence row names
 * `check-citations`, which widens the table's last column for every row:
 * 216 bytes, 33234, rounded to the next ten.
 *
 * why: raised from 33240 by epic 7 of the same run, with the developer's
 * approval by name. The Scope lock row says `check-scope` warns in a guided
 * cycle, which widens the same column by two: 33246, rounded to the next ten.
 *
 * why: raised from 33250 by the auto-update run (2026-12-13), with the
 * developer's approval by name. The router's Session Start step 4 runs the
 * update check before any task (160 bytes): 33406, rounded to the next ten.
 *
 * why: raised from 33410 by the cli-future run's E6 (2026-12-13), under the
 * developer's standing approval for growth that improves the product
 * (`context.md`, Ceilings rise with the product). The `hexagonal` flavor is
 * now the largest Phase CODE loads: 34565, rounded to the next ten. E8 adds
 * the router's `refactoring.md` line: 34650.
 *
 * why: raised from 34650 by the E12 fix run (2026-12-13), under the same
 * standing approval. The router's first line covers a kit that is committed
 * or kept out, and `workflow.md` maps `refactor:` to `### Changed` and
 * states where END writes `tasks.md`: 34686, rounded to the next ten.
 *
 * why: raised from 34690 by the fast-lane run (2026-12-18), with the
 * developer's approval by name. The router routes a routine change,
 * `workflow.md` says the lane exists, and `code-style.md` lists the two lint
 * rules that replaced text heuristics: 35942, rounded to the next ten.
 *
 * why: raised from 35950 by the context-guard run (2026-12-18), under the
 * standing approval (`context.md`, Ceilings rise with the product). The Task
 * Handoff rule of `workflow.md` caps the checkpoint and says what the new
 * session reads: 36093, rounded to the next ten.
 *
 * why: raised from 36100 by the hooks-that-hold run (2026-12-19), under the
 * standing approval. The TEST report of `workflow.md` shows the evidence of
 * each checklist item: 36238, rounded to the next ten.
 *
 * why: raised from 36240 by the say-what-you-want run (2026-12-20), with the
 * developer's approval by name. The router reads a message with no prefix, and
 * every stop of `workflow.md` says what comes next:
 * 37682, rounded to the next ten.
 *
 * why: raised from 37690 by the Cadija-greets run (2026-12-20), with the
 * developer's approval by name. The router runs the greeting at session start,
 * and `workflow.md` puts it above the first banner: 37827, rounded to the next
 * ten.
 *
 * why: raised from 37830 by the chat-shapes run (2026-12-21), under the
 * standing approval in `context.md`. `workflow.md` carries the shape of what
 * the developer reads: 38522, rounded to the next ten.
 *
 * why: raised from 38530 by the chat-headings run (2026-12-21), under the same
 * approval. `workflow.md` says how headings and one note segment a SPEC:
 * 38770, rounded to the next ten.
 *
 * why: raised from 38770 by the plain-chat run (2026-12-21), with the
 * developer's approval. The developer reads full sentences, and the agent says
 * its plan before it starts: 38958, rounded to the next ten.
 *
 * why: raised from 38960 by the divider between groups (2026-12-21), with the
 * developer's approval: 39033, rounded to the next ten.
 *
 * why: raised from 39040 by the chat-hierarchy run (2026-12-21), with the
 * developer's approval by name: 39630, rounded to the next ten.
 *
 * why: raised from 39630 by the resolve-first run (2026-12-21), with the
 * developer's approval by name. `workflow.md` gains the rule and its Guardrails
 * row, and the router one line: 41102, rounded to the next ten.
 *
 * why: raised from 41110 by the banner-type fix (2026-12-23), with the
 * developer's approval. The banner lists the types of change in place of a
 * placeholder: 41120, a round ten already.
 *
 * why: raised from 41120 by the approval-guard run (2026-12-23), with the
 * developer's approval. The plan stays in `phase: PLAN` until the ok: 41185,
 * rounded to the next ten.
 *
 * why: raised from 41190 by the next-fix run (2026-12-23), with the
 * developer's approval by name. Every close proposes one next step: 41959,
 * rounded to the next ten.
 *
 * why: raised from 41960 by the smaller-recipes run (2026-12-24), with the
 * developer's approval by name. `code-style.md` names the file of the ESLint
 * recipe: 41966, rounded to the next ten.
 *
 * why: raised from 41970 by the list-and-title run (2026-12-24), with the
 * developer's approval by name. Phase SPEC opens by giving the conversation
 * its title: 42014, rounded to the next ten.
 *
 * why: raised from 42020 by the project-before-memory run (2026-12-24), under
 * the standing approval in `context.md`. The router says where a rule the
 * developer gives is written, and that the memory of the app skips no stop:
 * 42269, rounded to the next ten.
 *
 * why: raised from 42270 by the guardrails-by-default run (2026-12-24), under
 * the same approval. `workflow.md` says that `approval-guard` comes on with the
 * install, and that an AI-Driven run fixes what it finds: 42331, rounded to the
 * next ten.
 *
 * why: raised from 42420 by the guide-first run (2026-12-25), under the standing
 * approval in `context.md`. The router says that no memory, old conversation or
 * global rule skips a stop or widens the work: 42725, rounded to the
 * next ten.
 *
 * why: raised from 42730 by the same run. The router names the one write to
 * `context.md` with no ok first, the cleanup of the app memory: 42838, rounded
 * to the next ten.
 *
 * why: raised from 42840 by the audit corrections (2026-12-25), under the
 * standing approval in `context.md`. `code-style.md` leaves the `run()` of an
 * entry point out of the banned verbs: 42872, rounded to the next ten.
 *
 * why: lowered by the necessary-load run (2026-12-26), with the developer's
 * approval of its SPEC. The table that explains the guardrails left
 * `workflow.md` for the concept guide, and the ESLint table left
 * `code-style.md` for its recipe: 37265, rounded to
 * the next ten.
 *
 * why: raised by the plan beside the question (2026-12-26), which the developer
 * approved after its test. Phase SPEC says when one stop is enough and when two
 * stay: 38187, rounded to the next ten.
 *
 * why: raised by the outside-change run (2026-12-27), under the standing
 * approval in `context.md`. `workflow.md` says that a change outside the
 * repository waits for the plan, that an ok is asked only at a gate and that a
 * cycle is on record from its SPEC: 39072, rounded to the next ten.
 *
 * why: raised by the router line of 2026-12-27, which the developer approved
 * with its ceilings. The router sends a change outside the repository to the
 * Spec Lane, which the paid round showed it needs: 39289, rounded to the next ten.
 */
const PHASE_CODE_BUDGET_BYTES = 39290;

describe("Phase CODE context budget", () => {
  it(`loads at most ${PHASE_CODE_BUDGET_BYTES} bytes by default`, () => {
    const expectedMaxBytes = PHASE_CODE_BUDGET_BYTES;
    const actualBytes = Math.max(
      ...LoadMeasure.listFlavors().map(LoadMeasure.measurePhaseCodeLoad),
    );

    const isWithinBudget = actualBytes <= expectedMaxBytes;
    const budgetMessage = `Phase CODE loads ${actualBytes} bytes (budget: ${expectedMaxBytes}).`;

    assert.ok(isWithinBudget, budgetMessage);
  });
});
