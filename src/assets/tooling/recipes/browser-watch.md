# browser-watch

## `hooks/browser-watch.mjs`

Advisory PostToolUse hook for the browser tools of Claude Code. A setting changed
in a dashboard, a form sent and a message posted leave no file behind, so
[approval-guard](approval-guard.md) and [shell-watch](shell-watch.md) see none of
them, and no commit undoes one.

While no approved cycle is open, the hook answers a call that acts in a browser.
It tells the agent that reading is free, and that a change there goes in the
plan, with how to undo it, and waits for your ok.

- **What counts as an action**: a click, a key, a text typed, a drag, a form
  filled, a file sent and a script run, alone or inside a batch. A page opened,
  a screenshot, a scroll and a page read are reading, and get no answer.
- **When it speaks**: once per turn, on the first action. The turn is the one
  [approval-guard](approval-guard.md) counts as each message of yours comes;
  without that hook it speaks once per conversation, and an action in an
  approved cycle arms it again. A subagent that acts gets a warning of its own.
- **When it stays quiet**: in an approved cycle, where the turn reminder of
  `approval-guard` already says that a change the plan does not name goes to you
  first. Also in a project without `.ai/backlog/`, and on a payload it cannot
  read. What counts as approved is what `scripts/session-mode.mjs`
  ([cycle scripts](cycle-scripts.md)) reads.
- **What it does not do**: it never blocks, and the warning comes with the result
  of the call, so the first click has already happened. It cannot tell a click
  that opens a menu from one that saves a setting, which is why it only advises.
- **What it does not see**: a call that failed, a browser driven by another
  server, such as Playwright, and the desktop outside the browser. It reads the
  built-in browser and the Chrome extension of Claude, also through a linked
  computer.

## Activate browser-watch hook

`init` and `update` register it. By hand, add this entry to `hooks.PostToolUse` in
`.claude/settings.json`:

```json
{
  "matcher": "mcp__(.+__)?(Claude_Browser|claude-in-chrome)__(computer|form_input|file_upload|upload_image|javascript_tool|browser_batch)$",
  "hooks": [
    {
      "type": "command",
      "command": "node",
      "args": ["${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/browser-watch.mjs"],
      "timeout": 10
    }
  ]
}
```

- The `matcher` names the calls that may act, so a page read starts no process.
- It has no `onFailure`: a hook that cannot run costs the warning alone.
- The next update puts back an entry you take out.

To try it by hand, from a project with no approved cycle, run this. It prints the
warning the first time, and nothing the second:

```bash
echo '{"session_id":"try","hook_event_name":"PostToolUse","tool_name":"mcp__Claude_Browser__form_input"}' | node .ai/kit/tooling/hooks/browser-watch.mjs
```
