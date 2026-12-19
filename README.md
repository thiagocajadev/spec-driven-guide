<!-- prettier-ignore-start -->
<div align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/sdg-logo.svg" alt="Spec-Driven Guide" width="360" height="360">
  <h1 align="center">Spec-Driven Guide</h1>
  <p align="center">
    Your spec guide for developers and agents.<br>
    <a href="README.pt-BR.md">Versão em Português (Brasil)</a>
  </p>
  <p align="center">
    Read it live at <a href="https://specdrivenguide.org">specdrivenguide.org</a>
  </p>
  <a href="https://www.npmjs.com/package/spec-driven-guide"><img src="https://img.shields.io/npm/v/spec-driven-guide?style=flat-square&logo=npm&color=cb3837" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/spec-driven-guide"><img src="https://img.shields.io/npm/dm/spec-driven-guide?style=flat-square&logo=npm&color=cb3837" alt="npm downloads" /></a>
  <a href="https://github.com/thiagocajadev/spec-driven-guide/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/thiagocajadev/spec-driven-guide/ci.yml?style=flat-square&logo=githubactions&logoColor=white&label=CI" alt="CI status" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/node/v/spec-driven-guide?style=flat-square&logo=nodedotjs&color=brightgreen" alt="Node.js version" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-ISC-blue?style=flat-square&logo=opensourceinitiative&logoColor=white" alt="License: ISC" /></a>
  <a href="https://agents.md"><img src="https://img.shields.io/badge/AGENTS.md-compatible-6e56cf?style=flat-square&logo=markdown&logoColor=white" alt="AGENTS.md compatible" /></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/changelog-keep%20a%20changelog-f5a623?style=flat-square&logo=keepachangelog&logoColor=white" alt="Changelog" /></a>
</div>
<!-- prettier-ignore-end -->

<br>

Spec-Driven Guide (SDG) is a guide for working with AI agents. `npx spec-driven-guide` installs markdown instruction files into your project, and the agent you already use reads them. You make the decisions, and the agent follows the process. Each task takes one of two lanes:

- **Spec Lane**: new features, and any change to security, performance, stored data or money. It runs the five phases, SPEC, PLAN, CODE, TEST and END, and you approve the specification and the plan before the agent writes code.
- **Fast Lane**: routine changes, such as a button, a text or a color. It combines the five phases into three steps, and you approve once, on a summary of three lines.

An urgent bug in the login takes the Spec Lane, because the fix touches authentication. [Two lanes](#two-lanes-spec-lane-and-fast-lane) has the full list.

It works with any harness that reads `AGENTS.md`, such as Claude Code, Codex and Antigravity, and possibly with others. [Harnesses](docs/reference/HARNESSES.md) lists the confirmed ones.

```bash
npx spec-driven-guide
```

Then open the agent chat and run `land: <your vision>`. [Quick Start](#quick-start) has the requirements and the non-interactive flags.

A developer meeting the guide for the first time reads from the top: Thiago and Cadija walk through the cycle, and Quick Start installs it. A contributor changing the instruction set reads from What Gets Installed down, where every generated file is named and pointed at its source.

<!-- prettier-ignore-start -->
<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/dev-desk-typing.webp" alt="Thiago, the developer, typing at the desk" width="220" height="220"><br>
      <strong>Thiago</strong>, the developer<br>
      Decides what to build and approves each step.
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-planning.webp" alt="Cadija, the agent, pointing at the plan checklist" width="220" height="220"><br>
      <strong>Cadija</strong>, the “secret” agent<br>
      Follows the guide: writes the spec, plans, codes and tests, and stops at every gate.
    </td>
  </tr>
</table>
<!-- prettier-ignore-end -->

<details>
<summary><strong>Fundamental concepts</strong></summary>

| Concept            | What it is                                                                                                                                                                                                                      |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Cycle**          | One unit of work, opened by a prefix (`feat:`, `fix:`, `docs:`, `audit:`, `land:`) and closed by `end:`                                                                                                                         |
| **Phase**          | One of the five steps a cycle runs through: SPEC, PLAN, CODE, TEST, END                                                                                                                                                         |
| **Wave** | In a cycle with a broad request, a group of PLAN tasks that touch the same files, so each file is edited once; each wave ends with the tests green |
| **Skill**          | A self-contained ruleset in `.ai/kit/skills/`, loaded only when the cycle's domain calls for it                                                                                                                                 |
| **Flavor**         | The architectural shape of the project, chosen at install (lite, vertical slice, MVC, hexagonal or legacy) and switched later with `set-flavor.mjs`                                                                                                                                 |
| **Work Checklist** | The Form items in `code-style.md`: the shape the code takes from its first line, verified at TEST                                                                                                                               |
| **Backlog**        | `.ai/backlog/`, what you and the agent write about this project: brief, stack, patterns, failures and the task queue. Versioned, so the team reads it, apart from `session.md` and `impact-map.md`, which hold one developer's cycle and stay out of git                                                                           |
| **Kit**            | `.ai/kit/`, what the CLI installs: skills, protocol, commands and tooling. Rewritten on every install and committed with the project, so a clone carries it and a pull request shows every change to it |
| **Harness**        | Everything around the model: the guides that steer it before it acts, the sensors that check it after, and the memory it carries. SDG is the portable layer of it; Claude Code, Codex or Antigravity is the runtime it installs into |

</details>

## A guide, without the bureaucracy

SDG is a flexible guide. The protocol, the phases and the checks live in the instruction files, so you write one line with a prefix and the agent runs the process. There is no folder of spec documents to maintain and no template to fill in for a typo, and everything the agent writes has a reason to exist.

**The spec scales with the demand. The gates do not.** A typo earns three lines; a new domain earns a contract. This is the balance the guide exists for: the engineering that changes the outcome, without the ceremony that makes a protocol get skipped.

## Start with a prefix

Instruct the agent the way you would write a commit message.

| How you ask         | What you type                                                     | What comes back                                                                                                |
| :------------------ | :---------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- |
| ✅ A prefix         | `fix:` login accepts an empty password                            | The agent writes the spec, stops for your approval, then plans, codes and tests inside the same cycle          |
| A hand-written spec | contract, acceptance criteria and edge cases, written out by hand | It works well. Detail helps, and the agent can write that detail with you                                      |
| ❌ A loose ask      | `fix the login`                                                   | The agent guesses the scope and starts typing. You find out what it decided by reviewing everything afterwards |

The agent proposes the SPEC from the context it already holds about the project, and you align it together before any code. Where there is risk, spell out as much detail as you can.

**Performance has a front in each cycle.** A `feat:` names its hot path and its budget in the SPEC, so the feature is born with them. A `fix:` lists the slowness it meets on the path as findings for a cycle of their own, and the fix stays minimal. When you ask for speed, ask big and measured: assume a 10x gain exists, have every hypothesis measured, keep the tests green, and take the measured result over the promised one. The request is ready in [`performance.md`](src/assets/skills/performance.md#ambitious-target-measured-gain).

## SPEC and PLAN come first

<!-- prettier-ignore-start -->
<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/dev-desk-approving.webp" alt="Thiago approving with a thumbs up" width="200" height="200">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-pointing.webp" alt="Cadija pointing the way with a baton" width="200" height="200">
</p>
<!-- prettier-ignore-end -->

SPEC and PLAN carry the most weight in the cycle, and both happen before any code.

- **SPEC**: the agent narrows the request down to what will become a feature, a system or a fix. It writes the goal, the contract and the checklist that says when the work is done, and asks the questions only you can answer.
- **PLAN**: the agent turns that agreement into small tasks in order, each one followable on its own.

At both, the agent stops for your approval, so it does not build on a guess. Skip them and the agent is more likely to take a doubtful path: the agent fills the gaps with its own reading, and you meet that reading in review, after the code exists. You fix a wrong reading caught in the SPEC by editing one paragraph.

The habit works outside code too. A business process, a product launch or a production plan goes through the same two steps: agree on what and why, then on the ordered steps. What changes is what comes after the plan.

## The cycle as a conversation

A `feat:` cycle, as Thiago and Cadija run it, also plays phase by phase at [specdrivenguide.org](https://specdrivenguide.org). Each ⏸ is a stop where Cadija waits for Thiago.

<details>
<summary><strong>The conversation, phase by phase</strong></summary>

<!-- prettier-ignore-start -->

| Phase | | Message |
| :---- | :-: | :------ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | `feat: sign in with Google` |
| SPEC | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Hi, Thiago! I read the project context and wrote the SPEC: goal, contract and verification checklist. Approve it before I plan? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | Approved, Cadija. Go ahead and plan. |
| PLAN | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | The plan is three small tasks, in order. Shall we get to the code? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | Go ahead. |
| CODE | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Programming task by task, following the plan. |
| TEST | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Checklist verified, tests and lint passing. Will you review it? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | `end:` reviewed, it does what we agreed. |
| END | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Changelog and backlog are updated. Shall I commit? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | Approved, you can commit. |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Committed. Cycle closed, see you in the next session. |

<!-- prettier-ignore-end -->

</details>

## Quick Start

Requires a current **Node.js LTS**. The minimum is `engines.node` in `package.json`, the line the CLI is built and tested on. `npx spec-driven-guide` opens this menu:

<p align="left">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/sdg-menu.svg" alt="The spec-driven-guide menu in a terminal: install the guide, settings, exit" width="600" height="330">
</p>

The interactive wizard asks for an architectural flavor and, optionally, your name and role. The flavor tells the agent which layer each kind of logic belongs in: `lite`, `vertical-slice`, `mvc`, `hexagonal` or `legacy`. `land:` proposes one from what the project's tree shows, and `set-flavor.mjs` switches it later without a reinstall. The Quick Reference compares [the flavors](docs/reference/CHEATSHEET.md#architecture-flavors---flavor) and lists the [non-interactive install](docs/reference/CHEATSHEET.md#quick-setup) flags, from a zero-prompt `init --quick` to a dry run.

After install, open the agent chat and run `land: <vision>`. The agent elicits the stack, writes `.ai/backlog/stack.md`, and writes the first task queue in `.ai/backlog/tasks.md`. The [Quick Reference](docs/reference/CHEATSHEET.md#stack-declaration-land) lists each step of the cycle.

Install it once per project, at the root of each repository. The backlog, the manifest and the kit describe one project, and many agents also read an `AGENTS.md` from parent folders, so one install over a folder of several projects mixes its router with each project's own. The `audit` warns when it finds one.

## What Gets Installed

`AGENTS.md` is a minimal router and the one file always in context: it names the skills a cycle loads on a trigger, and the cycle commands load the rest. `workflow.md` (the protocol of SPEC, PLAN, CODE, TEST and END) loads when a cycle starts, and everything else only when the cycle needs it.

Outside `.ai/`, `init` writes `AGENTS.md`, or the `AGENTS.sdg.md` sidecar beside one you wrote, and the managed block of `.gitignore`; it removes the `CLAUDE.md` pointer earlier releases left; and on a Node project whose `package.json` has no `bump`, `release` or `version` script it adds `scripts/bump.mjs`, a `bump` script in `package.json` and, where `.husky/` exists, an `npm test` line in `.husky/pre-push`, all of which `--no-bump` skips. Nothing else outside `.ai/` is touched.

> **Cloning a project that already uses SDG?** Nothing to run: `.ai/kit/` is committed, so the clone has the kit and its hooks. When `audit` flags a changed kit, `npx spec-driven-guide@<pinned version> restore` repairs it to the release `.ai/.sdg-manifest.json` pins. Upgrading from v11, where the kit stayed out of git: [MIGRATION-v12.md](docs/guides/MIGRATION-v12.md).

The full tree `init` writes, with the role of each file, is in [Project Structure](docs/reference/PROJECT-STRUCTURE.md#installed-tree).

<details>
<summary><strong>What the instruction set covers</strong></summary>

- **Working protocol**: the phases SPEC, PLAN, CODE, TEST and END, with Form items verified at TEST and a Circuit Breaker that stops the agent when it loops; a broad request is planned in waves, groups of tasks that share files.
- **Fresh-context review**: before the TEST stop, an `[M]` or `[L]` change, one touching auth, data or money, or one its author is unsure of, is read by a second reader that gets the SPEC and the diff but not the conversation.
- **Code style**: one `WorkChecklist` in `code-style.md`, and a YAGNI ladder that asks whether the code needs to exist before it is written.
- **Skills, on demand**: testing, security, API design, data access, UI/UX, writing voice and more, each loaded only when the cycle's domain calls for it.
- **Versioning**: `versioning.md` derives the version from the commit types, in a `derived` or a `manual` release mode.
- **Dynamic stack context**: the `land:` cycle writes `.ai/backlog/stack.md`, which Phase CODE reads as the single source of truth for the stack.
- **Any-agent compatible**: one `AGENTS.md` at the repository root, and a file you wrote yourself is never overwritten.
- **Memory across sessions**: `.ai/backlog/` keeps the brief, the stack, the task state and what the team learned, and an Impact Map lists the files the active cycle touches.
- **Inert tooling catalog**: hooks and scripts copied into `.ai/kit/tooling/` with nothing wired by default, such as `git-guard` and the `check-secrets` and `check-citations` checks. [`tooling/README.md`](src/assets/tooling/README.md) holds each recipe.

</details>

## How the Protocol Works

When you prefix a message to the agent, it enters the corresponding cycle. They are text prefixes, not slash commands (commands that start with a slash, such as `/build`): nothing is installed into your tool.

| Trigger                        | Cycle           | What happens                                                                                                                                            |
| :----------------------------- | :-------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `land: <your vision here>`     | First contact   | Define your project's vision and scope before writing the first line                                                                                    |
| `feat: <describe the feature>` | Feature         | Walk through SPEC → PLAN → CODE → TEST → END for any new feature                                                                                        |
| `fix: <describe the problem>`  | Bug fix         | Diagnose the root cause, fix it, and confirm nothing else broke                                                                                         |
| `docs: <what to document>`     | Documentation   | Write ADRs, changelogs, and technical specs with the right template                                                                                     |
| `audit: <scope to audit>`      | Audit           | Check whether the governance rules are applied to the project and get back a correction plan                                                            |
| `end: <optional instruction>`  | Close the cycle | Summarize what was done, update the changelog in `manual` mode, and propose the commit. Also recovers a cycle if the agent loses track mid-conversation |
| No prefix                      | n/a             | Agent asks: "feat, fix, docs, audit, or land?", then proceeds                                                                                           |

The agent **stops and waits for you** at each ⏸ below. After TEST it reports what it verified, and your `end:` opens END.

```
  SPEC    the contract        what and why, in writing      ⏸  you approve
   │
  PLAN    the strategy        tasks ordered by their links  ⏸  you approve
   │
  CODE    the execution       the plan, nothing more
   │
  TEST    the verification    built matches agreed          ⏸  you review, then end:
   │
  END     the delivery        changelog, backlog, commit    ⏸  you approve the commit
```

### Two lanes: Spec Lane and Fast Lane

The agent reads your request, proposes a lane, and you confirm it.

| Lane          | For                               | How it runs                                                                                                |
| :------------ | :-------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| **Spec Lane** | New features and critical changes | Five phases, with four approvals. On a medium, large or sensitive change, a second reader reviews the code |
| **Fast Lane** | Routine changes to what exists    | Three steps, with one approval                                                                             |

The hooks, lint and tests run in both. The diagram above shows the Spec Lane.

The Fast Lane is spec-driven too. It combines the five phases into three steps, and the specification, the plan and the tests stay:

```
  BRIEF   SPEC + PLAN      three lines: change, files, check  ⏸  you approve
   │
  MAKE    CODE + TEST      the change, its tests, the screen when visual
   │
  END     END + DELIVERY   changelog, local commit, short report
```

The commit message is already in the BRIEF, so one ok covers the change and its local commit.

<details>
<summary><strong>What goes in each lane, and how to choose</strong></summary>

**Spec Lane**, even when the change is small:

- security, performance, stored data or money
- a new dependency or a public contract

**Fast Lane**, up to 8 files and about 200 lines:

- a button, theme, color, text, spacing or icon
- a simple form field or a setting
- a small bug whose cause the code shows

When the agent meets a Spec Lane case halfway, or the change passes 8 files, it stops and opens the SPEC.

**To choose the Spec Lane yourself:**

- Answer a BRIEF with `spec`, and that change takes it.
- Say "always the spec lane", and every request takes it until you ask for the Fast Lane back. The agent records it in your local `session.md`, so your team keeps both lanes.

The rules in full: [`fast-lane.md`](src/assets/instructions/templates/fast-lane.md).

</details>

For each phase, its rules and a diagram of the gates and loops, see [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md).

### ai-driven mode

When you trust the process and would rather audit at the end, write `ai-driven` right after the prefix: `feat: ai-driven the three epics below`. You approve one package with every question answered, the agent runs CODE, TEST and END for each epic without stopping, and you read one final report. To keep it on across cycles, say `ai-driven on`: every cycle still opens with its own package to approve, and `guided` or `spec-driven` turns it off.

<details>
<summary><strong>How a run goes</strong></summary>

1. **You approve one package.** It holds a SPEC and a PLAN for each epic, with no question left open and the epics ordered by what each one produces and consumes. Ten epics run in the order their links set, whatever their numbers.
2. **The agent runs CODE, TEST and END for every epic without stopping.** Each epic gets the fresh-context review and green checks, then one local commit on an `ai-driven/<slug>` branch.
3. **You read one final report**: what was delivered, the review findings and the answer to each, the choices the agent logged, and what it parked.

Security stays first. Auth, secrets, permissions, personal data or money found during CODE without a SPEC that foresaw them, a new dependency, a destructive operation or a change to the governance you did not approve by name parks the epic instead of being decided, as do the other impediments `ai-driven.md` lists. The run continues with the epics that do not need it. Only your message turns the mode on. The run ends by fast-forwarding your default branch to its branch, and the push and the release stay with you. The phase banner reads `SDG · ai-driven ·` on every turn, and a message sent inside a cycle takes effect at the next one. Only the local, unversioned `session.md` remembers it. The rules in full: [`ai-driven.md`](src/assets/instructions/templates/ai-driven.md).

</details>

## Guardrails

The protocol guards the points of the cycle below, so you are not the one catching these in review. Most of them are advisory: text the model reads and follows. The rest have a check outside the model that refuses, named in the last column.

<details>
<summary><strong>The guardrails</strong></summary>

| Guardrail                    | What it prevents                                                                     | Enforced by                                                         |
| :--------------------------- | :----------------------------------------------------------------------------------- | :------------------------------------------------------------------ |
| **Prefix required**          | A cycle guessed from a loose ask. No prefix, the agent asks which one                | advisory                                                            |
| **Mid-cycle classification** | A follow-up message silently reopening the cycle as a new one                        | advisory                                                            |
| **Assumptions stated**       | An unstated reading shipped as the request. Where two readings diverge, it asks      | advisory                                                            |
| **SPEC and PLAN gates**      | Code written before you agreed to the contract                                       | advisory                                                            |
| **Form check**               | Code that drifts from the standards reaching review                                  | `audit` Code Style (`.mjs`) and the ESLint rules                    |
| **Scope lock**               | The refactor nobody asked for, riding along with the fix                             | `check-scope`: refuses in an ai-driven run, warns in a guided cycle |
| **Blocker surface**          | A workaround invented in silence instead of a question asked out loud                | advisory                                                            |
| **Circuit Breaker**          | The loop: 3 failed TESTs, 3 identical errors, or 3 turns without progress, then stop | advisory; a Stop hook can cap continuations                         |
| **Commit gate**              | A commit you never approved, or a push nobody reviewed                               | `git-guard` hook and an `ask` permission, if set                    |
| **Evidence**                 | A claim about your codebase asserted from memory instead of from a file it read      | advisory; `check-citations` checks that a cited `file:line` exists  |

`git-guard`, `check-scope` and the permission are not wired by `init`. The recipe is in [`tooling/README.md`](src/assets/tooling/README.md), installed as `.ai/kit/tooling/README.md`.

</details>

**Evidence** is the one aimed straight at hallucination: a statement about your repository is grounded in a file read this session and carries its `file:line`, or it ships marked unverified. Absent means unverified, and "I did not check" is a cheap, valid answer.

**What none of this does.** No instruction stops a model from being confident. The guardrails narrow where confidence can do damage and make an ungrounded claim visibly irregular. The checks that hold on their own are mechanical: the tests, the linter, the `audit` command, the hooks.

## Using with other agents

`spec-driven-guide` writes one governance file, `AGENTS.md`, at the repo root, and any harness that reads it runs the cycle. [Harnesses](docs/reference/HARNESSES.md) lists the ones whose official documentation confirms it, with the condition each one sets.

Claude Code reads `AGENTS.md` while no `CLAUDE.md` exists. A `CLAUDE.md` of your own needs an `@AGENTS.md` line, at the top by convention; `init` warns when no line reads `@AGENTS.md`.

> **Need a rule the kit does not carry?** Write it under `## Decisions` in `.ai/backlog/context.md`, which the agent reads at every session start and no install overwrites. An edit inside `.ai/kit/` is lost on the next install; a change that belongs to every project goes upstream.

## Maintenance

`npx spec-driven-guide` opens a menu whose **Settings** entry offers the governance audit, an update that re-applies the saved choices, and a clear of the generated files.

To update, ask the agent in chat to update spec-driven-guide. It runs `npx spec-driven-guide@latest update`, which writes nothing, shows you the plan, and applies it with `--yes` only after your go-ahead; a major version waits for a message that names it.

The kit also keeps itself updated, on by default. At each session start the agent runs `check-update.mjs`, which asks the npm registry at most once a day and sends nothing from the project. A patch or minor release past its cooldown applies on its own between cycles, outside CI, with the files an install writes committed: `update --auto` audits before and after and puts the old kit back if a check fails that did not fail before, then the agent proposes a `chore:` commit and waits for you. Any other newer release is only reported, with the reason it waits. To keep the reports and stop the apply, answer no in the wizard, or pass `--no-auto-update` with `--quick` or `--flavor`; `SDG_AUTO_UPDATE=off` turns the check off.

<details>
<summary><strong>If you prefer, run it straight from the CLI</strong></summary>

```bash
npx spec-driven-guide gate       # Print how to run the gate: the staged diff through --prompt, an LLM, then --check
npx spec-driven-guide review     # Detect drift between local rules and source
npx spec-driven-guide audit      # Run the governance audit; exits non-zero on any gap, never on a warning
npx spec-driven-guide audit --strict  # Same, and a check that skipped fails too (CI runs it)
npx spec-driven-guide update     # Print the update plan: versions, the CHANGELOG between them, kit files removed
npx spec-driven-guide update --yes  # Apply that plan with the manifest's selections, then run the audit
npx spec-driven-guide@<version> update --auto  # What the session-start check runs: apply a patch or minor on its own, undo it if the audit gets worse
npx spec-driven-guide narrative  # Check the changelog narrative on its own
npx spec-driven-guide@<pin> restore   # Repair .ai/kit/ to the release the manifest pins
npx spec-driven-guide clear      # Remove .ai/ and the root files the CLI wrote
```

</details>

## Reference

Start with the [Quick Reference (CHEATSHEET)](docs/reference/CHEATSHEET.md) for every CLI flag and agent trigger on one page.

<details>
<summary><strong>Full documentation index</strong></summary>

- [Project Structure](docs/reference/PROJECT-STRUCTURE.md): every generated file, when the agent reads it, and what loading it costs
- [Harnesses](docs/reference/HARNESSES.md): the harnesses that read `AGENTS.md`, each with its condition and its official page
- [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md): each phase, its rules, and the diagram of its gates and loops
- [Roadmap](docs/ROADMAP.md): the milestones shipped, one major at a time
- [Changelog](CHANGELOG.md): the releases of the current major, with [the archive](docs/CHANGELOG-archive.md) holding every earlier one back to v0.x
- [Migration guides](docs/guides/): one per breaking release that needs manual steps
- [Reviewer evaluation](docs/reference/REVIEWER-EVAL.md): how the fresh-context reviewer was tested against planted defects, and what a review costs
- [Audit evaluation](docs/reference/AUDIT-EVAL.md): the briefs that audit the canon against its copies, how a round is scored, and when one is worth its cost
- [Anti-slop survey](docs/research/ANTI-SLOP-SURVEY.md): what published guidance and tooling exist against AI slop, what the kit enforces of it, and the gaps queued in the backlog
- [Credits and Philosophies](docs/reference/REFERENCES.md): project influences and research credits

</details>

## Make it yours

<img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-delivering.webp" alt="Cadija delivering the finished code in a box with an approval seal" width="200" height="200" align="right">

Adjust the guide: clone it, fork it and change it to fit your team. Contributions are welcome.

<br clear="right">

> **Warning:** This project is in early development. Review and adjust the installed rules to fit your team's standards before relying on them.

<p align="center">
  <em>“Avoid the complex; prefer the simple and sophisticated.”</em><br>
  <a href="https://thiagocaja.dev"><strong>thiagocaja.dev</strong></a>
</p>
