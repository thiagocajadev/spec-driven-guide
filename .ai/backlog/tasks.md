# Tasks

> The team's queue and its record. Versioned: a backlog entry carries the
> reasoning behind a decision not yet taken, and no other file holds it.
> Session state lives in `session.md`, per developer.

## Backlog

- **Dependencies in manifests other than package.json** (anti-slop gaps run, epic 1, 2026-12-13): `check-dependencies.mjs` reads `package.json` only; `requirements.txt`, `pyproject.toml`, `Cargo.toml`, `go.mod` and the other manifests a project may hold add names nobody verifies. Done when each manifest the `land:` survey can find has a reader and a registry lookup with an injected test double, offline still reported as skipped.

### Decided against

> Kept so the next reader does not propose them again. The full reasoning is in git history.

- **A guard row for every dangerous shell command** (won't-do, anti-slop gaps epic 3, 2026-12-13): `git-guard` refuses what breaks the repository or runs code nobody read: git's discards and rewrites, a recursive delete outside the project, a download piped into an interpreter. `sudo`, `mkfs`, `dd`, `chmod -R`, `chown -R` and network tools differ per machine and per developer, and a hook list of them would be a second permission system that drifts from the harness's own. They belong in the harness's `deny` permissions (Claude Code `permissions.deny` in `.claude/settings.json`).
- **Cutting the byte budgets back to 3360 and 32800** (won't-do, SSOT audit 2026-12-11): the audit removed every passage restated in the same load and lowered the ceilings to 3450 (router) and 33134 (Phase CODE). Reaching the old targets means cutting text that carries a rule's reason or its per-line `→ STOP`, and the developer ranks quality and performance over byte cost. Reopen if a measurement shows the load hurting an agent's output.
- **Warn before overwriting an edited generated file** (won't-do): the kit is out of git and cleared whole on every install, and the off-canon report names what left. A hash ledger plus `.orig` copies would reimplement, worse, what git already does; a 3-way merge leaves conflict markers inside markdown an agent reads as instruction.
- **A `.ai/local/` override layer** (won't-do): an override that wins over the canon is a sanctioned fork that `audit` and `check-sync` cannot see. Per-project customization already lives in `.ai/backlog/`, which the install never overwrites; real divergence is answered by pinning the version or moving the change upstream.
- **Unattended loops as the default** (won't-do, audit 2026-11-18): Ralph loops and `mattpocock/sandcastle` run agents with no human between iterations, which removes the gates the framework exists for. A bounded unattended run shipped in v11.1.0 instead, with a done condition and a human sign-off. The ai-driven mode (`ai-driven.md`) does not reopen this: only the developer's message in chat activates it, for one run or until turned off, every cycle's SPEC and PLAN are approved before its run, and signs off one final report on a branch only the developer merges.
- **A memory server or machine-local memory** (won't-do, audit 2026-11-18): `akitaonrails/ai-memory` and the ECC "instincts" keep the source of truth outside the repository, against the Persistence Policy. Their review rules were taken instead, in v11.1.0: `learned.md` entry rules and the memory precedence.
- **Shipping a sandbox** (won't-do, audit 2026-11-18): `akitaonrails/ai-jail` is accident-grade isolation by its own docs, and it does not run on Windows outside WSL2. Isolation belongs to the harness and the OS.
- **Marketplace distribution as the main channel** (won't-do, audit 2026-11-18): the installer and repository-owned files are the product. Frontmatter, shipped in v11.1.0, keeps the skills readable by marketplace tooling at no cost.
- **Intensity levels and a cost panel** (won't-do, audit 2026-11-18): ponytail's lite/full/ultra modes and token panel are host add-ons outside the kit's scope.
- **Risk-tiered gates** (won't-do, `docs:` 2026-11-18): Anthropic's own code review tiers human approval by risk (claude.dev/blog/solving-code-review-at-anthropic, 2026-10-15, A). Here a gate is a stop before CODE or before a commit, not a queue of human reviewers, so tiering it saves a stop and loses the approval. What the article tiers is already tiered: the SPEC scales with the demand (`workflow.md`, Proportion), and the fresh-context review runs only on an [M] or [L] change or one that touches auth, data or money (`review.md`, Fresh-Context Review). The ai-driven mode does not reopen this either: it removes no approval, it moves every one of them before the run, and sensitive work still stops.
- **Deferred, not refused** (audit 2026-11-18): behavioral evals that run a headless agent per scenario (superpowers, BMAD), and OpenSpec-style delta specs. Both cost tokens on every run; reopen when a skill regression or a large brownfield project asks for them.

## Done

- [DONE] feat: backlog zero, epic M3, Go (2026-12-13, branch `ai-driven/backlog-zero`, not pushed). `check-dependencies` reads `go.mod`, asks the Go module proxy, warns on an unknown module without refusing, and skips a module routed elsewhere by `replace`, GOPRIVATE, GONOPROXY or GOPROXY.
- [DONE] feat: backlog zero, epic M2, Rust (2026-12-13, branch `ai-driven/backlog-zero`, not pushed). `check-dependencies` reads `Cargo.toml`, asks crates.io one request a second, and skips a dependency or a manifest routed to another registry.
- [DONE] feat: backlog zero, epic M1, Python (2026-12-13, branch `ai-driven/backlog-zero`, not pushed). `check-dependencies` reads `requirements*.txt` (includes followed) and `pyproject.toml`, asks PyPI, and skips a file routed to a private index.
- [DONE] feat: backlog zero, epic M0, the manifest foundation (2026-12-13, branch `ai-driven/backlog-zero`, not pushed). `check-dependencies` reads every staged manifest through `dependency-manifests.mjs` and asks through `dependency-registries.mjs`.
- [DONE] feat: backlog zero, epic R3, a project at the home folder or a root (2026-12-13, branch `ai-driven/backlog-zero`, not pushed). `git-guard` refuses every recursive delete when the measured project root is the home folder or a file system root.
- [DONE] feat: backlog zero, epic R2, links inside the project (2026-12-13, branch `ai-driven/backlog-zero`, not pushed). `git-guard` measures a delete's target at its real path, component by component.
- [DONE] feat: backlog zero, epic R1, PowerShell's star at the root (2026-12-13, branch `ai-driven/backlog-zero`, not pushed). `git-guard` refuses a lone `*` at the root for `Remove-Item`, `ri` and a `-Force` delete.
- [DONE] feat: run follow-ups, epic D, CODEOWNERS last match (2026-12-13, branch `ai-driven/run-followups`, not pushed). A later rule that drops the governed owner from a tracked governance file fails `codeowners.test.mjs`.
- [DONE] feat: run follow-ups, epic C, one reading of the session (2026-12-13, branch `ai-driven/run-followups`, not pushed). `session-mode.mjs` exports `isTaskInProgress`, and `check-scope`'s guided warning uses it.
- [DONE] feat: run follow-ups, epic B, the project's `.git` (2026-12-13, branch `ai-driven/run-followups`, not pushed). `git-guard` refuses a recursive delete of the project's `.git` or a folder in it.
