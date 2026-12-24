# approval-guard

## `hooks/approval-guard.mjs`

Blocking PreToolUse hook for the tools that write a file: `Edit`, `Write` and
`NotebookEdit`. It refuses an edit to a project file while no approved cycle is
open, and tells the agent to show the BRIEF or the SPEC and stop for the ok.

- **What counts as approved**: what `scripts/session-mode.mjs`
  ([cycle scripts](cycle-scripts.md)) reads in
  `.ai/backlog/session.md`. With no such file, nothing is approved.
- **What stays free**: `.ai/backlog/`, where the agent records the task, the
  root `CHANGELOG.md`, and any file outside the project. A project without
  `.ai/backlog/` is left alone.
- **What it does not stop**: the agent writes that record itself, so it can
  record an ok nobody gave. The Spec Lane writes its task list before the PLAN
  is approved, and a first task marked `phase: CODE` too early opens the edits. A shell command, or a tool of an MCP server, can
  also write a file, since the hook reads the path of a file tool and never a
  command. It catches the slip, not the intent.

It is the enforced half of the approval gates in `workflow.md` and
`fast-lane.md`. A refusal exits 2 with the reason on stderr, and a payload it
cannot read exits 0.

## Activate approval-guard hook

`npx spec-driven-guide hooks --yes` registers it beside `git-guard`. By hand,
add this entry to `hooks.PreToolUse` in `.claude/settings.json`:

```json
{
  "matcher": "Edit|Write|NotebookEdit",
  "hooks": [
    {
      "type": "command",
      "command": "node",
      "args": [
        "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/approval-guard.mjs"
      ],
      "onFailure": "block"
    }
  ]
}
```

- `onFailure` works as in the [`git-guard` recipe](git-guard.md): a missing kit stops
  every edit of the agent, and you run `npx spec-driven-guide restore` in your
  own terminal.
- To let the agent edit with no cycle for a while, take the entry out. The hook
  has no switch of its own.

Test it in a project with no task in progress. It exits 2 with the reason:

```
echo '{"tool_input":{"file_path":"src/form.mjs"}}' | node .ai/kit/tooling/hooks/approval-guard.mjs
```
