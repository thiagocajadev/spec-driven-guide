# Phase: END (The Delivery)

> **Load now**: `.ai/kit/instructions/templates/workflow.md`, `.ai/kit/skills/versioning.md`. The canonical END checklist is the Single Source of Truth.

## Explicit `end:`, Additional Context

Three purposes:

1. **Cycle Closure**: Closes active `feat:`, `fix:`, `docs:`, `audit:` or `land:` cycle through standard END checklist.
2. **Mid-Conversation Recovery**: If agent lost cycle state, re-read `.ai/backlog/session.md` and reconstruct before running checklist.
3. **Release**: `end: release`, or any request to release, runs the section below and no cycle.

**A cycle ends in a commit, never in a version.** On `manual`, its changelog entry waits under `## [Unreleased]`. On `derived`, the commit type is what CI reads to pick the bump, so a mistyped prefix silently ships the wrong version. See `versioning.md`, `VersionControl`.

The cycle is incomplete until every END step is checked. New work waits until every step is done and this cycle's changes are committed, because a half-closed cycle leaves its changes in the tree for the next one to sweep up.

## Release

On `manual`, and only when the developer asks. On `derived`, CI releases: say so and stop.

1. Read what waits under `## [Unreleased]`. Nothing there: say so and stop.
2. Run the `bump` command from `context.md` with `auto` as its type (absent: `npm run bump auto`). It takes the strongest commit type since the last tag, whatever their number, so you judge nothing. Pass a level instead only when the developer names one.
3. Propose `<type>: release v<version> - <description>`, with the strongest type of the batch, staging only the version files and `CHANGELOG.md`. Stop until the developer approves that message, unless `release` is `free` in `.ai/backlog/guardrails.md`.
4. Commit, and tag it as `versioning.md`, `VersionControl`, says.
5. Push the branch with its tag, then publish, each when the developer's words name it ("push and publish") or `.ai/backlog/guardrails.md` marks it `free`. "Release it" names neither: ask once, naming both. Then run them: `versioning.md`, `VersionControl`, says how.

## Changelog voice

The entry opens with one bold sentence on what changes for the reader, then says what was wrong or missing before. It runs up to three lines, about 300 characters; past that, the detail goes in short sub-bullets or behind a link. On `derived`, the commit subject is that first sentence, without the bold. Present tense, active voice, concrete names and numbers, no praise and no em dash.

On `manual`, once the entry is in `CHANGELOG.md`, run this from the project root and fix what it prints. It reads what waits under `## [Unreleased]`, and no output means no hit.

```bash
node .ai/kit/tooling/scripts/writing-lint.mjs --unreleased
```

END that writes a README, a guide or a migration loads `writing-soul.md` and `checklist-soul.md` from `.ai/kit/skills/` first.

## Memory hygiene

When Backlog Sync writes to `learned.md`, the entry follows the rules in that file's header: one lesson, its date and cycle, and its origin (`developer`, `model` or `tool`). Each new entry in `learned.md` or `troubleshoot.md` names the files it concerns by path, which is how `recall-backlog.mjs` finds it at the next SPEC. The same pass deletes any entry this cycle made untrue, whether the code it describes changed, the vocabulary it names is gone, or the canon now states it. An entry becomes a rule only when the developer decides so, never on the agent's initiative: memory informs the next cycle and never authorizes it. The rule is written under `## Decisions` in `context.md`, and proposed upstream when every project needs it, since every install rewrites the kit.
