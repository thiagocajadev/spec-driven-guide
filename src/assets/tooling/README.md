# Tooling

Pre-made scripts and hooks. **In Claude Code, `approval-guard`, `shell-watch`, `browser-watch`,
the greeting, `guide-first` and `plan-reminder` come on by default.** No other hook of Claude Code, linter or CI file does. The cycle
itself runs a few scripts, such as `check-update.mjs` at session start.
`spec-driven-guide init` copies these files into `.ai/kit/tooling/`: no devDep is added,
`package.json` gains only the `bump` script of [bump](recipes/bump.md), and the one git hook
it writes is a `.husky/pre-push` line that runs `npm test`, only where `.husky/`
already exists and the project has a `test` script to run (`--no-bump` skips both). An install also removes a `package.json`
script that only ran `prune-backlog.mjs`, which left the kit. Activate on demand with agent assistance or manually.

The kit carries what runs and leaves out the tests: no `*.test.mjs` and no
`hooks/fixtures/` reach `.ai/kit/`, and the published package leaves them out
too. Where a recipe names a test, it names the one in the spec-driven-guide
repository, where `npm test` runs it.

## Recipes

One file per recipe. Open only the one you need.

### Hooks and agents

| Open                                        | When you want to                                              | It covers                                                                                      |
| :------------------------------------------ | :------------------------------------------------------------ | :--------------------------------------------------------------------------------------------- |
| [git-guard](recipes/git-guard.md)           | refuse a push, a discard or a history rewrite                 | `hooks/git-guard.mjs` with its `git-guard-*.mjs` parts; Activate git-guard hook                |
| [approval-guard](recipes/approval-guard.md) | refuse an edit before your approval                           | `hooks/approval-guard.mjs`; Activate approval-guard hook                                       |
| [shell-watch](recipes/shell-watch.md)       | be told when a command writes a file before your approval     | `hooks/shell-watch.mjs`; Activate shell-watch hook                                             |
| [browser-watch](recipes/browser-watch.md)   | be told when the agent acts in a browser before your approval | `hooks/browser-watch.mjs`; Activate browser-watch hook                                         |
| [context-guard](recipes/context-guard.md)   | save the checkpoint before a long conversation compacts       | `hooks/context-guard.mjs`, `scripts/context-guard-suggestion.mjs`; Activate context-guard hook |
| [greeting](recipes/greeting.md)             | greet in each new conversation                                | `scripts/greet.mjs`; Activate greeting hook                                                    |
| [guide-first](recipes/guide-first.md)       | put the guide before what the app remembers                   | `hooks/guide-first.mjs`; Activate guide-first hook                                             |
| [plan-reminder](recipes/plan-reminder.md)   | end a task list at your approval, and title the conversation  | `hooks/plan-reminder.mjs`; Activate plan-reminder hook                                         |
| [writing-lint](recipes/writing-lint.md)     | catch weak writing in Markdown                                | `hooks/writing-lint.mjs`; Activate writing-lint hook                                           |
| [reviewer-agent](recipes/reviewer-agent.md) | review a change in a fresh context                            | `agents/reviewer.<harness>.*`; Activate reviewer agent                                         |

### Commits, releases and CI

| Open                                                | When you want to                                     | It covers                                                                                                                                                         |
| :-------------------------------------------------- | :--------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [commit-hooks](recipes/commit-hooks.md)             | check each commit for secrets, scope and its message | `husky/`, `scripts/check-secrets.mjs`, `scripts/check-scope.mjs`; Activate the commit hooks                                                                       |
| [dependencies](recipes/dependencies.md)             | refuse a dependency the registry does not know       | `scripts/check-dependencies.mjs` with its `check-dependencies-*.mjs` parts, and `scripts/dependency-manifests.mjs` with a `dependency-manifests-*.mjs` per format |
| [kit-audit-ci](recipes/kit-audit-ci.md)             | check the committed kit on every pull request        | `github-actions/kit-audit.yml`; Audit the committed kit in CI                                                                                                     |
| [derived-versioning](recipes/derived-versioning.md) | let CI cut the releases                              | `github-actions/release-please.yml`; Activate derived versioning (GitHub Actions)                                                                                 |
| [bump](recipes/bump.md)                             | raise the version by hand                            | `scripts/bump.mjs`; Wire scripts as npm commands                                                                                                                  |
| [learned-union](recipes/learned-union.md)           | merge the lessons of a team without conflicts        | `learned.md`; Merge `learned.md` by union (teams)                                                                                                                 |

### Code and interface

| Open                                    | When you want to            | It covers                                                                        |
| :-------------------------------------- | :-------------------------- | :------------------------------------------------------------------------------- |
| [eslint](recipes/eslint.md)             | enforce the code style      | `eslint-config/`, `eslint-rules/`; Activate ESLint rules                         |
| [biome](recipes/biome.md)               | start from a Biome baseline | `biome/biome.json`; Activate Biome                                               |
| [line-endings](recipes/line-endings.md) | keep one line ending        | `line-endings/`; Activate line endings                                           |
| [ui-checks](recipes/ui-checks.md)       | check and capture a screen  | `scripts/check-ui.mjs` with its `check-ui-*.mjs` parts, `scripts/capture-ui.mjs` |

### What the cycle runs

| Open                                      | When you want to                               | It covers                                                                                  |
| :---------------------------------------- | :--------------------------------------------- | :----------------------------------------------------------------------------------------- |
| [auto-update](recipes/auto-update.md)     | see how the kit updates itself, or turn it off | `scripts/check-update.mjs`, `scripts/auto-update-policy.mjs`                               |
| [cycle-scripts](recipes/cycle-scripts.md) | see what the agent runs on its own             | `scripts/`: `recall-backlog`, `check-citations`, `session-mode`, `set-flavor`, `text-file` |
