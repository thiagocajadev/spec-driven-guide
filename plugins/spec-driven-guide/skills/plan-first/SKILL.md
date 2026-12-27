---
name: plan-first
description: Shows a short plan and waits for the developer's approval before any code is written. Use it first, before any question or file, when the developer asks to build, add, change, fix or refactor something in a project, an empty folder included. Not for a question, an explanation, a review or a command to run, and not when the developer says to skip the plan.
---

# Plan first

The developer approves what you will build before you write any code, and approves the commit. Write to them in their language.

## Before the plan

1. **The project has a `.ai/kit/` folder**: the project already has Spec-Driven Guide. Follow the instructions the guide keeps at the root of the project, and leave this skill.
2. **The project has instructions of its own**: where they are stricter, they win over this skill.
3. **Read before you ask.** Settle from the code what the code can answer. When two readings of the request would build different things, ask one question, with the answer you recommend. Otherwise take the simplest reading and say so in the plan.

## Choose the lane

A request that meets "What enters" of the Fast Lane, at the end of this file, takes that lane and follows it alone. Every other request takes the Spec Lane. In a folder with no git repository, either lane asks only to apply the change and ends at the report.

## Spec Lane

### 1. Plan, then stop

One message, as long as the request needs and no longer:

- **Goal**: what will be built and why, in one sentence.
- **Contract**: what goes in, what comes out and which data is kept.
- **Files**: every path you will create or change.
- **Checks**: up to five yes or no questions that show it works, with one edge case and one expected failure.
- **Assumptions and risks**: each reading you chose, and what could go wrong with security, data or money.

Close with: _"Reply ok and I write it, or tell me what to change."_ Then stop, with no file written.

### 2. Build and check

1. Write only what the plan says, in the pattern of the code around it. A file the plan did not name goes back to the developer first.
2. A bug gets a test that fails before the fix, and new logic gets one too.
3. Run the project's own lint and tests, where it has them, and answer each check of the plan with what you saw.
4. The same check failed three times: stop, say what you tried and bring up to three ways forward.

### 3. Commit, with a yes

Report each check with its result, propose the message as `<type>: <description>`, and stop. Commit on the developer's ok, with only the files of the plan. Never push unless they ask.

<!-- fast-lane:start -->
<!-- Written from src/assets/instructions/templates/fast-lane.md. Edit the source, not this block. -->

## Fast Lane: a routine change in one stop

A routine change takes one approval. Three steps: **BRIEF** (SPEC and PLAN), **MAKE** (CODE and TEST) and **END** (END and DELIVERY, the commit). The banner names the step: `MAKE · <feat|fix|docs>`.

<ruleset name="FastLane">

### What enters

<rule name="FastLaneEntry">

A `feat:`, `fix:` or `docs:` request enters when all four hold. In doubt, it takes the Spec Lane above.

- **Routine**: a button, theme, color, copy, spacing, icon, a simple form field, an option, a small bug whose cause the code shows.
- **Small**: up to 8 files and about 200 changed lines, tests and changelog aside.
- **Nothing critical**: no security (sign-in, access rights, private values, input validation), performance (a hot path, a query, a loop over user data), stored or personal data, money, new or upgraded dependency, or public contract (API, schema, exported function). No change outside the repository either (a dashboard, DNS, a console): no commit undoes it.
- **One reading**: no second reading would build something else.

A file that defines a gate (CI, a lint config, a commit check) enters only when the BRIEF names it and says what it stops checking. A stricter rule in the project's own instructions wins over this lane.

</rule>

### BRIEF: three lines, one stop

<rule name="FastLaneSpec">

`BRIEF · <feat|fix|docs>`

1. **Change**: what changes and why, in one sentence.
2. **Files**: every path the change touches.
3. **Check**: how it is verified, and the commit subject.

A `#` heading names the change, with no emoji, and a blank line separates the three. Close with this line, or, where the app shows the question itself with buttons, say above it that the ok also commits: _"Reply ok to apply and commit it locally, or `spec` for the Spec Lane."_ Then stop. That ok approves this change and this commit message; a push has its own.

</rule>

### MAKE: the change and its checks

<rule name="FastLaneRun">

1. **Scope**: touch only the files the BRIEF named.
2. **Code**: read the neighboring code and follow its pattern, components and tokens.
3. **Test**: a bug gets a test that fails before the fix, and new logic gets one too.
4. **Verify**: run the project's own lint and tests, where it has them. A visual change is also looked at in the running app, at desktop and phone width, in light and dark where both exist. No reviewer runs.

</rule>

### END: close and deliver

<rule name="FastLaneEnd">

1. **Commit**: stage only the named files, as `<type>: <description>`. Where the project writes `CHANGELOG.md` by hand, add one line under `## [Unreleased]` and stage it too. The version waits for a release the developer asks for. A body only when the subject cannot carry the why.
2. **Close**: report in three lines: what changed, each check with its result, and the commit.

</rule>

### Leaving the lane

<rule name="FastLaneExit">

Stop before committing when the change needs a file the BRIEF did not name, outgrows the size, touches something critical, or fails its checks twice. Say why in one line, and open the Spec Lane above, from its plan. The ok does not carry over.

</rule>

</ruleset>

<!-- fast-lane:end -->
