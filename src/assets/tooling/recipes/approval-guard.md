# approval-guard

## `hooks/approval-guard.mjs`

Blocking PreToolUse hook for the tools that write a file: `Edit`, `Write` and
`NotebookEdit`. It refuses an edit to a project file while no approved cycle is
open, and tells the agent to show the BRIEF or the SPEC and stop for the ok.

- **What counts as approved**: what `scripts/session-mode.mjs`
  ([cycle scripts](cycle-scripts.md)) reads in
  `.ai/backlog/session.md`. With no such file, nothing is approved.
- **A message has to come in between**: the agent writes that record itself, so
  `--turn` notes how each turn of the conversation started and ended. The record
  opens the edits only in a turn that found a plan waiting, a plan shown in the
  last reply, or a cycle already approved. So no edit happens in the turn that
  opened the cycle, whatever the agent recorded or remembers.
- **It never asks for a third ok**: when it refuses in one turn, the next message
  opens the edits.
- **What stays free**: `.ai/backlog/`, where the agent records the task, and any
  file outside the project. A project without `.ai/backlog/` is left alone.
- **What it does not stop**: it knows that a message came, not what it says, and
  the report of a background task counts as a message. A shell command, or a tool
  of an MCP server, can also write a file, since the hook reads the path of a file
  tool and never a command. It catches the slip, not the intent.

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

Then add this entry to `hooks.UserPromptSubmit` and to `hooks.Stop`. Without the
two, the record alone decides:

```json
{
  "hooks": [
    {
      "type": "command",
      "command": "node",
      "args": [
        "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/approval-guard.mjs",
        "--turn"
      ]
    }
  ]
}
```

The notes are one small file per conversation, in `sdg-approval-guard/` of the
temporary folder.

- `onFailure` works as in the [`git-guard` recipe](git-guard.md): a missing kit stops
  every edit of the agent, and you run `npx spec-driven-guide restore` in your
  own terminal.
- To let the agent edit with no cycle for a while, take the entry out. The hook
  has no switch of its own.

Test it in a project with no task in progress. It exits 2 with the reason:

```
echo '{"tool_input":{"file_path":"src/form.mjs"}}' | node .ai/kit/tooling/hooks/approval-guard.mjs
```
