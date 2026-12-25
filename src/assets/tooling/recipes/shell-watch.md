# shell-watch

## `hooks/shell-watch.mjs`

Advisory hook around the shell commands of the agent. A command such as `sed -i`,
or a script, writes a file that [approval-guard](approval-guard.md) never sees,
since that one reads the path of a file tool. When a command changes a project file
while no approved cycle is open, this hook names the file to the agent, and tells it
to show the BRIEF or the SPEC and stop for your ok.

- **It reads the effect, not the command**: it compares what git sees as changed
  before and after. A file git ignores and the backlog never count, and neither
  does a checkout, a pull or a merge that ends in a commit, or the commit of a change
  that was already there.
- **It never blocks and never undoes**: the file stays as the command left it, and
  the agent tells you which one changed. You may have edited it yourself at the same
  time, and the hook cannot tell the two apart. A command that writes and commits in
  one go has its commit made before the warning, and so do `git revert` and
  `git cherry-pick`.
- **A command you asked for goes on**: a formatter that fixes a file, a
  `git stash pop` or a merge that leaves its files to commit gets the same warning, and the
  warning says to go on when you asked for it.
- **An update of the kit at session start** gets the warning too, since no cycle is
  open. The agent goes on to propose the commit, which waits for your ok.
- **Two commands at once**: each one is told of a file that changed while it ran,
  whichever of them wrote it.
- **What it does not see**: what a command writes once it runs in the background, a
  file outside the project or in a submodule, a project with no git, a
  `git commit --amend` that adds a file, a rebase, a repository the command
  reaches in another folder (`cd` or `git -C`), and a commit that the same command
  then leaves behind, back at the one it started from. It also says nothing of an
  uncommitted change that a command throws away.
- **What it costs**: about 0.2 seconds per command while no cycle is approved, and
  0.3 in a repository of 100,000 files. In an approved cycle it only starts, about
  0.1. Measured on one Windows machine.

What counts as approved is what `approval-guard` reads, a message of yours between
the plan and the change included.

## Activate shell-watch hook

`init` and `update` register it. By hand, add this entry to `hooks.PreToolUse`, to
`hooks.PostToolUse` and to `hooks.PostToolUseFailure` in `.claude/settings.json`.
The last one covers a command that ends in an error:

```json
{
  "matcher": "Bash|PowerShell",
  "hooks": [
    {
      "type": "command",
      "command": "node",
      "args": ["${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/shell-watch.mjs"],
      "timeout": 10
    }
  ]
}
```

- It has no `onFailure`: a hook that cannot run, or that takes more than ten
  seconds, costs the warning alone.
- What it notes before a command is one small file in a folder of the system's
  temporary one whose name starts with `sdg-shell-watch`. It is removed when the
  command ends.
- The next update puts back an entry you take out.

To try it by hand, in a project with no approved cycle, run the three lines. The
last one prints the warning, and `probe.txt` is yours to delete:

```bash
echo '{"session_id":"try","tool_use_id":"1","hook_event_name":"PreToolUse"}' | node .ai/kit/tooling/hooks/shell-watch.mjs
echo probe > probe.txt
echo '{"session_id":"try","tool_use_id":"1","hook_event_name":"PostToolUse"}' | node .ai/kit/tooling/hooks/shell-watch.mjs
```
