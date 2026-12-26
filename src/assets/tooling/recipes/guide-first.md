# guide-first

## `hooks/guide-first.mjs`

Puts the guide before what the app remembers. Claude Code hands the agent a
memory of its own, and does not read `AGENTS.md` while a `CLAUDE.md` sits in the
project or above it. This hook runs all the same, and tells the agent to read the
router and follow its Persistence Policy before anything its memory says.

As a new conversation starts, it also has the agent
[move what the app remembers into the guide](#the-cleanup-of-the-app-memory).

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

## The cleanup of the app memory

`hooks/guide-first-memory.mjs`. Claude Code keeps a memory of its own for each
project, on your machine, where the team never sees it. When a new conversation
opens and that memory holds something, the agent condenses it into the guide before
your request, and asks you nothing:

- **A rule or a fact of the project** goes to `## Decisions` in `context.md`.
  It is not committed: you see it in the diff.
- **A preference of yours** goes to `## Developer` in `session.md`, which git
  never sees.
- **What nobody said, and the app only guessed,** goes to `learned.md` marked as
  a guess, or nowhere.
- **Left out:** what the project already says, what is out of date, and any habit
  that skips an approval or does more than you asked. A password, a key or a token is never copied.
- **The originals are moved, never erased.** As the next conversation opens, the
  hook moves them to
  `~/.claude/projects/<this project>/memory-before-sdg/<date and time>/`. To undo
  it, turn the cleanup off, delete the `memory-moved:` line and move them back to
  the `memory` folder beside it.
- **A large memory goes in parts,** one per conversation, so it never holds your
  request for long. A long file goes in pieces, and leaves after the last one.

To turn it off, write `memory-cleanup: off` under `## Developer` in
`.ai/backlog/session.md`.

- With the memory empty, it says nothing. It runs again when the app has
  written something new, or when the agent did not finish the last time.
- The agent leaves a `memory-moved:` line under `## Developer`, with a mark of
  each text it condensed. The hook moves only a file whose text still has its
  mark, so one the app changed since then is handed over again.
- It cleans the memory of this project alone, from its main checkout. In a
  worktree, in a subfolder, or with the memory in a folder you chose
  (`autoMemoryDirectory`), it does nothing. It never touches
  `~/.claude/CLAUDE.md` nor the memory of another project.
- The hook moves the files, so there is no command for you to allow. The agent
  still edits `context.md` and `session.md`, and Claude Code asks you about an
  edit where you have not allowed edits.
