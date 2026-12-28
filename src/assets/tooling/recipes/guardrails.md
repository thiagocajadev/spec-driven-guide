# The guardrails hook

## `guardrails/guardrails.mjs`

What waits for your ok is written in `.ai/backlog/guardrails.md`, and every agent
reads it. This hook is the reminder for the agent that forgets: before a command
or an edit, it reads that table and answers when the action still waits.

- **Your ok always opens the action.** A row on `free`, or a line under
  `## Allowed` in `session.md` with today's date and your words, and the hook is
  silent. No rule in it refuses an action you allowed.
- **It stops the call and tells the agent what to do**: record the ok you gave and run the same call
  again, or ask you once. It never tells the agent to hand you the command.
- **A line under `## Allowed` opens its action for the day.** The hook cannot tell
  the first push from the second. The agent still asks for what you did not name.
- **It reminds and does not police.** The agent writes the ok down, so a wrong one
  stays on the page for you to see.
- **It reads commands and edits.** A plain `git commit`, a file that a shell command
  writes, a click in a browser and a script that pushes from inside pass unseen: the
  table still speaks of them to the agent. A commit that skips the checks, or rewrites the last one, is seen.
- **What it cannot read, it lets through**: a project without the guide, or a
  payload in another shape.

## Activate guardrails hook

It is off after the install. Turn it on in the app you use:

```bash
npx spec-driven-guide hooks --for claude-code
npx spec-driven-guide hooks --for codex
npx spec-driven-guide hooks --for codex --off
```

- **One entry** goes into the settings file of that app, inside the project. The
  rest of the file stays as it was.
- **Codex** asks you to trust a hook once: open it and run `/hooks`. There the guide
  has to be at the top of a git repository, and the command says so where it is not.
- **Another app** joins once an agent of it ran the hook. Its adapter, in
  `guardrails/adapters/`, says where the entry goes and how the call reads.
- **Before `clear`**: nothing to do, since `clear` takes the entry out.

Or ask your agent: "turn on the guardrails hook."
