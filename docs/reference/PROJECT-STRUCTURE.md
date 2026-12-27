# Project Structure

What `spec-driven-guide init` writes into a project, what each file is for, and when the agent reads it. It is for the developer deciding what to commit and for contributors.

## Fundamental concepts

| Concept      | What it is                                                                                     |
| :----------- | :--------------------------------------------------------------------------------------------- |
| **Kit**      | `.ai/kit/`, what the CLI installs. Cleared and rewritten on every install                      |
| **Backlog**  | `.ai/backlog/`, what the developer and the agent write about the project                       |
| **Manifest** | `.ai/.sdg-manifest.json`, the installed version, the selections and one hash per file          |
| **Skill**    | One file in `.ai/kit/skills/` with a ruleset for one domain, loaded only when a cycle needs it |
| **Router**   | `AGENTS.md`, the root file that names the skills a cycle loads, and the trigger                |

## Installed tree

The project commits everything below, except the two files marked gitignored.

```text
your-project/
├── AGENTS.md                    ← The router: session start, cycle prefixes, skill registry
├── .claude/settings.json        ← The hooks that keep the cycle in Claude Code, beside what the project has there
├── .ai/
│   ├── .sdg-manifest.json       ← The pin: version, selections, one hash per file
│   ├── kit/                     ← The CLI writes it, and rewrites it on every install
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
│   │   └── tooling/             ← Hooks, lint rules, release scripts, reviewer agents, samples. No tests. Five Claude Code hooks come on with the install, and `git-guard` waits for `hooks --yes`
│   └── backlog/                 ← The developer and the agent write it, classified by volatility
│       ├── context.md           ← Project brief: vision, commands, decisions
│       ├── stack.md             ← Languages, runtimes and versions, written by land:
│       ├── learned.md           ← Patterns and research findings worth keeping
│       ├── troubleshoot.md      ← Failures, their root cause and the test that pins each
│       ├── tasks.md             ← The team's queue: ## Backlog, Decided against
│       ├── session.md           ← Where this cycle stopped: ## Now, ## Developer, ## Mode, ## Active, ## Decision Log (gitignored)
│       └── impact-map.md        ← The files the current plan touches; written at Phase PLAN, not by init (gitignored)
```

`AGENTS.md` is the only agent-instruction file written at the root. Claude Code, Codex, Antigravity and the other harnesses in [Harnesses](HARNESSES.md) read it, each under the condition that page names. `init` also writes the managed block of `.gitignore`. What it does with the other files at the root:

- **An `AGENTS.md` of your own** stays untouched, and the governance goes to `AGENTS.sdg.md`. No agent reads that file on its own, so `init` prints the line your `AGENTS.md` needs, and `audit` fails until the line is there. Merging the text into your file works too. The CLI recognises its own file by its first line, the title it always writes, so text of yours above it keeps the file yours.
- **`CLAUDE.md`** is never written. A pointer an earlier release left behind is removed, unless you added a line of your own to it, because Claude Code reads `AGENTS.md` only while no `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` sits in the project or above it.
  - One the developer wrote stays. When none of those in the project imports `AGENTS.md`, `init` prints the line to add and `audit` fails until it is there. Neither checks the folders above.
- **Line endings**: a managed block in `.gitattributes` with LF, or with the ending your `.editorconfig` declares, unless `.gitattributes` already declares one. The block comes first in the file, so every rule of yours wins over it. With that block, a project with no `.editorconfig` gets one.
- **On a Node project** whose `package.json` has no `bump`, `release` or `version` script: `scripts/bump.mjs`, a `bump` script and, where `.husky/` exists, an `npm test` line to `.husky/pre-push`, once there is a `test` script to run. `--no-bump` skips all three.
- **A file saved in an encoding other than UTF-8**, among those the CLI adds to, stays as it is, and the command names it.
- **Other folders in `.ai/`** are yours. An install rebuilds `.ai/kit/` and touches nothing else there but the backlog files it creates. Updating from a release before v10, it also removes the files that release wrote, and the plan lists them first.
- **`.claude/settings.json`**: `init` and `update` add the hooks that keep the cycle in Claude Code, and leave the rest of the file. A file with comments, or that is a link out of the project, stays as it is, and the command says so. `clear` takes the hooks out.
- **Your edits**: an install rewrites the `AGENTS.md` or `AGENTS.sdg.md` and the `scripts/bump.mjs` it created, with no message. Your rules go in `context.md`, and a bump whose opening comment you delete is yours and stays.
- **A leftover removed**: `init` and `update` take out a `package.json` script that only ran `prune-backlog.mjs`, which left the kit, and name it.

### Cloning a project that already uses SDG

The kit needs nothing: `.ai/kit/` is committed, so the clone has it. If the project wired the commit hooks, `npm install` turns them on in your clone when a `prepare` script does it, as with husky and as the command writes for `.githooks/`.

With no such script, point git at the folder the hooks live in, such as `git config core.hooksPath .githooks`. A project with husky needs none of this.

When `audit` flags a changed kit, `npx spec-driven-guide@<pinned version> restore` puts back every file of the guide, `AGENTS.md` and the hooks among them, at the release `.ai/.sdg-manifest.json` pins.

If the kit is missing and your `git-guard` entry has `onFailure`, as `hooks --yes` writes it, Claude Code refuses every shell command of the agent. An `approval-guard` entry of 14.5 or 14.6 has it too, and then refuses every edit. Run that `restore` in your own terminal.

Coming from v11: [MIGRATION-v12.md](../guides/MIGRATION-v12.md).

### A rule the kit does not carry

Write it under `## Decisions` in `.ai/backlog/context.md`, which the agent reads at every session start and no install overwrites. An edit inside `.ai/kit/` is lost on the next install.

---

## AGENTS.md: the router

`init` assembles it from the skill catalog, so it has no counterpart file under `src/assets/`. It carries the session start checklist, the Persistence Policy, the cycle prefixes, the rule that titles a conversation, the skill registry and the pointer to the agent roles.

## .ai/kit/skills/

Each skill is a ruleset with `name` and `description` frontmatter, written in [`src/assets/skills/`](../../src/assets/skills/). The router loads them in three groups:

- **When code changes**: `code-style.md`. Phase TEST verifies the Form items of its `WorkChecklist` on every changed code file. The `audit` reads most of them on the `.mjs` files under `src/`, through the heuristics in `governance.mjs`, and the ESLint rules check the others.
- **By domain**, Backend or Frontend: `api-design.md`, `data-access.md`, `sql-style.md`, `ci-cd.md`, `cloud.md` and `ui-ux.md`.
- **Surgical**, only when the task directly touches their concern: `testing.md`, `security.md`, `observability.md`, `review.md`, `refactoring.md`, `performance.md`, `domain.md`, `visual-density.md` and `writing-soul.md`.

The other files load with a command:

- **`versioning.md`**, on every Phase END: the commit subject the `commit-msg` hook enforces, the table that derives MAJOR, MINOR or PATCH from the commit type, and the two release modes.
  - On `derived`, CI computes the version and writes `CHANGELOG.md` from the commit subjects. On `manual`, the bump runs locally.
- **The writing skills**, with `docs:`, and with `end:` when it writes a README, a guide or a migration. `writing-readme.md` joins them when a `docs:` cycle touches a README. `tooling/hooks/writing-lint.mjs` reads the lexicon at runtime.

## .ai/kit/instructions/

| File                           | What it holds                                                                                                      | When it loads                                                                                      |
| :----------------------------- | :----------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| `templates/workflow.md`        | The five-phase Working Protocol, the rules for evidence and unattended runs, Task Handoff and Token Discipline     | When a cycle opens                                                                                 |
| `templates/fast-lane.md`       | A routine change in one stop, on a three-line SPEC                                                                 | In place of `workflow.md` and the command file, unless `## Mode` in `session.md` holds `spec lane` |
| `templates/agent-roles.md`     | The handoff for a subagent that takes CODE and TEST                                                                | When the agent delegates                                                                           |
| `templates/ai-driven.md`       | The AI-Driven mode, every approval moved to the front of the run                                                   | When a developer message turns the mode on, or while `## Mode` holds it                            |
| `templates/backlog/`           | The seeds for `.ai/backlog/`                                                                                       | Written only when the file does not exist yet                                                      |
| `flavors/<name>/principles.md` | Where logic belongs in each architectural flavor                                                                   | At Phase CODE, the one chosen at init                                                              |
| `competencies/delivery.md`     | The delivery contract: the BFF response envelope and execution flow, and the order of UI work and HTTP integration | On a `feat:` SPEC, and at Phase CODE for an API or a screen                                        |

Every flavor ships, and `set-flavor.mjs` switches between them: [the pipeline of each one, and the command](CHEATSHEET.md#architecture-flavors---flavor).

## .ai/kit/commands/

One file per cycle, loaded when its prefix opens the cycle: `sdg-feat.md`, `sdg-fix.md`, `sdg-docs.md`, `sdg-audit.md`, `sdg-land.md` and `sdg-end.md`.

`sdg-update.md` has no prefix: the router loads it on a request to update the package itself. It runs `npx spec-driven-guide@latest update`, which prints the plan and writes nothing, and stops. `--yes` applies the plan on the developer's go-ahead, a major version only on a message that names it.

## .ai/kit/tooling/

A catalog. `init` and `update` turn on `approval-guard`, `shell-watch`, `browser-watch`, the greeting, `guide-first` and the plan reminder in `.claude/settings.json`, and no linter or CI file. `npx spec-driven-guide hooks --yes` adds `git-guard` and the commit hooks, and the developer activates the rest by hand, following [`tooling/README.md`](../../src/assets/tooling/README.md), which lists one recipe per file under `recipes/`.

| Directory         | What it holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| :---------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `agents/`         | The fresh-context reviewer, defined once per harness, inert until copied                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `hooks/`          | `git-guard.mjs` with its `git-guard-*.mjs` parts, the enforced half of the commit gate and the AI-Driven limits; `approval-guard.mjs`, the enforced half of the approval gates, with `approval-turn.mjs`, which keeps how each turn started; `shell-watch.mjs`, which warns of a file a shell command wrote before the approval; `browser-watch.mjs`, which warns of an action in a browser before it; `context-guard.mjs`, which has the agent save its checkpoint before a long conversation compacts; `guide-first.mjs`, which sends the agent to the guide before what the app remembers, with `guide-first-memory.mjs`, which moves that memory into the backlog; `plan-reminder.mjs`, which says that a task list ends at the approval; the advisory `writing-lint.mjs` with its `term-matcher.mjs` |
| `husky/`          | `commit-msg` and `pre-commit` hooks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `eslint-rules/`   | The local ESLint rules behind the Form check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `eslint-config/`  | An ESLint snippet and a `.prettierrc`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `scripts/`        | The checks, the bump and the scripts the cycle runs, listed below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `line-endings/`   | A `.gitattributes` and an `.editorconfig` that agree on LF, which `init` and `update` write into a project that declares no ending of its own                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `gitignore/`      | The managed `.gitignore` block                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `github-actions/` | A release-please workflow, its config and its manifest, for `derived`, and `kit-audit.yml`, which audits the committed kit on each pull request                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `biome/`          | Baseline config for Biome                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

<details>
<summary><strong>The scripts</strong></summary>

- **Checks**: `check-secrets.mjs`, `check-citations.mjs` with `check-citations-files.mjs`, `check-ui.mjs` with its `check-ui-*.mjs` parts, `check-scope.mjs` with `session-mode.mjs`, and `check-dependencies.mjs` with its `check-dependencies-*.mjs` parts, `dependency-registries.mjs` and `dependency-manifests.mjs`, whose readers are one `dependency-manifests-*.mjs` per format.
- **Session**: `greet.mjs`, `recall-backlog.mjs`, and `check-update.mjs` with `auto-update-policy.mjs` and `context-guard-suggestion.mjs`.
- **Others**: `bump.mjs`, `capture-ui.mjs`, `set-flavor.mjs`, and `text-file.mjs`, the one reader of project text files.

</details>

## .ai/backlog/

Any agent can continue from this directory where the last one stopped.

- **`context.md`**: the vision, the project's commands and declarations (`test`, `test one`, `lint`, `build`, `gate`, `release`, `bump`, `eol`, `language`), and decisions with their reasons.
  - `## Partner` says how the agent writes to each person, and its `agent: Cadija` line turns the greeting on. It names nobody.
- **`stack.md`**: a placeholder until `land:` fills it. Edit it directly when versions change.
- **`tasks.md`**: work not yet taken, with the reasoning behind each item, and the proposals turned down, so nobody proposes them again.
  - A closed cycle is recorded in `CHANGELOG.md` and git log, because a list every branch adds to at the same line conflicts on every merge. A `## Done` left by an older release can be deleted by hand.
- **`session.md`**: local, because two developers in two tasks would collide on the one line that matters.
  - `## Now` holds the objective, and `## Active` the cycle from its SPEC and then the plan, with the task in flight marked `[IN_PROGRESS]` and the phase the banner reads.
  - `## Developer` holds the name you gave the agent, when Git has none or you chose another, and `greeting: off` when you turned Cadija off for yourself.
  - `## Mode` records the message that keeps the AI-Driven mode on or the fast lane off, and `## Decision Log` the choices an AI-Driven run took inside its plan.
- **`learned.md`**: one lesson per entry with its origin, pruned when it stops being true.
- **`troubleshoot.md`**: each failure with the regression test that pins it.
- **`impact-map.md`**: reset at Phase END. `## Changed` lists the files the tasks will touch, `## Blast Radius` what imports them, then `## Tests at Risk` and `## Safe`.

---

## What loads, and when

| Moment        | Files read                                                                                                                                                                                                                                       |
| :------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session start | `AGENTS.md`, `.ai/backlog/context.md`, `stack.md`, `session.md`                                                                                                                                                                                  |
| SPEC          | `templates/workflow.md`, `commands/sdg-<cycle>.md`, `competencies/delivery.md` on a `feat:` that needs it, and what `recall-backlog.mjs` prints of `learned.md`, `troubleshoot.md` and `tasks.md` for the files in play, never those files whole |
| Fast Lane     | `templates/fast-lane.md`, and a skill where it applies                                                                                                                                                                                           |
| PLAN          | writes `session.md` and `impact-map.md`                                                                                                                                                                                                          |
| CODE          | `skills/code-style.md` when code changes, `flavors/<chosen>/principles.md`, `competencies/delivery.md`, the domain skills the task touches                                                                                                       |
| TEST          | the Form items of `code-style.md`; `review.md` for the fresh-context review of an `[M]` or `[L]` change, one touching auth, data or money, or one its author is unsure of                                                                        |
| END           | `commands/sdg-end.md`, `versioning.md`, the writing skills it needs, `tasks.md`, `learned.md`, `troubleshoot.md`                                                                                                                                 |

### What it costs

Three tests hold the size of these loads to a number someone raises on purpose, and a fourth holds the raise:

- **Token Budget Guard**, in [`instruction-assembler.test.mjs`](../../src/engine/lib/domain/instruction-assembler.test.mjs), caps `AGENTS.md`.
- **Phase CODE budget**, in [`context-budget.test.mjs`](../../src/engine/lib/domain/context-budget.test.mjs), caps the router, `workflow.md`, `code-style.md` and the largest flavor together.
- **Routed-load budget**, in [`routed-load-budget.test.mjs`](../../src/engine/lib/domain/routed-load-budget.test.mjs), caps each routed command: the router plus the files its "Load now" line names.
- **Ceiling ratchet**: [`ceilings.mjs`](../../src/engine/lib/domain/ceilings.mjs) lists every ceiling once, and [`ceiling-ratchet.test.mjs`](../../src/engine/lib/domain/ceiling-ratchet.test.mjs) fails a value higher than on `origin/main` unless a commit since carries `Ceiling-Approved: <CONSTANT>`.
