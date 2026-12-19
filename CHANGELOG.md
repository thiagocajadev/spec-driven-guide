# Changelog

This file carries the releases of the current major. When the next major ships, these entries move to [docs/CHANGELOG-archive.md](docs/CHANGELOG-archive.md), which holds every earlier release back to v0.x.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

### Changed

- **BREAKING: the CLI exits 1 on a command it does not know.** It exited 0, so a script with a typo passed, and `spec-driven-guide gate` would now have passed without reading anything. The message goes to stderr.

### Removed

- **BREAKING: the LLM review of the commit hook leaves the package, with the CLI command `gate`.** The shipped `pre-commit` keeps the secret and dependency checks and starts no LLM. The review was off by default; a project that never set `SDG_GATE_LLM` sees no change.
  - **A hook copied before v13** keeps working. With the review turned on, it warns that it could not build the prompt and lets the commit through.
  - **What to remove by hand**: [Migration to v13](docs/guides/MIGRATION-v13.md) names the lines.

### Fixed

## [12.5.1] - 2026-12-19

### Fixed

- **`check-dependencies` no longer asks npm about the packages of your own repository.** A workspace sibling written as `^1.0.0` was looked up on the public registry, which disclosed its name and refused the commit. It is now named and left alone.
  - **`.npmrc`**: the one nearest to the `package.json` applies. Before, only the root's did, so a subfolder with a private registry had its names sent to the public one.
  - **Old names**: a package with capitals, such as `JSONStream`, is asked about instead of refused.

- **`check-dependencies` sees a private Python index wherever pip or uv keeps it.** It read only the manifest, so a company index set in `pip.conf`, `uv.toml` or `PIP_INDEX_URL` went unseen, and the private names were asked of PyPI. The file is now skipped with the reason, and the address is never printed.
  - **uv**: a package that `[tool.uv.sources]` takes from a path, git or the workspace is named and left alone, and the settings of a `pyproject.toml` above the file count too.
  - **Requirements files**: every option of a line counts, not only the first.
  - **What it still does not read**: the [tooling README](src/assets/tooling/README.md) lists each case.

- **`check-dependencies` follows a Maven parent and a git address that moved.** A module whose parent `pom.xml` names the company repository had its private names asked of Maven Central. The parent is now read, and its own parent, as long as they are in the repository.
  - **Cargo and Poetry**: a dependency moved from one git address, path or URL to another is reported as new, because the name is the same and the code is not. The address is not printed.

- **`init` warns about every file that hides `AGENTS.md` from Claude Code.** It looked only at the `CLAUDE.md` in the root, so a project with `.claude/CLAUDE.md` or `CLAUDE.local.md` ran without the router and nobody was told. The warning now names the file and the line to add.
  - **One import is enough**: `@AGENTS.md` in any of the three, or `@../AGENTS.md` inside `.claude/`, keeps it silent.
  - **Links**: a `CLAUDE.md` that links to `AGENTS.md` no longer warns.

## [12.5.0] - 2026-12-19

### Added

- **A change to the kit can now be scored by what the agent delivers.** The byte ceilings said how much text the agent loads, and nothing said whether the text helps. `npm run eval:canon`, in this repository, plays six fixed requests with a headless Claude Code and grades the files, the commits and the reply.
  - **Score**: 10 of 12 runs passed in the first round, and 12 of 12 with the kit of this release, for 0.80 USD at list price.
  - **Billing**: it runs only on a Claude subscription and passes no API key on.
  - **Method and scores**: [Canon evaluation](docs/reference/CANON-EVAL.md).

- **The agent titles a conversation you left without a name.** At the first BRIEF or SPEC it becomes `BRIEF - <up to five words>` or `SPEC - <up to five words>`, so a list of conversations says what each one holds.
  - **Your titles**: a title you wrote stays.
  - **Where it works**: only where the harness lets the agent rename. Elsewhere the agent says nothing. [Who can name a conversation](docs/reference/HARNESSES.md#who-can-name-a-conversation) lists each harness.
  - **Cost**: the router shortened other sentences, so no load grew past its ceiling.

- **Closing a cycle loads 44% less text.** `end:` loaded both writing skills to write one changelog entry, 52,019 bytes in all. It now loads 28,926: `sdg-end.md` holds the voice of an entry and runs `writing-lint` on it. The skills still load when END writes a README, a guide or a migration.

- **The Fast Lane works without the kit, as a Claude Code plugin.** Trying the lane meant installing the whole kit. The plugin carries one skill, and when a change outgrows the lane the agent stops and names `npx spec-driven-guide init`.
  - **Install**: `claude plugin marketplace add thiagocajadev/spec-driven-guide`, then `claude plugin install fast-lane@spec-driven-guide`.
  - **One source**: `npm run build:plugin` writes the skill from `fast-lane.md`, and a test fails when the two differ.

- **One command wires `git-guard` and the commit hooks.** Each one was a recipe to follow by hand, so most projects ran without them. `npx spec-driven-guide hooks` shows what it would write, and `--yes` writes it.
  - **`git-guard`**: one entry in `.claude/settings.json`, beside what the file already holds.
  - **Commit hooks**: they go into `.husky/` where the project uses husky, and into a new `.githooks/` elsewhere, with no dependency to install. Each file calls the kit's hook, so an update reaches it.
  - **What you already have stays**: the command never changes a hook, a `prepare` script or a settings file it cannot read. It prints the line for you to add.

### Changed

- **A request with no prefix goes straight to its first stop.** The router told the agent to ask which prefix you meant, and in every measured run it picked one instead. Now the rule says so: the agent picks the prefix that fits and names it in the banner, and you correct it at the BRIEF or the SPEC. In doubt, it asks.

### Removed

- **The kit no longer carries a SQLFluff config.** It needed Python and a setup by hand, and part of its keys were not ones SQLFluff documents. `sql-style.md` keeps the same rules, and the agent follows them when it writes SQL.
  - **Your projects**: a `.sqlfluff` you copied to your root stays yours, and the kit no longer maintains it.

- **`prune-backlog.mjs` is gone.** It trimmed the `## Done` list of `tasks.md`, which END stopped writing. Delete a list an older release left behind by hand.
  - **Your projects**: the update removes a `package.json` script that only runs it, such as `prune`, and says which one. A script that also does something else stays, and the update names it.

### Fixed

- **The npm page shows the English README on every publish.** npm shows the first root file that matches `README.*`, which was the Portuguese one, so each release needed a package built by hand. The Portuguese README now lives in `docs/README.pt-BR.md`, and a plain `npm publish` shows the right page.
  - **Old links**: a link to `README.pt-BR.md` at the root of the repository no longer opens.
  - **Your projects**: `writing-readme.md` tells the agent to keep translations in `docs/` when the project publishes on npm.

- **The harness page and the `check-dependencies` text say only what their sources say.** Each harness row was read again on its vendor's page, and each sentence about the dependency check was matched to the code. What a page did not support left the text.
  - **Claude Code**: a `.claude/CLAUDE.md` hides `AGENTS.md` too, and the setting `claude-md-and-agents-md`, in your personal settings, reads both files with no `@AGENTS.md` line.
  - **`check-dependencies`**: the text now names the cases where a private name is still asked of the public registry, such as an npm workspace sibling or an index in `pip.conf`. It also says that a subfolder's own `.npmrc` does not apply.

- **The concept guide has a Portuguese version.** The guardrails table had left the READMEs for a guide that existed only in English, so a Portuguese reader lost it. `docs/concepts/SPEC-DRIVEN-GUIDE.pt-BR.md` carries the whole guide, and the Portuguese README links to it. A test fails when only one of the two changes its sections, names or numbers.

- **`update --auto` protects every file it writes.** An install can write `.gitattributes`, `.editorconfig` and the `eol` line of `.ai/backlog/context.md`, and the list of protected files left the three out. An uncommitted edit in one of them did not hold the update back, and a rollback did not restore it.

- **Every page of the documentation was checked against the code.** The ESLint recipe in `tooling/README.md` failed as written, because its import lacked the `./`.
  - **Tooling**: the copied `pre-commit` was called inert, and it refuses a credential or an unknown dependency from the first commit.
  - **Quick reference**: `audit --require` was missing, and `clear` now says it removes your backlog.
  - **Migrations**: the v8, v10 and v11 guides now say that the kit is committed since v12, and the v12 guide names every file to add.
  - **Roadmap**: it stopped at v11.4 and now reaches v12.

- **The harness page says when a personal `CLAUDE.md` hides `AGENTS.md`.** With the default settings of Claude Code it does not. It does in a project below the home folder started with `--setting-sources project`, and [the page](docs/reference/HARNESSES.md#a-personal-claudemd-in-claude-code) gives the flag that avoids it.

## [12.4.0] - 2026-12-19

### Added

- **Routine changes take one approval.** Every request went through the same four approvals, whatever its size. A `feat:`, `fix:` or `docs:` that is routine, small and not critical now takes the Fast Lane, where the developer approves once.
  - **Steps**: the five phases combined into three. BRIEF joins SPEC and PLAN in three lines for approval, MAKE joins CODE and TEST, and END commits the change locally.
  - **Size**: up to 8 files and about 200 lines. Of 636 past changes in seven small projects, 52% fit.
  - **Critical changes**: security, performance, stored data, money, a new dependency or a public contract take the Spec Lane, the new name of the five-phase cycle.
  - **Checks**: hooks, lint, tests, the gate and `check-scope` run as before, and the agent opens the app when the change is visual.
  - **Spec Lane every time**: a developer asks for it in chat, and the agent records it in that developer's local `session.md`.
  - **Stricter projects**: a rule of the project that asks for more, such as a review for every change, wins over the lane.
  - **Instructions loaded**: `fast-lane.md` replaces `workflow.md`, the command file and the END skills. Under 8 KB, 20 KB when the change adds logic, or 32 KB when it writes public text. The Spec Lane loads about 67 KB.

- **The kit warns when a conversation grows too long.** Every request sends the whole conversation again. In one that reached 880 thousand tokens, 94% of the rereading came after the first 300 thousand, and nothing had warned anyone.
  - **The warning**: the `context-guard` hook reads the size of the conversation in Claude Code. At 300 thousand tokens, and at each 100 thousand above, it tells the agent to write a handoff and continue in a new session. `SDG_CONTEXT_LIMIT` changes the limit.
  - **Off by default**: the agent offers it at session start and wires it only on a yes. A no is recorded in that developer's local `session.md`, and the offer does not return.
  - **The handoff**: 60 lines at most, with the exact files and lines to read. The new session reads those first. The rule is in `workflow.md`, so it holds in every harness.
  - **The recipe**: `tooling/README.md` also covers the size of command outputs, automatic compaction, and how to turn off the plugins and MCP servers a project does not use.

### Changed

- **Two Form checks read the syntax tree instead of the text.** `Narrative Siblings` counted functions per file, and `Explaining Returns` asked for a const above every return. To pass them, we had split a file and written consts that only renamed a variable.
  - `local/stepdown` asks that a helper with one caller sit below it.
  - `local/explaining-return` refuses logic in a `return`, and a const that only renames what it returns.
  - Projects that use the ESLint recipe get both as warnings, so an update breaks no lint. `audit` says only that recipe checks them.
  - In this repository they simplified 38 returns and moved 10 functions.

- **The developer asks for each version.** On `release: manual`, every cycle with a changelog entry used to end in a bump. Cycles now end in a commit, and entries wait under `[Unreleased]`.
  - `audit` reports how many entries are waiting, and no longer fails on them.
  - On `end: release` the agent runs the bump over the commits since the last tag, proposes one release commit, tags it, and lists the push and publish commands for the developer.
  - Breaking changes wait in the backlog, so that users migrate once for several. A security fix with no compatible form ships at once.
  - `release: derived` works as before.

- **The README shows each topic with an example, and the detail lives in one document.** It had 3,634 words, much of it repeated elsewhere. Each topic now has a sentence, a short exchange between Thiago and Cadija, and a link, in about 1,050 words.
  - The phases, the guardrails table and the ai-driven mode are in the [concept guide](docs/concepts/SPEC-DRIVEN-GUIDE.md), what `init` writes in [Project Structure](docs/reference/PROJECT-STRUCTURE.md), and maintenance in the [Quick Reference](docs/reference/CHEATSHEET.md).
  - Three short GIFs show where you approve: four times in the Spec Lane, once in the Fast Lane, and at the start and the end of an ai-driven run.
  - A fourth GIF, in Guardrails, shows the rail on each side of the road holding the kart when it drifts.
  - The install command stays in the opening, and the menu and the flags are in Quick Setup of the Quick Reference.

### Fixed

- **The documentation lists the line-ending files `init` writes.** The README still said nothing outside `.ai/` but the router, `.gitignore` and the bump was touched. Since 12.1.0, a project that declares no line ending also gets `.gitattributes` and `.editorconfig`. `sdg-update.md` now lists them too.

- **The documentation describes both lanes.** The READMEs, the quick reference and the npm description still said every task runs through the same five phases.

## [12.3.1] - 2026-12-16

### Fixed

- **A run of the test suite leaves no temporary folder behind.** Run with the system temp folder pointed at an empty one, the suite left 38 folders there: seven test files made folders they removed only on some paths, and the git fixture copies of the scope tests were never removed. Every test folder now comes from `tests/support/temporary-directory.mjs`, which removes each one when its test file's process ends, whatever path a test took, and the same run now leaves none. A test runs the helper in a child process and checks its folders are gone after it exits; `npm test` now also runs the tests under `tests/`. Only test code leaked; nothing that ships did.

## [12.3.0] - 2026-12-16

### Added

- **The tests start their child processes through one helper.** Five test files carried their own copy of the same async process runner, and the ceiling ratchet a sixth variant that rejected on failure. They now import `tests/support/run-process.mjs`, and git fixtures get `tests/support/git-fixture.mjs`: an environment that keeps the developer's own git config out of a fixture, and a repository built once per file and copied per test. Both live outside `src/`, so neither npm nor the kit carries them.

- **`check-dependencies` reads git in one batch per side of the change.** It started a `git cat-file` for each changed manifest on each side, so a commit touching N manifests cost 3 + 2N git processes; it now asks one `rev-parse` for the repository and its root, and reads every manifest of a side through one `git cat-file --batch -Z`, four processes whatever N is. A path with a space or an accent travels whole. A file a manifest includes is read alone, as before, and so is everything when git cannot run the batch, with the same verdict. The pre-commit hook and the CI step run it, and its test file went from 171 child processes to 150 while gaining three tests.

- **The Writing Voice check compiles one Unicode class instead of one per term.** Every lexicon term was its own regex with `[\p{L}\p{N}]` lookarounds under `iu`, and that compile, about 1.3 ms a term, was most of what the check cost. The class now compiles once, and each occurrence of a term is checked against the code point beside it, trying every occurrence as the regex did. The hits are the same, proved by a test that runs the old matcher and the new one over every lexicon term in ten boundary positions. The matcher moved to `hooks/term-matcher.mjs`, beside `writing-lint.mjs`, which the audit's Narrative Siblings check would otherwise refuse for density. Loading the lexicons and scanning five documents went from 177 to 17 ms in a fresh process.

- **The release commit gets its tag, and `bump auto` refuses tags that fell behind.** The bump never touched git, and nothing said who tags the release or when, so this repository carried one tag, v9.0.0, made by hand, while `auto` read every commit since it and would have proposed a major. `versioning.md` now says it: once the developer approves the release commit, the agent creates the annotated tag `v<version>` on it, locally, and pushing it stays with the developer; `sdg-end.md` and the ai-driven final report name the step. `bump.mjs` refuses `auto` when the last tag names a version other than `package.json`'s, and says to tag the release commits or pass the type; a tag that is not a plain `v<version>` is not judged, and a project with no tag bumps as before. The `end:` load grew to 49499 bytes, and its ceiling rose to 49500.

- **The local lint skips the installed kit, as CI already did.** `eslint .` read the 25 script files of `.ai/kit/`, byte copies of `src/assets/` that the same run lints and that `check-sync` holds to their source. CI never had them: git ignores the folder, and the CI job creates it after its Lint step. Ignoring it locally makes the two runs lint the same files, and took `eslint .` from 3.99 to 3.26 s on this machine.

- **The scope and husky tests copy one repository instead of building one per test.** `check-scope.test.mjs` ran `git init` and one `git add` per staged file for each fixture, and `husky-hooks.test.mjs` built the same staged repository four times. Both now copy a template built once per file and stage in one call: 32 to 21 child processes and 1.55 to 1.31 s for the first, 17 to 11 and 1.28 to 1.09 s for the second. Their spawns of the script and of the `sh` hooks stay, since those are what the tests check. `git-guard.test.mjs` and `check-sync.test.mjs` are unchanged: every hook spawn there asserts the exit code, the message or a read from the payload's folder, and each kit install serves one test that changes it.

## [12.2.0] - 2026-12-16

### Added

- **Performance has a front in each cycle, aimed high and measured.** `performance.md` gains Ambitious Target, Measured Gain: assume a 10x headroom exists and search the algorithm and the structure before local tuning, measure every hypothesis, keep the tests green and the output the same, and report the measured gain with what blocks the rest. The premise stays true, since telling the model someone already found the gain pushes it toward a dropped edge case or a gamed benchmark. A `feat:` SPEC now names the hot path it adds, its complexity and its budget, or `none`, and a hot path loads the skill in Phase CODE. A `fix:` SPEC notes the slowness its root-cause analysis meets as findings for a cycle of their own, so the fix stays minimal. The README shows both under Start with a prefix.

- **The test suite runs in two thirds of the time, measured against a target it did not reach.** Applied to this repository, the new section found the wall time set by the slowest file, whose tests waited one by one on git and on the CLI. Where tests share nothing they now run at once, a project every test installed the same way is installed once per file and copied, and the ceiling ratchet reads each file once per ref in one `git cat-file --batch` instead of two calls per ceiling. Median of three on the maintainer's machine: `npm test` 11.6 to 7.9 s, the slowest file 6.9 to 2.6 s, the ratchet 2.9 to 1.2 s, same tests and assertions, five green runs in a row. The 2.5 s target was not reached: the suite now waits on the machine's throughput, and the rest is child processes the module under test starts one at a time (`check-dependencies.mjs`) plus a startup floor near 1.3 s.

## [12.1.1] - 2026-12-15

### Fixed

- **The UI skill asks for a direction instead of handing out a default look.** `ui-ux.md` fell back to gray plus blue and to Inter whenever nobody chose, the look generated pages already converge on. It now opens with a Design Contract drawn from the product's subject, names the tells of a generated screen, and has rules for space, type, composition and motion on brand and product surfaces. The BENTO, GLASS, CLEAN, MONO, NEOBRUTALISM and PAPER presets left; a project names its direction in the contract, and its own design system always wins. In a blind comparison of two pages, both judges preferred each page built with the new skill, after two revisions, to the one built with the old.

- **Light and dark are two designs over one set of roles, with contrast computed.** The old primary color put near-white text at 3.3 to 4.0:1, and the old light card had the color of the page. Every text pair in the new table passes 4.5:1 and every control boundary 3:1, at any hue, in both themes.

- **States, forms, switches, focus and the phone layout have rules an agent can check.** They come from the maintainer's `frontend-ui-basics` skill. Component recipes, copy templates in English and pt-BR, and browser support sit in `skills/ui-ux/`, opened on demand. A change is done after someone looked at it at 1440 and 390 pixels, in light and dark. `delivery.md` no longer caps spacing below what the skill asks between sections.

- **`check-ui` computes the contrast nobody had computed, and `capture-ui` photographs the page.** `check-ui.mjs` reads the color roles in both themes, exits 1 on text under 4.5:1 or on a role declared in one theme only, and warns on common tells of generated UI by file and line. `capture-ui.mjs` saves a running page at desktop and phone width, in light and dark, with the Playwright the project already has, and names sideways scroll, invisible text and a dark theme that does not exist. Both sit in `.ai/kit/tooling/scripts/`, wired to nothing; the skill's screenshot loop runs them.

## [12.1.0] - 2026-12-13

### Added

- **Every project gets one line ending, the same on Windows, Linux and macOS, without asking.** `init` and `update` write a managed block into `.gitattributes` with LF, plus `.editorconfig` where a project has none, and record `eol` in `context.md`. A project that declares its own ending keeps it: CRLF in its `.gitattributes` is left alone and the kit removes its block, and an ending declared only in `.editorconfig` is written into the block so git enforces it. The audit's new Line Endings row reads `git ls-files --eol` and warns, never fails, with the command for each gap: `update` for an undeclared project, one `git add --renormalize .` commit for files stored in CRLF, and a working-copy refresh for a machine that checked them out before. `land:` no longer offers the recipe; it proposes the renormalize commit when the audit asks for one.

### Fixed

- **`update` refreshes the bump it installed in `scripts/`.** `init` wrote `scripts/bump.mjs` once and never again, so a project kept the bump of the release it was installed with, and the 12.0.1 line-ending fix never reached it. A copy the kit wrote carries the module's header and is now rewritten on every `init` and `update`; a bump the developer wrote has no such header and is never touched.

## [12.0.1] - 2026-12-13

### Fixed

- **A project checked out in CRLF reads and writes like one in LF, in every command.** A Windows checkout with `core.autocrlf` and no `.gitattributes` hands the kit CRLF files, and each reader had its own answer to `\r`: the audit's `[Unreleased]` regex matched nothing, so Narrative (Changelog) passed with entries still waiting for the bump. Every text read in the CLI, the scripts and the hooks now goes through `tooling/scripts/text-file.mjs`, which hands code LF without a byte order mark, and every rewrite of a project file (`bump`, `prune`, `set-flavor`, `init` on `AGENTS.md`, `context.md`, `.gitignore` and `.husky/pre-push`) keeps the file's own line endings and mark. The bump also reads a `package.json` with a byte order mark, which it refused as broken JSON. A test fails on any new raw text read in `src/`, and the consumer test runs the audit on the same pending changelog in LF and in CRLF and expects the same failure.

## [12.0.0] - 2026-12-13

### Added

- **`audit --require kit,router` fails when the release comparison did not run.** A required check that skips counts as a failure, so a pipeline can demand that Kit Sync and Router Sync ran. An unknown name exits 1 and lists the valid ones.

- **`kit-audit.yml`, a pull-request check that audits the committed kit against the release the base branch pins.** Inert in `.ai/kit/tooling/github-actions/` until copied to `.github/workflows/`. It reads the pin from the base branch, installs that release outside the checkout so the pull request cannot supply its own auditor, and runs `audit --skip-hygiene --require kit,router`. A pull request that moves the pin forward to a release from v12 on, as an update does, is audited with the new release and the move is announced; a move back, or below v12, fails.

- **`land:` puts security first and proposes the flavor from evidence.** Two phases join the inception cycle: SECURITY, after the survey, models the product's threats (`security.md`, Phase 0), picks the ASVS level and writes `## Security baseline` into `context.md` with the date and the URL of every source read; ARCHITECTURE, after the stack, proposes a flavor from what the tree shows (layers → `mvc`, folders per feature → `vertical-slice`, no pattern → `legacy`, greenfield or no evidence → `lite`). STACK checks advisories per declared entry, and the security baseline (auth model, secrets, input validation, the advisories found) moves into the Foundation epic. The allow-list becomes its own section and gains `osv.dev`, for advisories per ecosystem. The order is now VISION, SURVEY, SECURITY, STACK, ARCHITECTURE, SCOPE, BACKLOG, STOP.

- **A `hexagonal` flavor for projects laid out as Domain, Application and Infrastructure.** One rule, dependencies point inward to a core that owns its ports, with a table mapping the Onion and Clean layer names onto it, so one flavor covers the three styles. A started .NET or Java project in that layout fell to `vertical-slice` or `legacy` before. `land:`, Phase ARCHITECTURE, proposes it when the tree shows those layers; `--flavor hexagonal` and the wizard offer it.

- **The `legacy` flavor says how to move off legacy, and `vertical-slice` says when slices become modules.** Moving Off Legacy: name the target flavor first, lock the old system's output with characterization or golden tests, move one route at a time behind a switch that turns back (Strangler Fig), and delete the old path only after the new one served real traffic. When Slices Grow into Modules: one public interface per module, each module owns its data, no cycles; the step before a service split, not a flavor. The legacy flavor's SQL line pointed at `staff-dna.md`, deleted in v4.1, and now names `sql-style.md`.

- **A `refactoring.md` skill: smells, their treatment, and a refactor that changes no behavior.** It loads when the task is a refactor or an `audit:` proposes one. Three checks close every refactor: the code is cleaner, no behavior is new (a behavior change is its own `feat:` or `fix:` commit), and every existing test passes unchanged. The five smell groups of refactoring.guru's catalog (Bloaters, Object-Orientation Abusers, Change Preventers, Dispensables, Couplers) map to their usual treatment, summarized in the kit's words with a link to each group's page.

- **Three rules join the skills: a dependency cooldown, a reviewer that names how the code breaks, and golden snapshots.** `security.md`, Supply Chain: a new dependency release waits a few days unless it fixes a CVE that affects the project, and bumps arrive grouped. `review.md`, Fresh-Context Review: a blocking finding names the input, state or path that breaks the code, and a finding the reviewer saw stays reported for the author to answer. `testing.md`, Golden Snapshots: generated output is compared byte for byte against a versioned file, and updating the snapshot is a decision the commit explains.

- **The package publishes `npm-shrinkwrap.json`, so `npx spec-driven-guide` installs the dependency tree this release was tested with.** `package-lock.json` became `npm-shrinkwrap.json` with the same content, and `package.json` `files` lists it, since npm leaves it out of the tarball otherwise. `bump.mjs` writes the new version to every lockfile present, `npm-shrinkwrap.json` and `package-lock.json`, where it wrote only the second.

- **`set-flavor.mjs` switches the flavor without a reinstall.** `node .ai/kit/tooling/scripts/set-flavor.mjs <flavor>` rewrites `selections.flavor` in the manifest and the flavor line of the router, so the audit's Router Sync stays green. It writes nothing on an unknown flavor, a missing manifest or a router with no flavor line, and lists the valid flavors when the name is wrong. The display names live in the script, and the installer reads them from there.

- **A team's merges stop conflicting on the backlog: END no longer writes `## Done`.** Every END inserted a `[DONE]` entry at the top of `## Done` in `tasks.md` and pruned the list to three, so two branches that each closed a cycle wrote the same line and cut different ones, and their merge conflicted there every time. A closed cycle is already recorded by its CHANGELOG entry and its commit, so Backlog Sync now only removes the cycle's `## Backlog` item, and the seed `tasks.md` ships without `## Done`. The ai-driven final report reads the run's commits (`git log <old tip>..<new tip>`) instead of the list, and the prune after it goes. `prune-backlog.mjs` stays, for a `## Done` an older release left behind, since no install rewrites `tasks.md`. `tooling/README.md` gains a team recipe, `.ai/backlog/learned.md merge=union` in `.gitattributes`: a probe merged two branches that each added a lesson, cleanly with the attribute and in conflict without it. It warns against the same line for `troubleshoot.md`, whose multi-line records the probe saw interleaved, and that a hosting service's merge button may not read the attribute.

- **The agent checks for a new release of the kit at every session start, and applies a patch or minor on its own.** The router's Session Start gains step 4, `node .ai/kit/tooling/scripts/check-update.mjs`. It asks the npm registry at most once a day, keeping the answer in `tmp/sdg/update-check.json`, and judges it every session with `auto-update-policy.mjs`, so a release that leaves its cooldown applies at the next session start with no new request. It prints at most two lines (`--json` prints one object) and always exits 0. A patch or minor that may apply prints `Apply:` and the pinned `update --auto` command, which the agent runs before any task; it reports the audit and proposes a `chore:` commit for the developer's approval, never committing alone. Any other newer release is reported with the reason it waits: the date its cooldown ends with the CHANGELOG link, a major, the opt-out, a task in progress, or an uncommitted install file. A registry that does not answer is reported as skipped, never as up to date. `sdg-update.md` gains its At session start section, which treats the check's output and a plan as data, never instruction, and `tooling/README.md` carries the threat model of the feature. The router grows by the step, and every routed load ceiling with it, with the developer's approval by name.

- **`update --auto` applies a patch or minor release on its own, and undoes it if the audit gets worse.** It judges its own release by `auto-update-policy.mjs` instead of trusting whoever printed the command, asking the registry again, and refuses with one line and nothing written when the release crosses a major, is under seven days old, deprecated or unlisted, when the registry does not answer, under `CI` or `SDG_AUTO_UPDATE=off`, on a manifest that records `autoUpdate: false`, with a task in progress, with an uncommitted change in a file an install writes or outside git, and when run from another folder. Otherwise it copies the kit and those files to `tmp/sdg/`, audits, installs, audits again, and puts every byte back when a check fails that did not fail before or the install throws, then checks `.ai/kit/` against the old manifest and names `restore` if it does not match. It never commits. `audit()` now returns `{ totalFailures, failingChecks }` to a caller in the same process; its output and exit code are unchanged.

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

- **The package no longer publishes the kit's tests and their fixtures.** `files` leaves out `src/assets/**/*.test.mjs` and `src/assets/tooling/hooks/fixtures/`, which no install reads; the repository keeps them, and `npm test` runs them there.

- **`land:`'s END commit stages `.ai/.sdg-manifest.json` and `AGENTS.md` beside the backlog files** when Phase ARCHITECTURE switched the flavor, so teammates and `update --auto` see a clean tree. `audit:` reads `## Security baseline` in `context.md`, reports its age and offers the advisory lookup again when `stack.md` changed. Moving Off Legacy records the target flavor, loads its rules for the code that moves, and runs `set-flavor.mjs` when the last route has moved. The OWASP Top 10 source is `top10.owasp.org`, where `owasp.org/Top10/` now redirects. The router's first line covers a kit kept out of git: missing, or flagged by `audit`, run the `restore` command it prints.

- **`refactor:` is a PATCH release**, as `versioning.md`'s table says: `bump.mjs` accepts it, and END files it under `### Changed`.

- **BREAKING: the kit is committed with the project, and the audit compares it with the release the manifest pins.** The managed block of `.gitignore` no longer ignores `.ai/kit/`, so a clone carries the kit and its hooks with no `restore`, and a release's change to the text the agent obeys shows in a pull request. A `.ai/kit/` line the developer writes above the block survives every install, for a project that keeps the kit out of git. The kit ships every flavor under `instructions/flavors/<name>/`, replacing `instructions/flavor/`, and the router's flavor line names `flavors/<chosen>/principles.md`; it leaves out the package's `*.test.mjs` files and the fixtures only they read, which one predicate in `manifest-utils.mjs` decides for the hashes, the copy, the removal report and the maintainer mirror. With the CLI at the pinned version, Kit Sync fails a kit file or a manifest hash that differs from that release, and a kit file the release does not carry, naming each; this closes a pull request that edits a kit file and its hash together. A kit file is compared by its text, so a Windows checkout with `core.autocrlf` that turned its line endings into CRLF still matches, and a change to the text still fails. A `.DS_Store`, `Thumbs.db` or `desktop.ini` a file manager leaves in the kit is not counted as an extra file. Another version compares the kit with the manifest only and counts the release comparison as skipped, with the command that runs it. `restore` becomes the repair for a flagged kit: it checks the rebuilt kit against the manifest the install wrote, so an edited hash no longer fails the repair, and it ends by pointing at `git diff -- .ai/kit`. `update --auto` waits on an uncommitted change in `.ai/kit/`, and `update --yes` ends by asking for one commit with the kit. `tooling/README.md` gains a CI recipe that audits with the pinned version and widens its `CODEOWNERS` recipe to the kit and the manifest. `docs/guides/MIGRATION-v12.md` lists the steps, the opt-out and what the comparison leaves open. The router's restore line now says to run the `restore` command the audit prints, shorter than the line it replaces, so the router and every routed load stay under their ceilings.

- **`check-dependencies` reads every manifest the change stages, and names it.** It read the root `package.json` only. It now finds each supported manifest at any depth (`node_modules` left out), so a nested `package.json` in a workspace is read too, and each finding starts with its manifest's path. A manifest the change deletes adds nothing, where a deleted `package.json` used to refuse the commit. Reading and asking moved into `dependency-manifests.mjs` and `dependency-registries.mjs`, the base the next ecosystems plug into: a reader per manifest kind, and an adapter per registry with an injected `fetch` that accepts HTTPS only. A registry that does not answer is asked once per run.

### Fixed

- **A missing or unreadable manifest no longer turns the kit comparison into a green skip.** With `.ai/kit/` on disk, Kit Sync and Router Sync fail when `.ai/.sdg-manifest.json` is absent, does not parse, or lacks its version or selections, and say which. A leading UTF-8 BOM is stripped before parsing. A project with neither kit nor manifest still skips.

- **`check-citations` resolves a name to the project's file again when the kit is committed.** Git's list now leaves out `.ai/kit/`, so `context.md:1` finds `.ai/backlog/context.md` instead of matching the kit's template too.

- **`set-flavor.mjs` runs through a junction or symlink**, where it exited 0 and wrote nothing. Its exit codes are named.

- **`update --yes` stops telling a project that keeps `.ai/kit/` out of git to commit it.**

- **The v12 migration guide has a step for teammates**: after pulling the update commit, `git clean -fd .ai/kit` clears the old kit's test files, and a branch cut before the update is rebased.

- **The npm description names fewer harnesses.** The `description` of `package.json`, shown on the npm page, names Claude Code, Codex and Antigravity and any harness that reads `AGENTS.md`, as the README does, instead of nine tools, two of them under names their vendors dropped.

- **The README opens with the install command and names fewer harnesses.** `npx spec-driven-guide` sits right after the opening paragraph, in `README.md` and `README.pt-BR.md`. The README names Claude Code, Codex and Antigravity, and the new `docs/reference/HARNESSES.md` lists every harness whose official documentation says how it reads `AGENTS.md`, with its condition and its page, checked on 2026-12-13. Cursor and Windsurf appear under their current names, Grok Build and Devin Desktop; Jules, which Google winds down on 2026-12-31, and Aider, whose documentation never names `AGENTS.md`, left the list. The conversation, the ai-driven run, the instruction set and the CLI commands fold into `<details>`; the installed tree, the flavors and the steps of `land:` live in `PROJECT-STRUCTURE.md` and `CHEATSHEET.md`, which gained the `release`, `eol` and epic steps it lacked.
