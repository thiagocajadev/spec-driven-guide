# Harnesses that read AGENTS.md

`spec-driven-guide` writes one governance file, `AGENTS.md`, at the repository root, and any harness that reads it gets the cycle as instructions.

This page lists the harnesses whose official documentation says how they read `AGENTS.md`, with the condition each one sets. A developer choosing a harness reads the first table; a contributor updating this page reads How this list is kept.

What is verified is that each harness loads the file. Only Claude Code was played by an agent in [the evaluations](EVIDENCE.md), and only it has the hooks.

Verified against each vendor's official documentation on 2026-12-19. Harnesses change often, so the vendor page linked in each row is the source when the two disagree.

## Fundamental concepts

| Concept          | What it is                                                                                                                                               |
| :--------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Harness**      | The agent program around the model: it reads the context files, runs the tools and asks for permission. Claude Code, Codex and Antigravity are harnesses |
| **Context file** | A markdown file the harness loads into every session as instructions: `AGENTS.md`, or a file of its own such as `CLAUDE.md` or `GEMINI.md`               |
| **Model**        | The language model the harness calls. The model never reads `AGENTS.md` itself; the harness hands it the text                                            |

## Reads AGENTS.md with no setup

| Harness        | Condition                                                                                                                                                                                                                                                                                                              | Official page                                                                                           |
| :------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ |
| Claude Code    | Reads it while no `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` exists in the working directory or above. With one of your own, use one of the three ways below the table. The version matters too, as said below. Your personal `~/.claude/CLAUDE.md` [does not hide it](#a-personal-claudemd-in-claude-code) | [Memory](https://code.claude.com/docs/en/memory)                                                        |
| Codex          | Reads every `AGENTS.md` from the Git root down to the working directory; an `AGENTS.override.md` replaces the `AGENTS.md` of its folder                                                                                                                                                                                | [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)                               |
| GitHub Copilot | The cloud agent, the CLI and VS Code read it                                                                                                                                                                                                                                                                           | [Custom instructions support](https://docs.github.com/en/copilot/reference/custom-instructions-support) |
| Antigravity    | Reads `AGENTS.md` and `GEMINI.md` together, from the project folder up to the repository root                                                                                                                                                                                                                          | [Rules](https://antigravity.google/docs/rules)                                                          |
| Grok Build     | Reads it at the root and in subfolders. `cursor.com/docs` redirects to its documentation                                                                                                                                                                                                                               | [Rules](https://docs.grok.com/build/agents-window/rules)                                                |
| Devin Desktop  | Reads it as an always-on rule. [Formerly Windsurf](https://devin.ai/desktop): `windsurf.com` redirects to Devin Desktop                                                                                                                                                                                                | [AGENTS.md](https://docs.devin.ai/desktop/cascade/agents-md)                                            |
| OpenCode       | Reads `CLAUDE.md` only in a folder without an `AGENTS.md`                                                                                                                                                                                                                                                              | [Rules](https://opencode.ai/docs/rules/)                                                                |
| Kiro           | Always included, at the workspace root and in subfolders                                                                                                                                                                                                                                                               | [Steering](https://kiro.dev/docs/steering/)                                                             |
| Amp            | Reads it in the working directory and above, up to `$HOME`, and in a subfolder when it reads a file there                                                                                                                                                                                                              | [AGENTS.md](https://ampcode.com/docs/customize/agents-md)                                               |
| Factory Droid  | Reads every `AGENTS.md` from the working directory up to the Git root, at startup and when it discovers one in a folder it works in                                                                                                                                                                                    | [AGENTS.md](https://docs.factory.com/cli/configuration/agents-md)                                       |
| Qwen Code      | Reads an existing `AGENTS.md`                                                                                                                                                                                                                                                                                          | [Memory](https://qwenlm.github.io/qwen-code-docs/en/users/features/memory/)                             |
| Kimi Code CLI  | Reads `AGENTS.md` or `.kimi-code/AGENTS.md` in the project                                                                                                                                                                                                                                                             | [Agents](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/agents.html)                     |
| Hermes Agent   | Loads one kind of project context file per session, and a `.hermes.md` or an `AGENTS.override.md` comes before `AGENTS.md`                                                                                                                                                                                             | [Context files](https://hermesagent.com/docs/user-guide/features/context-files)                         |
| Junie          | Looks for `.junie/AGENTS.md` before the root `AGENTS.md`                                                                                                                                                                                                                                                               | [Guidelines and memory](https://junie.jetbrains.com/docs/guidelines-and-memory.html)                    |
| Zed            | Uses the first file it finds in its list, and `.rules`, `.cursorrules` and other files come before `AGENTS.md`                                                                                                                                                                                                         | [Instructions](https://zed.dev/docs/ai/instructions)                                                    |

**Claude Code with a `CLAUDE.md` of your own.** Three ways make it read `AGENTS.md` too:

- An `@AGENTS.md` line (`@../AGENTS.md` inside `.claude/`), at the top by convention. One import among `CLAUDE.md`, `.claude/CLAUDE.md` and `CLAUDE.local.md` is enough, and `init` warns when the project has none.
- `CLAUDE.md` as a symlink to `AGENTS.md`.
- The Project instructions setting at `claude-md-and-agents-md` in your personal settings, which reads both files. Project settings ignore it.

**An older Claude Code** does not read `AGENTS.md` and needs a `CLAUDE.md` with that import. The Memory page names the first version that reads it.

## Reads AGENTS.md after one line of configuration

| Harness    | Configuration                                                                                                                                                       | Official page                                          |
| :--------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------- |
| Gemini CLI | `settings.json`: `{ "context": { "fileName": ["AGENTS.md", "GEMINI.md"] } }`. Google replaced it with Antigravity CLI for unpaid and Google One users on 2026-06-18 | [GEMINI.md](https://geminicli.com/docs/cli/gemini-md/) |

Other harnesses may read `AGENTS.md` too. A harness enters these tables once its official documentation says how it reads the file.

## A personal CLAUDE.md in Claude Code

A personal `~/.claude/CLAUDE.md` does not hide a project's `AGENTS.md`. The [Memory](https://code.claude.com/docs/en/memory) page says so, and Claude Code loads both.

The exception is a session started with `--setting-sources project` in a project below the home folder: it loads the personal file as if it were a project one, and `AGENTS.md` stays out with no warning.

Measured on 2026-12-19 with Claude Code 2.1.346 on Windows, in projects with the kit installed by `init --quick`. The table says whether the first request of a headless session carried the router of `AGENTS.md`:

| Settings loaded                  | Project below the home folder | Project outside it |
| :------------------------------- | :---------------------------- | :----------------- |
| Default                          | Yes                           | Yes                |
| `--setting-sources user,project` | Yes                           | Yes                |
| `--setting-sources project`      | **No**                        | Yes                |

With no personal `CLAUDE.md`, all six cases carried it. The home folder was a temporary one with empty settings, and a local server recorded the request in place of the model.

A script that starts `claude` with `--setting-sources project` keeps the kit by passing `user,project`, which also loads your personal settings. `init` gives no warning, since it cannot see the flags of a later session.

## Which model to start with

With Claude, start with Sonnet at medium effort, and go up only when it gets stuck.

- **What was measured.** On 2026-12-26, `claude-sonnet-5-6` at medium effort got every hidden test right in 12 of 12 runs of the two hardest tasks written so far, six with the guide and six without. Opus passed the same checks as Sonnet on the two scenarios both played, at 1.8 and 2.7 times the cost. [The lighter guide](CANON-EVAL.md#the-lighter-guide)
- **When to go up.** The same check failed three times, the agent says it cannot prove its plan, or a review finds a wrong result that the tests let through. Try a higher effort or Opus on that task, then come back. This is advice, not a measurement: no task has defeated Sonnet in the tests yet.
- **Two models in one task.** Opus to plan and Sonnet to write the code is not worth setting up for a request like these. The one run of it got everything right, for 1.52 USD against 0.59.

Nobody has compared the models of other companies with this guide.

## Models inside a harness

A model gateway or a model plan changes the model, not the harness. The harness reads `AGENTS.md` the same way whichever model answers.

Moonshot (Kimi), DeepSeek, MiniMax and Alibaba (Qwen) each document how to run their models inside Claude Code through an Anthropic-compatible endpoint, and Z.ai (GLM) says its plan works there. Z.ai and Alibaba also name Codex and OpenCode, and Moonshot names Codex.

- [Z.ai, GLM Coding Plan](https://docs.z.ai/devpack/overview)
- [Moonshot, Claude Code](https://platform.kimi.ai/docs/guide/claude-code-kimi.md)
- [DeepSeek, Claude Code integration](https://api-docs.deepseek.com/quick_start/agent_integrations/claude_code/)
- [MiniMax, Claude Code](https://platform.minimax.io/docs/m-plan/claude-code.md)
- [Alibaba Cloud Model Studio, Coding Plan](https://www.alibabacloud.com/help/en/model-studio/coding-plan)

OpenRouter works the same way, and documents it [for Claude Code](https://openrouter.ai/docs/cookbook/coding-agents/claude-code-integration.md).

## What depends on the harness

The cycle itself needs only `AGENTS.md`. These pieces are tied to a harness. In Claude Code, `approval-guard`, `shell-watch`, `browser-watch`, `guide-first`, `plan-reminder` and the greeting come on with the install:

- **`git-guard`, `approval-guard`, `shell-watch`, `browser-watch`, `context-guard`, `guide-first`, `plan-reminder` and `writing-lint`** run in Claude Code alone. `guide-first` sends the agent to the guide even where a `CLAUDE.md` keeps `AGENTS.md` from loading, and has it move what the app remembers of the project into the backlog. The greeting hook also runs in Claude Code alone; elsewhere the agent runs `greet.mjs` itself, and can skip it. The `pre-commit` and `commit-msg` hooks work in every harness, since git runs them.
- **`npx spec-driven-guide permissions`** reads the settings files of Claude Code. On any other harness it finds no rule.
- **The fresh-context reviewer** ships an adapter for some of the harnesses that define subagents in a file: [the reviewer recipe](../../src/assets/tooling/recipes/reviewer-agent.md#activate-reviewer-agent) lists them. On any other, run the review in a new session.

## Who can name a conversation

The router asks the agent to title an untitled conversation at its first BRIEF or SPEC, as `BRIEF - <up to five words>` or `SPEC - <up to five words>`, and Phase SPEC opens with the same request. In Claude Code, the `plan-reminder` hook asks once more when the agent posts a task list. The rule takes effect only where the harness gives the agent a way to rename, and elsewhere the agent says nothing. Read on 2026-12-19:

| Harness                  | Who names the conversation                                                                                       | Official page                                                                                        |
| :----------------------- | :--------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| Claude Code, desktop app | The developer, or Claude when asked. The page does not say whether Claude may rename the conversation it runs in | [Desktop](https://code.claude.com/docs/en/desktop)                                                   |
| Claude Code, terminal    | The developer, with `/rename` or `--name`, or a hook that returns `sessionTitle`; else Claude Code titles it     | [Sessions](https://code.claude.com/docs/en/sessions), [Hooks](https://code.claude.com/docs/en/hooks) |
| Codex CLI                | The developer, with `/rename`                                                                                    | [Commands](https://learn.chatgpt.com/docs/developer-commands.md?surface=cli)                         |

## How this list is kept

A row needs the vendor's own documentation page, read on the date at the top. A harness drops out when its vendor shuts it down or its documentation stops describing `AGENTS.md`, and a renamed harness keeps one row under its current name.
