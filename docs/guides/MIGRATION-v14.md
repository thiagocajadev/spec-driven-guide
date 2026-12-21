# Migrating to v14: one plugin for the whole guide

v14 replaces the `fast-lane` plugin of Claude Code with `spec-driven-guide`, which installs the whole guide in each new project. If you never installed that plugin, you only update.

## What changes

| Before                                                  | Now                                                                     |
| :------------------------------------------------------ | :---------------------------------------------------------------------- |
| `fast-lane` brought the Fast Lane alone, with no file   | `spec-driven-guide` installs the guide, with both lanes, in the project |
| The three-line limit skipped changelog entries and chat | It covers both, and each content has a shape                            |

## Update a project

Ask the agent: "update spec-driven-guide to v14". A major waits for a message that names it. In the terminal, run this and read the plan, then `npx spec-driven-guide@<version> update --yes` with the version it printed:

```bash
npx spec-driven-guide@14 update
```

## Switch the plugin

Only if you installed `fast-lane`:

```bash
claude plugin uninstall fast-lane@spec-driven-guide
claude plugin marketplace update spec-driven-guide
claude plugin install spec-driven-guide@spec-driven-guide
```

The Fast Lane alone, with no file in the project, is no longer offered. A project that used it that way gets the guide when you ask the agent to install it.
