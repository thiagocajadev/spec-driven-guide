# Migrating to v14: one plugin for both lanes

v14 replaces the `fast-lane` plugin of Claude Code with `spec-driven-guide`, which brings both lanes. If you never installed that plugin, you only update.

## What changes

| Before                                                  | Now                                          |
| :------------------------------------------------------ | :------------------------------------------- |
| `fast-lane` brought the Fast Lane alone, with no file   | `spec-driven-guide` brings both lanes        |
| The three-line limit skipped changelog entries and chat | It covers both, and each content has a shape |

## Update a project

Ask the agent: "update spec-driven-guide to v14". A major waits for a message that names it. In the terminal, run this and read the plan, then `npx spec-driven-guide@<version> update --yes` with the version it printed:

```bash
npx spec-driven-guide@14 update
```

The update also turns on six hooks in Claude Code, in `.claude/settings.json`: `approval-guard`, `shell-watch`, `browser-watch`, the greeting, `guide-first` and `plan-reminder`. The rest of that file stays. `guide-first` also moves what the app remembers of the project into the backlog: [how to turn that off](../../src/assets/tooling/recipes/guide-first.md#the-cleanup-of-the-app-memory). [What the hooks do, and what takes them out](../reference/CHEATSHEET.md).

## Switch the plugin

Only if you installed `fast-lane`:

```bash
claude plugin uninstall fast-lane@spec-driven-guide
claude plugin marketplace update spec-driven-guide
claude plugin install spec-driven-guide@spec-driven-guide
```

Since its version 15, the `spec-driven-guide` plugin installs nothing: it teaches both lanes in the conversation. To put the guide in a project, run `npx spec-driven-guide` in its folder. A project that already has the guide keeps it.
