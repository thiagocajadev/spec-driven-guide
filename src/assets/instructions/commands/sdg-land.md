# Land Cycle: Project Inception

Landing on project: $ARGUMENTS. Runs once before the first `feat:`. It turns raw vision into a grounded backlog and declares the project stack.

Its phases, VISION, SURVEY (only on an existing codebase), SECURITY, STACK, ARCHITECTURE, SCOPE, BACKLOG and STOP, run in that order and stand in for SPEC and PLAN. The Phase Banner and `session.md` name them, as in `SCOPE · land`, and Phase STOP is its one approval gate.

**One reply takes it to the proposal.** Only a doubt about the product itself stops it before, once, in Phase VISION. Every technical choice the developer left open (stack, versions, ASVS level, release mode, flavor) is yours: take the simplest that serves the vision, go on to the next phase in the same reply, and show it in Phase STOP in plain words, where they approve or change it. Every offer a phase makes (a source to read, an advisory lookup, the GitHub Actions, a commit) also waits for Phase STOP. What the developer declared stands.

> **Load now**: `.ai/kit/instructions/templates/workflow.md`, `.ai/kit/skills/writing-soul.md`, `.ai/kit/skills/checklist-soul.md`

## Outputs

- `## Vision` and `## Security baseline` sections → `.ai/backlog/context.md`
- `.ai/backlog/stack.md` populated with the project's languages/versions (SSOT for Phase CODE stack context)
- The flavor, proposed from evidence → `.ai/.sdg-manifest.json` and the router, through `set-flavor.mjs`
- Ordered epics → `.ai/backlog/tasks.md`
- STOP: explicit approval required before any `feat:`

## Allow-list

The only sources `land:` fetches, and the ones `audit:` reads. Never invent a source. Refusal is valid: the developer can skip any fetch, and is not pressured.

**Doc sources**, one per language entry:

- JavaScript / ECMAScript → `tc39.es/ecma262/`
- TypeScript → `typescriptlang.org/docs/`
- Node.js → `nodejs.org/api/`
- React → `react.dev/reference/`
- Astro → `docs.astro.build/`
- Python → `docs.python.org/3/`
- Go → `go.dev/doc/`
- Rust → `doc.rust-lang.org/stable/`
- Kotlin → `kotlinlang.org/docs/`
- Dart / Flutter → `dart.dev/guides`, `docs.flutter.dev/`
- .NET / C# → `learn.microsoft.com/dotnet/`
- Swift → `developer.apple.com/documentation/swift/`

**Security sources**, for any stack, read by Phase SECURITY, Phase STACK and `audit:` when it checks the baseline in `security.md`:

- OWASP Top 10 → `top10.owasp.org/`
- OWASP ASVS → `owasp.org/www-project-application-security-verification-standard/`
- OWASP Cheat Sheets → `cheatsheetseries.owasp.org/`
- Advisory data → `nvd.nist.gov/`
- Advisories per ecosystem (npm, PyPI, Go, crates.io, Maven, NuGet) → `osv.dev/`

## Phase: VISION → MODE: PLANNING

Parse input. Extract only what was explicitly stated:

- **What** is being built
- **For whom**
- **Core problem** (one sentence)
- **Signal**: greenfield (no code) or legacy (existing project)

If too vague → ask one clarifying question.

### A tool for one person

The developer says it is only for them, or asks for it for their own work and names no other user. Take that reading and say it in the proposal. A login, a server, money or data of other people makes it a product like any other. Otherwise these replace Phase SCOPE's limit and diagnosis, and Phase BACKLOG's ordering:

- **The first release is the one thing they asked for, with its screen.** What nobody asked for (presets, a history, an import, an export) waits in the queue as an offer, named in the proposal.
- **Nothing to install**, unless they named a stack: a page in plain files that opens with a double click. A browser refuses a `type="module"` script opened from the disk, and plain scripts share their names: wrap each file in a function of its own, and share one object between them.
- **The first task is the whole tool**: the screen, the calculation behind it, its test, a plain message for a wrong input, and the steps to open it in `README.md`. No task only prepares another: an advisory on the stack they named is settled in this one.

## Phase: SURVEY → MODE: PLANNING (legacy only, skip if greenfield)

Read silently: the build manifest (`package.json`, `pom.xml`, `*.csproj`, `pyproject.toml`, `go.mod`, `Cargo.toml`, whichever exist), `README.md`, entry points, folder structure, `git log --oneline -10`. Identify stack, architecture pattern, pain points.

## Phase: SECURITY → MODE: PLANNING

Security comes before the stack and the scope: the baseline depends on no language, and it should shape both.

1. **Threat model of the product**: `security.md`, Phase 0, run once for the whole product. Map the attack surfaces and data flows the vision implies (auth, money, personal data, uploads, calls to third parties) and classify them by STRIDE. A product with none says so in one line.
2. **ASVS level**: propose L1 by default, L2 for a product that holds personal data or money or authenticates users for others, L3 only on the developer's word. The developer confirms it in Phase STOP.
3. **Dated research**: offer to read, from the security sources of the Allow-list only, the OWASP Top 10 edition `security.md` names under `## Baseline` and the ASVS requirements of the chosen level.
4. **Write `## Security baseline`** in `context.md`, the date first, so the next `audit:` knows how old it is:

```md
## Security baseline

**Date:** YYYY-MM-DD · **ASVS level:** L1
**Threat model:** [one line per surface, or "none: no auth, money or personal data"]
**Sources read:** [URL, YYYY-MM-DD] per source, or "not fetched, YYYY-MM-DD" until one is read
**Advisories:** [identifier and entry, one per line, from Phase STACK, or "lookup not run"]
```

## Phase: STACK → MODE: PLANNING

Stack discovery is the SSOT for what Phase CODE will load in future cycles. Replace any static idiom catalogs.

### 1. Take the languages and versions

Take every language, runtime and major framework the developer named, or Phase SURVEY found, with its version. To a stack they declared, add nothing. Where they declared none, choose it, as the rule at the top says.

Then classify each entry by role: **Backend**, **Frontend**, **Data**, **Scripts**.

### 2. Offer optional WebFetch enrichment

Offer the doc source of each entry from the Allow-list, per entry (not per fetch URL). Enrichment adds one-line "what's new / LTS status" notes to each entry. Do not bloat `stack.md` with doc quotes.

### 3. Check advisories

For each entry with a version, offer a lookup at `osv.dev` (advisories per ecosystem) and `nvd.nist.gov`. A known vulnerability in that version goes into `## Security baseline` in `context.md` as one line with its identifier, and becomes a Foundation task in Phase BACKLOG. Refusal is valid, and the baseline then says the lookup was not run.

### 4. Write `.ai/backlog/stack.md`

Follow the seed shape (roles as headers, one bullet per entry):

```md
# Project Stack

> Declared during `land:`. Update directly when languages/versions change, no regen needed.

## Languages

### Backend

- `Node.js@<major> LTS`: runtime
- `TypeScript@<major.minor>`: typed superset

### Frontend

- `Astro@<major>`: SSG/SSR framework

### Data

- `Postgres@<major>`: relational DB

### Scripts

- _(none)_
```

If a role has no entries, keep the header with `_(none)_` placeholder, because downstream loaders rely on the shape.

### 5. Declare the release mode

Write `release` in `context.md` from who cuts the releases, as the developer said it or the repository shows it:

- **Single maintainer** → `manual`. Record the command that bumps the version as `bump` in `context.md`. The bump runs locally when the maintainer asks for a release, the release commit carries the version, and `CHANGELOG.md` is maintained by hand under `## [Unreleased]`. Nothing to configure and no CI minutes spent.
- **Team** → `derived`. Offer to wire `.ai/kit/tooling/github-actions/`, following the recipe in `.ai/kit/tooling/recipes/derived-versioning.md`. From then on the agent writes neither the version nor the changelog, because the commits already carry both.

Both modes compute the same bump from the same commit types, and they differ only in where that happens. `versioning.md`, `VersionControl`, holds the table.

Default to `manual` when the answer is unclear: it needs no infrastructure, and moving to `derived` later is copying three files.

### 6. Confirm the line endings

`init` and `update` already declared them: a project with no ending of its own got LF in a managed block of `.gitattributes` (and an `.editorconfig` if it had none), and one that declares CRLF, in `.gitattributes` or `.editorconfig`, keeps it. `eol` in `context.md` records the result. Do not offer the recipe again.

- **The audit's Line Endings row passes** → nothing to do. The agent writes in that ending and never adds code that converts between endings.
- **It warns that files are stored in CRLF** → propose one commit, alone: `git add --renormalize .`, then `chore: one line ending, declared in the repository`. The developer approves it like any commit.
- **It warns that this working copy differs** → tell the developer the refresh it names, run on a clean tree, since `git reset --hard` drops uncommitted work.
- **The project must keep a legacy ending** → the developer declares it outside the markers, such as `* text=auto eol=crlf`; the next `update` removes the kit's block and records it.

### 7. Keep one language

`language` in `context.md` still reads `[undeclared]` when the greeting is off. Take the language the project's docs are written in, else the one the developer writes in, put its code in place of `[undeclared]`, and say so in the proposal. Inform, never ask: a developer who wants another one says it.

## Phase: ARCHITECTURE → MODE: PLANNING

Choose the flavor from evidence; the developer decides in Phase STOP. The flavors are the folders of `.ai/kit/instructions/flavors/`; each `principles.md` says what it fits.

- **Existing code**, from Phase SURVEY: layers by technical role (controllers, models, views) → `mvc`; folders per feature → `vertical-slice`; Domain, Application and Infrastructure projects (or Onion and Clean layouts) → `hexagonal`; no pattern the tree shows → `legacy`.
- **Greenfield**: `lite`, or `vertical-slice` when the vision names several independent features.
- **No evidence either way**: `lite`.

State the evidence in one line (the folders, how many). When the approved flavor is not the `selections.flavor` in `.ai/.sdg-manifest.json`, run `node .ai/kit/tooling/scripts/set-flavor.mjs <flavor>`: it rewrites the manifest and the router's flavor line, with no reinstall.

## Phase: SCOPE → MODE: PLANNING

Define MVP boundary:

- Constrain vision to realistic first release
- Explicitly list **out of scope** (name it, since vague exclusions don't count)
- Legacy: diagnosis before new features
- **Max 7 epics**: merge or defer if more

Settle the scope boundary before Phase BACKLOG. If overambitious, say so and propose realistic MVP cut.

## Phase: BACKLOG → MODE: PLANNING

### 1. Update `context.md`

Add `## Vision` section (never overwrite existing content):

```md
## Vision

**Product:** [what] · **User:** [whom] · **Problem:** [one sentence]
**MVP Scope:** [in] · **Out of scope:** [deferred]
```

### 2. Write `tasks.md`

**Ordering (non-negotiable, except for a tool for one person)**:

1. Foundation (scaffolding, config, CI, and the security baseline: auth model, secrets handling, input validation at the edges, the advisories Phase STACK found)
2. Data/domain (models, repos, core logic)
3. Integration (APIs, external services)
4. Application (use cases, orchestration)
5. Delivery (UI, CLI, endpoints)
6. Hardening (errors, observability)
7. Polish (docs, migration, release)

Legacy: add diagnosis epic at position 0.

Format, under `## Backlog`: `### Epic N: [Name]` with `- [TODO] feat: [atomic task]` items.

## Phase: STOP → MODE: PLANNING

The banner is `STOP · land`, written as here, the phase first.

Present: vision (3 lines), scope (in/out), **stack.md summary** (role counts), the security baseline (ASVS level, surfaces, advisories), the flavor with its evidence, epic list with task counts, each choice you made for the developer, and each offer that waited. Stop completely. No code. Wait for explicit approval. On approval, move the task in `session.md` to `phase: END`, which is what opens the edits, carry out the offers they accepted, then END closes the cycle (`sdg-end.md`), and its commit stages, beside the backlog files, `.ai/.sdg-manifest.json` and `AGENTS.md` (or the `AGENTS.sdg.md` sidecar) when Phase ARCHITECTURE ran `set-flavor.mjs`, so teammates and `update --auto` see the chosen flavor and a clean tree.

After that commit, name the first task and ask to start it. An `ok` to that question starts it: never ask for a word or a prefix.
