import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { InstructionAssembler } from "./instruction-assembler.mjs";

const ASSETS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../assets",
);

const FLAVORS_DIRECTORY = path.join(ASSETS, "instructions", "flavors");
const SHARED_PHASE_CODE_FILES = [
  path.join(ASSETS, "instructions", "templates", "workflow.md"),
  path.join(ASSETS, "skills", "code-style.md"),
];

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
 * Raised to 33600 when the ai-driven mode landed: the router line that loads
 * its template, a pointer paragraph in `workflow.md`, the commit gate's one
 * exception, and Phase PLAN's tasks naming what they produce and consume. The
 * load grew 838 bytes, from 32762 to 33600; the ceiling rose 800, since the
 * old one had 38 bytes to spare. The mode's own rules stay out of this load. The
 * developer asked for the mode first and the trimming after, so a backlog item
 * tracks bringing this back down.
 *
 * Raised to 33830 when the ai-driven mode became persistent: the Phase Banner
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
 * ai-driven paragraph down to its load pointer, the Task Handoff sentence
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
 */
const PHASE_CODE_BUDGET_BYTES = 32760;

describe("Phase CODE context budget", () => {
  it(`loads at most ${PHASE_CODE_BUDGET_BYTES} bytes by default`, () => {
    const expectedMaxBytes = PHASE_CODE_BUDGET_BYTES;
    const actualBytes = Math.max(
      ...fileSystem
        .readdirSync(FLAVORS_DIRECTORY, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => measurePhaseCodeLoad(entry.name)),
    );

    const isWithinBudget = actualBytes <= expectedMaxBytes;
    const budgetMessage = `Phase CODE loads ${actualBytes} bytes (budget: ${expectedMaxBytes}).`;

    assert.ok(isWithinBudget, budgetMessage);
  });
});

function measurePhaseCodeLoad(flavor) {
  const routerText = InstructionAssembler.buildMasterInstructions({ flavor });

  const loadedFiles = [
    ...SHARED_PHASE_CODE_FILES,
    path.join(FLAVORS_DIRECTORY, flavor, "principles.md"),
  ];

  const loadBytes =
    Buffer.byteLength(routerText, "utf8") +
    loadedFiles.reduce(
      (total, filePath) => total + fileSystem.statSync(filePath).size,
      0,
    );

  return loadBytes;
}
