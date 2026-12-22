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
ssot: `npm run ssot` (the canon agreement tests plus the self-audit: every rule restated outside its source, held to it)
gate: `npm run gate` (npm audit + lint + test + self-audit; CI adds the dependency check, a clean re-install diff and `--strict`)
plugin: `npm run build:plugin` (writes the Fast Lane into the skill of `plugins/spec-driven-guide/`, from `fast-lane.md`). Run it when that file changes: a test fails while the two differ. The plugin holds text only, installs nothing and has a version of its own in `plugin.json`, raised by hand when its text changes, since Claude Code updates an installed plugin by that number.
eval: `npm run eval:canon` (scores the kit by what an agent delivers; spends the Claude subscription, so ask Thiago first)
release: `manual`. Single maintainer. Entries gather under `[Unreleased]`, and the bump runs locally only when Thiago asks for a release, whose commit carries the version. `npm publish` shows `README.md` on the package page, because it is the only README at the root: the Portuguese one lives in `docs/`. See `versioning.md`, `VersionControl`.
bump: `npm run bump <type>`
eol: `lf`, declared by `.gitattributes` (`* text=auto eol=lf`), `.editorconfig` and `.prettierrc`. This repository's checkout is LF, `core.autocrlf` included. The kit is not: it runs in projects that may have no `.gitattributes`, so code under `src/` reads text only through `TextFile` (`src/assets/tooling/scripts/text-file.mjs`) and rewrites a project file in its own format; `text-file.test.mjs` fails on a raw text read.
language: en. What people read follows it: docs, changelog entries, screen text and commit descriptions. Code, names, comments, tests, commit types and changelog section names stay in English. The two documents in Portuguese are named under `## Partner`.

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
- AGENTS.md content assembled in instruction-assembler.mjs
- workflow.md template = Working Protocol (SPEC/PLAN/CODE/TEST/END)
- Named exports only, never export default
- No abbreviations: req→request, res→response, ctx→context
- **Knowledge Triad**: `.ai/backlog/learned.md` (patterns) and `.ai/backlog/troubleshoot.md` (logs) for expertise persistence
- **Maintainer Mode Sync**: drift detection between `.ai/kit/` and `src/assets/` for the CLI project itself, both ways, failing when the kit is absent.
- **Honest checks**: a check with nothing to inspect reports skipped, never passed, and the audit exits non-zero on any gap. A vacuous pass is the defect this project exists to prevent.
- **Ceilings rise with the product**: Thiago, in chat on 2026-12-13: "se precisar subir teto, sem problema. a regra é: melhora o produto, vamos subir. poda só depois quando necessario no caso de performance ou obsolecencia". A byte or count ceiling in this repository rises to the measured size, rounded up to the next ten, whenever the growth improves the product; he approves those raises in advance, and the commit still names each one in a `Ceiling-Approved: <CONSTANT>` trailer, which the ratchet test reads. Text is cut only for performance or obsolescence, never to fit a ceiling. The line records his chat approval and binds this repository only; the shipped canon keeps approval by name for every project that installs the kit.
- **One-Line Entry Point Mandate**: entry points (`run`/`start`/`init`) are **headline callers**: body is either (a) single-statement side-effect form `await call();` OR (b) canonical 2-statement form `const X = call(); return X;`. Forbidden: ternary on return line, any logic. Enforced by `validateSlaCompliance` shape detector (no length-only check) and aliased through `Pure entry point` checklist label.

## Partner

agent: Cadija

Thiago is the Dev founder. Communication in chat Portuguese Brazilian. On project only English, with two exceptions that a test keeps alike with their English originals: `docs/README.pt-BR.md` and `docs/concepts/SPEC-DRIVEN-GUIDE.pt-BR.md`.
