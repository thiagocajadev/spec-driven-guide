# Changelog

This file carries the releases of the current major. When the next major ships, these entries move to [docs/CHANGELOG-archive.md](docs/CHANGELOG-archive.md), which holds every earlier release back to v1.0.0.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

### Fixed

## [15.0.1] - 2026-12-27

### Fixed

- **What you open for good stays open in the next conversation.** After "you can do everything on your own", a small change in a new conversation still stopped to ask: the Fast Lane never looked at `.ai/backlog/guardrails.md`. Four texts also said that only an AI-Driven run commits without a new ok.
- **The pages say what the guardrails hook sees.** It stops a push or an edit with no ok on record. A plain commit, and a file that a shell command writes, pass unseen. The concept guide said it covered the commit.

## [15.0.0] - 2026-12-27

### Added

- **BREAKING CHANGE: your ok always opens the action.** Say "push it", and the agent pushes; say "pushes are free from now on" or "you can do everything on your own", and it stops asking. What waits for you is in one file, `.ai/backlog/guardrails.md`, which any agent reads and no update changes. The agent does the work you allowed and never hands the command back. [Migration to v15](docs/guides/MIGRATION-v15.md) has the steps.
- **One optional hook, for Claude Code and Codex.** `npx spec-driven-guide hooks --for <app>` turns it on and `--off` takes it out. It reads the same file before a command or an edit, is silent on what you allowed, and reminds an agent that forgot to ask or to record. It is off after the install. It does not see a click in a browser.

### Removed

- **BREAKING CHANGE: the hooks of Claude Code.** `git-guard`, which refused a push you had asked for, leaves with `approval-guard`, `shell-watch`, `browser-watch`, `guide-first`, `plan-reminder`, `context-guard` and the greeting hook. An update takes their entries out of the settings before it replaces the kit, and keeps yours. The install writes in no folder of an app. Without a hook, a habit in the memory of the app skipped the ok in 2 of 35 test runs, and in none of 52 with `guide-first` on.
- **BREAKING CHANGE: `npx spec-driven-guide permissions` and the reviewer adapters.** The permissions of an app are between you and the app. The reviewer is now one text for any harness that defines subagents in a file.

### Fixed

- **The agent no longer says that a push, a release or a merge is yours to run.** Six texts of the guide told it to hand the command back even after your ok.
