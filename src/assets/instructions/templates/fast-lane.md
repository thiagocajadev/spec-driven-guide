# Fast Lane: a routine change in one stop

Most requests in a small project are routine. They take one approval and this file, in place of `workflow.md`, the command file and the END skills. Three steps: **BRIEF** (SPEC and PLAN), **MAKE** (CODE and TEST) and **END** (END and DELIVERY, the commit). The banner names the step: `SDG · <intent>: · Fast lane · MAKE`.

<ruleset name="FastLane">

## What enters

<rule name="FastLaneEntry">

A `feat:`, `fix:` or `docs:` request enters when all four hold. In doubt, it takes the full cycle.

- **Routine**: a button, theme, color, copy, spacing, icon, a simple form field, a setting, a small bug whose cause the code shows.
- **Small**: up to 8 files and about 200 changed lines, tests and changelog aside.
- **Nothing critical**: no security (auth, secrets, permissions, input validation), performance (a hot path, a query, a loop over user data), stored or personal data, money, new or upgraded dependency, or public contract (API, schema, exported function).
- **One reading**: two readings that would build different things need a question, so they need the full SPEC.

A file that defines a gate (a hook, CI, a lint config) enters only when the SPEC names it and says what it stops checking. `land:` and `audit:` never enter.

</rule>

## BRIEF: three lines, one stop

<rule name="FastLaneSpec">

`SDG · <intent>: · Fast lane · BRIEF`

1. **Change**: what changes and why, in one sentence.
2. **Files**: every path the change touches.
3. **Check**: how it is verified, and the commit subject.

Close with: _"Reply ok to apply and commit it locally, or `full` for the whole cycle."_ Then stop. That ok approves this change and this commit message, never a push.

</rule>

## MAKE: the change and its checks

<rule name="FastLaneRun">

1. **Scope**: write the paths under `## Changed` in `.ai/backlog/impact-map.md` and one `- [IN_PROGRESS] fast lane: <change>` line under `## Active` in `session.md`. `check-scope` reads both.
2. **Code**: read the neighboring code and follow its pattern, components and tokens. New logic loads `.ai/kit/skills/code-style.md`; a color or a component the project lacks loads `.ai/kit/skills/ui-ux.md`. Nothing else is loaded.
3. **Test**: a bug gets a test that fails before the fix, and new logic gets one too.
4. **Verify**: run the `lint` and `test` commands from `context.md`, and its `gate` where declared. A visual change is also looked at in the running app, at desktop and phone width, in light and dark where both exist: no lint sees a line that blends into its background. No reviewer runs.

</rule>

## END: close and deliver

<rule name="FastLaneEnd">

1. **Commit**: stage only the named files, the changelog and the backlog, as `<type>: <description>`. When `release` in `context.md` is `manual`, or absent, any type but `chore:` and `test:` adds one line under `## [Unreleased]` in `CHANGELOG.md`; on `derived`, none does. The version waits for a release the developer asks for. A body only when the subject cannot carry the why.
2. **Close**: clear `## Active` and the impact map. Report in three lines: what changed, each check with its result, and the commit.

</rule>

## Leaving the lane

<rule name="FastLaneExit">

Stop before committing when the change needs a file the SPEC did not name, outgrows the size, touches something critical, or fails its checks twice. Say why in one line, load `.ai/kit/instructions/templates/workflow.md` and the command file, and open the full SPEC. The ok does not carry over.

</rule>

## Full cycle by choice

<rule name="FastLaneOff">

A developer who wants the full cycle every time says so in chat ("always the full cycle"). Write `full cycle, until turned off, <date>, "<their words>"` under `## Mode` in `session.md`, and offer no lane until they ask for it back, which removes the line. The file is local, so the choice binds this developer only. A `full` reply to one SPEC covers that change alone.

</rule>

</ruleset>
