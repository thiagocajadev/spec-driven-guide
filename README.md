<!-- prettier-ignore-start -->
<div align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/sdg-logo.svg" alt="Spec-Driven Guide" width="200" height="200">
  <h1 align="center">Spec-Driven Guide</h1>
  <p align="center">
    Your spec guide for developers and agents.<br>
    <a href="docs/README.pt-BR.md">Versão em Português (Brasil)</a>
  </p>
  <p align="center">
    Read it live at <a href="https://specdrivenguide.org">specdrivenguide.org</a>
  </p>
  <a href="https://www.npmjs.com/package/spec-driven-guide"><img src="https://img.shields.io/npm/v/spec-driven-guide?style=flat-square&logo=npm&color=cb3837" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/spec-driven-guide"><img src="https://img.shields.io/npm/dm/spec-driven-guide?style=flat-square&logo=npm&color=cb3837" alt="npm downloads" /></a>
  <a href="https://github.com/thiagocajadev/spec-driven-guide/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/thiagocajadev/spec-driven-guide/ci.yml?style=flat-square&logo=githubactions&logoColor=white&label=CI" alt="CI status" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/node/v/spec-driven-guide?style=flat-square&logo=nodedotjs&color=brightgreen" alt="Node.js version" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-ISC-blue?style=flat-square&logo=opensourceinitiative&logoColor=white" alt="License: ISC" /></a>
  <a href="https://agents.md"><img src="https://img.shields.io/badge/AGENTS.md-compatible-6e56cf?style=flat-square&logo=markdown&logoColor=white" alt="AGENTS.md compatible" /></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/changelog-keep%20a%20changelog-f5a623?style=flat-square&logo=keepachangelog&logoColor=white" alt="Changelog" /></a>
</div>
<!-- prettier-ignore-end -->

<br>

**You approve the spec. Then the agent writes the code.**

```bash
npx spec-driven-guide
```

## Spec Lane

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-spec.gif" alt="Cadija drives a kart from SPEC to END, and Thiago approves at four of the five gates" width="600">
</p>

For new features, and any change to security, performance, stored data or money. The agent stops at each approval and waits for you.

<details>
<summary><strong>See it in chat</strong></summary>

```text
You      feat: sign in with Google
Cadija   SPEC   goal, contract and checklist           ⏸  you approve
Cadija   PLAN   three small tasks, in order            ⏸  you approve
Cadija   CODE   task by task, following the plan
Cadija   TEST   checklist, tests and lint pass         ⏸  you review, then say "close it"
Cadija   END    changelog, backlog and commit          ⏸  you approve
```

[Each phase and its rules](docs/concepts/SPEC-DRIVEN-GUIDE.md#phase-spec-the-contract)

</details>

## Fast Lane

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-fast.gif" alt="Cadija drives a faster kart through BRIEF, MAKE and END, and Thiago approves once" width="600">
</p>

For routine changes, such as a button, a text or a color. You approve once, on a summary of three lines.

<details>
<summary><strong>See it in chat</strong></summary>

```text
You      feat: move the theme switch into the menu
Cadija   BRIEF   the change, the files and the check   ⏸  you approve
Cadija   MAKE    the change, its tests, a look at the screen
Cadija   END     changelog, local commit, short report
```

**BRIEF** joins SPEC and PLAN, **MAKE** joins CODE and TEST, and **END** delivers the commit. It takes up to 8 files and about 200 lines. Past that, or on something critical, the agent opens the SPEC.

[What enters the Fast Lane](docs/concepts/SPEC-DRIVEN-GUIDE.md#the-fast-lane-one-stop-for-routine-changes)

</details>

## Install

Run the command above in your project. An agent can run `npx spec-driven-guide init --quick`, which asks no questions.

In Claude Code, a plugin does it for every new project:

```bash
claude plugin marketplace add thiagocajadev/spec-driven-guide
claude plugin install spec-driven-guide@spec-driven-guide
```

A new project gets the guide on your first request to build something. One that already has files gets it when you ask.

You need a current **Node.js LTS** and an agent that reads `AGENTS.md`, such as Claude Code or Codex. [Confirmed agents](docs/reference/HARNESSES.md) · [Install flags](docs/reference/CHEATSHEET.md#quick-setup)

## Say what you want

Open the agent chat and write **in your own words**. The agent says how it read you, and stops before it changes your code.

| You write                                         | What the agent does                                          |
| :------------------------------------------------ | :----------------------------------------------------------- |
| "would a dark mode be worth it?"                  | Gives its opinion and changes nothing                        |
| "the save button should read Save changes"        | Writes a BRIEF, a short summary                              |
| "the login accepts an empty password"             | Writes a SPEC: the login is critical                         |
| "I want to build a booking app", in a new project | Asks about the vision and the stack first                    |
| `spec <request>` or `brief <request>`             | Takes that lane, but a critical change always opens the SPEC |

<details>
<summary><strong>Shortcuts: prefixes</strong></summary>

Start with a prefix, and the agent skips the guess.

| You type              | What comes back                                             |
| :-------------------- | :---------------------------------------------------------- |
| `land: <your vision>` | The vision, the stack and the first tasks                   |
| `feat:`               | A new feature, or a change to one                           |
| `fix:`                | The cause, the fix and the test                             |
| `docs:`               | Documentation                                               |
| `audit:`              | The gaps against the rules                                  |
| `end:`                | The changelog and the commit. `end: release` cuts a version |

[Every trigger](docs/reference/CHEATSHEET.md#instruction-triggers-ai-agent)

</details>

<details>
<summary><strong>Cadija and the language of the project</strong></summary>

**Cadija** is the agent, and she greets you by name in a new project. Say "turn Cadija on" or "off" at any time.

Docs, screen text and commits follow the project's language: ask to set it. The code stays in English.

</details>

<details>
<summary><strong>Fundamental concepts</strong></summary>

| Concept     | What it is                    |
| :---------- | :---------------------------- |
| **Cycle**   | One unit of work              |
| **Phase**   | SPEC, PLAN, CODE, TEST or END |
| **Skill**   | Rules for one domain          |
| **Harness** | The tool that runs the agent  |

</details>

## AI-Driven mode

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-ai-driven.gif" alt="Thiago approves the package, Cadija delivers two epics and parks the third, and Thiago reads the report" width="600">
</p>

You approve **one package** at the start, and the agent delivers the epics without stopping in between. Write `ai-driven` after the prefix. [How it works](docs/concepts/SPEC-DRIVEN-GUIDE.md#the-ai-driven-mode-approvals-up-front)

## Guardrails

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-rails.gif" alt="A guardrail on each side of the road holds Cadija's kart each time she drifts" width="600">
</p>

What the agent says about your code carries the **file and line** it came from. What it did not check, it marks. [What enforces each guardrail](docs/concepts/SPEC-DRIVEN-GUIDE.md#guardrails)

> [!IMPORTANT]
> The agent commits what you approved and never pushes. Push and release are yours.

## What gets installed

```text
your-project/
├── AGENTS.md       the router, read in every session
└── .ai/
    ├── kit/        the instructions, rewritten on every install
    └── backlog/    what you and the agent write about the project
```

Commit it with the project, and a clone works at once. [Each file, and when it loads](docs/reference/PROJECT-STRUCTURE.md)

> [!WARNING]
> The next install erases edits in `.ai/kit/`. Your rules go under `## Decisions` in `.ai/backlog/context.md`.

## Maintenance

Ask the agent to update spec-driven-guide. It shows the plan and waits for you.

By default, **patch** and **minor** releases apply on their own, and you approve the commit. A **major** waits for a message that names it. To check the project:

```bash
npx spec-driven-guide audit
```

<details>
<summary><strong>Full documentation index</strong></summary>

- [Quick Reference](docs/reference/CHEATSHEET.md), [Project Structure](docs/reference/PROJECT-STRUCTURE.md) and [Harnesses](docs/reference/HARNESSES.md)
- [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md): each phase and its rules
- [Migration guides](docs/guides/)
- [Changelog](CHANGELOG.md), [its archive](docs/CHANGELOG-archive.md) and the [Roadmap](docs/ROADMAP.md)
- Evaluations: [reviewer](docs/reference/REVIEWER-EVAL.md), [audit](docs/reference/AUDIT-EVAL.md) and [canon](docs/reference/CANON-EVAL.md)
- Research: [anti-slop survey](docs/research/ANTI-SLOP-SURVEY.md) and [credits](docs/reference/REFERENCES.md)

</details>

## Make it yours

Fork the guide and change it to fit your team. Review the installed rules before relying on them.

The code and the guide are under the [ISC license](LICENSE). The characters are not: they have [their own terms](CHARACTERS.md).

<p align="center">
  <em>“Avoid the complex; prefer the simple and sophisticated.”</em><br>
  <a href="https://thiagocaja.dev"><strong>thiagocaja.dev</strong></a>
</p>
