# Changelog

This file carries the releases of the current major. When the next major ships, these entries move to [docs/CHANGELOG-archive.md](docs/CHANGELOG-archive.md), which holds every earlier release back to v0.x.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **`auto-update-policy.mjs` judges a new release of the kit by one set of rules.** The session-start check and `update --auto` both read it, so the release one offers is the release the other accepts. It asks the npm registry over HTTPS with a fixed host, a three-second timeout and a five-MiB cap, sends nothing from the project, and keeps only plain `x.y.z` releases, so no registry string reaches a command line unchecked. A release applies on its own when it is the newest of the installed major, seven days past its publication and not deprecated, and when the project has not opted out, holds no task in progress and has no uncommitted change in a file an install writes; otherwise it is reported with the reason. A newer major is only reported. `SDG_AUTO_UPDATE=off` skips the check, and so does `CI`. A registry that does not answer reads as unreachable, never as up to date.

- **The install records whether the kit may update itself.** The wizard asks "Keep the kit updated automatically?" after the flavor, yes by default and on the answer an existing install recorded, and `--no-auto-update` answers no on an install without prompts (`--quick` or `--flavor`); the answer lands in the manifest as `selections.autoUpdate`. A re-install, an `update` and a `restore` keep the recorded answer unless the command states another, and a manifest written before this setting reads as yes, so its next install writes `autoUpdate: true` where the commit shows it. "No" still reports new releases; it only stops the kit from applying them.

- **`check-dependencies` reads `pom.xml` and `*.csproj`, and asks Maven Central and nuget.org.** A staged `pom.xml` or `*.csproj` added packages nobody verified, the last manifests the `land:` survey finds. Every `<dependency>` of a `pom.xml` is now asked of Maven Central as `groupId:artifactId`, with its `${property}` resolved from the same file, and every `<PackageReference Include>` of a `*.csproj` is asked of nuget.org; a name either registry does not know is refused with its file and line. A property the file does not define, an MSBuild property, a `system` dependency, a module of this repository and an artifact in the project's own group are named and not looked up. A `pom.xml` with its own repositories or under a Maven settings file that mirrors Central, and a `*.csproj` that names its own sources or sits under a `nuget.config` naming another source, tracked or ignored, are skipped whole with their reason.

- **`check-dependencies` reads `go.mod` and asks the Go module proxy.** A staged `go.mod` added modules nobody verified. Each `require`, single or in a block, is now asked of `proxy.golang.org` with the path escaped as the proxy wants. A module the proxy does not know warns and never refuses, since a private module looks the same; it belongs in `GOPRIVATE`. A `replace` to a folder keeps the module off the proxy, and one to another module asks that one, the module `go` fetches. A module that `GOPRIVATE` or `GONOPROXY` matches is skipped, and a `GOPROXY` that names another proxy first skips the whole file without printing its value; each setting is read from the environment, then from the file `go env -w` writes.

- **`check-dependencies` reads `Cargo.toml` and asks crates.io.** A staged `Cargo.toml` added crates nobody verified. Its dependency tables are now read, per target and for the workspace, a table with no key included, and crates.io is asked over HTTPS with a `User-Agent` that names the tool, at most once a second, as its policy asks. A crate it does not know is refused with its file and line; one first published under 30 days ago warns. A crate renamed with `package` is asked by its real name. A `path`, `git` or workspace dependency is named and not looked up, a dependency on another `registry` never reaches crates.io, and a `.cargo/config.toml` that replaces crates.io, in the manifest's folder, above it or in `CARGO_HOME`, skips the whole manifest with its reason.

- **`check-dependencies` reads Python manifests and asks PyPI.** A staged `requirements*.txt`, a file of a `requirements/` folder, or a `pyproject.toml` added names nobody verified. Each requirement is now read as pip reads it, with an `-r` include inside the repository followed and named by its own file and line; `pyproject.toml` is read in `[project]`, `[dependency-groups]` and the Poetry tables, through a small TOML reader with no dependency. Names are compared as PEP 503 says, and PyPI is asked over HTTPS: a name it does not know is refused, a first upload under 30 days old warns. A URL, VCS, path or editable requirement is named and not looked up, and a file that names its own package source (`--index-url`, `--extra-index-url`, `--find-links`, `--no-index`, a Poetry, uv or PDM index) is skipped with its reason, and so is a file staged alone that such a file includes, so no name it routes elsewhere reaches PyPI.

- **The guard refuses every recursive delete when the project is the home folder or a file system root.** A repository whose top-level is the home folder holds everything below it, so a delete "inside the project" such as `rm -rf ~/proj/node_modules` passed while nothing marked a boundary. The guard now refuses every recursive delete there, before reading its targets, with a reason that names the cause and says to run it from a narrower repository or ask the developer; outside git, the folder the agent stands in is measured the same way. A normal project sees no change, and a delete that is not recursive still passes.

- **The guard reads a delete through a link where the link points.** A symlink or junction inside the project that points outside it, or at `.git`, read as a path inside the project, so `rm -rf link` passed. The hook now resolves each component of a delete's target to its real path, the way the system does (`link/..` is the parent of the link's target), also for a folder a `cd` moved into. A link to a folder inside the project still passes. `findBlockedCommand` takes the resolver as the `resolvePath` option; without one it reads the path as text, as before, and a resolver that throws refuses instead of letting the command through.

- **The guard refuses PowerShell's delete of `*` at the project root.** PowerShell's `*` matches a leading dot, so `Remove-Item -Recurse -Force *` at the root deletes `.git` with the rest, and the lone star passed because bash's `rm -rf *` never matches a dot. A lone `*` at the root is now refused when the delete is `Remove-Item` or `ri`, or carries `-Force` (from `-fo` up, any case, bound or not), also through a wrapper such as `pwsh -c`; `rm -rf *` and `rm -r -f *` still pass, and so does a forced delete below the root.

### Changed

- **`check-dependencies` reads every manifest the change stages, and names it.** It read the root `package.json` only. It now finds each supported manifest at any depth (`node_modules` left out), so a nested `package.json` in a workspace is read too, and each finding starts with its manifest's path. A manifest the change deletes adds nothing, where a deleted `package.json` used to refuse the commit. Reading and asking moved into `dependency-manifests.mjs` and `dependency-registries.mjs`, the base the next ecosystems plug into: a reader per manifest kind, and an adapter per registry with an injected `fetch` that accepts HTTPS only. A registry that does not answer is asked once per run.

### Fixed

- **The npm description names fewer harnesses.** The `description` of `package.json`, shown on the npm page, names Claude Code, Codex and Antigravity and any harness that reads `AGENTS.md`, as the README does, instead of nine tools, two of them under names their vendors dropped.

- **The README opens with the install command and names fewer harnesses.** `npx spec-driven-guide` sits right after the opening paragraph, in `README.md` and `README.pt-BR.md`. The README names Claude Code, Codex and Antigravity, and the new `docs/reference/HARNESSES.md` lists every harness whose official documentation says how it reads `AGENTS.md`, with its condition and its page, checked on 2026-12-13. Cursor and Windsurf appear under their current names, Grok Build and Devin Desktop; Jules, which Google winds down on 2026-12-31, and Aider, whose documentation never names `AGENTS.md`, left the list. The conversation, the ai-driven run, the instruction set and the CLI commands fold into `<details>`; the installed tree, the flavors and the steps of `land:` live in `PROJECT-STRUCTURE.md` and `CHEATSHEET.md`, which gained the `release`, `eol` and epic steps it lacked.

## [11.8.0] - 2026-12-13

### Added

- **The guard refuses a recursive delete of the project's `.git`.** Deleting it, or a folder in it, removes every commit with no undo, and the delete row let it through as a path inside the project. `rm -rf .git`, `rm -rf ./.git/hooks`, `Remove-Item -Recurse .git` and a dot glob at the root such as `rm -rf .g*` are refused; `.github`, `.gitignore` and a nested repository's `.git` still pass.

### Changed

- **A later CODEOWNERS rule that takes the owner off a governance path fails the suite.** GitHub applies the last rule that matches a path, so `* @someone` at the end of the file removed the review the governed rules above it promise, and the file still read as if they held. `codeowners.test.mjs` reads each pattern as GitHub does and checks, for every tracked file a governed rule matches, that the last matching rule keeps its owner.
- **`session-mode` says whether a task is in progress, and `check-scope` asks it.** The guided scope warning read `session.md` on its own, at the project folder only, while the run check searched upward. `SessionMode.isTaskInProgress` gives one reading to both, comments and line endings included, from a subfolder too.
- **An ai-driven run ends by merging its own branch.** The merge was the developer's in every mode. After the final report, with the checks green, the run fast-forwards the default branch to its branch (`git merge --ff-only ai-driven/<slug>`) while its last task is still in progress, then runs the session reset; a merge that cannot fast-forward stops the run for the developer. `git-guard` lets that one form through during a run and refuses every other merge, and every merge outside a run, as before. Push, bump and publish stay the developer's.

## [11.7.0] - 2026-12-13

### Added

- **A cited `file:line` that does not exist is refused in a commit message and fails the audit in the backlog.** The Evidence rule asks a claim about the repository to carry its `file:line`, and nothing checked that the line exists. `tooling/scripts/check-citations.mjs` reads every backticked `path:line` or `path:line-line` whose extension a file of the project uses, so a time or `localhost:3000` never fires. The path resolves from the root or as the one tracked file it ends (`sdg-end.md:18`), then in the installed kit; a missing file, an ambiguous name or a line past the end is named where it sits. The shipped `husky/commit-msg` runs it before the scope stamp, and the audit's new "Citations" check runs it over `.ai/backlog/` in every project. If a commit is refused, correct the path or the line, or drop the backticks around a span that is not a citation. It proves the citation resolves, not that the line says what the claim says; the Guardrails Evidence row says so.

- **The guard refuses a recursive delete outside the project and a download piped into an interpreter.** `git-guard` read git, `gh` and package scripts only, so `rm -rf ~` or a remote script piped into `sh` passed. It now refuses, in every mode, `rm -r`, `Remove-Item -Recurse` or `rd /s` whose target is outside the project's git top-level, the project itself, the root, the home folder, or a path it cannot resolve (a variable, a substitution, a folder an earlier `cd` left unknown), also when `sudo`, `bash -c`, `xargs` or `find -exec` runs it; and `curl`, `wget`, `iwr` or `irm` piped into `sh`, `bash`, `iex`, `python` or `node`, or handed to one (`sh -c "$(curl ...)"`, `iex (iwr ...)`). A delete inside the project and a download saved to a file pass. `sudo`, `mkfs`, `dd` and `chmod -R` stay with the harness's `deny` permissions, an entry under Decided against in `tasks.md`.

- **A dependency the registry does not know is refused before it is committed.** `tooling/scripts/check-dependencies.mjs` lists the names a staged `package.json` adds and asks `npm view` about each: an unknown name is refused (an agent can write one, and anyone can register it later), a package first published less than 30 days ago warns, and a private registry that refuses the question warns. A name kept with a new target, such as an `npm:` alias of another package, counts as added. Offline it reports skipped and exits 0; `--strict` fails instead, as on a `--base` ref git does not know, and this repository's CI runs it that way with `--base origin/main`. The shipped `husky/pre-commit` runs it after the secret scan. Only `package.json` is read for now.

- **A commit that stages a credential is refused before it is made.** `tooling/scripts/check-secrets.mjs` reads the staged added lines and matches token shapes with a fixed prefix: a private key header, AWS access key ids, GitHub, npm and Slack tokens, Anthropic, OpenAI and Google API keys, Stripe live keys. A hit names the file, the line and the kind; of the token it prints only the first four characters and the length. A line that must keep such a shape ends with `secret-scan: allow <reason>`, and an allow without a reason in words is refused on any line. A renamed file is read as added, and a diff that cannot be read refuses the commit instead of passing it. The shipped `husky/pre-commit` runs it first, before the opt-in review, so it holds while the review is off; this repository's hook runs it too. `tooling/README.md` names Gitleaks for the fuller local scan and GitHub push protection for the server half, and `security.md` Phase 1 points at all three. Projects that copied the hook get the line when they copy it again.

### Changed

- **What the lexicon catches is measured against thirty padded sentences per language.** The voice check enforced only in this repository, and nothing said how much padded text it caught in a project's prose. `tooling/hooks/fixtures/padded-text.en.md` and `padded-text.pt-BR.md` hold thirty sentences each, written for the fixture, and a test in `writing-lint.test.mjs` loads the source lexicon in-process and asserts that each sentence is flagged by its language's entries, or that the fixture excludes it with its reason. The eleven English and ten Portuguese misses became entries: openers, emphasis, jargon and a dead idiom, under the classes `writing-soul.md` already declares, and a jargon class in the Portuguese lexicon. Two adjectives that name measured properties are excluded with their reason, and each entry names the padded phrase, not a word that accurate prose also uses. Before the entries, the lexicon caught 18 of 29 English and 19 of 29 Portuguese sentences.
- **`check-scope` warns on a guided cycle's commit that stages a path outside its impact map.** A guided cycle writes an impact map at Phase PLAN too, and nothing held its commit to it once a run ended. Outside a run, when `session.md` holds an `[IN_PROGRESS]` task and the map names paths under `## Changed`, each staged path outside the map is printed to stderr and the commit goes on: the developer approves a guided commit and reads the warning there. An ai-driven run still refuses; no task in progress or an idle map still reports skipped. The Guardrails Scope lock row reads "`check-scope`: refuses in an ai-driven run, warns in a guided cycle".
- **The shipped release workflow and this repository's CI pin every action by commit and grant write access per job.** A tag can be moved to other code; a commit cannot. `release-please.yml` pins `release-please-action` at v4.4.1 and grants `contents` and `pull-requests` write to its one job, with `permissions: {}` above it; its commented publish steps carry pins too. `ci.yml` pins `checkout` and `setup-node` at v4.4.0 and reads with `contents: read`. `workflow-pins.test.mjs` fails on an action pinned by tag, a pin without its tag comment, or a workflow whose default token can write. Projects that copied the template keep their copy until they copy it again.
- **A mistyped line in this repository's `CODEOWNERS` fails the suite.** GitHub skips a line it cannot read, or an owner it does not know, without an error. `codeowners.test.mjs` checks that every rule has a pattern and owners shaped `@user`, `@org/team` or an email, and that the six governance paths it covers keep an owner.

## [11.6.0] - 2026-12-13

### Added

- **Every ceiling is listed once, and a raise the developer did not approve fails the suite.** The byte budgets were plain constants that a commit could raise together with what they guard.
  - `src/engine/lib/domain/ceilings.mjs` lists every guarded ceiling, and `ceiling-ratchet.test.mjs` compares each committed value with `origin/main`. A higher one fails unless a commit since `origin/main` carries `Ceiling-Approved: <CONSTANT>`. Without `origin/main` the test says it skipped.
  - Every routed cycle has a byte ceiling now, not only Phase CODE: `routed-load-budget.test.mjs` measures the router plus the files each command's "Load now" line names, for `audit:`, `docs:`, `end:`, `feat:`, `fix:` and `land:`.
  - `.github/CODEOWNERS` names the owner of CI, the hooks, the tooling, the audit and every test; it binds once branch protection requires a Code Owners review.
- **`git-guard` refuses the discards and side channels it let through, and a run's commits record the impact map they were checked against.**
  - Always refused now: a `git checkout` or `git restore` of the whole tree, a forced `checkout` or `switch`, `git stash drop` and `clear`, `HUSKY=0` or `GIT_CONFIG_*` set in the environment, a `gh api` call that writes, and an `npm`, `pnpm` or `yarn` script whose body, read from `package.json`, runs a refused command. One-file restores, `git stash list` and `gh api` reads still pass.
  - During an ai-driven run, also `git pull` and a `git reset` to a revision `git rev-parse` resolves (`git reset main`); `git reset <file>` still passes.
  - A `-n` or `--no-verify` inside a quoted `-m` message is text, no longer a refused flag.
  - `check-scope.mjs --message`, run by the shipped `husky/commit-msg`, adds `Scope-Map: sha256:<12 hex>` to each commit of a run: two values mean the map changed mid-run, and a run commit without one was made with the hooks off.
- **The audit runs strict in CI, warns about a router above the project and checks the voice of this repository's docs.**
  - `audit --strict` fails every check that skipped, except the hygiene step `--skip-hygiene` asked to skip. CI runs it, after `init --quick` and a `git diff --exit-code` that fails on a hand edit to a file `init` generates, with the full history the ceiling ratchet needs.
  - A new warning state (⚠️) reports without failing. "Parent Router" uses it for an `AGENTS.md` in any folder above the project, which agents load together with the project's own.
  - "Writing Voice" runs `writing-lint` over the docs, the skills and the `[Unreleased]` part of `CHANGELOG.md`, and fails on any hit. In a project it reports skipped: the hook is the developer's to wire. `docs/CHANGELOG-archive.md` is out of its scope, since released text is history.
- **Update spec-driven-guide from a chat message, plan first.**
  - `npx spec-driven-guide@latest update` prints the plan and writes nothing: the installed and the new version, the `CHANGELOG.md` sections between them, the files in `.ai/kit/` outside the new canon that applying removes, and the migration guide of each major it crosses. `update --yes` installs with the selections the manifest recorded, then runs the audit. A CLI older than the install refuses, and so does a project with no manifest.
  - The router routes a request to update the package to `commands/sdg-update.md`: show the plan, stop, apply on the developer's go-ahead, and on a major only on a message that names it. In an ai-driven run it is never an epic's step.
  - The package now ships `CHANGELOG.md` and `docs/guides/`, which the plan reads.
  - The router grew 133 bytes, and every routed load with it; each ceiling rose by the measure, with the developer's approval, and `update:` has its own.
- **An anti-slop survey maps the kit's defenses and queues the gaps.** `docs/research/ANTI-SLOP-SURVEY.md` reads OWASP's LLM risks, NIST, Anthropic, GitHub, OpenSSF, Scorecard, SLSA, AGENTS.md, ESLint and Vale on the domains the developer approved, each with its date, and names what it could not read. It maps thirteen kit mechanisms against them and finds eight gaps, security first: an unverified dependency, a staged secret, a guard that reads git only, a workflow pinned by tag, a mistyped `CODEOWNERS` line, an unchecked `file:line`, scope lock outside a run, and padded text in a project. Each is a backlog item with its done condition; none was fixed in this release.

### Changed

- **Two audit checks inspect what they claim to.**
  - Backlog Shape now reads every failure record in `troubleshoot.md`: each one names its files (`Files:`) and carries a "Pinned by", besides the test it names existing. A record that fails says so by line. The fix is one line each: a `Files:` line naming the paths, and a `Pinned by:` line naming the test file and test, or a sentence that starts with "No test".
  - Each Form label of the Code Style check prints what its heuristic reads: "Boolean prefix" checks four names, "Narrative Siblings" checks function density. The engine is read recursively, so a nested module is inspected, and the commit-msg narrative check reads the same list as the audit.
- **Each test block names what it expects, and the maintainer Code Style scan covers the tooling and the scripts.**
  - Test Expectations judges every `it(` block on its own, in projects too: a block that calls `assert.*` names an `expected*` and an `actual*` value, read outside strings and comments, and a block that only asserts a throw names an `expected*`. A test file with no `it(` block is judged whole, as one block. A file that named one `expected` anywhere used to pass whole. The audit names the block by line; the fix is one named `const` on each side of the assertion. The magic-value check reads a string as empty quotes, so an ESLint rule's sample code inside a string is not an assertion.
  - This repository's 82 blocks that asserted without names now name both sides; no test changed what it proves and none was removed.
  - The maintainer scan reads `src/assets/tooling/` and `scripts/` besides the engine, recursively. Every file passes the Form heuristics: the ESLint rules name their returns, `bump.mjs` and `prune-backlog.mjs` export one object (`Bump`, `PruneBacklog`) and keep a headline entry point, `prune-backlog.mjs` runs only when invoked directly, and `recall-backlog.mjs` and `check-links.mjs` reach a one-statement entry. `MAINTAINER_SCAN_EXEMPTIONS` in `audit-file-scanner.mjs` holds the one shape an external contract forbids, the `prev` key of ESLint's `padding-line-between-statements` in the shipped snippet; a test holds each exemption to a reason and to a heuristic the file fails without it.

- **The canon catches up with the run, and its checks plant every pinned phrase.**
  - `workflow.md`, Backlog Sync: each backlog entry follows its file's header, as `sdg-end.md`, Memory hygiene, says. `ai-driven.md`: an epic's backlog sync skips the prune, which runs once after the final report; the governance list names a developer-written `CLAUDE.md`, the reviewer adapters a project copied, and the lint and format configs; a byte or count ceiling may rise for measured growth when the developer approves that raise by name and the commit carries `Ceiling-Approved: <CONSTANT>`; the final report lists the run's distinct `Scope-Map` values. `code-style.md` says ESLint, not the audit, enforces the linter table. The `context.md` template gains a `gate:` line.
  - The READMEs name every file `init` writes outside `.ai/`, the `session.md` and `impact-map.md` exception to a versioned backlog, the "author is unsure" review trigger, the update request, `audit --strict`, the warning for a router above the project, and the new `git-guard` refusals; the CHEATSHEET gains rows for `ai-driven on`, `guided` and the update request; PROJECT-STRUCTURE names `sdg-update.md`, the routed-load ceilings and the ratchet; the tooling README says CODEOWNERS binds only once branch protection requires a Code Owners review.
  - README parity compares every inline span, spaces included, as a sorted list with repeats, a `<...>` placeholder read as one token, plus the commands of each `bash` fence. It found three example messages translated in pt-BR, which now show the English ones. `canon-copies.test.mjs` removes each pinned phrase, and adds each forbidden one, on its own, and eight rows pin the rules this run added.
  - `workflow.md` grew 122 bytes, so Phase CODE (33020) and the routed loads of `audit:`, `docs:`, `end:`, `feat:`, `fix:` and `land:` rose to their measures, with the developer's approval by name. `sdg-update.md` and the READMEs now name the `npm test` line `init` adds to `.husky/pre-push` where `.husky/` exists, which `--no-bump` skips too; `update:` rose to 5790.

## [11.5.0] - 2026-12-12

### Changed

- **The ai-driven run's hardest limits are enforced, not only written.** `ai-driven.md` said a run never merges, publishes or releases, never rewrites history and never touches a file outside its impact map, and `git-guard` refused only `git push` and `git reset --hard`.
  - `git-guard` now always refuses `git merge`, `git clean -f`, a commit that skips the hooks (`--no-verify`, `-n`, `core.hooksPath`), `npm`, `pnpm` and `yarn` `publish` and `unpublish`, `gh pr merge` and the `gh release` commands that write. During an ai-driven run it also refuses the history rewrites: `git rebase`, `git commit --amend`, a `git reset` that moves the branch, `git branch -D`, `git filter-branch` and `filter-repo`. The neighbours stay allowed (`merge-base`, `merge --abort`, `branch -d`, `clean -n`, `gh release view`).
  - A run is in progress when `session.md` holds the mode line and an `[IN_PROGRESS]` task: `tooling/scripts/session-mode.mjs` reads it from the hook payload's folder upward. With the mode on until turned off, the developer's commits after the final report, the release bump among them, are not the run's.
  - `tooling/scripts/check-scope.mjs`, run from a git `pre-commit` hook, refuses a run's commit that stages a file outside `## Changed` of the impact map, `CHANGELOG.md` and `.ai/backlog/` aside. A run with no map is refused; outside a run it says it skipped.
  - This repository runs the scope check in `.husky/pre-commit`. The Guardrails table names `check-scope` on Scope lock, and the tooling README carries the recipe and a way to test the hook without running a blocked command.
- **Three contradictions the audit left open are settled, each pinned.**
  - `tasks.md` is written at END, and when an ai-driven epic parks: `workflow.md`, Task Handoff, now names the write `ai-driven.md` already made, so a run that stops later still leaves the parked epic in the shared, versioned file.
  - `review.md` stops at the first unmet checklist item only in a human review, with the author at hand. The fresh-context review reports an unmet item as a finding in its one report, since its reviewer cannot wait for a fix; the reviewer adapters already said so.
  - The READMEs say to install spec-driven-guide once per project, at the root of each repository: the backlog, the manifest and the kit describe one project, and an `AGENTS.md` in a parent folder mixes with each project's own.
  - Two `canon-copies.test.mjs` rows hold the first two, each proven by a planted drift.
- **`fix:` recalls the troubleshoot entries on the incident's files instead of loading the whole log, and the voice checklist promotes where the docs cycle does.**
  - `sdg-fix.md` loads `workflow.md`, then runs `recall-backlog.mjs` on the files the incident touches, as Phase SPEC does for every cycle. The troubleshoot template no longer says the file is loaded whole during `fix:`.
  - `checklist-soul.md`, Findings promoted, names `## Decisions` in `.ai/backlog/context.md`, and in the spec-driven-guide repository the source `writing-soul.md` and `lexicon/`, the targets of the Promotion table in `sdg-docs.md`. It named the shipped skills, which every install rewrites.
  - Two `canon-copies.test.mjs` rows hold both, each proven by a planted drift.

## [11.4.1] - 2026-12-12

### Changed

- **The canon no longer contradicts itself on the rules an agent stops for.** An audit of every rule restated outside its source found copies that disagreed with their owner, and fixed each copy where its owner lives.
  - The commit gate states its one exception everywhere it is stated: `agent-roles.md`, `versioning.md` and `sdg-docs.md` banned every commit in every mode, while Phase END lets an approved ai-driven package sign off its local commits. An ai-driven agent at END loads `versioning.md` and read the ban.
  - The fresh-context review now triggers on auth, data or money in `workflow.md` and `agent-roles.md` too, as `review.md` always said, so a small change to auth no longer skips it.
  - Delegated work counts its failures toward the Circuit Breaker's three attempts instead of stopping at the second; `derived` is the release mode recommended for teams, not the default, since `land:` defaults to `manual` when the answer is unclear; and a `[DONE]` entry goes at the top of `## Done`, because the prune keeps the top entries and an appended one was the first to go.
  - The router routes `ai-driven on` and `guided`, which arrive without a prefix and used to get "feat, fix, docs, audit, or land?" back.
  - In the ai-driven mode, a change to governance is defined by what the file does, not by its path: hooks, CI, permissions, `AGENTS.md`, the kit and its source, the commands in `context.md`, and the tests and ceilings that guard the rules. The package may list such a file only when the developer approves that file in chat, and a change that loosens a gate parks even then. The `## Mode` line is stated to authorize nothing by itself, and the Decision Log clears after the final report.
  - Stale lines realigned: `sdg-fix.md` loads `troubleshoot.md`, which said it was loaded and was not; `sdg-end.md` names `audit:` and the ai-driven bump deferral; the `tasks.md` template gains the `Decided against` list the mode refers to; the `impact-map.md` template names its four sections; and the drift report no longer tells anyone to edit the kit.
  - The router ceiling rose from 3490 to 3520 bytes and the Phase CODE ceiling from 33830 to 33920 for these lines; the same run trims duplicated text and lowers both.
- **Every rule an agent stops for is pinned to its canon, and each pin is proven to fail.** A new table in `canon-copies.test.mjs` holds one row per rule: the commit gate and its ai-driven exception, the review trigger, the Circuit Breaker count, the prune count against the script's default, the stop at the end of SPEC, PLAN, TEST and END, the stop after SPEC on every routed cycle, the Persistence Policy in the router, the ai-driven safety rules, the sections the agent writes in the backlog templates, the release default, and every `.ai/kit/` path the canon and the router name.
  - A row checks a number, a heading or the last step of a `<rule>` block where the text has one, and a phrase only where it has none.
  - Every row carries a planted drift that must be reported, and every phrase it pins must be reported once removed, so no row can pass by checking nothing.
  - `npm run ssot` runs the table; the ai-driven safety phrases moved into it from `canon-agreement.test.mjs`.
- **The audit fails when the router drifts, and no longer passes what it did not look at.**
  - A new `Router Sync` check rebuilds `AGENTS.md` from the manifest's selections and fails on the first line that differs, naming it. The kit comparison never read the router, so a pull request that dropped an `→ STOP` or the Persistence Policy left the audit green. A project whose own `AGENTS.md` pushed the governance into `AGENTS.sdg.md` is judged on the sidecar; a router installed by another version is skipped and says so, since comparing it would blame the project for the upgrade.
  - A skipped check prints ⏭️ instead of ✅, and the summary says how many were skipped instead of "Governance at 100%". Passing scans say how many files they inspected.
  - "Writing Soul" is `Docs Present`, which is all it checks; "Instruction Sync" is `Kit Sync`. Wiring `writing-lint` into the audit is a backlog item.
  - The maintainer Code Style scan covers the CLI entry point. `src/assets/tooling/` and `scripts/` fail 17 Form heuristics, so widening to them is a backlog item that lists each file.
  - The router budget measures every flavor and holds the largest, since the hand-picked worst case was not the worst.
- **The Phase CODE load is 786 bytes smaller, and the router 68, with no rule lost.** Only text restated in the same load went: the Work Checklist descriptions that repeated the Form tables, a third statement of braced guards and a second of section banners, the ai-driven paragraph of `workflow.md` down to its load pointer, a Task Handoff sentence and an "Operational" line that restated the Phase Banner and Session Gate, and the router's note on `stack.md`, which Session Start already reads. The table row "Visual density" is "Vertical density", the name the checklist and its heuristic use. Both ceilings fell to the new measurement, 3450 and 33134, and the Phase CODE budget measures every flavor instead of a hand-picked one. Cutting further would remove a rule's reason or its `→ STOP`, so the old targets are recorded as decided against.
- **The READMEs and the docs say what the canon says, in English and Portuguese alike.**
  - The ai-driven mode turns off with `guided` or `spec-driven`, and a message sent inside a cycle takes effect at the next one; governance parks the epic when the developer did not approve the file by name.
  - The fresh-context review triggers on auth, data or money as well as `[M]` and `[L]`, in every doc that states it; PLAN tasks are ordered by what each produces and consumes; a `[DONE]` entry goes at the top of `## Done`.
  - The README tree names `impact-map.md`, the skills list names visual density and the writing voice, the no-prefix question follows the router's order, and the guardrail count became "the guardrails below". The two READMEs match section by section.
  - PROJECT-STRUCTURE names `ai-driven.md`, the four sections of `session.md`, `Decided against` and `tooling/agents/`; REFERENCES records risk-tiered gates as decided against; the CHEATSHEET lists the `gate` flags; ROADMAP covers v11.2 to v11.4.
  - `tooling/README.md` lists every ESLint rule the snippet configures and every file `writing-lint` skips, and `canon-copies.test.mjs` pins the rule names across the snippet and both tables.
- **A second, independent audit round found what the first one missed, and every finding inside the approved files is fixed.** Four fresh reviewers reran the first round's briefs without being told what changed.
  - `versioning.md` no longer calls `manual` opt-in; the delegated review gate in `agent-roles.md` requires the SPEC checklist; the ai-driven governance impediment names the scripts behind the `context.md` commands, the manifest and the managed `.gitignore` block; the Form check guardrail says the audit's Code Style check reads `.mjs`; and `code-style.md` no longer pins a print width the shipped `.prettierrc` contradicts.
  - The READMEs list every `land:` step, say the router names the skills a cycle loads on a trigger, and describe `end:` and the bare `gate` command as they behave.
  - Another 549 bytes of text restated in the Phase CODE load went, and its ceiling fell to 32585.
  - `canon-copies.test.mjs` drops a check that could not fail, pins all three Circuit Breaker counts, and resolves kit paths in every text file of the kit, the READMEs and the docs. The two READMEs' Guardrails rows are compared to the canon by their numbers and names, not by their count. The audit's "Backlog Health" is "Backlog Size", which is what it measures.
  - Nine findings that need a decision or a file outside the audit's scope are in the backlog, `git-guard` watching only the `Bash` tool first among them.
- **A third audit round found two more contradictions and one slip of this run's own, and all three are fixed.** `session.md` and `ai-driven.md` agree on who removes the `## Mode` line, and `agent-roles.md` says a third failure parks the epic in an ai-driven run instead of stopping it. The ESLint recipe in `tooling/README.md` now wires `sdgTestConfig`, which carries a rule its table already listed. `sdg-docs.md` writes the CHANGELOG heading the bump emits. The audit summary no longer claims 100% while a check is pending. `npm run ssot` runs every canon test, and a new test keeps the two READMEs alike section by section in headings, code blocks, commands and numbers, with a planted rename it must report.
- **`git-guard` refuses `git push` and `git reset --hard` whatever shell tool carries them.** It inspected only the `Bash` tool, so a push through PowerShell passed.
  - The hook reads the `command` of any tool that has one, and the recipe in `tooling/README.md` matches `Bash|PowerShell` and asks before a commit through either.
  - PowerShell's call operator (`& git push`, `& 'C:\...\git.exe' push`), a variable called as a command (`& $g push`), the body of a substitution (`$(git push)`, backticks), git options that take a separate value (`--git-dir .git push`) and an inline alias (`git -c alias.p=push p`) are refused.
  - A form the hook cannot parse, such as `bash -c '...'`, `iex` or `Start-Process`, is refused when it names a blocked command, since a false refusal costs a retry and a false pass costs a push. A search tool may still mention them, unless a shell evaluates its output in the same line. Quotes are not parsed, so a commit message that names `git push` goes through `git commit -F <file>`.
  - `tooling/README.md` states that the `ask` permission prompts on each local commit of an ai-driven run, and how to keep it out of a run without removing the hook.
- **The canon stops sending writes into the kit that every install rewrites, and `land:` is routed to its own phases.**
  - A voice class or instance the developer corrected goes to `## Decisions` in `context.md`, and one that belongs to every project is proposed upstream; in the spec-driven-guide repository itself the target is `src/assets/skills/`. `sdg-docs.md`, `sdg-end.md`, `sdg-audit.md` and the `learned.md` template sent it to `.ai/kit/skills/`, where the next install erased it. `sdg-docs.md` says the `writing-lint` hook reads only the shipped lexicon.
  - The router sends `land:` to "Execute its phases → STOP" instead of a Phase SPEC it does not have. `sdg-land.md` says its phases stand in for SPEC and PLAN and that the banner names them, and the `session.md` placeholder accepts a command's own phase.
  - `canon-copies.test.mjs` fails on a canon line where a write verb names a kit path, or on a row of a "where it goes" table whose target is a kit path, with negations and load tables left alone. The stop row checks `→ STOP` on every routed cycle and "Execute Phase SPEC" on `feat:`, `fix:`, `docs:` and `audit:`.
- **Phase SPEC recalls only the memory entries on the files in play.** A new script, `tooling/scripts/recall-backlog.mjs`, takes the paths a request touches and prints the `learned.md` and `troubleshoot.md` entries that name them, by full path, a directory that holds them, or a bare file name, so neither file loads whole as it grows. `sdg-fix.md` still loads `troubleshoot.md` whole on `fix:`, which waits for the developer in the backlog.
  - With no match it prints nothing and exits 0. Its output never passes 2 KB: whole entries first, in file order, then the first line of each entry that did not fit, then a count of any still left out. An absolute path is read relative to the project.
  - `workflow.md`, Phase SPEC, step 5 runs it; `sdg-end.md` and both templates ask every new entry to name the files it concerns. Entries written before this name their files only where their text happens to, so some are never recalled.
  - The Phase CODE ceiling rose 175 bytes to 32760, at the developer's approval by name, for the one sentence in `workflow.md`.
- **Three guards stop a class of drift instead of one instance of it.**
  - `code-style.md` holds the one banned-name list. The audit's heuristic gains `fn`, which the skill bans and it missed, and `src/assets/rules/sdg-rules.json` bans the same verbs, nouns and abbreviations, without its `handle` exception for event handlers, which tightens the gate. `canon-copies.test.mjs` compares all three.
  - The audit gains `Backlog Shape`: every `Pinned by` in `troubleshoot.md` names a test file that exists, or says in a sentence starting with "No" why no test exists. A record whose test was renamed or deleted read as protection that no longer ran. An absent file, or one with only the template's placeholder, is skipped.
  - `canon-copies.test.mjs` resolves every "`file.md`, Name" reference in the canon to a heading, a rule name or a table row of that file. The four flavors said they inherit "Security, Reliability, Narrative" from `code-style.md`, which has no such sections; they now inherit all of it, Security first included.
- **This repository's narrative check can fail its hooks.** `check-narrative.mjs` printed the drift it found and exited 0, so the `.husky` commit-msg and pre-push hooks that run it could never refuse. It now exits 1 on any violation, pinned by a test that runs it on a planted file. `.husky/commit-msg` now runs the shipped commit-type check first, so a subject without a type is refused here as in every project, and each `.husky/pre-push` step stops the hook on its own failure; the hooks' comments say the narrative check reads the code, not the changelog. The `.husky/` edit was first refused by a permission check and landed once the developer approved it in chat.
- **The audit no longer fails a `release: derived` project on its changelog.** On `derived` the release tooling writes `CHANGELOG.md` from the commits and `workflow.md` tells the agent not to touch it, yet the narrative check failed staged work with an empty `[Unreleased]`. It now reads `release` from `context.md` and reports the check as skipped, "CI writes the changelog". On `manual`, or with no key, it fails as before. This relaxes a check, at the developer's approval by name.
- **The SSOT audit is an evaluation anyone can run again.** `docs/reference/AUDIT-EVAL.md`, beside the reviewer evaluation, keeps the four briefs verbatim, how a round is dispatched and scored, the record of rounds 1 to 3, when a round is worth its cost (before a release that touches the canon, and after a package of fixes) and what it costs, about 600k subagent tokens. Both READMEs link it.
- **A fourth audit round checked this package, and its slips are fixed.** The four briefs of `AUDIT-EVAL.md` ran verbatim on fresh agents, and every finding was read on both sides before it counted.
  - The two contradictions parked after round 3, voice promotions and the phases of `land:`, were not found again.
  - Three slips of this package were: `workflow.md` said Phase SPEC never loads the memory files whole while `sdg-fix.md` still loads `troubleshoot.md`, `recall-backlog.mjs` was missing from `tooling/README.md` and from the load table of `PROJECT-STRUCTURE.md`, and the README line for this page counted its briefs. All three are fixed, and the docs now say "one or more epics" where the ai-driven package was described per epic.
  - Two older contradictions surfaced and wait for a decision: `workflow.md` writes `tasks.md` only at END while an ai-driven epic that parks moves to its backlog during the run, and `review.md` tells the reviewer to stop at the first unmet checklist item while the fresh-context review returns one report. They sit in the backlog with the prose-only ai-driven limits (never the default branch, no merge or rebase), which `git-guard` could refuse.

## [11.4.0] - 2026-12-12

### Added

- **The ai-driven mode can stay on, the way a chosen model stays chosen.** Say `ai-driven on` in chat and every cycle runs ai-driven until a message says `guided`, `spec-driven` or asks to turn it off. Writing `ai-driven` after a prefix still covers one run.
  - The mode lives only in a new `## Mode` section of `session.md`. The file is local and unversioned, so no pull request can switch another developer's agent into the mode, and END's Session Reset leaves the section alone. An older `session.md` gains it the first time the mode is turned on.
  - Each cycle still opens with its own package and its one approval, and push, merge and release stay with the developer. A `## Mode` line nobody asked for saves at most the other stops of one cycle.
  - The Phase Banner names the mode on every turn, `SDG · ai-driven · fix: · Phase CODE`, so such a line shows from the first turn.

## [11.3.1] - 2026-12-12

### Fixed

- **`npm run gate` passes `npm audit` again.** Two packages that only eslint pulls in had published advisories: `cross-spawn` 7.0.6, critical, with three command and argument injection flaws on Windows, and `minimatch` 11.0.9, low, a cache-key bypass. The lockfile now resolves `cross-spawn` 7.1.2 and `minimatch` 11.0.12, both inside the ranges eslint already declares, so `package.json` is unchanged and no major version moved. Both are development dependencies; the published package never carried them.
- **An ai-driven branch may hold a pending changelog.** The ai-driven mode leaves the version bump to the developer after the final report, while the audit failed on any narrative waiting in `[Unreleased]`, so every ai-driven commit in a `release: manual` project met a red gate. On a branch whose name starts with `ai-driven/`, the audit now reports that narrative as pending, neither failed nor passed, and names the branch. On every other branch it still fails until the bump.

## [11.3.0] - 2026-12-12

### Added

- **The ai-driven mode: approve up front, audit at the end.** Writing `ai-driven` right after any prefix moves every approval before the run. The developer approves one package with a SPEC and a PLAN per epic, no question left open, an impact map as each epic's scope, a done condition a command checks, and a threat model for any epic that touches auth, secrets, permissions, personal data or money. The agent then runs CODE, TEST and END for each epic without stopping:
  - every checklist item starts as failing until a command shows otherwise;
  - the fresh-context review runs on every epic;
  - each epic ends in one local commit on an `ai-driven/<slug>` branch, never pushed;
  - a choice that is not obvious goes into a Decision Log.

  An ordinary obstacle goes through the Circuit Breaker. A step that needs a decision the package did not take parks the epic at once, with no alternative tried, and the run continues with the epics that do not need it; sensitive work found during CODE, new dependencies, destructive operations and changes to governance always park. One final report closes the run, and push, merge and the version bump stay with the developer. Only the developer's chat message activates the mode, never a file, and tests pin that rule with the other safety rules. The rules live in `templates/ai-driven.md`, loaded only on activation. The [README](README.md#ai-driven-mode) and the [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md#the-ai-driven-mode-approvals-up-front) describe it, and [the references](docs/reference/REFERENCES.md#autonomy-with-approvals-up-front-december-2026) record the vendor practice it follows.

- **PLAN tasks name what they produce and consume, in every mode.** The order follows those links, so no task consumes what a later one produces, and a link the plan cannot name is a gap closed before approval. In the ai-driven package the same links order the epics: a piece several epics share becomes a foundation epic, and a cycle between two epics is resolved before the run, so an epic does not find out during the run that it depends on another.

## [11.2.0] - 2026-11-28

### Added

- **A cheaper fresh-context reviewer, on every harness.** `review.md` now hands the reviewer only the approved SPEC, `tmp/review.diff` and the paths of new files, instead of the CODE handoff of `agent-roles.md`, and sets the limits that keep a review cheap: one reviewer, a model one tier below the author's, no test or lint runs, the diff before whole files, a findings-only report of at most 400 words, and never a fork. `tooling/agents/` ships one inert reviewer adapter per harness (Claude Code, Cursor, GitHub Copilot, Gemini CLI, OpenCode and Codex) with the same instructions and read-only access where the harness can enforce it, and `tooling/README.md` holds the recipe, including the Hermes Agent configuration line. A test keeps the six identical, read-only and named so no harness loads one as its own `CLAUDE.md` or `GEMINI.md`.
- **The reviewer was tested before it shipped.** [Reviewer evaluation](docs/reference/REVIEWER-EVAL.md) records five cases with planted defects confirmed by running them: on `sonnet` the reviewer found 10 of 10, on `haiku` 9 of 10, at about 10,000 tokens per review against about 61,000 through a general-purpose agent. The Claude Code adapter stays on `sonnet`, and the instructions now keep `blocking` for an unmet SPEC item, a bug or a security hole.

## [11.1.5] - 2026-11-20

### Fixed

- **Thiago faces Cadija in the README.** Both picture rows put Thiago on the left and Cadija on the right, as on the website, and his desk art is mirrored so he looks at her, since GitHub drops the CSS flip the website uses. The intro shows Cadija pointing at the plan checklist and calls her the "secret" agent; the baton pose moves to the SPEC and PLAN section.

## [11.1.4] - 2026-11-20

### Fixed

- **The README tells the guide the way the website does.** Both READMEs carry the website's logo, the name "Spec-Driven Guide" and its tagline, and Thiago and Cadija walk through the cycle: a pair of portraits after the intro, a `feat:` cycle as a chat with their avatars, and Cadija delivering the finished code at the end. Three sections are new, in English and Brazilian Portuguese: a guide without bureaucracy, with one line asking to avoid AI slop; SPEC and PLAN first, including outside code; and an invitation to clone and fork. The prefix table opens with the prefix and closes with the loose ask, and the closing line quotes the website's footer with a link to thiagocaja.dev.
- **Agent lists start with Claude Code and Hermes Agent.** Every list follows one order, and "Using with other agents" is a full table, read from each vendor's documentation: Hermes Agent loads one context file per session and lets `.hermes.md` win, Grok Build reads `AGENTS.md` and `CLAUDE.md` in every directory, OpenCode reads `CLAUDE.md` only where no `AGENTS.md` exists. OpenRouter is described as a model gateway, and Claude Duet and OpenAI Dots as assistants that work outside a repository.
- **Four stops, counted the same everywhere.** The README, the quick reference and the instruction-set summary said the agent stops three times; `workflow.md` stops at SPEC, PLAN, after TEST and before the commit, and all three now say four.
- **The CLI and the npm page use the same words.** The header prints "Spec-Driven Guide" with the website's tagline, the menu offers "Install the guide", and the `review` message that named the old menu label follows it. The package description and keywords follow the new agent order. The menu screenshot from v8.0.0 is now `docs/img/sdg-menu.svg`, drawn from the CLI's strings without a version number.

## [11.1.3] - 2026-11-18

### Fixed

- **The backlog holds no open item.** Risk-tiered gates, the last open question, moved to the decided-against list with its reason. A gate here is a stop, not a queue of reviewers, and what Anthropic's review tiers by risk is already tiered: the SPEC scales with the demand, and the fresh-context review runs only on larger changes or ones that touch auth, data or money. Two technical-debt entries in `troubleshoot.md` described a `CLAUDE.md` the repository no longer has and formatting violations Prettier no longer reports, so they are gone, and `stack.md` declares the stack it was missing, pointing at `engines.node` instead of a version number.

## [11.1.2] - 2026-11-18

### Fixed

- **`writing-lint` fires on Windows.** Claude Code on Windows sends `file_path` with backslashes, and `isScopedPath` tested it against patterns written for `/`, so every Markdown write fell out of scope and the hook exited without a word. The path is now normalized once, before the excluded names, the lexicon check and the scope patterns. It replaces backslashes directly rather than splitting on `path.sep`, which is `/` on Linux and leaves a backslash path as it came; four tests feed backslash paths and run on both CI systems.

## [11.1.1] - 2026-11-18

### Fixed

- **Every document says what the project is today, or is gone.** All 21 documents were read against the canon, and each got a verdict the developer approved before anything was deleted. Three concept documents explained the same five phases, and the diagram in one of them had drifted: it showed steps such as a "Narrative Gate" that `workflow.md` does not have. They are now one [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md), synced to the protocol, with the diagram corrected. `PIPELINES.md` had drifted from the flavor files and now lives as a column in the [quick reference](docs/reference/CHEATSHEET.md#architecture-flavors---flavor). The cost model moved into [Project Structure](docs/reference/PROJECT-STRUCTURE.md), with links to the two byte-budget tests instead of their numbers. The UI research list moved into [the credits](docs/reference/REFERENCES.md). Project Structure also lost five errors, among them a `flavors/` path the CLI never writes and a Session Start that read `tasks.md` instead of `session.md`.
- **Removed what no longer described the product.** Deleted: the SDLC guide, which nothing linked to; the 8-Laws Constitution, whose vocabulary earlier releases had already retired; the v2-to-v6 migration guide, whose steps install v3; and two unused icons. The v8 guide stays, because npm's deprecation notice for `sdg-agents` links to it, and it now points forward to the v10 and v11 guides.
- **The changelog keeps the promise it states.** Line 3 promised that each release moves the previous entry to the archive, and no release since v6.3.0 had done so. The entries from v6.0.0 through v10.0.0 moved to [the archive](docs/CHANGELOG-archive.md) intact, and the rule now reads per major. The roadmap gained v11.0 and v11.1 and dropped its list of four planned extension packages.
- **The README presents v11.1.0 to the people who install it**: `git-guard`, the fresh-context review, the YAGNI ladder, the line-ending recipe and waves. Its Guardrails table names what enforces each gate.

## [11.1.0] - 2026-11-18

### Added

- **`git-guard`, the enforced half of the commit gate.** A PreToolUse hook in `tooling/hooks/` refuses `git push` and `git reset --hard`, inside chains, behind environment variables and after git's global options, and hands the reason back to the agent. The tooling README carries the recipe: the hook, an `ask` permission on `git commit`, and an optional Stop hook that runs the tests. `init` never writes harness settings; the developer registers it.
- **The Guardrails table says which gates are enforced.** A new column names what holds each gate, a hook, a test or nothing but the text, so an advisory rule no longer reads as a guarantee.
- **A contract for unattended runs.** A run with no developer between turns starts with a verifiable done condition, a scope, a turn or spend cap and a sign-off, enforced by the harness (`/goal`, a Stop hook) rather than reimplemented, and it ends at a proposed commit.
- **A fresh-context review on two axes.** `review.md` gains the review an [M] or [L] change gets before the Review Gate: a reader with the SPEC and the diff, and not the conversation, reports fidelity to the SPEC and code quality apart, and every finding is answered. Delegation in `agent-roles.md` moves from task size to criteria: parallel work, noisy output, independent review.
- **Waves for broad requests.** When one cycle takes several items, Phase PLAN groups the tasks by the files they share, letters each wave, and ends each with the suite green. The banner names the wave, and the end of a wave is where a session hands over.
- **Clarification as numbered questions.** Phase SPEC settles every fact the repository can answer, and asks only for decisions, each with a recommended answer.
- **The YAGNI ladder and a never-cut list**, once in `code-style.md` and referenced by the four flavors: does it need to exist, does the codebase, the standard library or an installed dependency have it, is it a one-liner, and only then the minimal code. Validation at trust boundaries, data-loss handling, security and accessibility are never cut.
- **Skill frontmatter.** Every skill opens with `name` and `description` in the Agent Skills format, and the description replaced the "Load in" line it duplicated.
- **Canon agreement tests and `npm run ssot`.** Each rule restated outside its source is now read from both sides by a test: the changelog section mapping against release-please, the commit types against the hook, the router against the command files, the five phases, the Guardrails table and its three copies, and skill frontmatter against the router. Every check was proven by planting the defect it catches. `npm run ssot` runs them with the self-audit.
- **A byte budget on what Phase CODE loads.** The router, `workflow.md`, `code-style.md` and the largest flavor are measured together and held to 32800 bytes, so the kit growing shows up as a number someone raises on purpose.
- **A line-ending recipe and an `eol` declaration.** `tooling/line-endings/` ships a `.gitattributes` and an `.editorconfig` that agree on LF with the batch-file exceptions, and `land:` records what a project declares as `eol` in `context.md`, so the agent knows before it writes code to convert endings.
- **Model currency in `audit:`.** When a new model generation ships, `audit:` re-reads the kit for instructions written for an older one, with `/doctor prompt-audit` where the harness has it.
- **Every `troubleshoot.md` entry names the test that pins it**, so past incidents run on every change instead of being remembered.
- **Credits for the November 2026 audit.** `docs/reference/REFERENCES.md` names each source the kit drew on and what it gave.

### Changed

- **The Work Checklist is no longer recited.** Phase CODE opens on loading `code-style.md`, whose Form items Phase TEST verifies on every changed file; the Intent section and the recitation gate are gone. Current models treat a recited checklist as noise, and a check outside the model already reads the Form items. `checklist-soul.md` follows the same line: three facts settled before the first line, and the rule passes moved into the sweep that runs on the draft.
- **Terse Mode covers working notes only.** SPEC, PLAN, the TEST report, the END summary and handoffs are written in full sentences for a reader who was not there.
- **Absolute rules carry a scope and a reason instead of capital letters**, across the workflow, the commands, the flavors and the skills, since current models read "never" as absolute and over-apply emphasis.
- **Memory never authorizes.** The Persistence Policy in `AGENTS.md` gains its precedence, developer instruction, then `AGENTS.md`, then the backlog, and a file an agent or a PR can write may narrow what an agent does, never widen it. The router's byte budget rose from 3200 to 3360 for that line, with its reason in the test.
- **`learned.md` has entry rules.** One lesson per entry, with its date, cycle and origin, deleted when its reason no longer holds, and promoted to the canon only by a developer.

### Fixed

- **The Form check could pass on nothing.** `governance.mjs` returned an empty checklist when `code-style.md` lost its Form section, and TEST then verified zero items and passed. It fails at load now.
- **Two documents described behavior the code had dropped**: the tooling README still said the managed `.gitignore` kept `.claude/` out of git, which v10 reversed, and `visual-density.md` still said its rule was recited at CODE entry.

## [11.0.2] - 2026-11-18

### Changed

- **The backlog carries an audit of what the agent-skills ecosystem has to offer.** Five read-only passes covered the most-starred skill repositories, `akitaonrails/ai-memory` and `ai-jail`, `mattpocock/skills`, ponytail, the November 2026 guidance for the Claude 5 family and GPT-6.2, and accounts from Anthropic staff. Eleven concepts became backlog items, each with its source and the file it lands in, and most of them remove text: current models treat emphasis and recited checklists as noise, and a rule that cannot bend belongs in a hook. Five were refused with their reason under `Decided against`, among them unattended loops as a default and memory kept outside the repository. No shipped file changed.

### Fixed

- **One bump table, and a test that holds the copies to it.** `versioning.md` said `docs`, `audit` and `land` release nothing, `bump.mjs` released `audit` as MINOR and the other two as PATCH, `auto` released every commit type including `chore` and `test`, and the self-audit failed any cycle that left its changelog entry unreleased. The last `audit:` cycle followed the table, and `npm run gate` went red on `main`. The table now reads: `feat` MINOR; `fix`, `perf`, `docs`, `land`, `audit` and `refactor` PATCH; `chore` and `test` nothing. A type releases when its cycle writes a changelog entry, which is also what the release-please config already expressed by hiding exactly `chore` and `test`. `version-table.test.mjs` reads the table and fails when `bump.mjs`, in either form, or the release-please config disagrees with it. A `chore:` carrying `BREAKING CHANGE:` still releases MAJOR.

## [11.0.1] - 2026-10-18

### Changed

- **One bump and one prune, the same files this repository runs.** Bump lived in four scripts and prune in two, and they had drifted: the `scripts/bump.mjs` that `init` installs was an older fork of the one this repository released with, and the kit shipped a three-script pipeline beside both. There is now one `.ai/kit/tooling/scripts/bump.mjs`, which `init` installs as `scripts/bump.mjs`. It takes a cycle type or a semver level, derives the level from the commits on `auto`, keeps `package-lock.json` in step, and refuses an empty `[Unreleased]` or an already released version before it writes anything. `bump-version.mjs`, `derive-bump.mjs` and `promote-changelog.mjs` are gone; `release:auto` in the tooling README replaces their recipe. A project that already has `scripts/bump.mjs` keeps its copy, since `init` never overwrites it.

### Fixed

- **`npm run prune` keeps the second line of an entry.** This repository pruned with its own copy, which kept only the `- [DONE]` lines and dropped whatever continued them. It now runs the shipped `prune-backlog.mjs`.

## [11.0.0] - 2026-10-18

### Added

- **A link checker that runs in the suite.** `scripts/check-links.mjs` reads every tracked markdown file and reports three kinds of reference that lead nowhere: a relative link to a missing file, an anchor no heading produces, and a `.ai/kit/` path an agent is told to load with no source behind it. The repository is its own fixture, so a broken reference fails `npm test` and CI. Its first run found four, all real. `npm run links:external` also probes the web links, and reports a site that refuses an automated request (401, 403, 429) as unverified rather than broken.
- **`AGENTS.md` tells a fresh clone what to do.** The kit is not in git, and the router routed every cycle into it. The router's header now names `npx spec-driven-guide restore` for the case where `.ai/kit/` is missing, which is every clone.
- **`audit --skip-hygiene`**, for callers that ran lint and tests as their own steps. `npm run gate` and CI use it, so the suite no longer runs twice.
- **CI runs on Windows too, and runs the self-audit.** Every defect below that only Windows shows shipped while CI ran on Linux alone.

### Changed

- **One root file: `CLAUDE.md` is no longer written.** Claude Code reads `AGENTS.md` natively, but only while no `CLAUDE.md` exists, so the pointer the CLI wrote had become what stood between them. `init` removes the pointer an earlier release left, keeps a `CLAUDE.md` the developer wrote, and warns when that file does not import `AGENTS.md`. See [Migration to v11](docs/guides/MIGRATION-v11.md).
- **The protocol stops where the documents said it stops.** The README, the Constitution and the cheatsheet all promised a stop after TEST; `workflow.md` had none, so the agent could roll into END on its own. Phase TEST now ends on a Review Gate.
- **The plan stays out of the versioned queue.** PLAN wrote its task list into `tasks.md` and every checkpoint wrote there again, so a shared file took one developer's working state on each cycle. The plan and its checkpoints live in `session.md`; END writes one `[DONE]` line for the cycle.
- **END stages what the cycle changed, not `git add .`**, which swept in whatever else sat in the tree.
- **The subagent handoff carries what a cold start needs.** `agent-roles.md` named "context refs" and nothing else. The payload now lists the approved SPEC and PLAN verbatim and every path the subagent reads, the subagent never commits or writes the backlog, and a second failed correction stops the cycle. It also stopped loading on every cycle: it loads only when work is delegated.
- **`land:` and the router assume no stack.** The survey reads whichever build manifest exists instead of `package.json` alone, the examples carry no pinned versions, and `context.md` gains a `bump` command so `manual` release works outside Node.
- **The documents were pruned of what ages.** The README reads the Node.js minimum from `engines` through a dynamic badge, the duplicated `land:` allow-lists point at the one list the agent reads, the cheatsheet names gates by name instead of by step number, and the IDE table lists only the agents that still need a line of configuration. The repository's own `tasks.md` dropped from 22 KB to 8 KB of closed entries already recorded in git.
- **The pre-commit hook lints what is staged and nothing more.** It ran the full lint, the full suite and lint-staged, while pre-push ran the suite again.

### Fixed

- **`audit` exited 0 on every gap it reported**, so `npm run gate` and CI passed whatever it found. It exits 1 now.
- **The sync check approved a kit that did not exist.** A missing `.ai/kit/` produced an empty drift list and a green line; it fails now and names the rebuild command. It also compares both ways, so a file the canon carries and the kit lost is reported. Outside this repository it checks the kit against the manifest hashes instead of skipping.
- **A check with nothing to inspect reported a pass.** Code style and test expectations on a project with no `.mjs` sources, hygiene on a project with no `package.json` or no `lint` script, and the narrative check before a first `CHANGELOG.md` report skipped now, instead of a pass or a failure the project did not earn.
- **The audit header printed the audited project's version** as if it were the CLI's. It prints the CLI's.
- **Manifest keys depended on the platform.** A Windows install wrote `skills\code-style.md`, which a macOS `review` reported as a file it had never seen. Keys are POSIX on every platform, and a manifest already committed with backslashes still compares.
- **`review`'s "Sync with Core" reopened the wizard.** It handed the recorded selections through an environment variable nothing read; it passes them the way `restore` does.
- **`--no-bump` was parsed and then ignored**, so every Node install gained `scripts/bump.mjs`. The flag reaches the install now, and `--help` lists it, along with `gate`, `narrative` and their options.
- **END ran `npm run prune`, which exists only in this repository.** It runs the pruner the kit ships.
- **`clear` left `AGENTS.md` routing into the tree it had just deleted.** It removes the root files the CLI wrote, recognised by their sentinel, and its warning no longer claims `tasks.md` is outside git.
- **The managed `.gitignore` ignored `.env.example`.** The block now carries `!.env.example`, since it is written last and overrode any negation above it.
- **The hygiene check failed on Windows whatever the result**, because `npm` is `npm.cmd` there and a shell-less spawn never started it.
- **A Windows checkout failed the gate on line endings alone.** `.gitattributes` pins LF, which the hooks, the lint and the manifest hashes all assume.
- **Stale guidance in the commands**: `sdg-audit` asked for "Engineering Law" violations, a vocabulary removed in v4.1, and `sdg-feat` named `competencies/delivery.md` without its kit prefix. `brace-expansion` was bumped past a high-severity advisory.

### Removed

- **`buildClaudeContent` and the `CLAUDE.md` writer.**
- **The Context Report and Cost Estimate steps.** Each cost tool calls on every cycle to print an estimate built on constants, and `wc` does not exist in the shell many Windows agents run.
- **The Intent Routing table in `workflow.md`**, a copy of the router already in context.
