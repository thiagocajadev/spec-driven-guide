# Spec-Driven Guide

With this plugin, Claude shows you what it will build and waits for your approval before it writes code. It works in any project, new or not, and installs nothing.

- **Fast Lane**, for routine changes: a brief of three lines and one approval.
- **Spec Lane**, for features and critical changes: the goal, the files, the checks and the risks. You approve the plan, and later the commit.

## Install

In Claude Code, 2.1.275 or newer:

```text
/plugin install spec-driven-guide --marketplace thiagocajadev/spec-driven-guide
```

## Try it

Ask for what you want, in your own words:

- "Change the save button to green"
- "Fix the search, it ignores accents"
- "Build me a page that lists my recipes"

The first two take the Fast Lane, and the third one takes the Spec Lane. You can also call it by name: `/spec-driven-guide:plan-first`.

To skip the plan once, say so in the request. A question or an explanation gets no plan.

## What it does and does not do

- The plugin is text: one skill, with no script, no server and no hook.
- It writes no file of its own. Claude changes the files of the plan you approved, runs your project's own tests, and commits when you say yes.
- It collects, keeps and sends no data: [PRIVACY.md](PRIVACY.md).
- In a project that already has the full guide, it steps aside and Claude follows the guide of that project.

## The full guide

The plugin works in the conversation. To keep this way of working in the project, for every conversation, every agent and everyone who clones it, install [Spec-Driven Guide](https://specdrivenguide.org), with Node.js 24 or newer:

```bash
npx spec-driven-guide
```

It adds the project's memory, audits, updates and a guide for each kind of work. Claude Code reads its `AGENTS.md` from version 2.1.277 on. After a larger delivery, Claude may mention it once. It never runs that command on its own.

## Remove the plugin

```bash
claude plugin uninstall spec-driven-guide@spec-driven-guide
```

## When something goes wrong

Claude wrote code with no plan? Call the skill by name, and [open an issue](https://github.com/thiagocajadev/spec-driven-guide/issues) with the request you made.

## License

ISC. The characters, such as Cadija, are not part of it: [CHARACTERS.md](CHARACTERS.md) says how you can use them.
