# Audit evaluation

This page keeps the SSOT audit of 2026-12-11 as an evaluation anyone can run again. Four fresh agents, each given one brief and none told what was fixed, read the repository and report where a restated rule disagrees with its source.

It is a dated record: the counts below describe that run, not the repository today.

## Fundamental concepts

| Concept        | What it is                                                                                                                                                  |
| :------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Canon**      | The files every other copy of a rule answers to: `src/assets/instructions/**`, `src/assets/skills/**`, and the router `instruction-assembler.mjs` assembles |
| **Copy**       | A rule, number, list or step restated outside its canon: the READMEs, `docs/`, `tooling/README.md` and its recipes, another canon file                      |
| **Round**      | One run of the four briefs below, in parallel, each in a fresh context                                                                                      |
| **Verified**   | A finding the person running the round read on both sides, the copy and its canon, before counting it                                                       |
| **Regression** | A defect a round finds that an earlier fix of the same run introduced                                                                                       |
| **Parked**     | A verified finding left open because fixing it needs a decision the developer has not taken                                                                 |

## When to run it, and what it costs

Run a round before a release that changes the canon, and after a package of fixes to confirm it held. Each round costs about 600k subagent tokens across the four agents.

Dispatch the four briefs at once, each to a new agent on the model its heading names, and tell none of them what the last round found or what was fixed since.

A round is worth running only when something it can find has changed: a round on a canon with open decisions re-finds those decisions and nothing else.

## The briefs

Every brief opens with the same preamble, verbatim: "Read-only audit task in the repository D:\DEV\git\spec-driven-guide (a Node.js CLI that installs AI-agent governance markdown into projects). Do NOT edit any file."

Replace the path with your checkout. The bodies follow, verbatim, so the scores of different rounds stay comparable.

### Brief R (READMEs), model sonnet

Canon lives in `src/assets/instructions/{commands,templates,flavors,competencies}/` and `src/assets/skills/`. The key canon files are:

- `templates/workflow.md`
- `templates/ai-driven.md`
- `templates/agent-roles.md`
- `commands/sdg-*.md`
- `skills/review.md`
- `skills/versioning.md`
- `templates/backlog/*.md`

The router is assembled in `src/engine/lib/domain/instruction-assembler.mjs`.

Goal: find every place in `README.md` and `docs/README.pt-BR.md` where a rule, number, command, file name, phase name, mode behavior, list or workflow step is restated, and check that it still agrees with its canon. The Guardrails row names are already pinned by tests.

Check four things:

1. Restated rules that disagree with canon.
2. Translation drift between the EN and pt-BR READMEs, section by section.
3. Hard-coded versions, counts or byte numbers. Project policy is to point at the single source instead.
4. Links to files that do not exist.

For each finding, report the copy's `file:line`, the canon's `file:line`, a quote of 15 words or fewer from each, what disagrees, a one-line fix, and a severity of drift, stale, parity or nit. Report only what you verified by reading both sides. Keep the report under 900 words.

### Brief D (docs), model sonnet

The canon is the same set as Brief R, plus `src/assets/tooling/README.md` and `src/assets/tooling/recipes/`. CLI behavior lives in `src/engine/bin/**` and `src/engine/lib/infra/cli-parser.mjs`.

Scope: every file under `docs/` except `CHANGELOG-archive.md` and the images, plus `src/assets/tooling/README.md` and `src/assets/tooling/recipes/`.

Find five things:

1. Restated rules that disagree with canon, including lists of skills, flavors, commands, harnesses, CLI subcommands and flags.
2. Whether the PROJECT-STRUCTURE tree matches the real directories.
3. ROADMAP items marked planned that already shipped, or items that contradict tasks.md "Decided against".
4. Hard-coded current versions, counts or byte numbers.
5. Broken links or anchors.

Use the same report format as Brief R, with a severity of drift, stale or nit. Keep the report under 1000 words.

### Brief C (canon internal), default model

The canon is `src/assets/instructions/**` and `src/assets/skills/**`. The tests that pin rules are `src/engine/lib/domain/*.test.mjs` and `src/assets/tooling/**/*.test.mjs`. The self-audit is `src/engine/bin/audit/*.mjs`.

Answer two questions:

- A. Contradictions inside the canon: two canon files that state the same rule differently, or one that omits a later change the other carries. Compare these pairs:
  - `agent-roles.md` against `workflow.md` against `ai-driven.md`.
  - review.md trigger against workflow TEST.
  - sdg-end against workflow END.
  - Each command against the phases.
  - The backlog templates against the sections the agent must write.
  - The AI-Driven governance impediment.
  - The Guardrails "Enforced by" claims against the tooling that exists.
- B. Rules that exist only as prose, with no test or audit check pinning them. Name the cheap checks that are feasible, and check that every `.ai/kit/...` path resolves (use `kit-emission.mjs` for the mapping).

Report Part A as a list with a severity of contradiction, stale or nit, and Part B as a table. Keep the report under 1200 words.

### Brief F (architecture), model fable

This brief is a holistic evaluation. It covers four questions:

1. Weaknesses in the SSOT mechanism: includes()-only assertions, guard classes with no check, translated copies, the router against the templates, and audit checks that inspect less than their names promise.
2. The gaps where a prose-only rule matters most, and the cheapest robust guard for each, including whether a declarative table beats bespoke tests.
3. Byte budgets: measure them and find trims that remove redundancy without losing a rule.
4. Anything else that is a high-leverage defect.

Ground every claim in a `file:line`. Report a ranked list with severity, evidence, impact and fix, followed by the trim table. Keep the report under 1500 words.

## How to score a round

Read every finding on both sides before counting it; an agent's finding is a lead, not a result.

Count each verified finding once, by category, and record it as new, still open or fixed. List any regression the run introduced.

A round is satisfactory when it finds no contradiction inside the canon, no new prose-only safety rule and no regression, and every remaining item is a nit the developer can accept.

The categories, defined for this page from what the rounds of 2026-12-11 found:

| Category                  | What counts                                                                            |
| :------------------------ | :------------------------------------------------------------------------------------- |
| **Contradiction**         | Two canon files that state the same rule differently, or the router against a template |
| **Prose-only rule**       | A rule an agent stops for that no test or audit check pins                             |
| **Copy behind the canon** | A README or doc line that restates a rule the canon has since changed                  |
| **Overclaiming check**    | An audit check or test whose name promises more than it inspects                       |
| **Regression**            | A defect introduced by a fix earlier in the same run                                   |

## The record of 2026-12-11

Round 1 ran on `main` at `477544a`, before any fix. Round 2 ran on `7d8b479` and round 3 on `c5bea6c`, each after a package of fixes, with the briefs verbatim. "About" marks a count the run's notes give only as an estimate.

| Round | Contradictions in the canon              | Prose-only or weakly checked rules | Copies behind the canon | Overclaiming checks  | Regressions caught |
| :---- | :--------------------------------------- | :--------------------------------- | :---------------------- | :------------------- | :----------------- |
| 1     | 9 groups, 14 items                       | 6 groups, about 18 rules           | about 20                | 3                    | none to catch yet  |
| 2     | 3: 1 fixed, 2 parked                     | 9: 5 fixed, 4 parked               | about 10, fixed         | 2: 1 fixed, 1 parked | 1, fixed           |
| 3     | 2 new, fixed; the 2 parked ones re-found | 6: 3 fixed, 3 parked               | about 9, fixed          | 1, fixed             | 1, fixed           |

The two contradictions parked after round 3, where voice promotions go and the phases of `land:`, needed decisions the first package did not take. Round 4, after the developer took them, is recorded in the entry of the release that ships it: [v11.4.1](../CHANGELOG-archive.md#1141---2026-12-12).

What the record taught:

- **A fix is a change to the canon, so it can contradict the canon.** Two of the defects rounds 2 and 3 found were introduced by fixes from earlier in the same run. Plan one round after every package of fixes, not one at the end.
- **A finding that needs a decision returns every round until someone decides.** Rounds that only re-find parked items cost the full price and teach nothing.
- **Agents report leads.** Some findings in each round were declined on reading both sides, so verification is part of the cost.
