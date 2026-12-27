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

SPEC and PLAN come in one stop when only details are open, and in two when the result is open or the change is critical.

[Each phase and its rules](docs/concepts/SPEC-DRIVEN-GUIDE.md#phase-spec-the-contract)

</details>

## Fast Lane

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-fast.gif" alt="Cadija drives a faster kart through BRIEF, MAKE and END, and Thiago approves once" width="600">
</p>

For routine changes, such as a button, text or color. You approve once, on a three-line summary, and that ok also commits, locally.

<details>
<summary><strong>See it in chat</strong></summary>

```text
You      feat: move the theme switch into the menu
Cadija   BRIEF   the change, the files and the check   ⏸  you approve
Cadija   MAKE    the change, its tests, a look at the screen
Cadija   END     changelog, local commit, short report
```

**BRIEF** joins SPEC and PLAN, **MAKE** joins CODE and TEST, and **END** delivers the commit.

It takes up to 8 files and about 200 lines. Past that, or on something critical, the agent opens the SPEC.

[What enters the Fast Lane](docs/concepts/SPEC-DRIVEN-GUIDE.md#the-fast-lane-one-stop-for-routine-changes)

</details>

## Install

Ask your agent, in the chat of your project:

```text
Run npx spec-driven-guide here, then read AGENTS.md and follow it.
```

Then say what you want, **in your own words**. The agent says how it read you, and stops before changing your code. [Ways to ask](docs/concepts/SPEC-DRIVEN-GUIDE.md#starting-a-cycle)

In a project with no stack declared, that opens `land:`, which settles the vision, the stack and the scope before any code. [How it runs](docs/reference/CHEATSHEET.md#stack-declaration-land)

An `AGENTS.md` of your own stays, and the guide goes to `AGENTS.sdg.md`, which no agent reads without the line the installer prints.

**You need** git, a current **Node.js LTS** and an agent that reads `AGENTS.md`, such as Claude Code or Codex.

[Install options](docs/reference/CHEATSHEET.md#quick-setup), [confirmed agents](docs/reference/HARNESSES.md) and [models](docs/reference/HARNESSES.md#which-model-to-start-with)

<details>
<summary><strong>Try only the method, with a plugin</strong></summary>

It shows you the plan first, and installs nothing in the project. In Claude Code:

```bash
claude plugin install spec-driven-guide --marketplace thiagocajadev/spec-driven-guide
```

In Cowork and the apps, open **Plugins**, choose **Add marketplace** and enter `thiagocajadev/spec-driven-guide`.

Anthropic's directory lists it too, sometimes in an older version. To update:

```bash
claude plugin update spec-driven-guide@spec-driven-guide
```

</details>

## Meet Cadija

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-building.webp" alt="Cadija, in a dark suit and sunglasses, types on a glowing keyboard" width="220">
</p>

After a new install, **Cadija** makes an entrance and runs the process! Your "secret" agent shows the plan and waits for your yes. In Claude Code, [the guide comes before the memory of the app](docs/concepts/SPEC-DRIVEN-GUIDE.md#guardrails), and what it remembers of the project moves into `.ai/backlog/`.

Say "turn Cadija off" anytime. [More on her](docs/reference/CHEATSHEET.md#instruction-triggers-ai-agent)

<details>
<summary><strong>See her solve what you did not ask</strong></summary>

What she can solve, she solves now, and for the rest she brings alternatives. This request never mentioned the page:

```text
You      fix: the board title counts the done tasks, not the open ones
Cadija   BRIEF   the filter, and the page that describes the bug   ⏸  you approve
Cadija   END     one commit, only with the files she named
```

[How it was measured](docs/reference/CANON-EVAL.md#the-agent-solves-now-what-it-can)

The disguise stays in the chat: code, commits and docs never carry her name. Ask who she is, and she says she is an AI, and which model.

</details>

## AI-Driven mode

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-ai-driven.gif" alt="Thiago approves the package, Cadija delivers two epics and parks the third, and Thiago reads the report" width="600">
</p>

You approve **one package** at the start, and the agent delivers the epics without stopping. Write `ai-driven` after the prefix. [How it works](docs/concepts/SPEC-DRIVEN-GUIDE.md#the-ai-driven-mode-approvals-up-front)

## Guardrails

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-rails.gif" alt="A guardrail on each side of the road holds Cadija's kart each time she drifts" width="600">
</p>

The guide asks for the **file and line** behind each claim.

Most guardrails are instructions; a hook refuses edits before your ok in Claude Code only. [What enforces each guardrail](docs/concepts/SPEC-DRIVEN-GUIDE.md#guardrails)

Every test ran in Claude Code, on Windows. When a request already states every rule, the code comes out the same, and the guide costs 3 times more. [What was measured, and what nobody has](docs/reference/EVIDENCE.md)

> [!IMPORTANT]
> The agent commits only what you approved. **By default, push and release are yours.**

## What gets installed

```text
your-project/
├── AGENTS.md               the router
├── .claude/settings.json   the Claude Code hooks
└── .ai/
    ├── kit/        the instructions, rewritten on install
    └── backlog/    what you and the agent write
```

Commit it: a clone works at once. [Each file, and what else the install touches](docs/reference/PROJECT-STRUCTURE.md)

> [!WARNING]
> `init` and `update` erase edits in `.ai/kit/` and in the router. Your rules go under `## Decisions` in `.ai/backlog/context.md`.

## Maintenance

Ask the agent to update spec-driven-guide. It shows the plan and waits for you.

At session start, a **patch** or **minor** out for 7 days applies alone, and you approve the commit (`SDG_AUTO_UPDATE=off` stops it). A **major** waits for a message that names it.

[Every command, uninstall too](docs/reference/CHEATSHEET.md#maintenance-commands)

<details>
<summary><strong>Full documentation index</strong></summary>

- [Quick Reference](docs/reference/CHEATSHEET.md), [Project Structure](docs/reference/PROJECT-STRUCTURE.md) and [Harnesses](docs/reference/HARNESSES.md)
- [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md): each phase and its rules
- [Migration guides](docs/guides/)
- [Changelog](CHANGELOG.md), [its archive](docs/CHANGELOG-archive.md) and the [Roadmap](docs/ROADMAP.md)
- Evaluations: [what they decided](docs/reference/EVIDENCE.md), [reviewer](docs/reference/REVIEWER-EVAL.md), [audit](docs/reference/AUDIT-EVAL.md) and [canon](docs/reference/CANON-EVAL.md)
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
