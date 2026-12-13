# Migrating to v12: the kit is committed

v12 puts `.ai/kit/` in your repository. Until v11 the managed block of `.gitignore` kept the kit out of git and every clone ran `restore` to rebuild it. From v12 the kit is committed with the project, a clone carries it, and the `audit` compares it with the release your manifest pins.

## What changes

| Before                                                                   | Now                                                                                        |
| :----------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- |
| The managed block of `.gitignore` ignored `.ai/kit/`                     | It does not. The kit is committed with the project                                         |
| A fresh clone ran `npx spec-driven-guide restore` before any task        | A clone has the kit and its hooks. `restore` repairs a kit the `audit` flagged             |
| A clone without the kit ran with its hooks missing, and they failed open | The hooks are on disk from the first checkout                                              |
| The kit held the flavor chosen at init, in `instructions/flavor/`        | It holds every flavor, in `instructions/flavors/<name>/`. The router names the one chosen  |
| The kit carried the package's 26 test files and their fixtures           | It carries none. They stay in the spec-driven-guide package                                |
| Kit Sync compared the kit with the manifest                              | With the CLI at the pinned version, it compares the kit and the manifest with that release |
| `update --auto` ignored a change waiting in `.ai/kit/`                   | It waits, as it does for the other files an install writes                                 |

## Why

A kit outside git has two costs. A clone runs with no kit until someone remembers `restore`, and the `git-guard` hook, run from `.ai/kit/`, fails open in that window. And a release changes text the agent obeys without that change showing in any pull request. Committed, the kit is on disk from the first checkout, and an update is a diff a reviewer reads.

A committed kit can also be changed by a pull request, text and hooks alike. The release comparison below is what keeps that change from passing the audit.

## Steps

1. Check your own tools first. A formatter or linter that skips what `.gitignore` ignores, Prettier among them, starts reading `.ai/kit/` once the kit leaves the ignored list, and would rewrite or fail on files `audit` expects byte for byte. Add `.ai/kit/` to that tool's own ignore file (`.prettierignore`, the `ignores` of an ESLint flat config) before you apply.
2. Run `npx spec-driven-guide@12 update`, read the plan, then `npx spec-driven-guide@<version> update --yes` with the version the plan printed. The managed block of `.gitignore` drops its `.ai/kit/` line, and the kit is rebuilt in the v12 layout. The plan names `instructions/flavor/principles.md` among the files it removes: the flavor moved to `instructions/flavors/<name>/`.
3. Commit the update on its own, in one commit:

```
git add .ai/kit .gitignore .ai/.sdg-manifest.json AGENTS.md
git commit -m "chore: update spec-driven-guide to v12"
```

A project with the `AGENTS.sdg.md` sidecar adds that file instead of `AGENTS.md`.

4. Drop `restore` from any CI job or onboarding note that ran it after a clone.
5. Run the audit in CI with the pinned version, so every pull request gets the full comparison: the recipe "Audit the committed kit in CI" in `.ai/kit/tooling/README.md`.
6. Optional, on GitHub: name an owner for `.ai/kit/` and `.ai/.sdg-manifest.json` in `.github/CODEOWNERS`. The recipe in the same README, under the git-guard section, has a starting point.

## Keeping the kit out of git

A `.ai/kit/` line you write in `.gitignore`, above the managed block, survives every install: `init` reclaims only lines it wrote itself. The project then works as it did on v11, with the same costs. Every clone runs `npx spec-driven-guide@<pinned version> restore` before any task, the hooks fail open until it does, and a release reaches the agent with no diff to review.

## What the audit checks, and what it does not

The CLI at the version the manifest pins carries that release, so its `audit` checks three things and names each file that breaks one:

- every file in `.ai/kit/` matches the release;
- every hash in `.ai/.sdg-manifest.json` matches the release;
- the kit holds no file the release does not carry, a test file included.

A pull request that edits a kit file and rewrites its hash in the manifest fails the first check. `restore` at the pinned version repairs it; review the result with `git diff -- .ai/kit`.

A CLI at another version compares the kit with the manifest only, and the summary counts the release comparison as skipped, with the command that runs it: `npx spec-driven-guide@<pin> audit`. A project whose global CLI is newer than its pin keeps a green audit that says what it did not check. CI closes that gap by running the pinned version.

What is left:

- A pull request that moves the pin to another real release passes, since its kit matches that release. The change shows in the manifest's diff, where a `CODEOWNERS` entry puts it in front of an owner.
- A kit file is compared by its text, so a change of line endings alone passes. A Windows checkout with `core.autocrlf` makes that change on every file, and it leaves what the file says untouched.
- A compromised release on npm is a release like any other to this check. The seven-day cooldown of `update --auto` and the kit's diff in the update's pull request are what stand in front of it.
- The developer's machine, the git host and the agent's harness are outside what the audit can see.
