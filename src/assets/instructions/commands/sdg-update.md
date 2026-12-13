# Update spec-driven-guide

Requested: $ARGUMENTS.

An update is the developer's own request, not a cycle: it opens no SPEC and writes no backlog entry. In an ai-driven run it is never an epic's step; it waits for a developer message, outside the run.

## 1. Plan, then stop

Run `npx spec-driven-guide@latest update`. It writes nothing and prints the plan: the installed and the new version, the CHANGELOG sections between them, the files in `.ai/kit/` outside the new canon that applying removes, and the migration guide of each major version it crosses. Show the plan as printed, then stop and wait for the developer.

## 2. Apply on the developer's word

On a go-ahead, run the command the plan run printed last, `npx spec-driven-guide@<version> update --yes`, which pins the version the developer read. It installs that release with the selections the manifest recorded, then runs the audit. Report the audit summary and every failing check.

**A major version applies only on a message that names it**, such as "update to v12". A plain "update" or "yes" stops after the plan, because a major changes what the rules ask of the project, and its migration guide lists the steps an install cannot take alone. Read that guide and list its manual steps before applying.

## What an update never touches

The same files `init` never touches: `.ai/backlog/`, the project's memory, apart from the Partner line of `context.md`; a hand-written `AGENTS.md`, which gets the `AGENTS.sdg.md` sidecar instead; and every file outside `.ai/` but those `init` writes: the router, the managed block of `.gitignore`, `scripts/bump.mjs`, the `bump` script in `package.json` and the `npm test` line of `.husky/pre-push` unless the manifest opted out, and the removal of the `CLAUDE.md` pointer earlier releases left. A file the developer wrote by hand inside `.ai/kit/` is named in the plan, because the kit is rebuilt whole: move it to `.ai/backlog/` before applying.

## When it refuses

- No manifest: the project has no install yet. Run `npx spec-driven-guide init`.
- The CLI is older than the installed release: an update never moves back. `npx spec-driven-guide@<installed> restore` rebuilds the installed one.
