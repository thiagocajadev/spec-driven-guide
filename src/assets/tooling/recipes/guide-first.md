# guide-first

## `hooks/guide-first.mjs`

Puts the guide before what the app remembers. Claude Code hands the agent a
memory of its own, and does not read `AGENTS.md` while a `CLAUDE.md` sits in the
project or above it. This hook runs all the same, and tells the agent to read the
router and follow its Persistence Policy before anything its memory says.

- It is a pointer. The rule itself stays in `AGENTS.md`, in one place.
- It knows the router by a sentence only the router says, so it names
  `AGENTS.sdg.md` where the router lives there. With no router, as beside an
  `AGENTS.md` that is all yours, it says nothing.
- It outranks what the app remembers, never the permissions of the app nor what
  you say in the chat.
- It blocks nothing, and the exit code is always 0.

## Activate guide-first hook

`init` and `update` register it. By hand,
add this entry to `hooks.SessionStart` in `.claude/settings.json`:

```json
{
  "matcher": "startup|resume|clear|compact|fork",
  "hooks": [
    {
      "type": "command",
      "command": "node",
      "args": ["${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/guide-first.mjs"],
      "timeout": 10
    }
  ]
}
```

- It runs again when a conversation is resumed or compacted, where the rules read
  at the start may be gone.
- It has no `onFailure`: a hook that cannot run costs its line and nothing else.
- To try it, run `node .ai/kit/tooling/hooks/guide-first.mjs` in the project. It
  prints the line.
