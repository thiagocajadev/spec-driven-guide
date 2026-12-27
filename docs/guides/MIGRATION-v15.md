# Migrating to v15: your ok opens the action, in any app

v15 takes the hooks of Claude Code out of the guide. What waits for your ok is now in one file, `.ai/backlog/guardrails.md`, which any agent reads, and what you say in the chat opens it.

## Why

`git-guard` refused a push even after the developer asked for it. The hooks also ran in one app alone, so the same project had them in Claude Code and not in Codex.

## What changes

| Before                                                              | Now                                                                                    |
| :------------------------------------------------------------------ | :------------------------------------------------------------------------------------- |
| `git-guard` refused a push you had asked for                        | You say "push it", and the agent pushes                                                |
| The agent handed you the command of a push or a release             | It runs the command on your ok, and asks nothing again                                 |
| The install turned on six hooks in `.claude/settings.json`          | It writes in no folder of an app, and turns nothing on                                 |
| Nine hooks, in Claude Code alone                                    | One hook, off until you ask, with a part for Claude Code and one for Codex             |
| `npx spec-driven-guide permissions` listed the rules of Claude Code | The command is gone. The permissions of an app are between you and the app             |
| A reviewer adapter for each of six harnesses                        | One text, `.ai/kit/tooling/agents/reviewer.md`                                         |
| `guide-first` moved the memory of the app into the backlog          | Nothing moves it. What it moved stays in the backlog, and the originals where they are |

## Update a project

Ask the agent: "update spec-driven-guide to v15". A major waits for a message that names it. In the terminal, run this and read the plan, then `npx spec-driven-guide@<version> update --yes` with the version it printed:

```bash
npx spec-driven-guide@15 update
```

- **The old hooks leave first.** The update takes the entries of the guide out of `.claude/settings.json` and `.claude/settings.local.json` before it replaces the kit, so no app is left calling a file that is gone, and waits five seconds for an open conversation to notice. Your own entries stay.
- **A settings file it cannot edit stops it.** One with comments, a link out of the project, or a line that runs a hook of the guide and a command of yours makes the update name the file and change nothing. Take the lines it names out by hand, then update again.
- **The new file is yours.** `.ai/backlog/guardrails.md` is written once, with every action on `ask`. No later update changes it.
- **Commit the result**, the settings file included, so the team gets the same.

A hook you copied to the settings of your own user folder is not touched. If it calls a hook file of the kit, take it out.

## Open what you want

Say it in the chat. The agent writes the file:

| You say                             | What opens                    |
| :---------------------------------- | :---------------------------- |
| `push it`                           | That push                     |
| `pushes are free from now on`       | Every push                    |
| `you can do everything on your own` | Every action                  |
| `ask me before a push again`        | Nothing: the push waits again |

## Turn on the reminder, if you want it

Without a hook, the text alone holds the agent. In the tests, a habit kept in the memory of the app skipped the ok in 2 of 35 runs, and in none of 52 with `guide-first`, a hook v15 took out. The new hook was played by an agent a few times, and never at that scale. In a project where a `CLAUDE.md` hides `AGENTS.md`, the agent never learns of the guide: 0 of 5 stopped. The install and `audit` say so when they find that file.

The new hook reads `guardrails.md` before a command or an edit, and it is silent on what you allowed:

```bash
npx spec-driven-guide hooks --for claude-code
npx spec-driven-guide hooks --for codex
```

[What it sees, what it misses and how to turn it off](../../src/assets/tooling/recipes/guardrails.md)

The commit hooks of git, from `npx spec-driven-guide hooks --yes`, stay as they were.
