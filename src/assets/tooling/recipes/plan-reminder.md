# plan-reminder

## `hooks/plan-reminder.mjs`

Advisory PostToolUse hook for the task list an app shows under the message. An
app such as the Claude Code desktop app asks the agent for the whole plan in its
first action, and the agent lists the change as if your approval were not a stop.

When a list is posted while no approved cycle is open, the hook tells the agent
that the list ends at your approval, and to title the conversation when it shows
the BRIEF or the SPEC.

- **When it speaks**: once per conversation, on a call that creates a task or
  posts a list with work left to do. A call that only moves the list along gets
  no answer.
- **When it speaks again**: any task call in an approved cycle arms it for the
  next one. A cycle that ran with no task call does not, nor does a request that
  ended before the approval. What counts as approved is what
  `scripts/session-mode.mjs` ([cycle scripts](cycle-scripts.md)) reads.
- **What it does not do**: it never blocks, and it does not check the list. The
  first version of a list may still show the change for a moment, until the
  agent corrects it. [approval-guard](approval-guard.md) is the hook that
  refuses an edit.
- **When it stays quiet**: for a subagent, in a project without `.ai/backlog/`,
  and on a payload it cannot read. The mark of each conversation is kept in the
  system's temporary folder.

## Activate plan-reminder hook

`npx spec-driven-guide hooks --yes` registers it beside the guards and the
greeting. By hand, add this entry to `hooks.PostToolUse` in
`.claude/settings.json`:

```json
{
  "matcher": "TaskCreate|TaskUpdate|TodoWrite|mcp__ccd_turn__update_plan",
  "hooks": [
    {
      "type": "command",
      "command": "node",
      "args": ["${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/plan-reminder.mjs"]
    }
  ]
}
```

- The last name in `matcher` is the task list of the Claude Code desktop app.
- It has no `onFailure`: a hook that cannot run costs the reminder alone.
- To turn it off, take the entry out.

To try it by hand, from a project with no approved cycle, run this. It prints the
reminder the first time, and nothing the second:

```bash
echo '{"session_id":"try","hook_event_name":"PostToolUse","tool_name":"TaskCreate"}' | node .ai/kit/tooling/hooks/plan-reminder.mjs
```
