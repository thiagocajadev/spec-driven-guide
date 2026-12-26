# The commit hooks

## `husky/pre-commit`

Runs `check-secrets.mjs`, then `check-dependencies.mjs`
([dependencies](dependencies.md)), each only where
the kit holds it, and refuses the commit when one of them does. It starts no LLM:
a review of the diff belongs to the fresh-context reviewer of `skills/review.md`,
before the commit.

## `husky/commit-msg`

Validates conventional-commit prefix:
`feat|fix|docs|audit|land|chore|refactor|test|perf`, also after `fixup!`,
`squash!` or `amend!`. The subject git writes for a merge that is no
fast-forward passes too, only while that merge is being made. Where the kit holds
`scripts/check-citations.mjs`, it refuses a message that cites a `file:line`
that does not exist; where it holds `scripts/check-scope.mjs`, it then runs it
with `--message`, which stamps an AI-Driven run's commits with the impact map
they were checked against.

Sources no shim. The `. "$(dirname -- "$0")/_/husky.sh"` line that husky 8 hooks
carried prints a deprecation banner on husky 9.1 and exits 2 on v10, which no
longer ships the file, so under `sh -e` it would block every commit.

An unreadable message file is reported by name and blocks the commit. Blocking
is the right answer there; saying so is the part `sh -e` would otherwise take
away, since a failing `head` ends the hook before any `echo` runs.

## `scripts/check-secrets.mjs`

Refuses a commit whose staged added lines hold a credential. The shipped
`husky/pre-commit` runs it first:

```
node .ai/kit/tooling/scripts/check-secrets.mjs
```

- It reads `git diff --cached -U0` and matches each added line against token
  shapes with a fixed prefix: a private key header, AWS access key ids, GitHub,
  npm and Slack tokens, Anthropic, OpenAI and Google API keys, Stripe live
  keys. A hit names the file, the line and the kind; of the token it prints
  only the first four characters, which every shape fixes, and its length.
- A line that must keep such a shape (a test fixture, a documented example)
  ends with `secret-scan: allow <reason>`. An allow without a reason in words
  is refused on any line, so the exception stays readable in the diff.
- It is the local half, and a narrow one: no entropy heuristic, no history
  scan. For both, run Gitleaks (`gitleaks git --staged` in the same hook) or
  another scanner the team trusts. The server half is GitHub push protection,
  a repository setting under Code security, which blocks a push that carries a
  secret of a type it recognizes, even when the hooks were skipped.

## `scripts/check-scope.mjs`

Holds an AI-Driven run's commits to its impact map, and warns on a guided
cycle's. Run from a git `pre-commit` hook at the project root:

```
[ ! -d .ai/kit ] || node .ai/kit/tooling/scripts/check-scope.mjs || exit 1
```

- During an AI-Driven run, every staged path, deletions included, must match
  `## Changed` of `.ai/backlog/impact-map.md`, or be `CHANGELOG.md` or under
  `.ai/backlog/`. Any other path is named and the commit refused, since a file
  outside the impact map is an impediment of the run, or a finding that gets an
  epic and a map of its own (`ai-driven.md`, Findings).
- `## Changed` is read as its backticked spans: braces expand
  (`{a,b}.mjs`), a span ending in `/` covers a directory, `*` and `**` are
  globs (`src/**/*.ts` covers `src/a.ts` too), a span with no `/` matches by file name, and `./README.md` names the
  root file only.
- During a run with no map, or a map that names no path, it refuses: the
  run's package requires the map.
- Outside a run, in a guided cycle (an `[IN_PROGRESS]` task under `## Active`
  of `session.md`) whose map names paths, each staged path outside the map
  is printed to stderr as a warning and the commit goes on: the developer
  approves a guided commit and reads the warning there. With no task in
  progress or an idle map it says it skipped and exits 0.
- It cannot tell an approved map from one edited later; it holds the commit to
  the map as written. With `--message <file>`, run from the `commit-msg` hook,
  it records which map that was: during a run it adds
  `Scope-Map: sha256:<12 hex>`, a digest of `## Changed`, to the message's
  trailers. Two values across a run's commits mean the map changed mid-run; a
  run commit without the trailer was made with the hooks off. Outside a run it
  writes nothing.

## `husky/husky-hooks.test.mjs`

Stays in the spec-driven-guide repository, not in the kit. Characterization test for both hooks. It runs the real files through `sh -e`,
the way husky invokes them, inside a throwaway git repository with one staged
file, and asserts the exit code.

It needs no network and no API key. For `pre-commit` it holds the silent exit 0
in a project without the kit, and the order of the two checks.

## Activate the commit hooks

One command wires them, together with `git-guard`:

```
npx spec-driven-guide hooks         # prints the plan and writes nothing
npx spec-driven-guide hooks --yes   # writes it
```

- **Where they go**: `.husky/` where the project uses husky, else the folder
  `core.hooksPath` names, else a new `.githooks/`, with no dependency to
  install. Each file calls the kit's hook, so an update of the kit reaches it.
- **Other clones**: `core.hooksPath` belongs to one clone. With a new
  `.githooks/`, the command adds a `prepare` script to `package.json`, which
  npm runs on install. With no `package.json`, each clone runs
  `git config core.hooksPath .githooks` once.
- **What you already have stays**: a hook file, a `prepare` script or a
  settings file it cannot parse is left as it is, and the command prints the
  line to add. The line for a hook file runs the kit only when it is there. It wires no commit hook when `.git/hooks` already runs one, or
  when the kit sits below the root of the repository.
- **To undo it**: delete the files it wrote, the `git-guard` entry and the
  `prepare` script it added. Only where it created `.githooks/`, also run
  `git config --unset core.hooksPath`: with husky or a folder of your own, that
  key turns on the hooks you had before.
- **Before `clear`**: a hook that calls `.ai/kit/` with no check that it exists
  would refuse every commit once the kit is gone. `clear` names each one and
  removes nothing until you put `if [ -d .ai/kit ]; then` before the line and
  `fi` after it, or take the line out.

By hand, with husky:

```
npm install --save-dev husky
npx husky init
cp .ai/kit/tooling/husky/pre-commit .husky/pre-commit
cp .ai/kit/tooling/husky/commit-msg .husky/commit-msg
chmod +x .husky/pre-commit .husky/commit-msg
```

Copy the two hooks. Their test, `husky-hooks.test.mjs`, stays in the
spec-driven-guide repository, whose `npm test` runs it against these files.

Both hooks run unchanged on husky 9 and on v10. From the first commit, `pre-commit`
refuses a staged credential or an unknown dependency.
