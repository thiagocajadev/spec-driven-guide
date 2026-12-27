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
  last reply, or a cycle already approved. With none of the three, no edit happens
  in the turn that opened the cycle, whatever the agent recorded or remembers.
- **It never asks for a third ok**: when it refuses a cycle marked approved, the
  next message opens the edits.
- **An ok by button counts**: an app that asks with buttons sends no message, so
  the answer opens a plan on record, one of the plan mode, or the ok a refusal
  asked for.
- **A SPEC on record opens nothing**: a cycle is recorded from its SPEC, before
  there is a plan. That record counts as no plan: the next message, a reply under the banner of
  the SPEC and an ok by button open nothing. What opens the edits is a plan
  shown and answered, or the ok a refusal asked for, as with no record.
- **It says the phase as a turn starts**: while a cycle is on record, each
  message of yours brings the agent one line with the phase the record holds and
  the rule of that phase. Before the ok, nothing changes, in the repository or
  outside it. After it, the plan is kept. With no cycle on record it prints nothing.
- **What stays free**: `.ai/backlog/`, where the agent records the task, and any
  file outside the project. A project without `.ai/backlog/` is left alone.
- **What it does not stop**: it knows that a message came, not what it says, and
  the report of a background task counts as a message. It reads the path of a file
  tool and never a command, so [browser-watch](browser-watch.md) warns of an action in a browser, and [shell-watch](shell-watch.md) warns of what a shell
  command wrote. A tool of an MCP server can still write a file unseen. It catches
  the slip, not the intent.

It is the enforced half of the approval gates in `workflow.md` and
`fast-lane.md`. A refusal exits 2 with the reason on stderr, and a payload it
cannot read exits 0.

## Activate approval-guard hook

`init` and `update` register it, with nothing to answer. Where `.claude/settings.json`
is a file they cannot add to, such as one with comments, add this entry to
`hooks.PreToolUse` by hand:

```json
{
  "matcher": "Edit|Write|NotebookEdit",
  "hooks": [
    {
      "type": "command",
      "command": "node",
      "args": ["${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/approval-guard.mjs"]
    }
  ]
}
```

Then add this entry to `hooks.UserPromptSubmit`, to `hooks.Stop`, and to
`hooks.PostToolUse` with `"matcher": "AskUserQuestion|ExitPlanMode"`, which counts
an ok given by button. Without them, the record alone decides:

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

The notes are one small file per conversation, in a folder of the system's
temporary one whose name starts with `sdg-approval-guard`.

- It has no `onFailure`: a guard that cannot run, as where the kit is missing, holds
  no work. An entry that 14.5 or 14.6 wrote has it, and an update leaves it. Take
  that line out for the same behavior.
- A headless run, such as `claude -p` with one message, has nobody to answer the
  plan, so its edits are refused. Send the ok as a second message.
- The hook has no switch of its own. The next update puts back an entry you take
  out, and `npx spec-driven-guide clear --yes` removes it with the guide.

Test it in a project with no task in progress. It exits 2 with the reason:

```
echo '{"tool_input":{"file_path":"src/form.mjs"}}' | node .ai/kit/tooling/hooks/approval-guard.mjs
```
