# Migration v9 → v10

> This page describes v10, and its command installs the latest release. Since v12 the kit is committed with the project, so skip the restore steps for clones and CI.
>
> Next, follow the guides of [v11](MIGRATION-v11.md), [v12](MIGRATION-v12.md), [v13](MIGRATION-v13.md), [v14](MIGRATION-v14.md) and [v15](MIGRATION-v15.md).

`.ai/` used to hold two things that belong to different owners. v10 separates them, and the
separation is what lets the copy the CLI writes leave version control.

## What changed

| Before (v9)                                                         | After (v10)                                                                                     |
| :------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------- |
| `.ai/skills/`, `.ai/instructions/`, `.ai/commands/`, `.ai/tooling/` | `.ai/kit/` + the same four directories inside it                                                |
| The whole tree committed: 80 files, ~9000 lines on install          | The kit gitignored: 11 files committed                                                          |
| `tasks.md` gitignored, all four sections                            | `tasks.md` committed (`## Backlog`, `## Done`), `session.md` gitignored (`## Now`, `## Active`) |
| An update pruned stale files by manifest inventory                  | Every install clears `.ai/kit/` whole and rebuilds it                                           |
| No way to rebuild a clone's governance                              | `npx spec-driven-guide restore`                                                                 |

## Run the migration

```bash
npx spec-driven-guide@latest init --quick
```

The install finds a pre-v10 tree, removes the files that release wrote and rebuilds them under
`.ai/kit/`. Two things to know:

- **The files no release wrote stay.** Anything you added by hand inside the old tree is named and
  kept where it is. `.ai/instructions/flavor/principles.md` may appear too, though v9 wrote it:
  delete it. Later installs clear `.ai/kit/` whole, and name any file there that is not part of the
  kit.
- **An `.ai/kit/` of your own** stops the install, which writes there from v10 on. Rename it first.
- **Git still holds the files that left.** Commit their removal with the rest of the install.

Your backlog is kept. `stack.md`, `learned.md` and `troubleshoot.md` do not change, and `tasks.md`
keeps `## Backlog` and `## Done` where they were. `context.md` may gain an `eol:` line and a
`## Partner` section.

## What you have to do by hand

**Split your `tasks.md`.** The install writes a fresh `session.md` only when none exists, so an
existing `tasks.md` keeps its `## Now` and `## Active`. Move those two sections into
`.ai/backlog/session.md` and leave `## Backlog` and `## Done` behind.

**Repoint anything that invoked the tooling by path.** If your `package.json` runs
`node .ai/tooling/scripts/<script>.mjs`, the path is now
`node .ai/kit/tooling/scripts/<script>.mjs`.

The same applies to husky hooks you wired and to
any CI step that reads a skill file. The CLI cannot rewrite your scripts, so it names the change
instead.

**Add the restore step to CI**, if a job reads `.ai/kit/`. A fresh clone does not carry it.

## Restoring a clone

`.ai/kit/` is a pure function of the version and the selections the manifest records, and the
manifest is committed. A clone rebuilds the exact tree its commit described:

```bash
npx spec-driven-guide restore
```

It reads `.ai/.sdg-manifest.json`, refuses if this CLI is not the release the manifest pins (and
names the one to use), rebuilds the tree, and verifies every file against the recorded hashes.

## Why the kit left git

An update used to produce a diff nobody read, and a diff nobody reads is a diff that gets approved
blind.

What the reviewer needs is not the rewritten kit files: it is the version and the hashes,
which is one file. The kit is regenerable from that file, so keeping it under version control bought
nothing the manifest does not already prove.

The consequence is worth stating plainly: **an edit inside `.ai/kit/` is lost on the next install.**
In v10 no diff warned you; since v12 the kit is committed, and `git diff` shows it.
Divergence from the canon is answered by pinning a version or moving the change upstream, never by
editing locally.

## Rolling back

Take the guide out first, with the hooks that call it, then install the previous release:

```bash
npx spec-driven-guide@latest clear --yes
npx spec-driven-guide@9.0.0 init --quick
```

If a git hook of yours calls `.ai/kit/` with no check that it exists, `clear` names it and removes nothing until you fix the line.

v9 writes the tree back under `.ai/`. Your backlog is untouched either way.
