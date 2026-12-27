# git-guard

## `hooks/git-guard.mjs`

Blocking PreToolUse hook for shell commands. It reads the `command` of any tool
that carries one, `Bash`, `PowerShell` or another shell tool, and refuses two
sets of commands.

| Refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | When                    |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------- |
| `git push`, `git merge` (but an AI-Driven run's closing `git merge --ff-only ai-driven/<slug>`), `npm`/`pnpm`/`yarn` `publish` and `unpublish`, `gh pr merge`, `gh release create\|edit\|delete\|upload`                                                                                                                                                                                                                                                                     | always                  |
| `git reset --hard`, `git clean -f`: no undo                                                                                                                                                                                                                                                                                                                                                                                                                                  | always                  |
| `git commit --no-verify` or `-n`, `git -c core.hooksPath=...`, `git config core.hooksPath ...`, `HUSKY=0` or `GIT_CONFIG_*` set in the environment: they skip the commit hooks                                                                                                                                                                                                                                                                                               | always                  |
| `git checkout` or `git restore` of the whole tree (`.`, `:/`, `*`), `git checkout -f`, `git switch --discard-changes`, `git stash drop` and `clear`: no undo                                                                                                                                                                                                                                                                                                                 | always                  |
| `gh api` with a method other than `GET`, or a field with no `-X GET`, or an input, that makes it write; an `npm run` script whose body, or its `pre` or `post` script, read from `package.json`, runs a refused command                                                                                                                                                                                                                                                      | always                  |
| A recursive delete (`rm -r`, `Remove-Item -Recurse`, `rd /s`) whose target is outside the project's git top-level, the project itself, its `.git`, the root, the home folder, or a path the guard cannot resolve (a variable, a substitution, a folder an earlier `cd` left unknown); every recursive delete when the project's root (or, outside git, the folder the agent stands in) is the home folder or a file system root, which leaves no boundary to measure against | always                  |
| A download (`curl`, `wget`, `Invoke-WebRequest`, `iwr`, `irm`) piped into an interpreter (`sh`, `bash`, `iex`, `python`, `node`), also through `sudo`, or handed to one as an argument (`sh -c "$(curl ...)"`, `bash <(curl ...)`, `iex (iwr ...)`): it runs code nobody read                                                                                                                                                                                                | always                  |
| `git rebase`, `git commit --amend`, a `git reset` that moves the branch (to a revision `git rev-parse` resolves, or `~N`, `^`, a hash), `git branch -D`, `git filter-branch` and `filter-repo`: history rewrites; `git pull`, which a run never needs                                                                                                                                                                                                                        | during an AI-Driven run |

Push, publish and release belong to the developer in every mode, and so does
a merge outside an AI-Driven run; a run ends with its own fast-forward
(`ai-driven.md`, Obstacle or impediment), and the hook refuses any other merge.
Work with no undo needs the developer's word in every mode. A history rewrite
can still be restored from the reflog, so a guided session may do it at the
developer's request; during an AI-Driven run it is an impediment, and the hook
reads the run from `session.md` through `scripts/session-mode.mjs`. The
neighbours stay allowed: `git merge-base`, `git merge --abort`,
`git rebase --abort`, `git branch -d`, `git clean -n`, `gh release view`,
`npm run publish-docs`, `git checkout -- <file>`, `git restore <file>`,
`git restore --staged .`, which leaves the files on disk as they are,
`git config core.hooksPath` with no value, `git stash list`, `gh api` reads, with
fields too when the method is named (`gh api -X GET ... -f q=x`), and outside a
run `git pull`. A recursive
delete inside the project passes (`rm -rf node_modules`, `rm -rf ./dist`,
`rm -rf *` at its root, but not PowerShell's `Remove-Item *` or a `-Force`
delete of `*`, whose star matches `.git`), measured against the git
top-level, not the folder the agent stands in, at the real path a link
points to, and so does a download saved to a file (`curl -o`,
`Invoke-WebRequest -OutFile`). A PowerShell block (`if (Test-Path dist) { ... }`)
and a quoted name with parentheses (`"app/(auth)"`) are read as well. Any other command a machine wants kept from
the agent (`sudo`, `mkfs`, `dd`, `chmod -R`) belongs in the harness's `deny`
permissions, which differ per machine. A `-n` or
`--no-verify` inside a quoted `-m` message is text, not a flag.

It finds them inside a chain (`npm test && git push`, `cd ..; git push`),
behind environment variables, after git's global options (`git -C dir push`),
in a command that goes on in the next line, in a script of the folder an option
or a `cd` names (`npm --prefix cli run release`; a workspace called by its
package name is not looked up), and through PowerShell's call operator or a path to `git.exe` or `npm.cmd`. A
form it cannot parse, such as `bash -c '...'`, `iex` or
`Start-Process`, is refused when it names a blocked command: a false refusal
costs a retry, a false pass costs a push. A search tool (`grep`, `rg`,
`Select-String`) may still mention them, unless a shell evaluates its output in
the same line. Quoted text is blanked before the check, so a message that only names
`git push` passes, but quotes are not parsed further: a quoted separator, as in
`git commit -m "a; git push"`, is refused; pass such a message with
`git commit -F <file>`. A flag after a quoted separator is still read:
`git commit --author="R&D <a@b.org>" -m x --no-verify` is refused too.

It is the enforced half of the commit gate in `workflow.md`: the text asks the
agent to stop before the work leaves its hands, and this hook refuses when the
agent does not. A refusal exits 2 with the reason on stderr, which Claude Code
hands back to the agent. Every other command exits 0, and so does a payload the
hook cannot parse, with a warning on stderr: a guard that breaks the session on
a malformed payload costs more than the one command it might miss.

## Activate git-guard hook

`npx spec-driven-guide hooks --yes` registers the hook of step 1 in
`.claude/settings.json`, beside what the file already holds, and wires the
commit hooks (`commit-hooks.md`). The `ask`
permission and the steps after it stay yours to add.

The commit gate in `workflow.md` and the limits of an AI-Driven run in
`ai-driven.md` are advisory until a check outside the model holds them. These
pieces make them enforced on Claude Code; take any of them.

1. Register the hook and the `ask` permission in `.claude/settings.json`
   (shared with the team) or `~/.claude/settings.json` (yours alone):

```json
{
  "permissions": {
    "ask": ["Bash(git commit:*)", "PowerShell(git commit:*)"]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash|PowerShell",
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": [
              "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/git-guard.mjs"
            ],
            "onFailure": "block"
          }
        ]
      }
    ]
  }
}
```

- The `PreToolUse` hook refuses the commands in the table under
  `hooks/git-guard.mjs` above, the history rewrites only during an AI-Driven
  run. A harness or MCP server with another shell tool adds its name to the
  matcher; the hook reads the `command` of whatever tool it is given.
- `onFailure` refuses the command when the hook itself cannot run: the script is
  missing, crashes or times out. Without it, Claude Code lets the command pass.
  The cost is that a missing kit stops every shell command of the agent, so you
  run `npx spec-driven-guide restore` in your own terminal. It needs Claude Code
  2.1.295 or later, and the documentation does not say what an older release does
  with the field.
- `hooks --yes` leaves a hook that is already registered as it is. If yours has
  no `onFailure`, add the line yourself.
- The `ask` permission makes the harness ask you before every `git commit`,
  whatever the agent decided.

The `ask` permission also prompts on each local commit of an AI-Driven run,
which the run's approved package already signs off, so the run stops once per
epic until you answer. Either answer each prompt, or keep the `ask` rule in
`.claude/settings.local.json` (yours, unversioned) instead of the shared file
and take it out for the length of the run. The hook stays in place either way:
no package covers a push, a hard reset, or a merge other than the run's
closing fast-forward.

2. Optional, for unattended runs: a `Stop` hook that runs the test suite each
   time the agent ends a turn, and sends the agent back to work while the suite
   is red. Only exit code 2 does that, and the agent reads only stderr, so the
   command turns a failure into 2 and sends the output there. A plain
   `npm test` exits 1 and the turn ends anyway.

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "npm test --silent 1>&2 || exit 2"
          }
        ]
      }
    ]
  }
}
```

- Leave it out of a guided session: it also refuses a turn that ends to ask you
  a question or to hand you a Failure Report while the suite is red.
- After eight refusals in a row with no tool call between them, Claude Code
  ends the turn anyway.
- It costs one suite run per turn; skip it where the suite is slow.
- On Windows it needs Git Bash, the shell Claude Code runs the command in when
  it finds it. PowerShell cannot parse `1>&2`, so there the command exits 1 and
  refuses nothing.

3. Optional, for AI-Driven runs: `check-scope` in the git `pre-commit` hook,
   so a run's commit stages only what its impact map names. With husky, add
   the line to `.husky/pre-commit`:

```
[ ! -d .ai/kit ] || node .ai/kit/tooling/scripts/check-scope.mjs || exit 1
```

Outside a run it warns on a guided cycle's path outside its map, or says it
skipped. `git-guard` refuses
`--no-verify` and `HUSKY=0`, so the agent cannot commit around it. The
shipped `husky/commit-msg` adds the `Scope-Map` trailer to each run commit.

4. Test without running a blocked command: pipe a payload into the hook. It
   exits 2 with `git-guard: blocked.` and the reason.

```
echo '{"tool_input":{"command":"git push"}}' | node .ai/kit/tooling/hooks/git-guard.mjs
```

5. Optional, on GitHub: a `.github/CODEOWNERS` that names an owner for the
   hooks, CI, the tooling, the tests, the kit and its manifest, so a pull
   request that changes a gate, or the text an agent obeys, waits for that
   owner's review. It binds only once branch protection, or a ruleset, turns
   on "Require review from Code Owners", a repository setting the developer
   turns on; without it the file is a list of names. A starting point, with
   your own owner and paths:

```
.ai/kit/                @your-team/governance
.ai/.sdg-manifest.json  @your-team/governance
AGENTS.md               @your-team/governance
.husky/                 @your-team/governance
.github/workflows/      @your-team/governance
```

6. Optional: keep the agent from reading secrets. `check-secrets` stops a
   credential from entering a commit; these rules stop it from entering the
   conversation. Claude Code holds a `deny` rule in every permission mode:

```json
{
  "permissions": {
    "deny": ["Read(./.env)", "Read(./.env.local)", "Read(./secrets/**)"]
  }
}
```

The rules cover the Read tool and some shell commands, such as `cat .env`. They
do not cover a script that opens the file itself, which takes the harness's
sandbox.

`init` and `update` add `approval-guard`, `shell-watch`, `browser-watch`, the greeting,
`guide-first` and `plan-reminder` to `.claude/settings.json`, and nothing of this page. Only the `hooks` command writes
the `git-guard` entry, and only with `--yes`.
