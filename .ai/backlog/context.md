# spec-driven-guide: CLI that installs AI governance into any project

stack: Node.js (current LTS, minimum in `engines.node`), ESM, no runtime dependency
pattern: Revealing Module, installed kit in `.ai/kit/`
entry: src/engine/bin/index.mjs

## Commands

> Phase TEST runs these by name. Without them the agent rediscovers the build on every cycle.

test: `npm test`
test one: `node --import ./tests/support/clear-git-environment.mjs --test <path>`
lint: `npm run lint` (`npm run lint:fix` to auto-fix)
build: `npm run build`
links: `npm run links` (every relative link and anchor in the docs; `npm run gate` leaves it out, so run it after a change to a document)
ssot: `npm run ssot` (the canon agreement tests plus the self-audit: every rule restated outside its source, held to it)
gate: `npm run gate` (npm audit + lint + test + self-audit; CI adds the dependency check, a clean re-install diff and `--strict`)
plugin: `npm run build:plugin` (writes the Fast Lane into the skill of `plugins/spec-driven-guide/`, from `fast-lane.md`). Run it when that file changes: a test fails while the two differ. The plugin holds text only, installs nothing and has a version of its own in `plugin.json`, raised by hand when its text changes, since Claude Code updates an installed plugin by that number.
eval: `npm run eval:canon` (scores the kit by what an agent delivers; spends the Claude subscription, so ask Thiago first, with the cost in runs and plan usage. The dollars it prints are list price, not a charge, and `--max-cost` is a safety limit)
release: `manual`. Single maintainer. Entries gather under `[Unreleased]`, and the bump runs locally only when Thiago asks for a release, whose commit carries the version. `npm publish` shows `README.md` on the package page, because it is the only README at the root: the Portuguese one lives in `docs/`. See `versioning.md`, `VersionControl`.
bump: `npm run bump <type>`
eol: `lf`, declared by `.gitattributes` (`* text=auto eol=lf`), `.editorconfig` and `.prettierrc`. This repository's checkout is LF, `core.autocrlf` included. The kit is not: it runs in projects that may have no `.gitattributes`, so code under `src/` reads text only through `TextFile` (`src/assets/tooling/scripts/text-file.mjs`) and rewrites a project file in its own format; `text-file.test.mjs` fails on a raw text read.
language: en. What people read follows it: docs, changelog entries, screen text and commit descriptions. Code, names, branches (`ai-driven/<slug>` included), comments, tests, commit types and changelog section names stay in English. The two documents in Portuguese are named under `## Partner`.

## Decisions

- Extracted from private monorepo (sdg-agents)
- **Rename**: package, binary and repository are `spec-driven-guide`.
  `sdg-agents` is deprecated on npm and stays installable. `SDG` remains the
  internal acronym: `sdg-*` commands and the `AGENTS.sdg.md` sidecar.
  GitHub topics, description and homepage are applied on the
  repository settings, not in a tracked file.
- **SSOT**: `src/assets/skills/*` (skill units) + `src/assets/instructions/{commands,templates,flavors,competencies}` (non-skill rulesets). `.ai/kit/` is their installed copy, written by `init` and `update` and repaired by `restore`; a consumer commits it, while this repository, its source, keeps it out of git with its own `.gitignore` line and rebuilds it with `npm run dev -- init --quick`. Never edit it. `.ai/backlog/` is this project's own memory and is versioned.
- **Router identity**: project is a router, not a knowledge dump. `AGENTS.md` = minimal registry; skills load on demand per cycle phase (`code-style.md` always in Phase CODE; others by domain).
- **One root file**: `AGENTS.md` only. Claude Code and the other harnesses read it natively, and Claude Code skips it while a `CLAUDE.md` or `CLAUDE.local.md` sits in the project or above it, so the CLI never writes one and removes the pointer earlier releases left.
- **No harness, and the ok opens the action** (2026-12-27, developer): the guide depends on no harness. Nothing outside `AGENTS.md` and `.ai/` controls the agent, and the developer's ok in the chat always opens the action, once or for good. Rules live in `.ai/backlog/guardrails.md`; the one hook is off until asked for, reads that file and never refuses an allowed action. Pinned by `no-harness-coupling.test.mjs`, `guardrail-switch.test.mjs`, `guardrails.test.mjs` and `canon-copies.test.mjs`.
- AGENTS.md content assembled in instruction-assembler.mjs
- workflow.md template = Working Protocol (SPEC/PLAN/CODE/TEST/END)
- Named exports only, never export default
- No abbreviations: req→request, res→response, ctx→context
- **Knowledge Triad**: `.ai/backlog/learned.md` (patterns) and `.ai/backlog/troubleshoot.md` (logs) for expertise persistence
- **Maintainer Mode Sync**: drift detection between `.ai/kit/` and `src/assets/` for the CLI project itself, both ways, failing when the kit is absent.
- **Honest checks**: a check with nothing to inspect reports skipped, never passed, and the audit exits non-zero on any gap. A vacuous pass is the defect this project exists to prevent.
- **Ceilings rise with the product**: Thiago, in chat on 2026-12-13: "se precisar subir teto, sem problema. a regra é: melhora o produto, vamos subir. poda só depois quando necessario no caso de performance ou obsolecencia". A byte or count ceiling in this repository rises to the measured size, rounded up to the next ten, whenever the growth improves the product; he approves those raises in advance, and the commit still names each one in a `Ceiling-Approved: <CONSTANT>` trailer, which the ratchet test reads. Text is cut only for performance or obsolescence, never to fit a ceiling. The line records his chat approval and binds this repository only; the shipped canon keeps approval by name for every project that installs the kit.
- **Nothing left over**: Thiago, in chat on 2026-12-13: "não deixe pendências aqui, fecha e commita sempre. Se eu não responder algo que precisa, não deixe passar". A cycle ends with every change in a local commit, CI checked, and merged branches and worktrees removed, all by the agent. Only what needs him goes back to him, with the reason: a credential, a decision. A question he left unanswered is asked again.
- **Fixed before the next step**: Thiago, in chat on 2026-12-21: "achou coisa errada, é pra resolver antes. pra passar limpo antes de avançar". A known error is fixed before the agent offers a push, a release or a submission. When the fix needs his word, that is the question to ask, not the next step.
- **Rules live in the repository**: Thiago, in chat on 2026-12-24: "a regra na memoria se perde facil. isso tem que ta no SDG pra nao se perder". A rule he gives goes to a skill of the kit when it serves every project, and to this file when it serves this one alone.
- **One-Line Entry Point Mandate**: entry points (`run`/`start`/`init`) are **headline callers**: body is either (a) single-statement side-effect form `await call();` OR (b) canonical 2-statement form `const X = call(); return X;`. Forbidden: ternary on return line, any logic. Enforced by `validateSlaCompliance` shape detector (no length-only check) and aliased through `Pure entry point` checklist label.
- **A made-up address in a test uses our own domain**: `specdrivenguide.org`, with a subdomain for an invented site. `.example`, `.test` and `.invalid` stay where a test needs an unrelated host.

## Security baseline

OWASP Top 10:2025 and ASVS 5.0.0, read on 2026-12-25. A local CLI and its hooks: no server, no login, no stored personal data. Threats that matter: a secret in a commit, a command run with no ok, a file of the developer lost.

## Partner

agent: Cadija

Thiago is the Dev founder. Communication in chat Portuguese Brazilian. On project only English, with two exceptions that a test keeps alike with their English originals: `docs/README.pt-BR.md` and `docs/concepts/SPEC-DRIVEN-GUIDE.pt-BR.md`.
