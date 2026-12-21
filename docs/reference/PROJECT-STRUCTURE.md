# Project Structure

This page names every directory and file that `spec-driven-guide init` writes into a project, and the one the agent writes later (`impact-map.md`), what each one is for, and when the agent reads it. It is for the developer deciding what to commit and for the contributor changing the instruction set, who finds here where each installed file comes from under `src/assets/`.

## Fundamental concepts

| Concept      | What it is                                                                                                                    |
| :----------- | :---------------------------------------------------------------------------------------------------------------------------- |
| **Kit**      | `.ai/kit/`, what the CLI installs. Cleared and rewritten on every install, committed with the project                         |
| **Backlog**  | `.ai/backlog/`, what the developer and the agent write about the project. Versioned, except two files                         |
| **Manifest** | `.ai/.sdg-manifest.json`, the installed version, the selections and one hash per file. Committed                              |
| **Skill**    | One file in `.ai/kit/skills/` with a ruleset for one domain, loaded only when a cycle needs it                                |
| **Router**   | `AGENTS.md`, the root file that names the skills a cycle loads on a trigger, and the trigger; skill bodies stay in the skills |

## Installed tree

```text
your-project/
├── AGENTS.md                    ← The router: session start, cycle prefixes, skill registry (committed)
├── .ai/
│   ├── .sdg-manifest.json       ← The pin: version, selections, one hash per file (committed)
│   ├── kit/                     ← The CLI writes it, and rewrites it on every install (committed)
│   │   ├── skills/              ← Engineering skills, loaded on demand
│   │   │   ├── code-style.md    ← Code style, the YAGNI ladder and the Work Checklist (Form)
│   │   │   ├── testing.md       ← Test structure, regression tests, unit and integration boundaries
│   │   │   ├── security.md      ← Configuration isolation, secrets, the security pipeline
│   │   │   ├── api-design.md    ← API contracts and envelopes
│   │   │   ├── data-access.md   ← Repository layer and persistence boundaries
│   │   │   ├── sql-style.md     ← SQL query rules
│   │   │   ├── observability.md ← Logging, metrics, tracing
│   │   │   ├── ci-cd.md         ← Pipelines and deployment
│   │   │   ├── cloud.md         ← Cloud and containers
│   │   │   ├── ui-ux.md         ← Design direction, foundations, states, screenshot loop
│   │   │   ├── ui-ux/           ← Opened on demand: component recipes, states and copy, platform support
│   │   │   ├── visual-density.md ← Visual density in depth
│   │   │   ├── review.md        ← PR craft, reviewer checklist, fresh-context review
│   │   │   ├── refactoring.md   ← Smells and their treatment; a refactor changes no behavior
│   │   │   ├── performance.md   ← Big-O budget, hot paths, profiling
│   │   │   ├── domain.md        ← DDD-Lite: aggregates, value objects, ubiquitous language
│   │   │   ├── versioning.md    ← Commit shape, the bump table, the two release modes
│   │   │   ├── writing-soul.md  ← Voice rules for prose, stated as tests
│   │   │   ├── checklist-soul.md ← The passes that check a draft against the soul
│   │   │   ├── writing-readme.md ← The banner of a README and the order below it
│   │   │   └── lexicon/         ← Defect instances, one file per language
│   │   ├── instructions/
│   │   │   ├── templates/       ← workflow.md, fast-lane.md, agent-roles.md, ai-driven.md, backlog seeds
│   │   │   ├── flavors/         ← principles.md of every flavor; the router names the one chosen
│   │   │   └── competencies/    ← delivery.md: BFF envelope and UI contract
│   │   ├── commands/            ← One file per cycle (feat, fix, docs, audit, land, end), and update
│   │   └── tooling/             ← Hooks, lint rules, release scripts, reviewer agents, samples. No tests. Nothing wired by default
│   └── backlog/                 ← The developer and the agent write it, classified by volatility
│       ├── context.md           ← Project brief: vision, commands, decisions (committed)
│       ├── stack.md             ← Languages, runtimes and versions, written by land: (committed)
│       ├── learned.md           ← Patterns and research findings worth keeping (committed)
│       ├── troubleshoot.md      ← Failures, their root cause and the test that pins each (committed)
│       ├── tasks.md             ← The team's queue: ## Backlog, Decided against (committed)
│       ├── session.md           ← Where this cycle stopped: ## Now, ## Developer, ## Mode, ## Active, ## Decision Log (gitignored)
│       └── impact-map.md        ← The files the current plan touches; written at Phase PLAN, not by init (gitignored)
```

`AGENTS.md` is the only agent-instruction file written at the root; `init` also writes the managed block of `.gitignore` and, on a Node project, the files named below. Claude Code, Codex, Antigravity and the other harnesses in [Harnesses](HARNESSES.md) read it, each under the condition that page names.

The CLI never overwrites it blindly. It recognises its own file by the canonical title line it always emits: without that line the file belongs to the developer, stays untouched, and the governance goes to `AGENTS.sdg.md` for the developer to merge.

`CLAUDE.md` is never written. A pointer an earlier release left behind is removed, because Claude Code reads `AGENTS.md` only while no `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` sits in the project or above it. One the developer wrote stays, and `init` warns when none of them imports `AGENTS.md`.

`init` writes line endings too, when the project declares none: a managed block in `.gitattributes` with LF, and an `.editorconfig` where there is none. A project that declares its own ending keeps it.

On a Node project whose `package.json` has no `bump`, `release` or `version` script, `init` also adds `scripts/bump.mjs` and a `bump` script to `package.json`, and, where `.husky/` exists, an `npm test` line to `.husky/pre-push`. `--no-bump` skips all three. `init` and `update` also remove a `package.json` script that only ran `prune-backlog.mjs`, which left the kit, and name it.

### Cloning a project that already uses SDG

There is nothing to run: `.ai/kit/` is committed, so the clone has the kit and its hooks. When `audit` flags a changed kit, `npx spec-driven-guide@<pinned version> restore` repairs it to the release `.ai/.sdg-manifest.json` pins.

Coming from v11, where the kit stayed out of git: [MIGRATION-v12.md](../guides/MIGRATION-v12.md).

### A rule the kit does not carry

Write it under `## Decisions` in `.ai/backlog/context.md`. The agent reads that file at every session start, and no install overwrites it. An edit inside `.ai/kit/` is lost on the next install, and a change that belongs to every project goes upstream.

---

## AGENTS.md: the router

`init` assembles it from the skill catalog, so it has no counterpart file under `src/assets/`. It holds the session start checklist, the Persistence Policy, the cycle prefixes, the rule that titles a conversation, the skill registry and the pointer to the agent roles, and no skill bodies: it tells the agent which file to load for the current task.

## .ai/kit/skills/

Each skill is a self-contained ruleset that opens with `name` and `description` frontmatter. The sources live in [`src/assets/skills/`](../../src/assets/skills/).

- **`code-style.md`** loads at every Phase CODE entry. It holds the code style rules, the YAGNI ladder with its never-cut list, and the `WorkChecklist`, whose Form items Phase TEST verifies on every changed file. The `audit` reads most of them on `.mjs` files, through the heuristics in `governance.mjs`, and the ESLint rules check the others.
- **Domain skills** (`api-design.md`, `data-access.md`, `sql-style.md`, `ci-cd.md`, `cloud.md`, `ui-ux.md`) load when the task touches that domain. The router groups them as Backend and Frontend. `ui-ux.md` names three files under `ui-ux/` (component recipes, states and copy, platform support) that the agent opens only when the task reaches them.
- **Surgical skills** (`testing.md`, `security.md`, `observability.md`, `review.md`, `refactoring.md`, `performance.md`, `domain.md`, `visual-density.md`, `writing-soul.md`) load only when the task directly touches their concern. `review.md` also holds the fresh-context review that an `[M]` or `[L]` change, or one touching auth, data or money, gets before the TEST stop.
- **`versioning.md`** holds the commit subject the `commit-msg` hook enforces, the table that derives MAJOR, MINOR or PATCH from the commit type, and the two release modes a project declares as `release` in `context.md`: `derived`, where CI computes the version and writes `CHANGELOG.md` from the commit bodies, and `manual`, where the bump runs locally. `sdg-end.md` loads it on every Phase END.
- **The writing skills.** `writing-soul.md` states each voice rule as a defect class plus the test that detects it. `checklist-soul.md` holds the passes that check a draft. `lexicon/<language>.md` holds the concrete instances of each class in one language, which `tooling/hooks/writing-lint.mjs` reads at runtime. `writing-readme.md` governs the banner of a README and the order below it. `docs:` and `land:` load the first two, and `end:` does when it writes a README, a guide or a migration; `docs:` adds `writing-readme.md` when the cycle touches a README.

## .ai/kit/instructions/

- **`templates/workflow.md`**: the five-phase Working Protocol, the Guardrails table, Task Handoff and Token Discipline. Every cycle command loads it when the cycle opens.
- **`templates/fast-lane.md`**: a routine change in one stop, on a three-line SPEC. Loaded in place of `workflow.md` and the command file, unless `## Mode` in `session.md` holds `spec lane`.
- **`templates/agent-roles.md`**: the handoff for a subagent that takes CODE and TEST. Loaded only when the agent delegates.
- **`templates/ai-driven.md`**: the AI-Driven mode, every approval moved to the front of the run. Loaded only when a developer message turns the mode on, or while `## Mode` in `session.md` holds it.
- **`templates/backlog/`**: the seeds for the files in `.ai/backlog/`, written only when the file does not exist yet.
- **`flavors/<name>/principles.md`**: the architectural flavors (`lite`, `vertical-slice`, `mvc`, `hexagonal` and `legacy`), each saying where logic belongs. Every one ships; the router names the one chosen at init, and `set-flavor.mjs` switches it. The quick reference lists [the pipeline of each one](CHEATSHEET.md#architecture-flavors---flavor).
- **`competencies/delivery.md`**: both sides of the delivery contract. Its Backend section holds the BFF response envelope and the execution flow; its Frontend section holds the order of UI work and the HTTP integration path. A `feat:` SPEC loads the half that matches the task.

There is no idiom catalog per language. The stack lives in `.ai/backlog/stack.md`, written by the `land:` cycle.

## .ai/kit/commands/

One file per cycle, loaded when its prefix opens the cycle: `sdg-feat.md`, `sdg-fix.md`, `sdg-docs.md`, `sdg-audit.md`, `sdg-land.md` and `sdg-end.md`. None of them loads at session start.

`sdg-update.md` has no prefix: the router loads it on a request to update the package itself. It runs `npx spec-driven-guide@latest update`, which prints the plan and writes nothing, stops, and applies the plan with `--yes` only on the developer's go-ahead, a major version only on a message that names it.

## .ai/kit/tooling/

A catalog copied in, with no hook, linter or CI file wired by default. The cycle itself runs a few of its scripts, such as `check-update.mjs` and `greet.mjs` at session start and `recall-backlog.mjs` in the SPEC. `npx spec-driven-guide hooks --yes` wires `git-guard` and the commit hooks, and the developer activates the rest by hand, following [`tooling/README.md`](../../src/assets/tooling/README.md).

| Directory         | What it holds                                                                                                                                                                                                                                                                                                                                                                                                                      |
| :---------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `agents/`         | The fresh-context reviewer, defined once per harness, inert until copied                                                                                                                                                                                                                                                                                                                                                           |
| `hooks/`          | `git-guard.mjs`, the enforced half of the commit gate and the AI-Driven limits, `context-guard.mjs`, which warns when a conversation grows too long, and the advisory `writing-lint.mjs` with its `term-matcher.mjs`                                                                                                                                                                                                               |
| `husky/`          | `commit-msg` and `pre-commit` hooks                                                                                                                                                                                                                                                                                                                                                                                                |
| `eslint-rules/`   | The local ESLint rules behind the Form check                                                                                                                                                                                                                                                                                                                                                                                       |
| `eslint-config/`  | An ESLint snippet and a `.prettierrc`                                                                                                                                                                                                                                                                                                                                                                                              |
| `scripts/`        | `bump.mjs`, `recall-backlog.mjs`, `check-secrets.mjs`, `check-dependencies.mjs` with `dependency-manifests.mjs` and `dependency-registries.mjs`, `check-citations.mjs`, `check-ui.mjs`, `capture-ui.mjs`, `check-scope.mjs` with `session-mode.mjs`, `check-update.mjs` with `auto-update-policy.mjs` and `context-guard-suggestion.mjs`, `greet.mjs`, `set-flavor.mjs`, and `text-file.mjs`, the one reader of project text files |
| `line-endings/`   | A `.gitattributes` and an `.editorconfig` that agree on LF, which `init` and `update` write into a project that declares no ending of its own                                                                                                                                                                                                                                                                                      |
| `gitignore/`      | The managed `.gitignore` block                                                                                                                                                                                                                                                                                                                                                                                                     |
| `github-actions/` | A release-please workflow, its config and its manifest, for `derived`, and `kit-audit.yml`, which audits the committed kit on each pull request                                                                                                                                                                                                                                                                                    |
| `biome/`          | Baseline config for Biome                                                                                                                                                                                                                                                                                                                                                                                                          |

## .ai/backlog/

The developer and the agent write this directory. It carries state across sessions, so any agent in any session can continue where the last one stopped, and it is versioned so the team reads what the project learned.

- **`context.md`**: the project brief. Vision, the project's commands and declarations (`test`, `test one`, `lint`, `build`, `gate`, `release`, `bump`, `eol`, `language`), decisions and their reasons, and, under `## Partner`, how the agent writes to each person and the `agent: Cadija` line that turns the greeting on. It names nobody, since the team shares it.
- **`stack.md`**: languages, runtimes, frameworks and versions grouped by role (Backend, Frontend, Data, Scripts). A placeholder until `land:` fills it; edit it directly when versions change.
- **`tasks.md`**: the team's queue. `## Backlog` holds work not yet taken, with the reasoning behind each item; `### Decided against` keeps the proposals turned down, so nobody proposes them again. A closed cycle is recorded in `CHANGELOG.md` and git log, not here: a list every branch adds to at the same line conflicts on every merge. A `## Done` left by an older release can be deleted by hand.
- **`session.md`**: where this cycle stopped, for this developer. `## Now` holds the objective and `## Active` the plan, with the task in flight marked `[IN_PROGRESS]` and the phase the banner reads. `## Developer` holds the name the agent greets you by, when Git has none to use or you gave another, and `greeting: off` when you turned Cadija off for yourself. `## Mode` records the developer's message that keeps the AI-Driven mode on or the fast lane off, and `## Decision Log` the choices an AI-Driven run took inside its plan. It stays local because two developers in two tasks would collide on the one line that matters.
- **`learned.md`**: patterns and findings worth reusing, one lesson per entry with its origin, pruned when it stops being true.
- **`troubleshoot.md`**: failures with their root cause, each naming the regression test that pins it.
- **`impact-map.md`**: written at Phase PLAN and reset at Phase END. `## Changed` lists the files the tasks will touch, `## Blast Radius` what imports them, then `## Tests at Risk` and `## Safe`.

---

## What loads, and when

`AGENTS.md` and the three files Session Start reads are in context from the first message. Everything else loads when a phase or a domain calls for it.

| Moment        | Files read                                                                                                                                                                                                                                                   |
| :------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session start | `AGENTS.md`, `.ai/backlog/context.md`, `stack.md`, `session.md`                                                                                                                                                                                              |
| SPEC          | `templates/workflow.md`, `commands/sdg-<cycle>.md`, `competencies/delivery.md` on a `feat:` that needs it, the `learned.md` and `troubleshoot.md` entries `recall-backlog.mjs` prints for the files in play (never `troubleshoot.md` whole, `fix:` included) |
| Fast Lane     | `templates/fast-lane.md`, in place of `workflow.md` and the command file                                                                                                                                                                                     |
| PLAN          | writes `session.md` and `impact-map.md`                                                                                                                                                                                                                      |
| CODE          | `skills/code-style.md`, `flavors/<chosen>/principles.md`, the domain skills the task touches                                                                                                                                                                 |
| TEST          | the Form items of `code-style.md`; `review.md` for the fresh-context review of an `[M]` or `[L]` change, one touching auth, data or money, or one its author is unsure of                                                                                    |
| END           | `commands/sdg-end.md`, `versioning.md`, the writing skills when it writes a README, a guide or a migration, `tasks.md`, `learned.md`, `troubleshoot.md`                                                                                                      |

### What it costs

A session costs the router and the Session Start files, plus `workflow.md` once a cycle opens, or `fast-lane.md` for a routine change, plus the skills each phase loads. Three tests hold that cost to a number someone raises on purpose, and a fourth holds the raise:

- **Token Budget Guard**, in [`instruction-assembler.test.mjs`](../../src/engine/lib/domain/instruction-assembler.test.mjs), caps the size of `AGENTS.md`.
- **Phase CODE budget**, in [`context-budget.test.mjs`](../../src/engine/lib/domain/context-budget.test.mjs), caps the router, `workflow.md`, `code-style.md` and the largest flavor measured together.
- **Routed-load budget**, in [`routed-load-budget.test.mjs`](../../src/engine/lib/domain/routed-load-budget.test.mjs), caps each routed command: the router plus the files its "Load now" line names.
- **Ceiling ratchet**: [`ceilings.mjs`](../../src/engine/lib/domain/ceilings.mjs) lists every ceiling once, and [`ceiling-ratchet.test.mjs`](../../src/engine/lib/domain/ceiling-ratchet.test.mjs) fails a value higher than on `origin/main` unless a commit since carries `Ceiling-Approved: <CONSTANT>`.

Each test holds its ceiling and the reason behind it; this page does not repeat the numbers.
