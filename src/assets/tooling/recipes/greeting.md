# The greeting

## `scripts/greet.mjs`

Gives the agent the line that opens a conversation: a hello to the developer by
name, spoken by Cadija, the agent of the README. The router's Session Start runs
it:

```
node .ai/kit/tooling/scripts/greet.mjs
```

- It speaks only while `context.md` holds `agent: Cadija` under
  `## Partner`. `init` writes that line in a new project, and no update adds it
  to an older one. Ask the agent to turn Cadija on, and it writes the
  line, or deletes the `greeting: off` below.
- Ask the agent to turn her off, and it writes `greeting: off` under
  `## Developer` in `session.md`, which holds for you alone. Deleting
  `agent: Cadija` turns her off for the whole team.
- The name comes from `name:` under `## Developer` in `session.md`, which
  stays on this machine, or from `git config user.name` when that reads as a
  first name. With neither, the agent asks once.
- In a new project, `language:` in `context.md` reads `[undeclared]`. The script
  then tells the agent to take the language of the docs the project has, else
  the one the developer writes in, write it there and say so. A project with no
  such line stays in English.
- The first conversation opens with the line that introduces her, and each later
  one with a random line, never the last used, which is kept in
  `tmp/sdg/greeting.json`. The agent uses the language the developer writes in,
  and on bad news says only the hello.
- The exit code is always 0: a greeting never blocks a session.
- The name is asked in one conversation only. Closed before the first reply, tell
  the agent your name, or write `name:` under `## Developer` in `session.md`.
