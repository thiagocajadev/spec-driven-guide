<!-- prettier-ignore-start -->
<div align="center">
  <h1 align="center">
    <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-planning.webp" alt="Cadija, the agent, with a clipboard" align="top" width="200" height="196"><br>
    Spec-Driven Guide
  </h1>
  <p align="center">
    Your spec guide for developers and agents.<br>
    <a href="docs/README.pt-BR.md">Versão em Português (Brasil)</a>
  </p>
  <p align="center">
    Read it online at <a href="https://specdrivenguide.org">specdrivenguide.org</a>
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

**You approve the spec, and your agent writes the code.**

```bash
npx spec-driven-guide
```

## Spec Lane

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-spec.gif" alt="Cadija drives a kart from SPEC to END, and Thiago approves at four of the five gates" width="600">
</p>

For new features, and any change to security, performance, stored data or money. The agent waits for you at each approval.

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

For routine changes, such as a button, text or color. You approve once, on a three-line summary.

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

**You need** a current **Node.js LTS** and an agent that reads `AGENTS.md`, such as Claude Code or Codex. [Confirmed agents](docs/reference/HARNESSES.md)

**Ask your agent**, in the chat of your project:

```text
Run npx spec-driven-guide here, then read AGENTS.md and follow it.
```

**Or run it yourself.** It asks nothing, and `init --dry-run` names every file first. [Install options](docs/reference/CHEATSHEET.md#quick-setup)

**To try only the method** in Claude Code, a plugin shows you the plan first and installs nothing in the project:

```bash
claude plugin install spec-driven-guide --marketplace thiagocajadev/spec-driven-guide
```

In Cowork and the apps, open **Plugins**, choose **Add marketplace** and enter `thiagocajadev/spec-driven-guide`. Anthropic's directory lists it too, sometimes in an older version. To update: `claude plugin update spec-driven-guide@spec-driven-guide`.

## Meet Cadija

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-building.webp" alt="Cadija, in a dark suit and sunglasses, types on a glowing keyboard" width="220">
</p>

In a new project, **Cadija** takes over as your "secret" agent. She calls you by name, shows the plan and waits for your yes before she touches the code.

What she can solve, she solves now, and for the rest she brings alternatives. This request never mentioned the page:

```text
You      fix: the board title counts the done tasks, not the open ones
Cadija   BRIEF   the filter, and the page that describes the bug   ⏸  you approve
Cadija   END     one commit, only with the files she named
```

[How it was measured](docs/reference/CANON-EVAL.md#the-agent-solves-now-what-it-can)

The disguise stays in the chat: code, commits and docs never carry her name. Ask who she is, and she says she is an AI, and which model.

Say "turn Cadija off" at any time. [More on her and the project's language](docs/reference/CHEATSHEET.md#instruction-triggers-ai-agent)

## Say what you want

Write in the agent chat, **in your own words**. The agent says how it read you, and stops before changing your code.

| You write                                         | What the agent does                       |
| :------------------------------------------------ | :---------------------------------------- |
| "would a dark mode be worth it?"                  | Gives its opinion and changes nothing     |
| "the save button should read Save changes"        | Writes a BRIEF, a short summary           |
| "the login accepts an empty password"             | Writes a SPEC: the login is critical      |
| "I want to build a booking app", in a new project | Asks about the vision and the stack first |

`spec <request>` takes the Spec Lane, and `brief <request>` the Fast Lane, unless the change is critical. Prefixes such as `fix:` and `land: <your vision>` skip the guess. [Every trigger](docs/reference/CHEATSHEET.md#instruction-triggers-ai-agent)

## AI-Driven mode

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-ai-driven.gif" alt="Thiago approves the package, Cadija delivers two epics and parks the third, and Thiago reads the report" width="600">
</p>

You approve **one package** at the start, and the agent delivers the epics without stopping. Write `ai-driven` after the prefix. [How it works](docs/concepts/SPEC-DRIVEN-GUIDE.md#the-ai-driven-mode-approvals-up-front)

## Guardrails

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-rails.gif" alt="A guardrail on each side of the road holds Cadija's kart each time she drifts" width="600">
</p>

The guide asks for the **file and line** behind each claim. Most guardrails are instructions; the guards refuse only after you run `hooks --yes`. [What enforces each guardrail](docs/concepts/SPEC-DRIVEN-GUIDE.md#guardrails)

> [!IMPORTANT]
> The agent commits what you approved. **By default, push and release are yours**, and you can change that: ask for the push in chat, or leave the release to CI.

## What gets installed

```text
your-project/
├── AGENTS.md       the router, read in every session
└── .ai/
    ├── kit/        the instructions, rewritten on every install
    └── backlog/    what you and the agent write about the project
```

Commit it, and a clone works at once. The install also touches `.gitignore`, the line-ending files and, on a Node project, `package.json`. [Each file, and when it loads](docs/reference/PROJECT-STRUCTURE.md)

> [!WARNING]
> The next install erases edits in `.ai/kit/`, in the `AGENTS.md` or `AGENTS.sdg.md` it wrote and in `scripts/bump.mjs`. Your rules go under `## Decisions` in `.ai/backlog/context.md`.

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

Fork the guide and fit it to your team.

The code and the guide use the [ISC license](LICENSE). The characters have [their own terms](CHARACTERS.md).

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-delivering.webp" alt="Cadija hands over a box labeled 0101, with a seal of approval" width="220">
</p>

<p align="center">
  <em>“Avoid the complex; prefer the simple and sophisticated.”</em><br>
  <a href="https://thiagocaja.dev"><strong>thiagocaja.dev</strong></a>
</p>
