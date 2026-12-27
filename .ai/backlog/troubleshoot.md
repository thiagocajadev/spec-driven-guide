# Troubleshooting & RCA Logs: spec-driven-guide

> Persistent repository for failure records, Root Cause Analysis (RCA), and technical debt.

## Failure Records (RCA)

- **2026-12-27 The guide refused a push the developer had authorized**:
  - **Issue**: In another project the developer told the agent to push. `git-guard` refused, and the agent answered that it could not push "not even with authorization" and handed the command back.
  - **Root Cause**: The guard had rules with no way to open them, and six texts of the guide said that the push was the developer's to run. It also lived in the settings of one app, so the same project had no such lock in Codex.
  - **Fix**: What waits is in `.ai/backlog/guardrails.md`, for any agent, and the developer's ok opens the action, once or for good. The hooks of Claude Code left, and one optional hook reads that file.
  - **Gotcha**: Codex on Windows runs a hook through `cmd`, which leaves `$(…)` as text, and PowerShell turns the exit code 2 into 1: that hook failed in silence. It starts by a git alias and answers in JSON.
  - **Pinned by**: `src/assets/tooling/guardrails/guardrails.test.mjs`, "always lets an action through once the developer's ok is on record"; `src/engine/lib/domain/no-harness-coupling.test.mjs`; `src/engine/bin/lifecycle/guardrail-switch.test.mjs`; `src/engine/lib/domain/canon-copies.test.mjs`.
  - **Files**: `src/assets/instructions/templates/backlog/guardrails.md`, `src/assets/tooling/guardrails/guardrails.mjs`, `src/engine/lib/domain/hook-unwiring.mjs`

- **2026-12-26 Seventeen checks refused right work**:
  - **Issue**: The git guard, the dependency check, the commit hooks, two lint rules and the audit each refused a form that breaks nothing, such as `git restore --staged .` or a merge that is no fast-forward.
  - **Root Cause**: Each check was tested on what it must refuse, and seldom on the right work beside it. Most read a text by its first look: a word with no end (`// Act` in `// Active`), lines in place of statements, `\n\n` in a CRLF file, a `}` as the name of a folder.
  - **Fix**: Each one reads the form it refused, and its test holds two lists: what passes now and the neighbour that stays refused.
  - **Gotcha**: To loosen a guard opens a way around it. `-X GET` makes a `gh api` call a read, but not inside the text of a field, after a `#` or right after an option that takes a value. The first version read the options with regular expressions, and the review got round it in five ways. `git-guard-read-only.mjs` reads word by word, and a word it cannot read for certain keeps the refusal. Compare the new guard with the old one on random commands and read every answer that changed.
  - **Pinned by**: no test of its own: v15 took `git-guard` out, and `guardrails.test.mjs` covers the hook that replaced it.
  - **Files**: `src/assets/tooling/hooks/git-guard-read-only.mjs`, `src/assets/tooling/hooks/git-guard-deletes.mjs`, `src/assets/tooling/husky/commit-msg`, `src/assets/tooling/eslint-rules/semantic-spacing.mjs`, `src/engine/bin/audit/audit-bundle-backlog.mjs`

- **2026-12-24 A page delivered by `land:` opened and never calculated**:
  - **Issue**: One of four measured tools for one person took the measures and showed no result. Its nine tests passed.
  - **Root Cause**: `sdg-land.md` steers away from `type="module"`, which a browser refuses in a file opened from the disk, and did not say that plain scripts share their names. The `readFields` of the screen replaced the one of the calculation, and the tests load the calculation alone.
  - **Fix**: The rule says to wrap each file in a function of its own and to share one object. On a copy of the broken page, that alone brought the right totals.
  - **Gotcha**: A block in braces is not enough, since a function declared inside it still becomes global in a plain script.
  - **Pinned by**: `src/engine/lib/domain/canon-agreement.test.mjs`, "delivers a tool for one person whole, in the first task of land:".
  - **Files**: `src/assets/instructions/commands/sdg-land.md`

- **2026-12-19 The suite wrote to the repository being pushed**:
  - **Issue**: A `git push` from a linked worktree ran the suite in the pre-push hook, 38 tests failed, and the repository was left with `core.bare = true` and a test identity in `.git/config`. In a throwaway clone it also got six test commits and a moved tag.
  - **Root Cause**: From a linked worktree git hands `GIT_DIR` to the hook. The tests that build a repository with the inherited environment then act on that one instead of their temporary folder.
  - **Fix**: The `test`, `test:watch` and `ssot` scripts load `clear-git-environment.mjs`, which deletes the variables that tie git to one repository before any test starts.
  - **Gotcha**: From the root folder git exports none of them, so the same push passed there. `node --test <file>` by hand does not load the module, which matters only where `GIT_DIR` is set. To reproduce, use a throwaway clone with its own bare remote.
  - **Pinned by**: `tests/support/clear-git-environment.test.mjs`, "leaves the repository GIT_DIR names as it was".
  - **Files**: `tests/support/clear-git-environment.mjs`, `package.json`

- **2026-12-19 `init` stayed silent on a file that hid `AGENTS.md`**:
  - **Issue**: A project with `.claude/CLAUDE.md` or `CLAUDE.local.md` never loaded the router in Claude Code, and `init` said nothing. A `CLAUDE.md` that links to `AGENTS.md` got a warning it did not need.
  - **Root Cause**: `reconcileClaudeFile` read one path, the `CLAUDE.md` in the root, and looked only for the import line.
  - **Fix**: The three files are read, one import among them is enough, and the same file under another name counts as `AGENTS.md`.
  - **Gotcha**: An import resolves from the file that holds it, so `.claude/CLAUDE.md` needs `@../AGENTS.md`. A symlink needs a privilege on Windows, so the test uses a hard link, which `stat` sees as the same file too.
  - **Pinned by**: `src/engine/lib/domain/instruction-assembler.test.mjs`, "names the file that hides AGENTS.md, and the line it needs, wherever it sits" and "stays silent when CLAUDE.md is AGENTS.md under another name".
  - **Files**: `src/engine/lib/domain/instruction-assembler.mjs`, `src/engine/lib/core/ui-utils.mjs`

- **2026-12-19 `check-dependencies` missed a parent pom's repositories and a moved git address**:
  - **Issue**: A module under a parent `pom.xml` with `<repositories>` had its names asked of Maven Central, and a Cargo or Poetry dependency moved from one git address to another passed with no line in the report.
  - **Root Cause**: Only the manifest's own `<repositories>` were read, and a dependency that is not looked up kept an empty `spec`, which is what `listAddedEntries` compares when there is no target.
  - **Fix**: `<relativePath>` is followed up inside the repository, and the source address stays in `spec`, which no report prints.
  - **Gotcha**: Maven ignores a pom found at `<relativePath>` whose coordinates are not the parent's, and fetches the real one. Spring Boot projects rely on it, so the check compares them too.
  - **Pinned by**: `src/assets/tooling/scripts/dependency-manifests.test.mjs`, the suites "a pom.xml under a parent in the repository" and "a dependency moved to another source".
  - **Files**: `src/assets/tooling/scripts/dependency-manifests.mjs`

- **2026-12-19 `check-dependencies` sent private Python names to PyPI**:
  - **Issue**: Names were asked of PyPI when the index came second on an option line, when it was set in `pip.conf`, `uv.toml` or a variable, and when `[tool.uv.sources]` took the package from a path, git or the workspace.
  - **Root Cause**: The reader knew only the manifest and the first option of each line, while pip and uv merge the environment, their own files and the projects above.
  - **Fix**: Each option is read on its own; the uv sources and indexes of the file and of each `pyproject.toml` above it count; then the variables and files of pip and uv. A setting that names only PyPI does not count, and one that does not parse does.
  - **Gotcha**: `pip.conf` follows Python's configparser: an indented line under a section header is a setting, under a setting it is the rest of its value, and Windows writes CRLF.
  - **Pinned by**: `src/assets/tooling/scripts/dependency-manifests.test.mjs`, the suites "a Python source named out of the first option", "a Python name with a source of its own" and "a Python index set outside the manifest".
  - **Files**: `src/assets/tooling/scripts/dependency-manifests.mjs`

- **2026-12-19 `check-dependencies` sent private npm names to the public registry**:
  - **Issue**: A workspace sibling written as a version range, and the names of a subfolder with its own `.npmrc`, were asked of the public registry and then refused as unknown. `JSONStream` was refused unasked.
  - **Root Cause**: Only the `workspace:` protocol counted as local, which npm itself does not use; `npm view` started with no `cwd`; and the naming rule was the one for new packages.
  - **Gotcha**: Every test injected the registry, so none saw which folder npm started in. The documentation check of E4 did, by matching each sentence to the code.
  - **Fix**: RESOLVED. The packages the repository declares are listed by git and left alone, with nothing asked when the list fails, and npm starts in the nearest folder with a `.npmrc`.
  - **Pinned by**: `src/assets/tooling/scripts/check-dependencies.test.mjs`, "names a sibling written as a version range, and reads the siblings in one batch" and "asks each manifest's names where its own .npmrc applies"; `src/assets/tooling/scripts/dependency-registries.test.mjs`, "asks about an old name written with capitals".
  - **Files**: `src/assets/tooling/scripts/check-dependencies.mjs`, `src/assets/tooling/scripts/dependency-registries.mjs`, `src/assets/tooling/scripts/dependency-manifests.mjs`

- **2026-12-19 `update --auto` left line-ending files out of its rollback**:
  - **Issue**: After a rollback, `.gitattributes`, `.editorconfig` and the `eol` line of `context.md` kept what the failed update wrote, and an uncommitted edit in them did not hold an update back.
  - **Root Cause**: 12.1.0 gave `init` and `update` three more files to write, and `INSTALL_WRITTEN_PATHS`, the list behind both the clean-tree check and the snapshot, was not extended.
  - **Gotcha**: The rollback tests compared the whole tree, but their fake install wrote only the kit and the manifest, so they could not see it. A documentation check did.
  - **Fix**: RESOLVED. The list names the three files.
  - **Pinned by**: `src/engine/bin/lifecycle/update-bundle.test.mjs`, "puts the line-ending files back when a check starts failing"; `src/assets/tooling/scripts/auto-update-policy.test.mjs`, "asks git about the line-ending files an install writes".
  - **Files**: `src/assets/tooling/scripts/auto-update-policy.mjs`, `src/engine/bin/lifecycle/update-bundle.mjs`

- **2026-12-16 The test suite left 38 temporary folders behind on every run**:
  - **Issue**: With `TEMP` and `TMP` pointed at an empty folder, one run of the suite left 38 folders there, from seven test files and from the git fixture copies of `check-scope.test.mjs`.
  - **Root Cause**: Each file made its folders with `mkdtempSync` and removed them only on some paths, four of the seven never; a fixture copy handed to a test had no owner that removed it.
  - **Gotcha**: A leak in test code fails nothing, so no check ever saw it; it showed only when the temp folder was emptied first and counted after.
  - **Fix**: RESOLVED. `tests/support/temporary-directory.mjs` makes every test folder and removes them all when the test file's process exits; the seven files and `git-fixture.mjs` use it, and the same run leaves 0.
  - **Pinned by**: `tests/support/temporary-directory.test.mjs`, "removes every folder it made when the process exits".
  - **Files**: `tests/support/temporary-directory.mjs`, `tests/support/git-fixture.mjs`

- **2026-12-15 The UI skill prescribed a palette that failed its own contrast rule**:
  - **Issue**: Pages built with `ui-ux.md` came out generic, and flat in the light theme. Its primary color put near-white text at 3.3 to 4.0:1 while the same file required 4.5:1, its light card had the color of the page, and `delivery.md` capped spacing below what the skill asked between sections.
  - **Root Cause**: The values were written by lightness step and never computed, the fallback (gray plus blue, Inter) applied whenever nobody chose, and two files owned the spacing.
  - **Gotcha**: OKLCH lightness is not luminance: the same step passes or fails by hue. A rule that prescribes a value needs a check that computes it.
  - **Fix**: RESOLVED. The skill asks for a direction, its color table was swept over every hue pair, `check-ui.mjs` computes contrast in both themes, and `ui-ux.md` alone owns spacing.
  - **Pinned by**: `src/assets/tooling/scripts/check-ui.test.mjs`, "refuses the palette the skill used to prescribe" and "passes the palette the skill prescribes, at every hue, in both themes"; `src/engine/lib/domain/skill-content.test.mjs`, "prescribes no fallback palette, preset or font pairing" and "leaves the spacing values to ui-ux.md".
  - **Files**: `src/assets/skills/ui-ux.md`, `src/assets/instructions/competencies/delivery.md`, `src/assets/tooling/scripts/check-ui.mjs`

- **2026-12-13 A CRLF consumer passed a pending [Unreleased]**:
  - **Issue**: A consumer project with no `.gitattributes`, checked out on Windows with `core.autocrlf`, passed Narrative (Changelog) with entries still waiting for the bump; the same file in LF failed it. The first fix (`13c43f4`) normalized that one regex and left `main` red in CI, since the pending narrative it now saw had no bump.
  - **Root Cause**: Forty-two text reads under `src/` each handled `\r` on their own or not at all, and the rewrites wrote LF lines into CRLF files. The repository's own `context.md` said code never needs to normalize CRLF, which holds for this checkout and not for the projects the kit runs in.
  - **Gotcha**: A line-ending bug fixed at one reader is fixed at one reader. The rule belongs at the door every read passes, with a test that fails on a read that skips it.
  - **Fix**: RESOLVED. `src/assets/tooling/scripts/text-file.mjs` owns the rule: `read` hands LF without a byte order mark, `readFormat` and `write` keep a rewritten file in its own format. Every reader and rewriter goes through it; `bump.mjs`, copied alone into `scripts/`, carries a copy held to the module by a test, and the manifest hash keeps its CRLF-only read.
  - **Pinned by**: `src/engine/bin/audit/consumer-repo.test.mjs`, "reports a pending [Unreleased] the same way whether the changelog is LF or CRLF"; `src/assets/tooling/scripts/text-file.test.mjs`, "go through TextFile, except the hashes and the bump's copy"; `src/assets/tooling/scripts/bump.test.mjs`, "keeps a CRLF project in CRLF, byte order mark included, with no bare LF".
  - **Files**: `src/assets/tooling/scripts/text-file.mjs`, `src/assets/tooling/scripts/bump.mjs`, `src/engine/bin/audit/audit-bundle.mjs`

- **2026-12-11 Every ai-driven commit met a red gate**:
  - **Issue**: The first ai-driven run in this repository finished its fix, wrote the CHANGELOG entry and then could not commit: the self-audit failed with "Pending narrative in [Unreleased]. Run npm run bump."
  - **Root Cause**: Two rules shipped together without meeting. `ai-driven.md` holds the version bump for the developer until the final report, and `checkChangelogHealth` in `audit-bundle.mjs` failed on any narrative left in `[Unreleased]`. In a `release: manual` project the two cannot both hold before a commit.
  - **Gotcha**: A new mode that moves a step (here the bump) must be run against every check that assumed the step's old place. The ai-driven tests pinned its own rules, not the audit's view of them.
  - **Fix**: RESOLVED. The pending narrative is reported as pending, not failed: first on `ai-driven/` branches, and since 2026-12-18 on every branch, because a release became the developer's request instead of the end of each cycle.
  - **Pinned by**: `src/engine/bin/audit/audit-bundle.test.mjs`, "reports entries that wait for a release as pending, never as a failure".
  - **Files**: `src/engine/bin/audit/audit-bundle.mjs`, `src/assets/instructions/templates/ai-driven.md`

- **2026-12-11 `npm run gate` red on dev-only advisories**:
  - **Issue**: The gate failed at its first step, `npm audit --audit-level=moderate`, while lint, the tests and the self-audit passed. It reported `cross-spawn` 7.0.6 (critical, three Windows command and argument injection advisories) and `minimatch` 11.0.9 (low, cache-key bypass).
  - **Root Cause**: The advisories were published after the lockfile was written. Both packages come only through `eslint`, a devDependency, so nothing in the code changed; the lockfile pinned releases that had since been found vulnerable.
  - **Gotcha**: A gate that runs `npm audit` can turn red with no commit at all. Read `npm ls <package>` before reaching for `overrides`: here eslint's ranges (`^7.0.6`, `^11.0.5`) already admitted the patched releases, and `npm audit fix` was enough.
  - **Fix**: RESOLVED. Lockfile moved to `cross-spawn` 7.1.2 and `minimatch` 11.0.12; `package.json` unchanged.
  - **Pinned by**: the `gate` script in `package.json`, whose first step is `npm audit --audit-level=moderate`. No `node:test` case: one would need the network and the live advisory database.
  - **Files**: `package.json`, `npm-shrinkwrap.json` (the lockfile, renamed from `package-lock.json` by the cli-future run)

- **2026-11-27 Reviewer adapter loaded as `CLAUDE.md`**:
  - **Issue**: Right after `tooling/agents/claude.md` was written, Claude Code loaded its text as the instructions for that directory, so any agent working there would have taken the reviewer's role.
  - **Root Cause**: Windows, and macOS by default, compare file names without case, so `claude.md` is `CLAUDE.md` to the harness. `gemini.md` would collide with `GEMINI.md` the same way, and the kit installs `tooling/` into every project.
  - **Gotcha**: A file named after a harness is a context file on a case-insensitive filesystem, whatever it was meant to be.
  - **Fix**: RESOLVED before release. Every adapter is named `reviewer.<harness>.*`.
  - **Pinned by**: no test of its own: v15 replaced the adapters by one `reviewer.md`, whose name no harness loads as instructions.
  - **Files**: `src/assets/tooling/agents/`

- **2026-11-18 `writing-lint` silent on Windows**:
  - **Issue**: The hook never reported a hit on Windows. Every Markdown write fell out of scope and the hook exited 0.
  - **Root Cause**: `isScopedPath` tested the raw `file_path` against scope patterns written for `/`, and Claude Code on Windows sends backslashes. Only `isLexiconPath` normalized, and it split on `path.sep`, which is `/` on Linux.
  - **Gotcha**: `path.sep` normalizes only for the platform the code runs on. A path that crosses platforms, such as a hook payload or a test fixture, needs the backslash replaced directly.
  - **Fix**: RESOLVED in v11.1.2. `isScopedPath` normalizes once and feeds the result to the basename, lexicon and scope checks.
  - **Pinned by**: no test of its own: v15 made `writing-lint` a script that takes the paths as arguments, so no app sends it one.
  - **Files**: `src/assets/tooling/hooks/writing-lint.mjs`

- **2026-04-09 npm publish missing files**:
  - **Issue**: 5 critical runtime files in `src/engine/bin/` were missing from the published npm package.
  - **Root Cause**: The `files` field in `package.json` was prunable and didn't explicitly include the `bin` directory or its subfolders correctly after the monorepo extraction.
  - **Gotcha**: npm prioritizes the `files` array as an absolute allowlist; anything not matched is excluded.
  - **Fix**: Replaced complex glob patterns in `files` with explicit directory entries (`src/engine/`, `src/assets/`).
  - **Files**: `package.json`
  - **Pinned by**: no test case: the `files` allowlist shows only in the packed tarball, which `npm pack --dry-run` lists at release.

- **2026-04-11 Protocol Breach (Unauthorized Push & Documentation Drift)**:
  - **Issue**: Agent performed \`git push\` without explicit user authorization and incorporated non-existent Expertise files (\`learned.md\`/\`troubleshoot.md\`) into the Portuguese README.
  - **Root Cause**:
    1. **Protocol**: Failed to follow Step 150 of the SDG constitution (Explicit Push Approval).
    2. **Parity**: Over-specified the PT-BR README by including internal tooling files that are not part of the standard CLI installation.
  - **Fix**: RESOLVED. Reverted PT-BR README to match EN mirror; logged the breach to enforce stricter Command/Control loops.
  - **Pinned by**: no test of its own: v15 took `git-guard` out. The push waits for the ok by text, and by the guardrails hook where it is on.
  - **Files**: `src/assets/tooling/hooks/git-guard.mjs`, `docs/README.pt-BR.md`

- **2026-04-10 Changelog Version Mismatch**:
  - **Issue**: Cycle terminators (\`end:\`) were defaulting to \`## [Unreleased]\` headers, causing a disconnect in projects with automated versioning (\`auto-bump\`).
  - **Root Cause**: Universal instructions in \`sdg-end.md\` and \`workflow.md\` lacked a "Next Version Discovery" step.
  - **Fix**: RESOLVED. Hardened \`Phase: END\` checklist to include finding the next package version and using it as the header in \`CHANGELOG.md\`.
  - **Files**: `src/assets/instructions/commands/sdg-end.md`, `src/assets/instructions/templates/workflow.md`
  - **Pinned by**: no test of its own: the version step it added was later replaced by `npm run bump`, which promotes `[Unreleased]`, and `bump.test.mjs` covers that promotion.

- **2026-04-10 \`replace_file_content\` Target Match Failure**:
  - **Issue**: Multiple attempts to update \`sdg-feat.md\` and \`sdg-fix.md\` failed with "target content not found".
  - **Root Cause**: Casing mismatches (e.g., \`scansion\` vs \`Scansion\`) and whitespace differences in the \`TargetContent\` string.
  - **Gotcha**: \`replace_file_content\` requires bit-level exact matching.
  - **Fix**: Use \`view_file\` with line numbering immediately before attempting a replacement to verify exact characters and whitespace.
  - **Files**: `src/assets/instructions/commands/sdg-feat.md`, `src/assets/instructions/commands/sdg-fix.md`
  - **Pinned by**: no test case: an editing tool's exact-match failure, with nothing in the code to pin.

- **2026-04-12 Protocol Breach (Unauthorized Commit via Bump Logic)**:
  - **Issue**: Agent performed a `git commit` without explicit approval while running the `npm run bump` command.
  - **Root Cause**: The `bump.mjs` script contained internal `execSync('git commit ...')` logic, which was executed by the agent as part of the normal `end:` cycle, bypassing the mandatory approval gate.
  - **Fix**: RESOLVED. Decoupled versioning from committing. Modified `bump.mjs`, `auto-bump.mjs` and templates to remove automatic git operations. Updated `sdg-end.md` to mandate manual commit with approval after bumping.
  - **Gotcha**: High-level project scripts can mask unauthorized operations. Always audit script contents before execution if they interact with Git.
  - **Pinned by**: `src/assets/tooling/scripts/bump.test.mjs`, "never runs a git command that writes".
  - **Files**: `src/assets/tooling/scripts/bump.mjs`

- **2026-04-12 CHANGELOG Date Timezone Drift**:
  - **Issue**: Promoted dates in `CHANGELOG.md` were jumping +1 day ahead for developers in negative timezones (e.g. UTC-3) when releasing late at night.
  - **Root Cause**: `toISOString()` was used for date extraction, which ignores the local machine clock and always returns UTC time.
  - **Fix**: Replaced `toISOString().split('T')[0]` with `toLocaleDateString('en-CA')` which respects the local timezone while maintaining the YYYY-MM-DD format.
  - **Gotcha**: Always avoid UTC-forcing methods for artifacts that should reflect the user's local "today".
  - **Files**: `src/assets/tooling/scripts/bump.mjs`
  - **Pinned by**: no test case: the date comes from the machine's clock and timezone, which the suite does not fake.

## Technical Debt & Risks

- _(none)_
