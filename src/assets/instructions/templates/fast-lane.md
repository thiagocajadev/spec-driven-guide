# Fast Lane: a routine change in one stop

A routine change takes one approval and this file, in place of `workflow.md`, the command file and the END skills. Three steps: **BRIEF** (SPEC and PLAN), **MAKE** (CODE and TEST) and **END** (END and DELIVERY, the commit). The banner names the step: `MAKE · <feat|fix|docs>`.

<ruleset name="FastLane">

## What enters

<rule name="FastLaneEntry">

A `feat:`, `fix:` or `docs:` request enters when all four hold. In doubt, it takes the Spec Lane, `workflow.md`.

- **Routine**: a button, theme, color, copy, spacing, icon, a simple form field, a setting, a small bug whose cause the code shows.
- **Small**: up to 8 files and about 200 changed lines, tests and changelog aside.
- **Nothing critical**: no security (auth, secrets, permissions, input validation), performance (a hot path, a query, a loop over user data), stored or personal data, money, new or upgraded dependency, or public contract (API, schema, exported function). No change outside the repository either (a dashboard, DNS, a console): no commit undoes it.
- **One reading**: no second reading would build something else.

A file that defines a gate (a hook, CI, a lint config) enters only when the BRIEF names it and says what it stops checking. `land:` and `audit:` never enter. A stricter rule in `AGENTS.md` or `context.md` wins over this lane.

</rule>

## BRIEF: three lines, one stop

<rule name="FastLaneSpec">

`BRIEF · <feat|fix|docs>`

Before you show it, record it: one `- [IN_PROGRESS] fast lane: <change>. phase: BRIEF` line under `## Active` in `.ai/backlog/session.md`. Look at the `edit` row of `.ai/backlog/guardrails.md`: on `free`, show the BRIEF and go on, with no ok to wait for.

1. **Change**: what changes and why, in one sentence.
2. **Files**: every path the change touches, each in full and decided, the test and changelog included.
3. **Check**: how it is verified, and the commit subject.

A `#` heading names the change, with no emoji, and a blank line separates the three. Close with this line, or, where the app shows the question itself with buttons, say above it that the ok also commits: _"Reply ok to apply and commit it locally, or `spec` for the Spec Lane."_ Then stop. That ok approves this change and this commit message; a push has its own.

</rule>

## MAKE: the change and its checks

<rule name="FastLaneRun">

1. **Scope**: before any code or test changes, in a step of its own, write the paths under `## Changed` in `.ai/backlog/impact-map.md` and move the line in `session.md` to `phase: MAKE`.
2. **Code**: read the neighboring code and follow its pattern, components and tokens. From `.ai/kit/skills/`, load only what applies: `code-style.md` for new logic, `ui-ux.md` for a color or a component the project lacks, `writing-soul.md` and `checklist-soul.md` for public text longer than a label.
3. **Test**: a bug gets a test that fails before the fix, and new logic gets one too.
4. **Verify**: run the `lint` and `test` commands from `context.md`, and its `gate` where declared. A visual change is also looked at in the running app, at desktop and phone width, in light and dark where both exist. No reviewer runs.

</rule>

## END: close and deliver

<rule name="FastLaneEnd">

1. **Commit**: look once more at the files you opened. A problem outside this change stays unfixed and goes to `## Backlog` in `.ai/backlog/tasks.md`, with its `file:line`, its cause and the fix. A security hole or a loss of data is said at the next stop, the BRIEF included. Stage only the named files, the changelog and the backlog, as `<type>: <description>`. When `release` in `context.md` is `manual`, or absent, any type but `chore:` and `test:` adds one line under `## [Unreleased]` in `CHANGELOG.md`; on `derived`, none does. The version waits for a release the developer asks for. A body only when the subject cannot carry the why.
2. **Close**: clear `## Active` and the impact map. Report in three lines: what changed, each check with its result, and the commit. End with one next step and a question to start it: that problem, with its `file:line`, its cause and what the fix changes, or else the first item of `## Backlog` that waits on nobody, and why. Nothing left: say so.

</rule>

## Leaving the lane

<rule name="FastLaneExit">

Stop before committing when the change needs a file the BRIEF did not name, outgrows the size, touches something critical, or fails its checks twice. Say why in one line, load `.ai/kit/instructions/templates/workflow.md` and the command file, and open its SPEC. The ok does not carry over.

</rule>

## Spec Lane by choice

<rule name="FastLaneOff">

Asked for every time ("always the spec lane"), write `spec lane, until turned off, <date>, "<their words>"` under `## Mode` in `session.md`, and offer no lane until they ask for it back, which removes it. AI-Driven stays as it is. A `spec` reply covers that change alone.

</rule>

</ruleset>
