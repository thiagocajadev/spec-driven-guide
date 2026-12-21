<!-- prettier-ignore-start -->
<div align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/sdg-logo.svg" alt="Spec-Driven Guide" width="360" height="360">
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

Spec-Driven Guide (SDG) is a guide for working with AI agents. `npx spec-driven-guide` installs markdown instruction files into your project, and the agent you already use reads them. You make the decisions, and the agent follows the process. Each task takes one of two lanes:

- **Spec Lane**: new features, and any change to security, performance, stored data or money. It runs the five phases, SPEC, PLAN, CODE, TEST and END, and you approve the specification and the plan before the agent writes code.

- **Fast Lane**: routine changes, such as a button, a text or a color. It combines the five phases into three steps, and you approve once, on a summary of three lines.

An urgent bug in the login takes the Spec Lane, because the fix touches authentication.

```bash
npx spec-driven-guide
```

You need a current **Node.js LTS**. An agent can run `npx spec-driven-guide init --quick`, which asks no questions. [Quick Setup](docs/reference/CHEATSHEET.md#quick-setup) lists the install flags.

In Claude Code, you can install the guide once, as a plugin. Each new project then gets it on your first request to build something, and a project that already has files gets it when you ask:

```bash
claude plugin marketplace add thiagocajadev/spec-driven-guide
claude plugin install spec-driven-guide@spec-driven-guide
```

Then open the agent chat and say what you want to build, in your own words. The shortcut is `land: <your vision>`. It works with any harness that reads `AGENTS.md`, such as Claude Code, Codex and Antigravity. [Harnesses](docs/reference/HARNESSES.md) lists the confirmed ones.

If this is your first time here, read from the top: each topic has a short example. If you came to change the instruction set, start at [What gets installed](#what-gets-installed).

<!-- prettier-ignore-start -->
<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/dev-desk-typing.webp" alt="Thiago, the developer, typing at the desk" width="220" height="220"><br>
      <strong>Thiago</strong>, the developer<br>
      Decides what to build and approves each step.
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-planning.webp" alt="Cadija, the agent, pointing at the plan checklist" width="220" height="220"><br>
      <strong>Cadija</strong>, the “secret” agent<br>
      Follows the guide: writes the spec, plans, codes and tests, and stops at every gate.
    </td>
  </tr>
</table>
<!-- prettier-ignore-end -->

<details>
<summary><strong>Fundamental concepts</strong></summary>

| Concept     | What it is                                                                                                                                     |
| :---------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cycle**   | One unit of work, such as a feature or a fix. You close it by saying so (or `end:`) in the Spec Lane, and the Fast Lane closes with its commit |
| **Phase**   | One of the five steps of a cycle: SPEC, PLAN, CODE, TEST, END                                                                                  |
| **Skill**   | A ruleset for one domain, loaded only when the cycle needs it                                                                                  |
| **Flavor**  | The architectural shape of the project, chosen at install                                                                                      |
| **Kit**     | `.ai/kit/`, the instructions the CLI installs                                                                                                  |
| **Backlog** | `.ai/backlog/`, what you and the agent write about the project                                                                                 |
| **Harness** | The tool that runs the agent, such as Claude Code or Codex                                                                                     |

</details>

## Say what you want

Write to the agent **in your own words**. It works out what kind of work you mean, tells you how it read the request, and stops before it changes your code. If it read you wrong, say so in plain words.

| You write                                         | What the agent does                                                               |
| :------------------------------------------------ | :-------------------------------------------------------------------------------- |
| "would a dark mode be worth it?"                  | Gives you its opinion and offers to start. No file changes                        |
| "the save button should read Save changes"        | Writes a BRIEF, the summary of three lines you approve                            |
| "the login accepts an empty password"             | Writes a SPEC, the full specification, because the login is critical              |
| "I want to build a booking app", in a new project | Gets to know the project first: the vision, the stack and the first tasks         |
| `spec <request>` or `brief <request>`             | Takes the lane you named. A critical change asked as a BRIEF still opens the SPEC |

```text
You      the login accepts an empty password
Cadija   Understood: a fix, with a full SPEC, because it touches the login
Cadija   SPEC: the cause, the contract and the checklist   ⏸  you approve
```

In a new project, she opens each conversation with a hello to you by name, in the language you write in. Prefer something more serious? Say "turn Cadija off", and only you stop seeing her.

In that first conversation she also says which **language** the project keeps for its docs, screen text and commits, and writes it in one line of `context.md`. It can be any language, and you change it by asking. The code stays in English.

Already use the guide in a project? It gets both by asking: say "turn Cadija on" and "this project is in Japanese".

### Prefixes are shortcuts

Know exactly what you want? Start the message with a prefix, the way you write a commit message, and the agent skips the guess.

| You type | What comes back                                                                |
| :------- | :----------------------------------------------------------------------------- |
| `land:`  | The project's vision, its stack and the first tasks                            |
| `feat:`  | A new feature, or a change to one                                              |
| `fix:`   | The cause, the fix, and a test that holds it                                   |
| `docs:`  | Documentation                                                                  |
| `audit:` | The gaps between the project and its rules, as tasks                           |
| `end:`   | The changelog and the commit, for your approval. `end: release` cuts a version |

**Learn more:** [Starting a cycle](docs/concepts/SPEC-DRIVEN-GUIDE.md#starting-a-cycle) · [Every trigger](docs/reference/CHEATSHEET.md#instruction-triggers-ai-agent)

## Spec Lane

You and the agent agree on **what to build** before any code. It stops at each ⏸ and waits for you.

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-spec.gif" alt="Cadija drives a kart through five gates, SPEC, PLAN, CODE, TEST and END, and Thiago approves at four of them" width="600">
</p>

```text
You      feat: sign in with Google
Cadija   SPEC   goal, contract and checklist           ⏸  you approve
Cadija   PLAN   three small tasks, in order            ⏸  you approve
Cadija   CODE   task by task, following the plan
Cadija   TEST   checklist, tests and lint pass         ⏸  you review, then say "close it"
Cadija   END    changelog, backlog and commit          ⏸  you approve
```

> [!IMPORTANT]
> The agent commits what you approved, and it never pushes. The push and the release are yours.

**Learn more:** [Each phase and its rules](docs/concepts/SPEC-DRIVEN-GUIDE.md#phase-spec-the-contract) · [The cycle, animated](https://specdrivenguide.org)

## Fast Lane

It is spec-driven too. **BRIEF** joins SPEC and PLAN, **MAKE** joins CODE and TEST, and **END** delivers the commit.

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-fast.gif" alt="Cadija, in a yellow helmet, drives a faster kart through BRIEF, MAKE and END, and Thiago approves once, at BRIEF" width="600">
</p>

```text
You      feat: move the theme switch into the menu
Cadija   BRIEF   the change, the files and the check   ⏸  you approve
Cadija   MAKE    the change, its tests, a look at the screen
Cadija   END     changelog, local commit, short report
```

It takes up to 8 files and about 200 lines. When the change grows past that, or touches something critical, the agent stops and opens the SPEC.

> [!TIP]
> Answer a BRIEF with `spec` to take the Spec Lane that time, or say "always the spec lane" to keep it.

**Learn more:** [What enters the Fast Lane](docs/concepts/SPEC-DRIVEN-GUIDE.md#the-fast-lane-one-stop-for-routine-changes)

## AI-Driven mode

You approve **one package** at the start, and the agent delivers the epics without stopping in between. Write `ai-driven` after the prefix.

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-ai-driven.gif" alt="Thiago approves the package, Cadija takes two epics through CODE, TEST and END, parks the third with a question, and Thiago reads the report" width="600">
</p>

```text
You      feat: ai-driven the three epics below
Cadija   a package with 3 SPECs and 3 PLANs            ⏸  you approve
Cadija   epic 1 ✔   epic 2 ✔   epic 3 parked: it needs a decision from you
Cadija   final report                                  ⏸  you audit
```

**Learn more:** [The AI-Driven mode](docs/concepts/SPEC-DRIVEN-GUIDE.md#the-ai-driven-mode-approvals-up-front)

## Guardrails

What the agent says about your code carries the **file and line** it came from. What it did not check, it marks.

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-rails.gif" alt="Cadija drives a kart on a road with a guardrail on each side; she drifts into each rail, the rail holds the kart, and she steers back to the middle" width="600">
</p>

```text
Cadija   The session lasts 30 minutes (src/auth/session.ts:42)
Cadija   Refresh token: I did not check, so it is unverified
```

Some guardrails are text the agent follows. Others are checks that refuse, such as `audit` and the git hooks you choose to wire.

**Learn more:** [The guardrails, and what enforces each](docs/concepts/SPEC-DRIVEN-GUIDE.md#guardrails)

## What gets installed

```text
your-project/
├── AGENTS.md       the router, read in every session
└── .ai/
    ├── kit/        the instructions, rewritten on every install
    └── backlog/    what you and the agent write about the project
```

The agent reads `AGENTS.md`, the project brief, the stack and the session file in every session, and loads the rest when a cycle needs it. You commit it with the project, apart from two local files, so a clone works with nothing to install.

> [!WARNING]
> An edit inside `.ai/kit/` is lost on the next install. Write your own rules under `## Decisions` in `.ai/backlog/context.md`.

**Learn more:** [Every file and when it loads](docs/reference/PROJECT-STRUCTURE.md)

## Maintenance

Ask the agent in chat. It shows the plan and waits for you.

```text
You      update spec-driven-guide
Cadija   the new version, its changelog and the files that leave   ⏸  you approve
Cadija   kit updated, audit green
```

By default, **patch** and **minor** releases apply on their own between cycles, some days after they come out, and you approve the commit. A **major** waits for a message that names it. To check the project at any time:

```bash
npx spec-driven-guide audit
```

**Learn more:** [Maintenance commands and auto-update](docs/reference/CHEATSHEET.md#maintenance-commands)

## Reference

Start with the [Quick Reference](docs/reference/CHEATSHEET.md), with every flag and trigger on one page.

<details>
<summary><strong>Full documentation index</strong></summary>

- [Project Structure](docs/reference/PROJECT-STRUCTURE.md): every generated file, when the agent reads it, and what loading it costs
- [Harnesses](docs/reference/HARNESSES.md): the harnesses that read `AGENTS.md`, each with its condition and its official page
- [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md): each phase, its rules, and the diagram of its gates and loops
- [Roadmap](docs/ROADMAP.md): the milestones shipped, one major at a time
- [Changelog](CHANGELOG.md): the releases of the current major, with [the archive](docs/CHANGELOG-archive.md) holding every earlier one back to v0.x
- [Migration guides](docs/guides/): one per breaking release that needs manual steps
- [Reviewer evaluation](docs/reference/REVIEWER-EVAL.md): how the fresh-context reviewer was tested against planted defects, and what a review costs
- [Audit evaluation](docs/reference/AUDIT-EVAL.md): the briefs that audit the canon against its copies, how a round is scored, and when one is worth its cost
- [Canon evaluation](docs/reference/CANON-EVAL.md): what a headless agent delivers under each version of the kit, scenario by scenario, and what a round costs
- [Anti-slop survey](docs/research/ANTI-SLOP-SURVEY.md): what published guidance and tooling exist against AI slop, what the kit enforced of it at the time, and the gaps it found
- [Credits and Philosophies](docs/reference/REFERENCES.md): project influences and research credits

</details>

## Make it yours

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-delivering.webp" alt="Cadija delivering the finished code in a box with an approval seal" width="200" height="200">
</p>

Adjust the guide: clone it, fork it and change it to fit your team. Contributions are welcome.

The code and the guide are under the [ISC license](LICENSE). The characters, such as Cadija and Thiago, are not: [CHARACTERS.md](CHARACTERS.md) says how you can use them.

> [!NOTE]
> The guide is maturing and keeps improving with each release. Review and adjust the installed rules to fit your team's standards before relying on them.

<p align="center">
  <em>“Avoid the complex; prefer the simple and sophisticated.”</em><br>
  <a href="https://thiagocaja.dev"><strong>thiagocaja.dev</strong></a>
</p>
