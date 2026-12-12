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

const WORST_CASE_FLAVOR = "vertical-slice";
const PHASE_CODE_FILES = [
  path.join(ASSETS, "instructions", "templates", "workflow.md"),
  path.join(ASSETS, "skills", "code-style.md"),
  path.join(
    ASSETS,
    "instructions",
    "flavors",
    WORST_CASE_FLAVOR,
    "principles.md",
  ),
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
 */
const PHASE_CODE_BUDGET_BYTES = 33920;

describe("Phase CODE context budget", () => {
  it(`loads at most ${PHASE_CODE_BUDGET_BYTES} bytes by default`, () => {
    const routerText = InstructionAssembler.buildMasterInstructions({
      flavor: WORST_CASE_FLAVOR,
    });

    const fileBytes = PHASE_CODE_FILES.map(
      (filePath) => fileSystem.statSync(filePath).size,
    );

    const expectedMaxBytes = PHASE_CODE_BUDGET_BYTES;
    const actualBytes =
      Buffer.byteLength(routerText, "utf8") +
      fileBytes.reduce((total, size) => total + size, 0);

    const isWithinBudget = actualBytes <= expectedMaxBytes;
    const budgetMessage = `Phase CODE loads ${actualBytes} bytes (budget: ${expectedMaxBytes}).`;

    assert.ok(isWithinBudget, budgetMessage);
  });
});
