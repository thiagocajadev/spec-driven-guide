# Scripts the cycle runs

## `scripts/recall-backlog.mjs`

Prints the `learned.md`, `troubleshoot.md` and `tasks.md` entries that name the
files a request touches, so Phase SPEC reads those instead of the whole files.
Of the queue it also prints the titles of the other items, five at most, since
a request may already wait there under another name.

```
node .ai/kit/tooling/scripts/recall-backlog.mjs <path> [<path>...]
```

- An entry matches on the same path, a directory that holds it, a file inside
  a directory given as the path, or its bare file name. An absolute path is
  read relative to the project.
- No match prints nothing but the line on the queue, and exits 0. No usable path prints the usage and
  exits 1.
- The output stays under 2 KB: whole entries first, then the first line of
  each entry that did not fit, then the count of any left out.
- Run by `workflow.md`, Phase SPEC, step 5.

## `scripts/check-citations.mjs`

Checks that every `file:line` a text cites exists. The shipped
`husky/commit-msg` runs it on the commit message, and the audit's
"Citations" check runs it on `.ai/backlog/`, in every project:

```
node .ai/kit/tooling/scripts/check-citations.mjs --message "$1"
node .ai/kit/tooling/scripts/check-citations.mjs
```

- A citation is a backticked span shaped `path:line` or `path:line-line`
  whose extension a file of the project uses, so a time, `localhost:3000` or
  a name without backticks never fires.
- The path resolves from the project root, or as the one tracked file whose
  path ends with it (`sdg-end.md:18` resolves), then as the one file of the
  installed kit, only when no project file matches (a project file wins, and
  the kit is never a second candidate for the same name). A file that does not resolve, a
  name two files end with, and a line past the end are refused, each named by
  where the citation sits.
- The backlog read is every `.ai/backlog/*.md` but `session.md` and
  `impact-map.md`; a commit message is read without git's comment lines.
- It proves the citation resolves, not that the line says what the claim
  says. A refused message names the fix: correct the path or the line, or
  drop the backticks when the span is not a citation.

## `scripts/session-mode.mjs`

Tells a check whether an AI-Driven run is in progress: `.ai/backlog/session.md`,
found from the start directory upward, holds a line starting with `ai-driven`
under `## Mode` and an `[IN_PROGRESS]` task under `## Active`. Both are needed,
because a mode turned on until turned off stays in `## Mode` after the run, and
the commits after the final report are the developer's. A missing or unreadable
file reads as no run. The worktree of a run, on its `ai-driven/` branch, reads the
session of the main checkout, unless it has a task in progress of its own. The impact
map is always the one beside the session that was read. `git-guard`, `check-scope` and the approval hooks import it. `hasModeLine`
reads any other standing answer under `## Mode`, and
`context-guard-suggestion` looks for a refusal there.

`isCycleApproved` tells `approval-guard` whether the developer approved the
cycle that is open: an `[IN_PROGRESS]` task under `## Active` whose phase is
past the planning ones. A task that names no phase counts as approved, and a
missing `session.md` as not. `readCycleState` also tells a plan that waits for
the developer from no plan at all, and from a cycle with only its SPEC on
record, which has none yet. `readActivePhase` gives the phase of the task in
progress, which the turn reminder of `approval-guard` names.

## `scripts/set-flavor.mjs`

Switches the project's architectural flavor without a reinstall:

```bash
node .ai/kit/tooling/scripts/set-flavor.mjs vertical-slice
```

The kit carries every flavor under `instructions/flavors/<name>/`, so the
switch rewrites two records only: `selections.flavor` in
`.ai/.sdg-manifest.json` and the flavor line of `AGENTS.md` (or the
`AGENTS.sdg.md` sidecar). The audit rebuilds the router from the manifest's
selections, so the two change together. It exits 1 and writes nothing on an
unknown flavor (it lists the valid ones), a missing manifest, or a router
with no flavor line; it exits 0 and writes nothing when the project is
already on that flavor. `land:`, Phase ARCHITECTURE, runs it when the
developer picks a flavor other than the installed one.

## `scripts/text-file.mjs`

The one door a project's text files go through. A project with no
`.gitattributes`, checked out on Windows with `core.autocrlf`, hands every
file over in CRLF, sometimes with a byte order mark. `TextFile.read` returns
LF without the mark, so a regex behaves the same on every checkout, and
`TextFile.write` with `TextFile.readFormat` puts a rewritten file back in its
own line endings. The other scripts, the hooks and the CLI import it.
`bump.mjs` is the exception: `init` copies it alone into `scripts/`, so it
carries a copy of the rule, held to this module by `bump.test.mjs`.
