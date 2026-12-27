# Spec-Driven Guide: the two lanes

[Leia em português](SPEC-DRIVEN-GUIDE.pt-BR.md)

This page explains the Spec Lane, the five-phase cycle, then [the Fast Lane](#the-fast-lane-one-stop-for-routine-changes), and shows where the agent stops. It is for the developer about to send the first request.

The rules themselves are in [`workflow.md`](../../src/assets/instructions/templates/workflow.md), installed as `.ai/kit/instructions/templates/workflow.md`.

## Fundamental concepts

| Concept             | What it is                                                                                                              |
| :------------------ | :---------------------------------------------------------------------------------------------------------------------- |
| **Cycle**           | One unit of work, named in the banner by its prefix (`feat:`, `fix:`, `docs:`, `audit:`, `land:`)                       |
| **Phase**           | One of the five steps of a cycle: SPEC, PLAN, CODE, TEST, END                                                           |
| **Gate**            | A point where the agent stops and waits for the developer before going on                                               |
| **Wave**            | In a cycle that takes a broad request, a group of PLAN tasks that touch the same files, closed with tests green         |
| **Impact map**      | `.ai/backlog/impact-map.md`, the files the plan will touch and what imports them, written at PLAN                       |
| **Circuit Breaker** | The rule that stops the agent after three failed attempts instead of letting it loop                                    |
| **Harness**         | The program around the model, such as Claude Code, Codex or Antigravity. SDG is the layer you carry from one to another |

## How the model works

The developer sets direction and approves decisions. The agent reads the codebase, writes the code and runs the tests.

In the Spec Lane it stops for your approval of the SPEC and the PLAN, on the TEST report, where you settle the last details, and before the commit, which you authorize. SPEC and PLAN take one stop when only details are open, and two when the result itself is open or the change is critical.

<p align="center">
  <img src="../img/spec-lane.gif" alt="Cadija takes a feat along a belt through SPEC, PLAN, CODE, TEST and END, waiting for Thiago's yes on the way, until it ships" width="600">
</p>

**The spec is agreed before code exists**, and a verification checklist says when the work is done. The agent writes it in the conversation, so there are no specification files to maintain.

**The spec scales with the demand. The gates do not.** A typo earns three lines of SPEC; a new domain earns a contract, its states and its failure modes. A routine change answers its approvals in one stop, in the [Fast Lane](#the-fast-lane-one-stop-for-routine-changes).

**SPEC and PLAN carry the most weight.** Without them, the agent fills the gaps with its own reading, and you meet that reading in review, after the code exists. Caught at either gate, a wrong reading is fixed by editing a paragraph.

The same two steps work outside code, in a business process or a production plan.

## Starting a cycle

Write to the agent in your own words. A prefix is a shortcut for when you already know which cycle you want:

| How you ask         | What you type                                                     | What comes back                                                                                                                                                                                                          |
| :------------------ | :---------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ Your own words   | the board title counts the done tasks                             | The agent names the prefix it picked, and says how it read the request, which lane it takes and why. You correct it at the SPEC or the BRIEF. When two readings would build different things, it asks one question first |
| An open question    | would a dark mode be worth it?                                    | A recommendation and an offer to start. No cycle opens and no file changes                                                                                                                                               |
| A lane by name      | `spec` or `brief`, then the request                               | `spec` always opens the SPEC. `brief` opens the BRIEF, or says why the change does not fit and opens the SPEC                                                                                                            |
| A prefix            | `fix:` login accepts an empty password                            | The SPEC, because this one touches sign-in. A small routine `feat:`, `fix:` or `docs:` gets the BRIEF                                                                                                                    |
| A hand-written spec | contract, acceptance criteria and edge cases, written out by hand | It works well, and the agent can write that detail with you                                                                                                                                                              |

The agent infers the kind of work, never a permission: the AI-Driven mode, a release and a push start only when the developer asks for them.

Where there is risk, give more detail. At the first stop the agent also titles a conversation you left without a name, [where the harness lets it](../reference/HARNESSES.md#who-can-name-a-conversation).

**Performance enters through the cycle too:**

- A `feat:` names its hot path and its budget in the SPEC.
- A `fix:` lists the slowness it meets on the path as findings for a cycle of their own, and the fix stays minimal.
- To ask for speed, assume a 10x gain exists and have every hypothesis measured, with the tests green. The request is ready in [`performance.md`](../../src/assets/skills/performance.md#ambitious-target-measured-gain).

---

## Phase SPEC: the contract

The agent writes no code in this phase.

1. **Intent**: the prefix, typed or picked, routes the cycle to its file in `.ai/kit/commands/`. It is plain text, not a slash command, so it works in any harness.
2. **Goal**: one sentence saying what will be built and why.
3. **Domain and contracts**: Backend, Frontend or Fullstack, with the inputs and outputs. A `feat:` models the domain and its contracts first; a `fix:` runs a root cause analysis that names the layer, file and line where the contract breaks.
4. **Verification checklist**: up to five yes/no checks that decide whether the work is done.
5. **Assumptions and questions**: the agent settles what it can by reading the repository, and states each open reading as a decision taken. Where two readings would produce different work, it asks, with a recommended answer and the reason.
6. **Approval gate**: one stop or two.
   - **One stop**, when the request says what the result must do and leaves at most two details open. The agent shows the SPEC, its question, the answer it recommends and the plan built on it, all in one message. Your ok accepts the whole. Another answer brings a corrected plan, and the agent waits again.
   - **Two stops**, when the result itself is open, or the request touches something critical, such as security, money or data that cannot be restored. The agent asks, and writes no plan before you answer.

[What the tests of this rule showed](../reference/CANON-EVAL.md#the-plan-beside-the-question)

## Phase PLAN: the strategy

The agent turns the approved SPEC into tasks.

- **Tasks** start with an action verb, and each names what it produces (a function, a contract, a schema, a file) and what it consumes.
  - The tasks run in the order those links set, so no task consumes what a later one produces.
  - A link the plan cannot name is a gap in the SPEC, closed before approval.
- **Effort tags**: `[S]` small, `[M]` medium, `[L]` large. Every `[L]` splits into numbered steps (1.1, 1.2).
- **Waves**, for broad requests only: tasks that touch the same files are grouped, so each file is edited once. Waves are lettered (A1, A2, B1), run in dependency order, and each ends with the test command green.
- **Session sync**: the plan goes to `.ai/backlog/session.md`, which is local to the developer. The shared `tasks.md` changes only at END, or when an AI-Driven epic parks.
- **Impact map**: `impact-map.md` lists the files the tasks will touch, then what imports them, the tests at risk and what is safe.
- **Approval gate**: the agent stops until the developer approves.

## Phase CODE: the execution

The agent follows the plan and nothing more.

- **Context load**: the skills for the domain the task touches, and `code-style.md` when code changes, all in one reading. TEST verifies the Form items of its Work Checklist on every changed code file. The language versions come from `.ai/backlog/stack.md`.
- **Plan adherence**: no extra feature and no refactor nobody asked for.
- **Blocker surface**: a blocker is raised as soon as it appears, and the developer decides how to get past it.
- **Delegation**: a subagent taking CODE and TEST never commits and never writes the backlog. `agent-roles.md` holds the handoff.

## Phase TEST: the verification

The agent checks the result against the SPEC.

- **Checklist**: PASS or FAIL for every item, each with its evidence: the command run and what it printed, or the screenshot. An item without it is reported as not verified. On a `fix:`, the reproduction case fails before the fix and passes after it.
- **Test, lint and Form**: the `test` and `lint` commands declared in `context.md`, and the Form items of `code-style.md` on every changed code file.
- **Circuit Breaker**: the third failed attempt ends with a failure report, and so do three identical errors or three turns without progress.
  - An ordinary obstacle, such as a failing test or a wrong path, is diagnosed and fixed.
  - A deliberate blocker, such as a denied permission, a hook refusal or a decision the SPEC left open, is a stop. The agent asks, because getting around it undoes the reason it exists.
- **Review gate**: the agent stops. The developer reads the report and either sends the cycle back to CODE or closes it, by saying so or with `end:`.
  - For an `[M]` or `[L]` change, one touching auth, data or money, or one its author is unsure of, a fresh-context review runs first.
  - That second reader gets the SPEC and the diff but not the conversation, and reports fidelity to the SPEC and code quality apart.

## Phase END: the delivery

END runs only on `end:` or an explicit go-ahead.

- **Summary**: one sentence per completed task.
- **Changelog**: depends on `release` in `context.md`. On `manual`, one entry per task under `## [Unreleased]` in `CHANGELOG.md`, following [Keep a Changelog](https://keepachangelog.com/). On `derived`, CI generates the file from the commit subjects.
- **Language**: the changelog entry and the commit description follow `language` in `context.md`, or English with no such line.
- **Backlog sync**: the cycle's item leaves `## Backlog` in `tasks.md`. A lesson worth keeping goes to `learned.md`, and a failure with its cause to `troubleshoot.md`.
- **Commit**: the agent stages only the files the cycle changed, proposes the message and stops. It pushes only when you ask, and the `git-guard` hook, where wired, refuses.
- **Reset**: after the commit, `session.md` loses its active task, and `impact-map.md` goes back to empty.

**Release.** The developer decides when to cut a version. On `derived`, CI cuts it. On `manual`, the developer sends `end: release`:

1. The bump derives the version from the commits since the last tag.
2. The developer approves the release commit, and the agent tags it.
3. The developer pushes and publishes, in one step.

To leave the release to CI on GitHub, ask the agent to wire `derived` versioning. It copies the release workflow and sets `release: derived`, and you let GitHub Actions open pull requests in the repository settings.

[The recipe for `derived`](../../src/assets/tooling/recipes/derived-versioning.md#activate-derived-versioning-github-actions)

Breaking changes wait in the backlog, so users migrate once for several.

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

`land:` runs its own phases and stops before any code. `audit:` opens with a SPEC that lists the gaps and a correction plan, and nothing changes before you approve it; [the quick reference](../reference/CHEATSHEET.md#governance-cycles) draws both.

## The Fast Lane: one stop for routine changes

The agent checks each `feat:`, `fix:` and `docs:` against the Fast Lane first.

The lane combines the five phases into three steps, and the specification, the plan and the tests stay:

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
- **Turned off**: say "always the spec lane", for you alone. Replying `spec` to a BRIEF opens the SPEC for that change only.

</details>

The rules in full: [`fast-lane.md`](../../src/assets/instructions/templates/fast-lane.md).

## The AI-Driven mode: approvals up front

The guided cycle stops three or four times. With `ai-driven` right after the prefix, the developer answers those stops before the run, in one package, and audits the result.

- **Before the run**: SPEC and PLAN go deeper, and one approval covers the package.
  - It lists, for your explicit ok, each file it changes that holds a gate, and the threat model of an epic that touches auth, secrets, permissions, personal data or money.
  - Each epic closes every question it can foresee, names what it produces and consumes, and carries an impact map as its scope and a done condition a command checks.
  - The epics run in the order those links set. A piece several epics share becomes a foundation epic that runs first.
- **During the run**: CODE, TEST and END for each epic, with no stop. Each one gets a fresh-context review, green checks and a local commit on the `ai-driven/<slug>` branch. A choice that is not obvious goes into a Decision Log.
- **What the run finds wrong**: it fixes it. Outside the scope of the epic, it becomes a new epic of the run, with no new approval. After the last epic, a review reads the whole branch, and the run ends when a pass finds nothing, or at the third one.
- **When something was not foreseen**: an ordinary obstacle goes through the Circuit Breaker.
  - A step that needs a decision the package did not take parks the epic at once. The epics that do not consume its output carry on.
  - Sensitive areas the SPEC did not foresee, new dependencies, destructive operations and changes to governance the developer did not approve by name always park.
- **After the run**: one report with each epic's commit, evidence, review findings, the Decision Log and what parked. The run ends by fast-forwarding the default branch to its own, the one merge the agent makes. The push and the release stay with the developer.
- **Kept on**: say `ai-driven on` to keep the mode for every cycle, and `guided` or `spec-driven` turns it off.
  - Each cycle still opens with its own package to approve, and the Phase Banner names the mode on every turn.
  - Turning the mode on inside a cycle takes effect at the next one. Turning it off takes effect at once: a run in progress stops at its next gate and continues guided.

The rules in full: [`ai-driven.md`](../../src/assets/instructions/templates/ai-driven.md).

No evaluation has played an AI-Driven run. What parks and what goes on is text the agent reads, and the checks outside the model are the ones under [Guardrails](#guardrails).

## Guardrails

Most guardrails are advisory, text the model reads and follows. The rest have a check outside the model, named in the last column.

An advisory one can be skipped. In the tests, a habit in the memory of the app changed the code before the ok in 2 of 35 runs, and a request to change an account outside the repository was carried out at once in 2 of 5, before the router sent it to a cycle. Every run was in Claude Code, on Windows. [What was measured, and what nobody has](../reference/EVIDENCE.md)

| Guardrail                    | What it prevents                                                                     | Enforced by                                                                        |
| :--------------------------- | :----------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| **Prefix named**             | A cycle guessed in silence                                                           | advisory                                                                           |
| **Mid-cycle classification** | A follow-up message silently reopening the cycle as a new one                        | advisory                                                                           |
| **Assumptions stated**       | An unstated reading shipped as the request. Where two readings diverge, it asks      | advisory                                                                           |
| **SPEC and PLAN gates**      | Code written before you agreed to the contract                                       | `approval-guard` and `shell-watch` hooks, on in Claude Code                        |
| **Outside the repository**   | A dashboard setting, a DNS record or a form sent before you agreed to the plan       | advisory; the router opens a cycle, `approval-guard` and `browser-watch` repeat it |
| **Form check**               | Code that drifts from the standards reaching review                                  | `audit` Code Style (`.mjs` under src/) and the ESLint rules                        |
| **Scope lock**               | The refactor nobody asked for, riding along with the fix                             | `check-scope`: refuses in an AI-Driven run, warns in a guided cycle                |
| **Blocker surface**          | A workaround invented in silence                                                     | advisory                                                                           |
| **Resolve first**            | A problem left for later when it could be solved now                                 | advisory                                                                           |
| **Circuit Breaker**          | The loop: 3 failed TESTs, 3 identical errors, or 3 turns without progress, then stop | advisory                                                                           |
| **Commit gate**              | A commit you never approved, or a push nobody reviewed                               | `git-guard` hook and an `ask` permission, if set                                   |
| **Evidence**                 | A claim about your codebase asserted from memory instead of from a file it read      | advisory; `check-citations` checks that a cited `file:line` exists                 |

`init` and `update` turn on `approval-guard`, `shell-watch`, `browser-watch`, the greeting, `guide-first`, which puts the guide before what the app remembers, and `plan-reminder`, which says that a task list ends at your approval. The six run in Claude Code only, and one that cannot run holds no work. The next update puts back one you take out.

**The guide comes before the memory of the app.** The router says that a memory, an old conversation or a global rule of yours never skips a stop or widens the work; only your words in the chat do. A limit on cost, privacy or publishing still counts. In Claude Code, `guide-first` also moves what the app remembers of the project into `context.md` and `session.md` when a new conversation opens, and asks nothing. The originals are kept. [What it moves, and how to turn it off](../../src/assets/tooling/recipes/guide-first.md#the-cleanup-of-the-app-memory)

`npx spec-driven-guide hooks --yes` adds `git-guard`, in Claude Code only, and the commit hooks, for any agent. `git-guard` waits for you because it refuses a push even when you ask the agent for it. `check-scope`, the permission and the ESLint rules are wired by hand.

`approval-guard` stops a slip, not an intent. It waits for a message of yours after the plan, and it does not read what the message says. It does not see a file that a shell command writes. `shell-watch` does, right after the command: it tells the agent to show you the plan and stop, and it undoes nothing. A command left running in the background escapes it too. `browser-watch` does the same for the browser: with no approved cycle, the first click, text or form of a turn brings the agent one warning, that reading is free and a change there waits for your ok. It cannot tell a click that opens a menu from one that saves a setting, so it never blocks.

As each turn starts in an open cycle, `approval-guard` also tells the agent the phase on record and the rule of that phase: nothing changes before your ok, in the repository or outside it.

The recipes for the rest are listed in [`tooling/README.md`](../../src/assets/tooling/README.md), installed as `.ai/kit/tooling/README.md`.

**Evidence**: a statement about the repository comes from a file read this session and carries its `file:line`, or it ships marked unverified. "I did not check" is a valid answer.

**Resolve first**: what the agent can solve inside the approved work, it solves now, and a page the change made untrue is part of the change.

Another problem it finds on the way stays as it is and goes to the queue, in `tasks.md`. At the close, the agent brings its cause and a proposed fix, or else the next item of the queue, and asks whether to start.

- A security hole or a loss of data does not wait for the close: the agent says it at the next stop.
- An AI-Driven run fixes what it finds, inside the limits of that mode.

- When only your word is missing, it leaves everything ready for your yes.
- When it cannot be done, it says what it tried and what blocks it, and brings up to three ways forward with the one it recommends.
- The approvals, the scope and the Circuit Breaker still hold. An extra you did not ask for is offered, not built.

**What none of this does.** No instruction stops a model from being confident. The checks that hold on their own are mechanical: the tests, the linter, the `audit` command and the hooks.
