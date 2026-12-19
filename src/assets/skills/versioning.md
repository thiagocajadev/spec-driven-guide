---
name: versioning
description: Commit shape, release modes and the bump table. Load in Phase END, and in any task that writes a commit message, wires a release pipeline or opens a pull request.
---

# Versioning: commit shape, release modes, and who decides the number

<ruleset name="Versioning">

> Canonical for commit shape. `code-style.md`, `ci-cd.md`, `review.md` and `workflow.md` Phase END cite this file. Do not restate the format anywhere else.

<rule name="VersionControl">

## Commit shape

**Subject**: `<type>[scope][!]: <description>`. Types are `feat`, `fix`, `docs`, `audit`, `land`, `chore`, `refactor`, `test` and `perf`. The `commit-msg` hook in `.ai/kit/tooling/husky/` rejects anything else.

**Description**: lowercase, no trailing period. It names what changed, never that something changed. `fix: husky hooks under sh -e` over `fix: bug fixes`.

**Body**: prose wrapped at 72 columns, governed by `writing-soul.md` like any perennial artifact. It carries why the change was made and what surfaced along the way. A bullet restatement of the diff belongs in the diff.

## The version is derived, never invented

**The version is derived from the commits and never written into them.** That is what lets a team release without one person owning the number:

| Signal                                                      | Bump  |
| :---------------------------------------------------------- | :---- |
| `!` after the type or scope, or a `BREAKING CHANGE:` footer | MAJOR |
| `feat:`                                                     | MINOR |
| `fix:`, `perf:`, `docs:`, `land:`, `audit:`, `refactor:`    | PATCH |
| `chore:`, `test:`                                           | none  |

MAJOR breaks a published contract, MINOR adds one, PATCH holds it. The table decides which; judgment decides nothing.

**A MAJOR waits for a batch.** Every MAJOR costs its users a migration, so a breaking change does not open a release alone. Where a compatible form exists, ship it as a MINOR beside the old one, marked deprecated, and leave only the removal to wait. What waits sits in `## Backlog` of `tasks.md`, marked `[breaking]`, and the developer says when the batch is worth one upgrade. A security fix with no compatible form ships at once. The table still decides the number; this decides when the work starts.

A type releases when its cycle writes a changelog entry, and `chore` and `test` are the two that do not. The release-please config hides exactly those two, `bump.mjs` applies the same levels in both its forms, and the package's `version-table.test.mjs` holds the three to this table.

## Release mode

Declared once as `release` in `context.md`. When the key is absent, read it as `manual`: that is what a project predating this rule was already doing, and defaulting the other way would silently stop its changelog. `land:` asks the question for new projects and recommends `derived` for teams.

### `derived` (recommended for teams)

A CI job computes the version from the table above. The subject never carries it, because the tag already does, and **`CHANGELOG.md` is generated rather than written**: the commit body is the changelog entry, so writing both produces two sources that drift.

`release-please` accumulates commits into a release pull request that a human merges when ready. `semantic-release` ships on every merge instead. Prefer the first, since it keeps the approval this ruleset treats as non-negotiable. The workflow ships inert in `.ai/kit/tooling/github-actions/`.

The pull happens once per release, at the merge, never once per commit. Between releases the local `package.json` holds the previous version, which is the accurate state: the new version does not exist until the release does.

### `manual` (the default)

**A commit records a change; a version is the decision to ship what gathered since the last one.** Cycles commit as `<type>: <description>` and their entries wait under `## [Unreleased]`. When the developer asks for a release (`end: release`), the maintainer's machine runs it and one commit carries the version: `<type>: release v<major.minor.patch> - <description>`. Fits a single-maintainer repository, where the human is the pipeline, and costs no CI. It does not survive contact with a team, since two people releasing means two people deciding the number.

`npm run bump <type>` does locally what CI does in the other mode: `scripts/bump.mjs`, which `init` installs from `.ai/kit/tooling/scripts/bump.mjs`, picks the version (`auto` derives it from the commits since the last tag), writes `package.json`, and promotes `[Unreleased]` in `CHANGELOG.md`. It refuses an empty `[Unreleased]` before writing anything.

It reads git and never writes to it. Staging, committing and tagging stay where the approval is.

**The approved release commit gets its tag.** Once the developer approves the release commit, the agent creates the annotated tag `v<version>` on it (`git tag -a v<version> -m "<subject>"`), locally; pushing the tag stays with the developer, beside the branch. `auto` counts the commits since the last tag, so an untagged release makes the next one count what it already shipped, and `bump.mjs` refuses `auto` when the last tag names another version than `package.json`.

**A release is whole: its tag and its publish, in one step.** The release closes with the commands the developer runs next, in order: push the branch with its tag (`git push --follow-tags`), then the project's publish command, such as `npm publish`, when it ships a package. Publishing needs the maintainer's credentials and often a second factor, so the agent names the command and never runs it. A version tagged and never published is a number nobody can install.

## Non-negotiables

**One cycle, one commit.** Adjustments found along the way ship as a separate `chore:` before it. The release commit holds the version files and the changelog, and nothing else.

**Sovereign gate**: never `git commit` without explicit approval of that specific message. Deriving the version never derives the approval. The one exception is `workflow.md`, Phase END: the local commits of an active ai-driven run, which its approved package signs off.

</rule>

</ruleset>
