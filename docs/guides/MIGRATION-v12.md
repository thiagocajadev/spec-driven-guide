# Migrating to v12: the kit is committed

v12 puts `.ai/kit/` in your repository. Until v11 the managed block of `.gitignore` kept the kit out of git and every clone ran `restore` to rebuild it. From v12 the kit is committed with the project, a clone carries it, and the `audit` compares it with the release your manifest pins.

## What changes

| Before                                                                   | Now                                                                                        |
| :----------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- |
| The managed block of `.gitignore` ignored `.ai/kit/`                     | It does not. The kit is committed with the project                                         |
| A fresh clone ran `npx spec-driven-guide restore` before any task        | A clone has the kit and its hooks. `restore` repairs a kit the `audit` flagged             |
| A clone without the kit ran with its hooks missing, and they failed open | The hooks are on disk from the first checkout                                              |
| The kit held the flavor chosen at init, in `instructions/flavor/`        | It holds every flavor, in `instructions/flavors/<name>/`. The router names the one chosen  |
| The kit carried the package's test files and their fixtures              | It carries none. They stay in the spec-driven-guide repository                             |
| Kit Sync compared the kit with the manifest                              | With the CLI at the pinned version, it compares the kit and the manifest with that release |
| A release waited for you to update                                       | `update --auto` applies a small one, unless a change waits in the files an install writes  |

## Why

A kit outside git has two costs:

- A clone runs with no kit until someone remembers `restore`, and the `git-guard` hook, run from `.ai/kit/`, fails open in that window.
- A release changes text the agent obeys without that change showing in any pull request.

Committed, the kit is on disk from the first checkout, and an update is a diff a reviewer reads.

A committed kit can also be changed by a pull request, text and hooks alike. The release comparison below is what keeps that change from passing the audit.

## Steps

1. Check your own tools first. Before you apply, add `.ai/kit/` to the ignore file of each formatter or linter that skips what `.gitignore` ignores (`.prettierignore`, the `ignores` of an ESLint flat config).

   Such a tool, Prettier among them, starts reading `.ai/kit/` once the kit leaves the ignored list, and would rewrite or fail on files `audit` expects byte for byte.

2. Run `npx spec-driven-guide@12 update`, read the plan, then `npx spec-driven-guide@<version> update --yes` with the version the plan printed.

   The managed block of `.gitignore` drops its `.ai/kit/` line, and the kit is rebuilt in the v12 layout. The plan names `instructions/flavor/principles.md` among the files it removes: the flavor moved to `instructions/flavors/<name>/`.

3. Commit the update on its own, in one commit:

```
git add .ai/kit .gitignore .ai/.sdg-manifest.json AGENTS.md
git commit -m "chore: update spec-driven-guide to v12"
```

A project with the `AGENTS.sdg.md` sidecar adds that file instead of `AGENTS.md`. Run `git status` and add what else the update wrote:

- The `eol` line of `.ai/backlog/context.md`.
- `.gitattributes`, unless it already declared the line endings, and `.editorconfig` with it, where the project had none.
- `scripts/bump.mjs`, `package.json` and `.husky/pre-push`, where the bump is installed.

4. Tell the rest of the team. After pulling the update commit, each developer runs `git clean -fd .ai/kit`, or `restore` at the pinned version.

   A clone that held a v11 kit keeps files the v12 tree does not carry, and they are no longer ignored, so `git status` lists them and the audit fails Kit Sync. The agent's `git-guard` refuses `git clean -f`, so it is the developer's command.

   A branch cut before the update commit loses the kit on checkout: rebase it onto the update commit, or merge that commit in, before it is pushed.

5. Drop `restore` from any CI job or onboarding note that ran it after a clone.
6. Run the audit in CI with the pin read from the base branch, so every pull request gets the full comparison and cannot choose its own auditor: the recipe "Audit the committed kit in CI", in `.ai/kit/tooling/README.md`, or in `.ai/kit/tooling/recipes/kit-audit-ci.md` where the kit has that folder.

   On GitHub, `cp .ai/kit/tooling/github-actions/kit-audit.yml .github/workflows/kit-audit.yml` installs it.

7. Optional, on GitHub: name an owner for `.ai/kit/` and `.ai/.sdg-manifest.json` in `.github/CODEOWNERS`. The recipe "Activate git-guard hook" has a starting point, in the same README, or in `.ai/kit/tooling/recipes/git-guard.md` where the kit has that folder.

## Keeping the kit out of git

A `.ai/kit/` line you write in `.gitignore`, above the managed block, survives every install: `init` reclaims only lines it wrote itself.

The project then works as it did on v11, with the same costs. Every clone runs `npx spec-driven-guide@<pinned version> restore` before any task, the commit hooks skip the kit's checks until it does, and a release reaches the agent with no diff to review.

If your `git-guard` entry has `onFailure`, a missing kit makes Claude Code refuse every shell command of the agent, so run `restore` in your own terminal.

The router's first line covers the rest: a missing kit, or one `audit` flags, is repaired with the `restore` command `audit` prints.

## What the audit checks, and what it does not

The CLI at the version the manifest pins carries that release, so its `audit` checks three things and names each file that breaks one:

- every file in `.ai/kit/` matches the release;
- every hash in `.ai/.sdg-manifest.json` matches the release;
- the kit holds no file the release does not carry, a test file included.

A pull request that edits a kit file and rewrites its hash in the manifest fails the first check. `restore` at the pinned version repairs it; review every file it put back with `git status` and `git diff`.

A CLI at another version compares the kit with the manifest only, and the summary counts the release comparison as skipped, with the command that runs it: `npx spec-driven-guide@<pin> audit`.

A project whose global CLI is newer than its pin keeps a green audit that says what it did not check. CI closes that gap by running the pinned version, and `--require kit,router` makes a skipped Kit Sync or Router Sync a failure.

A kit with no manifest, or one whose manifest does not parse, fails the audit instead of skipping.

What is left:

- A pull request that moves the pin forward to another real release from v12 on passes when its kit matches that release, since `kit-audit.yml` then audits with the release the pull request names and announces the move.
  - That move shows in the manifest's diff, where a `CODEOWNERS` entry puts it in front of an owner.
  - A move back, or to a release before v12, fails.
- A kit file is compared by its text, so a change of line endings alone passes. A Windows checkout with `core.autocrlf` makes that change on every file of a project whose `.gitattributes` declares no ending, and it leaves what the file says untouched.
- A compromised release on npm is a release like any other to this check. The cooldown of `update --auto` (`COOLDOWN_DAYS` in `.ai/kit/tooling/scripts/auto-update-policy.mjs`) and the kit's diff in the update's pull request are what stand in front of it.
- The developer's machine, the git host and the agent's harness are outside what the audit can see.
