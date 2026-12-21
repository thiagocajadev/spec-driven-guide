# Spec-Driven Guide: the two lanes

[Leia em português](SPEC-DRIVEN-GUIDE.pt-BR.md)

This page describes the Spec Lane, the five-phase cycle, then [the Fast Lane](#the-fast-lane-one-stop-for-routine-changes), and shows where the agent stops for the developer. It is for the developer who wants to know what to expect before sending the first request.

The agent follows the rules in [`workflow.md`](../../src/assets/instructions/templates/workflow.md), installed as `.ai/kit/instructions/templates/workflow.md`. This page explains them.

## Fundamental concepts

| Concept             | What it is                                                                                                                                                                                                           |
| :------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cycle**           | One unit of work, named in the banner by its prefix (`feat:`, `fix:`, `docs:`, `audit:`, `land:`). In the Spec Lane the developer closes it, in plain words or with `end:`, and the Fast Lane closes with its commit |
| **Phase**           | One of the five steps of a cycle: SPEC, PLAN, CODE, TEST, END                                                                                                                                                        |
| **Gate**            | A point where the agent stops and waits for the developer before going on                                                                                                                                            |
| **Wave**            | In a cycle that takes a broad request, a group of PLAN tasks that touch the same files, closed with tests green                                                                                                      |
| **Impact map**      | `.ai/backlog/impact-map.md`, the files the plan will touch and what imports them, written at PLAN                                                                                                                    |
| **Circuit Breaker** | The rule that stops the agent after three failed attempts instead of letting it loop                                                                                                                                 |
| **Harness**         | Everything around the model: the guides that steer it before it acts, the checks that read its work after, and the memory it carries. SDG is the portable layer; Claude Code, Codex or Antigravity is the runtime    |

## How the model works

The developer sets direction and approves decisions. The agent does the execution: it reads the codebase, proposes a specification and a plan, writes the code and runs the tests.

In the Spec Lane the agent stops four times: at SPEC and at PLAN for approval, on the TEST report, where the developer settles the last details, and before the commit, which the developer authorizes.

<p align="center">
  <img src="../img/spec-lane.gif" alt="Cadija takes a feat along a belt through SPEC, PLAN, CODE, TEST and END, waiting for Thiago's yes on the way, until it ships" width="600">
</p>

**Spec-Driven Guide (SDG)** keeps the core of spec-driven development: a specification agreed before code exists, and a verification checklist that says when the work is done.

The spec is written in the conversation, at the size the request deserves. There is no directory of specification files to maintain and no template to fill for a typo.

**The spec scales with the demand. The gates do not.** A typo earns three lines of SPEC; a new domain earns a contract, its states and its failure modes.

The approval before CODE, the approval before the commit and the verification checklist hold at every size. A routine change answers both approvals in one stop, in the [Fast Lane](#the-fast-lane-one-stop-for-routine-changes).

The five phases below are the Spec Lane, for new features and critical changes.

**SPEC and PLAN carry the most weight.** In SPEC the agent narrows the request down to what will become a feature, a system or a fix. In PLAN it turns that agreement into ordered tasks.

Without the two, the agent fills the gaps with its own reading, and you meet that reading in review, after the code exists. Caught at either gate, a wrong reading is fixed by editing a paragraph.

The same two steps work outside code, in a business process or a production plan. What changes is what comes after the plan.

## Starting a cycle

The developer writes to the agent in their own words. A prefix is a shortcut for the developer who already knows which cycle they want:

| How you ask         | What you type                                                     | What comes back                                                                                                                                                                                                                                                                   |
| :------------------ | :---------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ Your own words   | the board title counts the done tasks                             | The agent picks the prefix, names it in the banner, and says in one line how it read the request, which lane it takes and why. It stops at the SPEC or the BRIEF, where you correct it in plain words. When two readings would build different things, it asks one question first |
| An open question    | would a dark mode be worth it?                                    | A recommendation and an offer to start. No cycle opens and no file changes                                                                                                                                                                                                        |
| A lane by name      | `spec` or `brief`, then the request                               | `spec` always opens the SPEC. `brief` opens the BRIEF, unless the change does not fit the Fast Lane: the agent then says why and opens the SPEC                                                                                                                                   |
| A prefix            | `fix:` login accepts an empty password                            | The agent writes the spec, stops for your approval, then plans, codes and tests inside the same cycle                                                                                                                                                                             |
| A hand-written spec | contract, acceptance criteria and edge cases, written out by hand | It works well. Detail helps, and the agent can write that detail with you                                                                                                                                                                                                         |

The agent infers the kind of work, never a permission: the AI-Driven mode, a release and a push start only when the developer asks for them.

The agent writes the SPEC from the context it already holds about the project. Where there is risk, spell out as much detail as you can. At the first stop it also titles a conversation you left without a name, [where the harness lets it](../reference/HARNESSES.md#who-can-name-a-conversation).

**Performance enters through the cycle too:**

- A `feat:` names its hot path and its budget in the SPEC.
- A `fix:` lists the slowness it meets on the path as findings for a cycle of their own, and the fix stays minimal.
- To ask for speed, assume a 10x gain exists and have every hypothesis measured, with the tests green. The request is ready in [`performance.md`](../../src/assets/skills/performance.md#ambitious-target-measured-gain).

<details>
<summary><strong>The conversation, phase by phase</strong></summary>

<!-- prettier-ignore-start -->

| Phase | | Message |
| :---- | :-: | :------ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | `feat:` sign in with Google |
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

---

## Phase SPEC: the contract

The agent defines what will be built and why, and writes no code.

1. **Intent**: the prefix, typed or picked by the agent, routes the cycle to its command file in `.ai/kit/commands/`. The prefixes are plain message text, not slash commands, so the same protocol works in any harness.
2. **Goal**: one sentence saying what will be built and why.
3. **Domain and contracts**: Backend, Frontend or Fullstack, with the inputs and outputs. A `feat:` models the domain and its contracts first; a `fix:` runs a root cause analysis that names the layer, file and line where the contract breaks.
4. **Verification checklist**: up to five yes/no checks that decide whether the work is done.
5. **Assumptions and questions**: the agent reads the repository to settle every fact it can answer, and states each open reading of the request as a decision taken. Where two readings would produce different work, it asks: numbered questions, each with a recommended answer and the reason.
6. **Approval gate**: the agent stops until the developer approves.

## Phase PLAN: the strategy

The agent turns the approved SPEC into tasks the developer can follow.

- **Tasks** start with an action verb, and each names what it produces (a function, a contract, a schema, a file) and what it consumes.
  - The tasks run in the order those links set, so no task consumes what a later one produces.
  - A link the plan cannot name is a gap in the SPEC, closed before approval.
- **Effort tags**: `[S]` small, `[M]` medium, `[L]` large. Every `[L]` splits into numbered steps (1.1, 1.2).
- **Waves**, for broad requests only: tasks that touch the same files are grouped, so each file is edited once instead of once per item. Waves are lettered (A1, A2, B1), run in dependency order, and each ends with the test command green.
- **Session sync**: the plan goes to `.ai/backlog/session.md`, which is local to the developer. The shared `tasks.md` changes only at END, when the cycle's item leaves `## Backlog`, and when an AI-Driven epic parks and moves there.
- **Impact map**: `impact-map.md` lists the files the tasks will touch, then what imports them, the tests at risk and what is safe.
- **Approval gate**: the agent stops until the developer approves.

## Phase CODE: the execution

The agent follows the plan and nothing more.

- **Context load**: `code-style.md` and the skills for the domain the task touches. The Form items of its Work Checklist are what TEST verifies on every changed file, so the code takes that shape from its first line. The language versions come from `.ai/backlog/stack.md`.
- **Plan adherence**: no extra feature and no refactor nobody asked for.
- **Blocker surface**: a blocker is raised as soon as it appears, so the developer, not the agent, decides how to get past it.
- **Delegation**: a subagent taking CODE and TEST gets the approved SPEC and PLAN as written, plus the paths it needs. It never commits and never writes the backlog. `agent-roles.md` holds the handoff.

## Phase TEST: the verification

The agent checks the result against the SPEC, then stops.

- **Checklist**: PASS or FAIL for every item in the verification checklist. On a `fix:`, the reproduction case fails before the fix and passes after it.
- **Test, lint and Form**: the `test` and `lint` commands declared in `context.md`, and the Form items of `code-style.md` on every changed file.
- **Circuit Breaker**: the third failed attempt ends with a failure report.
  - An ordinary obstacle, such as a failing test or a wrong path, is diagnosed and fixed.
  - A deliberate blocker, such as a denied permission, a hook refusal or a decision the SPEC left open, is a stop. The agent asks, because getting around it undoes the reason it exists.
- **Report**: the result per checklist item with its evidence, plus lint and audit status, grouped by wave when the plan has waves. Evidence is the command run and what it printed, or the screenshot. An item without it is reported as not verified.
- **Review gate**: the agent stops. The developer reads the report and either sends the cycle back to CODE or closes it, by saying so or with `end:`.
  - For an `[M]` or `[L]` change, one touching auth, data or money, or one its author is unsure of, a fresh-context review runs first.
  - That second reader gets the SPEC and the diff but not the conversation, and reports fidelity to the SPEC and code quality apart.

## Phase END: the delivery

END runs only on `end:` or an explicit go-ahead.

- **Summary**: one sentence per completed task.
- **Changelog**: depends on the `release` mode in `context.md`. On `manual`, one entry per task under `## [Unreleased]` in `CHANGELOG.md`, following [Keep a Changelog](https://keepachangelog.com/). On `derived`, `CHANGELOG.md` is left alone, because CI generates it from the commit bodies.
- **Language**: the changelog entry and the commit description follow `language` in `context.md`. With no such line, they are in English.
- **Backlog sync**: the cycle's item leaves `## Backlog` in `tasks.md` if it came from the queue. The CHANGELOG entry and the commit are the record.
  - A lesson worth keeping goes to `learned.md`, and a failure with its cause to `troubleshoot.md`.
  - `session.md` and `impact-map.md` are reset.
- **Commit**: the agent stages only the files the cycle changed, proposes the message and stops. It never pushes.

**Release.** The developer decides when the gathered changes become a version. On `derived`, CI cuts it. On `manual`, the developer sends `end: release`:

1. The bump derives the version from the commits since the last tag.
2. The developer approves the release commit, and the agent tags it.
3. The developer pushes and publishes, in one step.

Breaking changes wait in the backlog, so that users migrate once for several of them.

---

## The flow, gate by gate

<details>
<summary>Diagram of the phases, the gates and the loops between them</summary>

```mermaid
graph TD
    Trigger((Request)) --> SPEC

    subgraph SPEC [1. SPEC: the contract]
        S1[Intent] --> S2[Goal]
        S2 --> S3[Domain and contracts]
        S3 --> S4[Verification checklist]
        S4 --> S5[Assumptions and questions]
        S5 --> S6{Approval gate}
    end

    S6 -- Approved --> PLAN
    S6 -- Adjust --> SPEC

    subgraph PLAN [2. PLAN: the strategy]
        P1[Tasks and order] --> P2[Effort tags and splits]
        P2 --> P3[Waves, broad requests only]
        P3 --> P4[Session sync]
        P4 --> P5[Impact map]
        P5 --> P6{Approval gate}
    end

    P6 -- Approved --> CODE
    P6 -- Adjust --> PLAN

    subgraph CODE [3. CODE: the execution]
        C1[Context load] --> C2[Plan adherence]
        C2 --> C3[Blocker surface]
    end

    C3 -- Deliberate blocker --> Stop((Stop and ask))
    C3 --> TEST

    subgraph TEST [4. TEST: the verification]
        T1[Checklist] --> T2[Test, lint and Form]
        T2 --> T3{Circuit Breaker}
        T3 -- Pass --> T4[Report]
        T4 --> T5[Fresh-context review: M, L, or auth, data, money]
    end

    T3 -- Fail, under 3 attempts --> CODE
    T3 -- Third failure --> Stop

    T5 --> Review{Review gate}
    Review -- Adjust --> CODE
    Review -- end: --> END

    subgraph END [5. END: the delivery]
        E1[Summary] --> E2[Changelog by release mode]
        E2 --> E3[Backlog sync]
        E3 --> E5[Commit proposal]
        E5 --> E6{Commit gate}
    end

    E6 -- Adjust --> E5
    E6 -- Approved --> Done((Done))

    style S6 fill:#f96,stroke:#333
    style P6 fill:#f96,stroke:#333
    style T3 fill:#f96,stroke:#333
    style Review fill:#f96,stroke:#333
    style E6 fill:#f96,stroke:#333
    style Stop fill:#f66,stroke:#333
```

</details>

`land:` and `audit:` run their own phases and stop before any code; [the quick reference](../reference/CHEATSHEET.md#governance-cycles) draws both.

## The Fast Lane: one stop for routine changes

About half the changes in a small project are routine: 52% of 636 past commits in seven of them fit this lane's size. The agent checks each `feat:`, `fix:` and `docs:` against the lane before it loads the full protocol.

The Fast Lane is spec-driven too. It combines the five phases into three steps, and the specification, the plan and the tests stay:

```
  BRIEF   SPEC + PLAN      three lines: change, files, check  ⏸  you approve
   │
  MAKE    CODE + TEST      the change, its tests, the screen when visual
   │
  END     END + DELIVERY   changelog, local commit, short report
```

<details>
<summary><strong>What enters, what still runs and the way out</strong></summary>

- **What enters**: a button, theme, color, copy, spacing, icon, simple form field, setting or small bug whose cause the code shows, up to 8 files and about 200 changed lines, tests and changelog aside.
- **What never enters**: security, performance, stored or personal data, money, a new or upgraded dependency, a public contract, a request with two readings, `land:` and `audit:`.
- **BRIEF, the one stop**: three lines, the change, the files and the check with its commit subject. The developer's ok approves the change and that message, never a push.
- **MAKE, what still runs**: a look at the running app when the change is visual, lint, tests and the project's gate, plus the hooks and `check-scope` where you wired them. The PLAN, the fresh-context review and the long commit body do not.
- **END, the delivery**: one changelog line when the project's releases are `manual`, the local commit and a report of three lines. The push and the release stay with the developer.
- **The way out**: the change stops before its commit and opens the full SPEC when it needs a file nobody named, outgrows the size, touches something critical or fails its checks twice.
- **Turned off**: a developer who wants the Spec Lane every time says "always the spec lane" in chat, and replying `spec` to one BRIEF takes it once. The choice sits under `## Mode` in the local `session.md`, so it binds that developer only.

</details>

The rules in full: [`fast-lane.md`](../../src/assets/instructions/templates/fast-lane.md).

In Claude Code the lane also installs alone, [as a plugin](../../README.md). When a change outgrows the lane there, the agent stops and names `npx spec-driven-guide init`, which installs the Spec Lane.

## The AI-Driven mode: approvals up front

The guided cycle stops four times. With `ai-driven` right after the prefix, the developer answers those stops before the run, in one package, and audits the result after it.

- **Before the run**: SPEC and PLAN go deeper, and one approval covers it all.
  - Each epic closes every question it can foresee, names what it produces and consumes, and carries an impact map as its scope and a done condition a command checks.
  - The epics run in the order those links set. A piece several epics share becomes a foundation epic that runs first, and a cycle between two epics is resolved in the package.
- **During the run**: CODE, TEST and END for each epic, with no stop. The fresh-context review runs on every epic, the checks run green before each local commit on the `ai-driven/<slug>` branch, and a choice that is not obvious goes into a Decision Log.
- **When something was not foreseen**: an ordinary obstacle goes through the Circuit Breaker.
  - A step that needs a decision the package did not take parks the epic at once, with no alternative tried. The epics that do not consume its output carry on.
  - Sensitive areas the SPEC did not foresee, new dependencies, destructive operations and changes to governance the developer did not approve by name always park.
- **After the run**: one report with each epic's commit, evidence, review findings, the Decision Log and what parked.
  - The run ends by fast-forwarding the default branch to its own, the one merge the agent makes.
  - The push and the release stay with the developer.
- **Kept on**: say `ai-driven on` to keep the mode for every cycle, and `guided` or `spec-driven` turns it off.
  - Each cycle still opens with its own package to approve.
  - Turning the mode on inside a cycle takes effect at the next one. Turning it off takes effect at once: a run in progress stops at its next gate and continues guided.
  - Only `## Mode` in the local, unversioned `session.md` remembers it, and the Phase Banner names the mode on every turn.

The rules in full: [`ai-driven.md`](../../src/assets/instructions/templates/ai-driven.md).

## Guardrails

The protocol guards these points of the cycle, so the developer is not the one catching them in review. Most are advisory, text the model reads and follows. The rest have a check outside the model that refuses, named in the last column.

| Guardrail                    | What it prevents                                                                                                               | Enforced by                                                         |
| :--------------------------- | :----------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------ |
| **Prefix named**             | A cycle guessed in silence. No prefix, the banner and one line say how the agent read it, and you correct it at the first stop | advisory                                                            |
| **Mid-cycle classification** | A follow-up message silently reopening the cycle as a new one                                                                  | advisory                                                            |
| **Assumptions stated**       | An unstated reading shipped as the request. Where two readings diverge, it asks                                                | advisory                                                            |
| **SPEC and PLAN gates**      | Code written before you agreed to the contract                                                                                 | advisory                                                            |
| **Form check**               | Code that drifts from the standards reaching review                                                                            | `audit` Code Style (`.mjs`) and the ESLint rules                    |
| **Scope lock**               | The refactor nobody asked for, riding along with the fix                                                                       | `check-scope`: refuses in an AI-Driven run, warns in a guided cycle |
| **Blocker surface**          | A workaround invented in silence instead of a question asked out loud                                                          | advisory                                                            |
| **Circuit Breaker**          | The loop: 3 failed TESTs, 3 identical errors, or 3 turns without progress, then stop                                           | advisory; a Stop hook can cap continuations                         |
| **Commit gate**              | A commit you never approved, or a push nobody reviewed                                                                         | `git-guard` hook and an `ask` permission, if set                    |
| **Evidence**                 | A claim about your codebase asserted from memory instead of from a file it read                                                | advisory; `check-citations` checks that a cited `file:line` exists  |

`init` does not wire `git-guard`, the commit hooks, `check-scope` or the permission. `npx spec-driven-guide hooks --yes` wires the first two, and the recipe for the rest is in [`tooling/README.md`](../../src/assets/tooling/README.md), installed as `.ai/kit/tooling/README.md`.

**Evidence** answers hallucination. A statement about the repository comes from a file read this session and carries its `file:line`, or it ships marked unverified. "I did not check" is a valid answer.

**What none of this does.** No instruction stops a model from being confident. The checks that hold on their own are mechanical: the tests, the linter, the `audit` command and the hooks.
