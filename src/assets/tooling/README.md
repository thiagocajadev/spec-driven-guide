# Tooling (optional, inert)

Pre-made scripts and hooks. **No hook, linter or CI file is wired by default.** The cycle
itself runs a few scripts, such as `check-update.mjs` at session start.
`spec-driven-guide init` copies these files into `.ai/kit/tooling/`: no devDep is added,
`package.json` gains only the `bump` script described below, and the one hook
it writes is a `.husky/pre-push` line that runs `npm test`, only where `.husky/`
already exists (`--no-bump` skips both). An install also removes a `package.json`
script that only ran `prune-backlog.mjs`, which left the kit. Activate on demand with agent assistance or manually.

The kit carries what runs and leaves out the tests: no `*.test.mjs` and no
`hooks/fixtures/` reach `.ai/kit/`, and the published package leaves them out
too. Where this file names a test, it names the one in the spec-driven-guide
repository, where `npm test` runs it.

## Inventory

### `scripts/recall-backlog.mjs`

Prints the `learned.md` and `troubleshoot.md` entries that name the files a
request touches, so Phase SPEC reads those instead of the whole files.

```
node .ai/kit/tooling/scripts/recall-backlog.mjs <path> [<path>...]
```

- An entry matches on the same path, a directory that holds it, a file inside
  a directory given as the path, or its bare file name. An absolute path is
  read relative to the project.
- No match prints nothing and exits 0. No usable path prints the usage and
  exits 1.
- The output stays under 2 KB: whole entries first, then the first line of
  each entry that did not fit, then the count of any left out.
- Run by `workflow.md`, Phase SPEC, step 5.

### `scripts/check-scope.mjs`

Holds an AI-Driven run's commits to its impact map, and warns on a guided
cycle's. Run from a git `pre-commit` hook at the project root:

```
node .ai/kit/tooling/scripts/check-scope.mjs
```

- During an AI-Driven run, every staged path, deletions included, must match
  `## Changed` of `.ai/backlog/impact-map.md`, or be `CHANGELOG.md` or under
  `.ai/backlog/`. Any other path is named and the commit refused, since a file
  outside the impact map is an impediment of the run (`ai-driven.md`, Obstacle or impediment).
- `## Changed` is read as its backticked spans: braces expand
  (`{a,b}.mjs`), a span ending in `/` covers a directory, `*` and `**` are
  globs, a span with no `/` matches by file name, and `./README.md` names the
  root file only.
- During a run with no map, or a map that names no path, it refuses: the
  run's package requires the map.
- Outside a run, in a guided cycle (an `[IN_PROGRESS]` task under `## Active`
  of `session.md`) whose map names paths, each staged path outside the map
  is printed to stderr as a warning and the commit goes on: the developer
  approves a guided commit and reads the warning there. With no task in
  progress or an idle map it says it skipped and exits 0.
- It cannot tell an approved map from one edited later; it holds the commit to
  the map as written. With `--message <file>`, run from the `commit-msg` hook,
  it records which map that was: during a run it adds
  `Scope-Map: sha256:<12 hex>`, a digest of `## Changed`, to the message's
  trailers. Two values across a run's commits mean the map changed mid-run; a
  run commit without the trailer was made with the hooks off. Outside a run it
  writes nothing.

### `scripts/check-secrets.mjs`

Refuses a commit whose staged added lines hold a credential. The shipped
`husky/pre-commit` runs it first:

```
node .ai/kit/tooling/scripts/check-secrets.mjs
```

- It reads `git diff --cached -U0` and matches each added line against token
  shapes with a fixed prefix: a private key header, AWS access key ids, GitHub,
  npm and Slack tokens, Anthropic, OpenAI and Google API keys, Stripe live
  keys. A hit names the file, the line and the kind; of the token it prints
  only the first four characters, which every shape fixes, and its length.
- A line that must keep such a shape (a test fixture, a documented example)
  ends with `secret-scan: allow <reason>`. An allow without a reason in words
  is refused on any line, so the exception stays readable in the diff.
- It is the local half, and a narrow one: no entropy heuristic, no history
  scan. For both, run Gitleaks (`gitleaks git --staged` in the same hook) or
  another scanner the team trusts. The server half is GitHub push protection,
  a repository setting under Code security, which blocks a push that carries a
  secret of a type it recognizes, even when the hooks were skipped.

### `scripts/check-dependencies.mjs`

Refuses a dependency the registry does not know. The shipped `husky/pre-commit`
runs it after the secret scan:

```
node .ai/kit/tooling/scripts/check-dependencies.mjs
node .ai/kit/tooling/scripts/check-dependencies.mjs --base origin/main --strict
```

- It lists the names a staged `package.json`, at any depth, adds to `dependencies`,
  `devDependencies`, `optionalDependencies` or `peerDependencies`, and asks
  `npm view` about each. A staged `requirements*.txt`, a `.txt` file of a
  `requirements/` folder, or a `pyproject.toml` is read the same way, and PyPI is asked over HTTPS; a staged
  `Cargo.toml` asks crates.io, a `go.mod` the Go module proxy, a `pom.xml`
  Maven Central, and a `*.csproj` nuget.org. A name the registry does
  not know is refused, because an agent can write one and anyone can register
  it later; a Go module only warns. A name that breaks the registry's naming
  rule gets the same answer, with no question asked. A package first
  published less than 30 days ago warns. A private registry that refuses the
  question warns that it could not verify.
- `npm` answers, started in the nearest folder with a `.npmrc`, from the
  manifest's up to the root, so the registry and auth npm uses there apply. Only names
  already in the manifest leave the machine. An npm alias is read by its
  target. A path, git or workspace spec is named and not looked up, and so is a
  name that another `package.json` of this repository declares, since npm links
  it from there.
- Offline, it reports skipped and exits 0, so the network never blocks a
  commit. `--strict` fails instead, as it does on a `--base` ref git does not
  know; with `--base <ref>` it compares the working tree with a ref, which is
  how CI runs it after checkout, and a file reached through a link outside
  the repository is not read. A manifest the check cannot read is refused
  in every mode: JSON or TOML that does not parse, a `go.mod` with an open
  block, or a `pom.xml` or `*.csproj` with no project element.
- A name kept with a new target (`foo` moved to `npm:other@1` or to a git URL)
  counts as added: the name is old, the code is not. The alias is looked up,
  and the dependency on git is named. A Cargo or Poetry dependency moved from
  one address to another counts the same way, and the address is not printed.
- Each finding names its manifest, and its line where the format keeps one. A
  manifest the change deletes adds nothing. Once a registry does not
  answer, the run stops asking it; npm's is told apart by its `.npmrc`.
- Python: a requirements line is read as one name, or as options, each of which
  counts. An `-r` include
  inside the repository is followed and its lines named by their own file, and
  a URL, VCS, path or editable requirement is named and not looked up.
  `pyproject.toml` is read in `[project]`, `[dependency-groups]` and
  Poetry's dependency tables, and uv's `dev-dependencies`. Each name is asked
  in the form PEP 503 gives it. A name that `[tool.uv.sources]` takes from a
  path, git, the workspace or an index, there or in a `pyproject.toml` above
  it in the repository, is named and not looked up; so is a `[project]` name
  that Poetry takes from a path, git, a URL or a source. An include with another name is read when the file that
  names it changes, not on its own.
- A manifest that routes its names to a private source is skipped with its
  reason, and none of its names leaves the machine: a requirements file with
  an `--index-url` (or `--pypi-url`), `--extra-index-url`, `--find-links` or
  `--no-index` option (its
  includes too, and a file staged alone that such a file includes), a
  `pyproject.toml` that declares a Poetry, uv or PDM index, either of them
  under a `pyproject.toml` with a uv index, or while pip or uv is set to
  another source (next item), a `Cargo.toml`
  under a `.cargo/config.toml` (or `.cargo/config`) that replaces crates.io,
  in its folder, any folder above it, or `CARGO_HOME`, a `go.mod` read while
  `GOPROXY` names another source first (its value is never printed), a
  `pom.xml` that declares `<repositories>` or `<pluginRepositories>`, has a
  parent in the repository that does (found through `<relativePath>`, and
  followed up), or sits
  under a Maven settings file (`~/.m2/settings.xml`,
  `$MAVEN_HOME/conf/settings.xml`) that mirrors Maven Central or adds a
  repository, a `*.csproj` that names a source other than nuget.org in
  `<RestoreSources>` or `<RestoreAdditionalProjectSources>`, or sits under a
  `nuget.config` that names one, in its folder, any folder above it, or
  the user's own. A config in the repository counts whether git tracks it or
  ignores it. A Go module that `GOPRIVATE` or `GONOPROXY`
  matches is skipped on its own; each Go setting is read as `go` reads it,
  the environment first, then the file `go env -w` writes.
  npm is never skipped: it answers through the `.npmrc` above.
- pip and uv are often set outside the manifest, so the check reads their
  settings before it asks PyPI, and either tool's count for either kind of file.
  A setting that names only PyPI's own address changes nothing. The report names
  the variable or the kind of file, never the value, which can hold a password:
  - The variables `PIP_INDEX_URL`, `PIP_PYPI_URL`, `PIP_EXTRA_INDEX_URL`,
    `PIP_FIND_LINKS`, `PIP_NO_INDEX`, `UV_INDEX`, `UV_DEFAULT_INDEX`,
    `UV_INDEX_URL`, `UV_EXTRA_INDEX_URL` and `UV_FIND_LINKS`.
  - pip's files: `pip.conf`, or `pip.ini` on Windows, of the system, of the
    user and of the active virtual environment, and the one `PIP_CONFIG_FILE`
    names.
  - `uv.toml` in the manifest's folder, in any folder above it, of the user
    and of the system, or the one `UV_CONFIG_FILE` names.
- Rust: `Cargo.toml` is read in `[dependencies]`, `[dev-dependencies]`,
  `[build-dependencies]`, their `[target.<cfg>.*]` forms and
  `[workspace.dependencies]`. A crate renamed with `package` is asked by its
  real name; a `path`, `git` or `workspace = true` dependency is named and not
  looked up, and one with `registry` names the project's own registry, so its
  name never reaches crates.io. crates.io is asked with a `User-Agent` that
  names the tool, at most once a second, as its policy asks.
- Go: every `require` of a `go.mod`, single or in a block, is asked of the
  public proxy, `proxy.golang.org`, with each capital letter escaped as the
  proxy wants. A `replace` to a folder keeps the module off the proxy; one to
  another module asks that module, the one `go` fetches. A module the proxy
  does not know warns and never refuses: a private module looks the same, and
  belongs in `GOPRIVATE`. No age warning: the proxy gives no first-publish
  time.
- Maven: every `<dependency>` of a `pom.xml`, in `<dependencies>`,
  `<dependencyManagement>` or a plugin's list, is asked of Maven Central as
  `groupId:artifactId`. A `${property}` in either part is resolved
  from the same file (`${project.groupId}` included); one it does not define
  is named, not verified. A `system` dependency is a file on disk, and
  a module of this repository (another `pom.xml` here declares it) is built
  here, so neither is asked. Nor is an artifact in the project's own group or
  below it: a company's parent or settings may serve it, and Maven Central
  verifies who owns a group, so no one else can squat a name there.
- NuGet: every `<PackageReference Include="...">` of a `*.csproj` is asked of
  nuget.org, its version an attribute or a child; `Update` adds no reference,
  and an `Include` built from an MSBuild property or a wildcard is named, not
  verified.
- The pages the check asks of Maven Central and NuGet give no first-publish
  time, so neither warns on age.
- Settings it does not read, where a private name is asked of the public
  registry: Yarn's `.yarnrc.yml`, PDM's own config, a pip file in the Python
  installation folder or in a virtual environment that is not active, and a
  parent `pom.xml` outside the repository.
- A new dependency in an AI-Driven run stays an impediment whatever this
  says (`ai-driven.md`): the check informs, the developer decides.

### `scripts/check-citations.mjs`

Checks that every `file:line` a text cites exists. The shipped
`husky/commit-msg` runs it on the commit message, and the audit's
"Citations" check runs it on `.ai/backlog/`, in every project:

```
node .ai/kit/tooling/scripts/check-citations.mjs --message "$1"
node .ai/kit/tooling/scripts/check-citations.mjs
```

- A citation is a backticked span shaped `path:line` or `path:line-line`
  whose extension a file of the project uses, so a time, `localhost:3000` or
  a name without backticks never fires.
- The path resolves from the project root, or as the one tracked file whose
  path ends with it (`sdg-end.md:18` resolves), then as the one file of the
  installed kit, only when no project file matches (a project file wins, and
  the kit is never a second candidate for the same name). A file that does not resolve, a
  name two files end with, and a line past the end are refused, each named by
  where the citation sits.
- The backlog read is every `.ai/backlog/*.md` but `session.md` and
  `impact-map.md`; a commit message is read without git's comment lines.
- It proves the citation resolves, not that the line says what the claim
  says. A refused message names the fix: correct the path or the line, or
  drop the backticks when the span is not a citation.

### `scripts/check-ui.mjs`

Computes what a UI change hides in its source. Run by `ui-ux.md`,
`ScreenshotLoop`, or by hand; with no path it reads the UI files of the repository that git does not ignore:

```
node .ai/kit/tooling/scripts/check-ui.mjs [<file or folder>...]
```

- **Errors, exit 1**: a text role under 4.5:1 on its surface in either theme,
  and a color role declared in one theme while the project has the other.
- **Warnings, exit 0**: a control boundary or focus color under 3:1, a card
  with the color of the page, a project with one theme, and the tells a text
  search finds (gradient text, violet gradients, tracked uppercase labels, side
  stripes, overused fonts, `transition: all`, text under 12px, `bg-white`).
- It reads the role names of `ui-ux.md`, which are shadcn/ui's, from root
  selectors, `.dark`, `data-theme`, `prefers-color-scheme` and
  `light-dark()`. Other names are not judged, and the output then says the
  contrast was skipped. A pair it cannot compute, such as a translucent color,
  is listed as not computed.
- Stylesheets and components count as one palette, and each `.html` page as its
  own. In a repository with several apps, pass one app's folder at a time.
- `check-ui-ignore` in a comment on the line silences a tell there.

### `scripts/capture-ui.mjs`

Photographs a running page at 1440x900 and 390x844, in light and in dark:

```
node .ai/kit/tooling/scripts/capture-ui.mjs <url>... [--out <folder>]
```

- It uses the project's own `playwright`, `@playwright/test` or
  `playwright-core`, with the bundled Chromium, Chrome or Edge. With none it
  says skipped, installs nothing and exits 0.
- The images go to `tmp/ui-captures`. A project that does not ignore `tmp/`
  passes `--out` with a folder it does.
- It prints sideways scroll, invisible text, script errors, and a dark theme
  that renders the same as the light one. Whether the page looks right is for
  whoever reads the images.
- A sticky bar appears once, in the middle of a full-page image; check it in a
  capture of the viewport before calling it an overlap.
- A theme that ignores the system setting is captured with the `dark` class and
  `data-theme="dark"` on the root element. A page that does not load exits 1.

### `scripts/session-mode.mjs`

Tells a check whether an AI-Driven run is in progress: `.ai/backlog/session.md`,
found from the start directory upward, holds a line starting with `ai-driven`
under `## Mode` and an `[IN_PROGRESS]` task under `## Active`. Both are needed,
because a mode turned on until turned off stays in `## Mode` after the run, and
the commits after the final report are the developer's. A missing or unreadable
file reads as no run. `git-guard` and `check-scope` import it. `hasModeLine`
reads any other standing answer under `## Mode`, and
`context-guard-suggestion` looks for a refusal there.

`isCycleApproved` tells `approval-guard` whether the developer approved the
cycle that is open: an `[IN_PROGRESS]` task under `## Active` whose phase is
past the planning ones. A task that names no phase counts as approved, and a
missing `session.md` as not.

### `scripts/set-flavor.mjs`

Switches the project's architectural flavor without a reinstall:

```bash
node .ai/kit/tooling/scripts/set-flavor.mjs vertical-slice
```

The kit carries every flavor under `instructions/flavors/<name>/`, so the
switch rewrites two records only: `selections.flavor` in
`.ai/.sdg-manifest.json` and the flavor line of `AGENTS.md` (or the
`AGENTS.sdg.md` sidecar). The audit rebuilds the router from the manifest's
selections, so the two change together. It exits 1 and writes nothing on an
unknown flavor (it lists the valid ones), a missing manifest, or a router
with no flavor line; it exits 0 and writes nothing when the project is
already on that flavor. `land:`, Phase ARCHITECTURE, runs it when the
developer picks a flavor other than the installed one.

### `scripts/text-file.mjs`

The one door a project's text files go through. A project with no
`.gitattributes`, checked out on Windows with `core.autocrlf`, hands every
file over in CRLF, sometimes with a byte order mark. `TextFile.read` returns
LF without the mark, so a regex behaves the same on every checkout, and
`TextFile.write` with `TextFile.readFormat` puts a rewritten file back in its
own line endings. The other scripts, the hooks and the CLI import it.
`bump.mjs` is the exception: `init` copies it alone into `scripts/`, so it
carries a copy of the rule, held to this module by `bump.test.mjs`.

### `scripts/check-update.mjs` and `scripts/auto-update-policy.mjs`

The kit's auto-update, on by default. The router's Session Start runs the
check before any task:

```
node .ai/kit/tooling/scripts/check-update.mjs          # at most two lines, plus a suggestion
node .ai/kit/tooling/scripts/check-update.mjs --json   # one object
```

- It finds the project from the folder it runs in, upward, by
  `.ai/.sdg-manifest.json`, and asks the npm registry at most once a day:
  the answer is kept in `tmp/sdg/update-check.json`, which the managed
  `.gitignore` block already ignores, and judged again every session, so a
  release that leaves its cooldown applies with no new request.
- `auto-update-policy.mjs` gives the verdict, the same rules `update --auto`
  applies to itself: `skipped` (`disabled`, `ci`, `offline`, `oversized`,
  `no-manifest`), `current`, `notify` with the reason the release waits
  (`cooldown` with its date, `major`, `opted-out`, `in-cycle`,
  `dirty-tree`), or `apply` with the pinned
  `npx spec-driven-guide@<version> update --auto`. Only the newest release
  of the installed major that is past `COOLDOWN_DAYS` and not deprecated
  can apply.
- A registry that does not answer is `skipped: offline`, never `current`;
  a failure nobody foresaw is `skipped: error` with its cause. The exit code
  is always 0: the check never blocks a session.
- `SDG_AUTO_UPDATE=off` (or `0`, `false`) turns the check off before any
  request; a non-empty `CI` other than `0` or `false` skips it.
  `selections.autoUpdate: false` in the manifest keeps the reports and stops
  the apply.
- `sdg-update.md`, At session start, says what the agent does with each line.
- The suggestion comes from `context-guard-suggestion.mjs`, below, and never
  appears in `--json`.

**Threat model** (STRIDE, approved with the feature on 2026-12-13). Assets:
the governance of every project that installs the kit, the developer's
machine, where `npx` runs the package's code, and the commit gate.

| STRIDE | Threat                                                                                                                                                    | Mitigation                                                                                                                                                                                                                                       | Residual risk                                                                                                                                                                                                                                                                                                                                                                       |
| :----- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S      | A fake registry or a man in the middle serves a malicious version                                                                                         | Fixed host, HTTPS only, no redirect; no host taken from an environment variable or a file                                                                                                                                                        | A compromise of registry.npmjs.org itself                                                                                                                                                                                                                                                                                                                                           |
| T      | A compromised release (a hijacked maintainer account, an npm worm)                                                                                        | The cooldown, checked again by `update --auto` against the registry; deprecated releases skipped; a major never applies alone; only between cycles; the manifest diff goes through the commit gate; rollback when the audit gets worse           | A malicious release undetected through the cooldown runs code under `npx`. The cooldown is the one control before execution, and releases carry no provenance: publishing is manual and local                                                                                                                                                                                       |
| T      | Someone writes the cache to force an `apply`                                                                                                              | Every cached version passes the plain `x.y.z` rule; `update --auto` checks every condition against the registry again                                                                                                                            | At most a false report, or the apply of a release that would already be eligible                                                                                                                                                                                                                                                                                                    |
| T      | A pull request flips `autoUpdate: false` to `true`                                                                                                        | `true` equals the CLI's default, so the file only narrows (Persistence Policy), and the change shows in the versioned manifest's diff                                                                                                            | None beyond pull request review                                                                                                                                                                                                                                                                                                                                                     |
| R      | Who updated the kit, and when                                                                                                                             | The version in the versioned manifest; the `chore:` commit the developer approved; `update --auto` prints its plan                                                                                                                               | None                                                                                                                                                                                                                                                                                                                                                                                |
| I      | The check leaks project data                                                                                                                              | The request carries the package name and a fixed User-Agent only: no path, e-mail or hash. `SDG_AUTO_UPDATE=off` removes the request                                                                                                             | npm sees the IP once a day, as with any `npx`                                                                                                                                                                                                                                                                                                                                       |
| D      | A slow or absent registry holds the session                                                                                                               | Three-second timeout, five-MiB cap, `skipped`, exit 0                                                                                                                                                                                            | None                                                                                                                                                                                                                                                                                                                                                                                |
| D      | An update breaks the project                                                                                                                              | Snapshot, audit before and after, byte-for-byte rollback                                                                                                                                                                                         | A break the audit cannot see: the commit gate is the last barrier                                                                                                                                                                                                                                                                                                                   |
| E      | Command injection through a registry string                                                                                                               | A version is checked before it becomes a command; the agent runs the printed command as is                                                                                                                                                       | None                                                                                                                                                                                                                                                                                                                                                                                |
| E      | Prompt injection through the CHANGELOG or a deprecation message                                                                                           | A deprecation message is never printed; `sdg-update.md` treats the output and the plan as data; the decision comes from the verdict, not the text                                                                                                | The agent still reads the CHANGELOG of a release past its cooldown                                                                                                                                                                                                                                                                                                                  |
| E      | A pull request edits `scripts/check-update.mjs` in the committed kit, the script Session Start runs and whose `Apply:` line the agent executes as printed | The audit compares every kit file with the pinned release, and `kit-audit.yml` reads the pin from the pull request's base branch and requires the check. A `CODEOWNERS` entry for `.ai/kit/` and the manifest puts the diff in front of an owner | A pull request that moves the pin forward to a real release from v12 on, with that release's kit, passes, as an update must; the owner's review of the manifest diff is what stops an unwanted one. A pull request that edits `.github/workflows/kit-audit.yml` runs its own copy, so the workflow needs the same `CODEOWNERS` entry. A repository that has not copied the workflow |
| E      | An auto-update inside an AI-Driven run or a CI job                                                                                                        | Blocked by `[IN_PROGRESS]` and by `CI`, in the check and again in `update --auto`                                                                                                                                                                | A CI runner that does not set `CI`                                                                                                                                                                                                                                                                                                                                                  |

### `scripts/greet.mjs`

Gives the agent the line that opens a conversation: a hello to the developer by
name, spoken by Cadija, the agent of the README. The router's Session Start runs
it:

```
node .ai/kit/tooling/scripts/greet.mjs
```

- It speaks only while `context.md` holds `agent: Cadija` under
  `## Partner`. `init` writes that line in a new project, and no update adds it
  to an older one. Ask the agent to turn Cadija on, and it writes the
  line, or deletes the `greeting: off` below.
- Ask the agent to turn her off, and it writes `greeting: off` under
  `## Developer` in `session.md`, which holds for you alone. Deleting
  `agent: Cadija` turns her off for the whole team.
- The name comes from `name:` under `## Developer` in `session.md`, which
  stays on this machine, or from `git config user.name` when that reads as a
  first name. With neither, the agent asks once.
- In a new project, `language:` in `context.md` reads `[undeclared]`. The script
  then tells the agent to take the language of the docs the project has, else
  the one the developer writes in, write it there and say so. A project with no
  such line stays in English.
- The first conversation opens with the line that introduces her, and each later
  one with a random line, never the last used, which is kept in
  `tmp/sdg/greeting.json`. The agent uses the language the developer writes in,
  and on bad news says only the hello.
- The exit code is always 0: a greeting never blocks a session.
- An agent can skip that step. In Claude Code, the
  [greeting hook](#activate-greeting-hook) runs the script with
  `--session-start` as a conversation opens. The agent that runs it too gets the
  same line again.

### `scripts/context-guard-suggestion.mjs`

The line `check-update` adds at session start to offer the `context-guard`
hook. It appears only inside Claude Code (`CLAUDECODE=1`), in an installed
project, with no task in progress, and while the answer is open: the hook is in
none of `.claude/settings.json`, `.claude/settings.local.json` and
`~/.claude/settings.json` (or the one in `CLAUDE_CONFIG_DIR`), and `## Mode` of `session.md` holds no
`context-guard: declined` line. A file it cannot read means no suggestion.

### `scripts/bump.mjs`

The release bump of the `manual` mode, in one file: picks the next version,
writes it to `package.json` (and to each lockfile present,
`npm-shrinkwrap.json` and `package-lock.json`), and
promotes `## [Unreleased]` in `CHANGELOG.md` to that version, dated today.

```
node .ai/kit/tooling/scripts/bump.mjs <feat|fix|refactor|docs|land|audit|major|patch|minor|auto>
```

- A cycle type maps to a level by the table in `versioning.md`: `feat` to
  MINOR, `fix`, `refactor`, `docs`, `land` and `audit` to PATCH, `major` to MAJOR. `patch`
  and `minor` pass through.
- `auto` reads the commits since the last tag and applies the table
  `release-please` runs in CI, so a project that starts on a local bump and
  later wires the action keeps producing the same numbers.
- It refuses an `[Unreleased]` block with no narrative, since an empty block
  promoted on schedule mints a version header with no notes behind it. Section
  headings with nothing under them do not count as narrative.
- It refuses a version the changelog already carries, since stacking two
  headings on one version puts the notes under the wrong number.
- Every refusal is decided before the first write, names its reason on stderr
  and exits non-zero, so a refused bump leaves every file as it was.
- Without a `CHANGELOG.md` it bumps the version alone.
- Git is only read, never written. Staging, committing and tagging stay where
  the approval is, which is with the person running it.
- `auto` refuses when the last tag names a version other than `package.json`'s:
  the releases since it went untagged, and the range would count commits they
  already shipped. Tag each release commit as `v<version>`, or pass the type.
  A tag that is not a plain `v<version>` is not judged.

On a Node project `init` installs this same file as `scripts/bump.mjs` and adds
`"bump": "node scripts/bump.mjs"` to `package.json`, unless `--no-bump` is
passed or the project already has a `bump`, `release` or `version` script.
`init` and `update` rewrite that copy whenever the kit's bump changes, which they
recognize by its opening comment ("The release bump of the `manual` mode"). To
own the file and stop the refresh, edit that comment away.

### `husky/pre-commit`

Runs `check-secrets.mjs`, then `check-dependencies.mjs` (above), each only where
the kit holds it, and refuses the commit when one of them does. It starts no LLM:
a review of the diff belongs to the fresh-context reviewer of `skills/review.md`,
before the commit.

### `husky/commit-msg`

Validates conventional-commit prefix:
`feat|fix|docs|audit|land|chore|refactor|test|perf`. Where the kit holds
`scripts/check-citations.mjs`, it refuses a message that cites a `file:line`
that does not exist; where it holds `scripts/check-scope.mjs`, it then runs it
with `--message`, which stamps an AI-Driven run's commits with the impact map
they were checked against.

Sources no shim. The `. "$(dirname -- "$0")/_/husky.sh"` line that husky 8 hooks
carried prints a deprecation banner on husky 9.1 and exits 2 on v10, which no
longer ships the file, so under `sh -e` it would block every commit.

An unreadable message file is reported by name and blocks the commit. Blocking
is the right answer there; saying so is the part `sh -e` would otherwise take
away, since a failing `head` ends the hook before any `echo` runs.

### `husky/husky-hooks.test.mjs`

Stays in the spec-driven-guide repository, not in the kit. Characterization test for both hooks. It runs the real files through `sh -e`,
the way husky invokes them, inside a throwaway git repository with one staged
file, and asserts the exit code.

It needs no network and no API key. For `pre-commit` it holds the silent exit 0
in a project without the kit, and the order of the two checks.

### `github-actions/release-please.yml`

Derives the version from the commits, so nobody writes it by hand. On every push
to `main` (edit `branches` for another default branch) it reads the commits since the last tag, computes the next
version, and opens or updates a **release PR** carrying the version bump and the
generated `CHANGELOG.md`. Merging that PR tags the release.

The merge is the human gate, which is why this is the action SDG ships. The
alternative, `semantic-release`, publishes on every push and automates away the
approval that `versioning.md`, `VersionControl`, treats as non-negotiable.

`release-please-config.json` maps the SDG commit types onto changelog sections,
`audit` and `land` included, which no stock configuration knows about. Without
that mapping those cycles ship invisibly.

Publishing to a registry ships commented out, since a registry push is the one
step that cannot be taken back.

Each action is pinned by commit, with its tag in a comment, and write access
is granted to the release job alone: a tag can be moved to other code, a commit
cannot, and a step added later starts with a read-only token. Dependabot and
Renovate read the comment to propose the next pin. OpenSSF Scorecard checks both.

### `biome/biome.json`

Opt-in Biome config: fast baseline formatter plus the ES style rules listed under
"Activate Biome".

Biome does not cover visual density. Blank-line rhythm, named const before call,
explaining returns and assertion spacing have no equivalent rule in Biome, and
its formatter preserves an existing blank line but never requires one. Those
stay with the ESLint rules in `eslint-rules/`. Run Biome alongside ESLint, not
instead of it.

### `hooks/writing-lint.mjs`

Advisory PostToolUse hook. Scans Markdown writes (Write / Edit / MultiEdit)
against the lexicons that ship beside the writing soul.

The rules live in `skills/writing-soul.md`, in English. The instances live in
`skills/lexicon/<language>.md`, one file per language, and the hook loads every
lexicon it finds. Adding a term is a text edit, never a code change, and a
document written in any language with a lexicon gets the same gate. The hook
resolves the lexicon from the project root, trying `.ai/kit/skills/lexicon/` and
then `src/assets/skills/lexicon/`.

Scope: `src/assets/skills/*.md`, `src/content/**.md` and `.mdx`, `docs/**.md`,
`README*.md`, `CHANGELOG.md`. Working-state files (`tasks.md`, `context.md`,
`impact-map.md`, `stack.md`, `troubleshoot.md`, `learned.md`) are excluded, and
so are `writing-soul.md`, `checklist-soul.md`, `CHANGELOG-archive.md` and the
lexicon tree, which quote banned instances by design.

Always exits 0; reports go to stderr. When no lexicon resolves, the hook says so
and names every path it tried, because a run that loaded no list proves nothing.

A term matches on Unicode word boundaries, in `hooks/term-matcher.mjs` beside
it: a term that starts or ends with a letter or digit matches only where the
character beside it is neither, in every language, and a term that starts and
ends in punctuation matches anywhere. Copy both files when copying the hook.

What the lexicon catches is measured, in the spec-driven-guide repository: `hooks/fixtures/padded-text.en.md` and
`padded-text.pt-BR.md` hold at least thirty padded sentences each, and a test in
`writing-lint.test.mjs` asserts that each one is flagged by its language's
entries, or that the fixture excludes it as `exclude: <sentence> | <reason>`
when an entry would fire on accurate prose. A sentence the lexicon misses
becomes an entry, or an exclusion with its reason.

### `hooks/git-guard.mjs`

Blocking PreToolUse hook for shell commands. It reads the `command` of any tool
that carries one, `Bash`, `PowerShell` or another shell tool, and refuses two
sets of commands.

| Refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | When                    |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------- |
| `git push`, `git merge` (but an AI-Driven run's closing `git merge --ff-only ai-driven/<slug>`), `npm`/`pnpm`/`yarn` `publish` and `unpublish`, `gh pr merge`, `gh release create\|edit\|delete\|upload`                                                                                                                                                                                                                                                                     | always                  |
| `git reset --hard`, `git clean -f`: no undo                                                                                                                                                                                                                                                                                                                                                                                                                                  | always                  |
| `git commit --no-verify` or `-n`, `git -c core.hooksPath=...`, `HUSKY=0` or `GIT_CONFIG_*` set in the environment: they skip the commit hooks                                                                                                                                                                                                                                                                                                                                | always                  |
| `git checkout` or `git restore` of the whole tree (`.`, `:/`, `*`), `git checkout -f`, `git switch --discard-changes`, `git stash drop` and `clear`: no undo                                                                                                                                                                                                                                                                                                                 | always                  |
| `gh api` with a method other than `GET`, or a field or input that makes it write; an `npm run` script whose body, or its `pre` or `post` script, read from `package.json`, runs a refused command                                                                                                                                                                                                                                                                            | always                  |
| A recursive delete (`rm -r`, `Remove-Item -Recurse`, `rd /s`) whose target is outside the project's git top-level, the project itself, its `.git`, the root, the home folder, or a path the guard cannot resolve (a variable, a substitution, a folder an earlier `cd` left unknown); every recursive delete when the project's root (or, outside git, the folder the agent stands in) is the home folder or a file system root, which leaves no boundary to measure against | always                  |
| A download (`curl`, `wget`, `Invoke-WebRequest`, `iwr`, `irm`) piped into an interpreter (`sh`, `bash`, `iex`, `python`, `node`), also through `sudo`, or handed to one as an argument (`sh -c "$(curl ...)"`, `bash <(curl ...)`, `iex (iwr ...)`): it runs code nobody read                                                                                                                                                                                                | always                  |
| `git rebase`, `git commit --amend`, a `git reset` that moves the branch (to a revision `git rev-parse` resolves, or `~N`, `^`, a hash), `git branch -D`, `git filter-branch` and `filter-repo`: history rewrites; `git pull`, which a run never needs                                                                                                                                                                                                                        | during an AI-Driven run |

Push, publish and release belong to the developer in every mode, and so does
a merge outside an AI-Driven run; a run ends with its own fast-forward
(`ai-driven.md`, Obstacle or impediment), and the hook refuses any other merge.
Work with no undo needs the developer's word in every mode. A history rewrite
can still be restored from the reflog, so a guided session may do it at the
developer's request; during an AI-Driven run it is an impediment, and the hook
reads the run from `session.md` through `scripts/session-mode.mjs`. The
neighbours stay allowed: `git merge-base`, `git merge --abort`,
`git rebase --abort`, `git branch -d`, `git clean -n`, `gh release view`,
`npm run publish-docs`, `git checkout -- <file>`, `git restore <file>`,
`git stash list`, `gh api` reads, and outside a run `git pull`. A recursive
delete inside the project passes (`rm -rf node_modules`, `rm -rf ./dist`,
`rm -rf *` at its root, but not PowerShell's `Remove-Item *` or a `-Force`
delete of `*`, whose star matches `.git`), measured against the git
top-level, not the folder the agent stands in, at the real path a link
points to, and so does a download saved to a file (`curl -o`,
`Invoke-WebRequest -OutFile`). Any other command a machine wants kept from
the agent (`sudo`, `mkfs`, `dd`, `chmod -R`) belongs in the harness's `deny`
permissions, which differ per machine. A `-n` or
`--no-verify` inside a quoted `-m` message is text, not a flag.

It finds them inside a chain (`npm test && git push`, `cd ..; git push`),
behind environment variables, after git's global options (`git -C dir push`),
and through PowerShell's call operator or a path to `git.exe` or `npm.cmd`. A
form it cannot parse, such as `bash -c '...'`, `iex` or
`Start-Process`, is refused when it names a blocked command: a false refusal
costs a retry, a false pass costs a push. A search tool (`grep`, `rg`,
`Select-String`) may still mention them, unless a shell evaluates its output in
the same line. Quoted text is blanked before the check, so a message that only names
`git push` passes, but quotes are not parsed further: a quoted separator, as in
`git commit -m "a; git push"`, is refused; pass such a message with
`git commit -F <file>`.

It is the enforced half of the commit gate in `workflow.md`: the text asks the
agent to stop before the work leaves its hands, and this hook refuses when the
agent does not. A refusal exits 2 with the reason on stderr, which Claude Code
hands back to the agent. Every other command exits 0, and so does a payload the
hook cannot parse, with a warning on stderr: a guard that breaks the session on
a malformed payload costs more than the one command it might miss.

### `hooks/approval-guard.mjs`

Blocking PreToolUse hook for the tools that write a file: `Edit`, `Write` and
`NotebookEdit`. It refuses an edit to a project file while no approved cycle is
open, and tells the agent to show the BRIEF or the SPEC and stop for the ok.

- **What counts as approved**: what `scripts/session-mode.mjs`, above, reads in
  `.ai/backlog/session.md`. With no such file, nothing is approved.
- **What stays free**: `.ai/backlog/`, where the agent records the task, the
  root `CHANGELOG.md`, and any file outside the project. A project without
  `.ai/backlog/` is left alone.
- **What it does not stop**: the agent writes that record itself, so it can
  record an ok nobody gave. The Spec Lane writes its task list before the PLAN
  is approved, and a first task marked `phase: CODE` too early opens the edits. A shell command, or a tool of an MCP server, can
  also write a file, since the hook reads the path of a file tool and never a
  command. It catches the slip, not the intent.

It is the enforced half of the approval gates in `workflow.md` and
`fast-lane.md`. A refusal exits 2 with the reason on stderr, and a payload it
cannot read exits 0.

### `hooks/context-guard.mjs`

Warning hook for conversations that grow too long. Every request sends the
whole conversation again, so a long one spends most of its tokens on being
reread. Measured on one conversation that reached 880 thousand tokens: 94% of
the tokens it reread came after the first 300 thousand.

It reads the size of the last answer from the end of Claude Code's transcript.
At 300 thousand tokens, and again at each 100 thousand above, it tells the agent
to finish the step in progress, write a handoff of at most 60 lines in
`session.md`, and continue in a new session that reads only what the handoff
names.

- `SDG_CONTEXT_LIMIT` changes the limit: a whole number of tokens, such as
  `150000`. Set it lower for a model with a smaller context window. Anything
  else reads as the default.
- A compaction that brings the conversation back under the limit arms the
  warning again.
- It ignores subagents, never blocks, and says nothing when it cannot read the
  transcript. The last warning of each conversation is kept in the system's
  temporary folder.
- Only Claude Code hands a hook the transcript in this format. In another
  harness, `workflow.md`, Task Handoff, is the rule the agent follows.

### `line-endings/sdg.gitattributes` and `line-endings/sdg.editorconfig`

One line-ending policy for git and for the editor: every text file is LF,
except `.bat` and `.cmd`, which `cmd.exe` reads as CRLF, and binaries, which
are never touched. A test keeps the two samples on the same policy. `init` and
`update` write the first into a managed block of `.gitattributes` and the
second where a project has no `.editorconfig`; see "Activate line endings".

### `agents/reviewer.<harness>.*`

The fresh-context reviewer of `skills/review.md`, defined once per harness so
its limits travel with every review: read-only access, a turn cap where the
harness has one, and a model one tier below the author's where it can name one.
Six adapters carry the same instructions, and a test keeps them identical and
read-only: Claude Code, Cursor, GitHub Copilot, Gemini CLI, OpenCode and Codex.

The files are named `reviewer.<harness>`, never after the harness, because a
case-insensitive filesystem reads `claude.md` as `CLAUDE.md` and loads it as
instructions for whoever works in that directory.

## Activation recipes

### Activate ESLint rules

Requires ESLint v9+ with flat config (`eslint.config.mjs`).

1. Install ESLint and Prettier (if not already present):

```
npm install --save-dev eslint @eslint/js prettier eslint-plugin-prettier eslint-config-prettier
```

2. Import `sdgEslintConfig` and `sdgTestConfig` (the test-file rules) from the snippet and add them **after** `prettierRecommended` in your flat config:

```js
import js from "@eslint/js";
import prettierRecommended from "eslint-plugin-prettier/recommended";
import {
  sdgEslintConfig,
  sdgTestConfig,
} from "./.ai/kit/tooling/eslint-config/snippet.mjs";

export default [
  js.configs.recommended,
  prettierRecommended,
  sdgEslintConfig,
  sdgTestConfig,
];
```

3. Copy `.ai/kit/tooling/eslint-config/.prettierrc` to your project root (or merge with your existing config).

4. Wire auto-fix on save in VSCode (`.vscode/settings.json`):

```json
{
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  }
}
```

**Rules included:**

| Rule                                    | Coverage                                                                       |
| :-------------------------------------- | :----------------------------------------------------------------------------- |
| `curly: all`                            | Every `if`/`else`/`for`/`while` body must use `{ }`                            |
| `local/semantic-spacing`                | Blank line required after multiline statement in non-trivial functions         |
| `local/no-boolean-comparison`           | `value === true/false` → `value` / `!value`                                    |
| `local/no-inline-assert`                | Named `actual*` / `expected*` identifiers on both sides of every assertion     |
| `local/blank-before-assertion`          | Blank line before the first assertion in a block (test files only)             |
| `local/duplicate-consecutive-statement` | Two adjacent statements with identical source text                             |
| `local/explaining-return`               | Logic in a `return`, and a `const` that only renames what it returns (warning) |
| `local/stepdown`                        | A top-level function with one caller, declared above that caller (warning)     |
| `no-nested-ternary`                     | A ternary inside a ternary                                                     |
| `multiline-ternary`                     | A ternary that spans lines puts each branch on its own line                    |
| `operator-linebreak`                    | Operators end the line, except `?` and `:`, which start it                     |
| `padding-line-between-statements`       | Blank line required before/after function declarations                         |
| `prettier`                              | Formatting, through `eslint-plugin-prettier` and the `.prettierrc`             |

Or ask your agent: "wire the SDG ESLint rules into my eslint.config.mjs."

### Activate the commit hooks

One command wires them, together with `git-guard`, `approval-guard` and the
greeting hook:

```
npx spec-driven-guide hooks         # prints the plan and writes nothing
npx spec-driven-guide hooks --yes   # writes it
```

- **Where they go**: `.husky/` where the project uses husky, else the folder
  `core.hooksPath` names, else a new `.githooks/`, with no dependency to
  install. Each file calls the kit's hook, so an update of the kit reaches it.
- **Other clones**: `core.hooksPath` belongs to one clone. With a new
  `.githooks/`, the command adds a `prepare` script to `package.json`, which
  npm runs on install. With no `package.json`, each clone runs
  `git config core.hooksPath .githooks` once.
- **What you already have stays**: a hook file, a `prepare` script or a
  settings file it cannot parse is left as it is, and the command prints the
  line to add. It wires no commit hook when `.git/hooks` already runs one, or
  when the kit sits below the root of the repository.
- **To undo it**: delete the files it wrote, the kit's `PreToolUse`
  and `SessionStart` entries and the `prepare` script, and run `git config --unset core.hooksPath`.

By hand, with husky:

```
npm install --save-dev husky
npx husky init
cp .ai/kit/tooling/husky/pre-commit .husky/pre-commit
cp .ai/kit/tooling/husky/commit-msg .husky/commit-msg
chmod +x .husky/pre-commit .husky/commit-msg
```

Copy the two hooks. Their test, `husky-hooks.test.mjs`, stays in the
spec-driven-guide repository, whose `npm test` runs it against these files.

Both hooks run unchanged on husky 9 and on v10. From the first commit, `pre-commit`
refuses a staged credential or an unknown dependency.

### Activate derived versioning (GitHub Actions)

Turns `release` in `context.md` from `manual` into `derived`. After this the
agent stops writing version numbers and stops writing `CHANGELOG.md`, because
the action generates both from the commits.

1. Copy the files below, giving the two JSON files the leading dot they carry at
   the project root:

```
mkdir -p .github/workflows
cp .ai/kit/tooling/github-actions/release-please.yml .github/workflows/release.yml
cp .ai/kit/tooling/github-actions/release-please-config.json .release-please-config.json
cp .ai/kit/tooling/github-actions/release-please-manifest.json .release-please-manifest.json
```

2. Set the manifest to the version already published, so the first run computes
   the next one instead of starting over:

```json
{ ".": "1.4.2" }
```

3. Let the action open pull requests: **Settings → Actions → General → Workflow
   permissions**, then tick _Allow GitHub Actions to create and approve pull
   requests_. Without it the first run fails with a permission error that reads
   like a bad token and is not one.

4. Declare the mode in `.ai/backlog/context.md`:

```
release: derived
```

**The everyday loop**, which is the part worth reading before wiring anything:

| You do                      | It does                                                                                |
| :-------------------------- | :------------------------------------------------------------------------------------- |
| Commit `feat: ...` and push | Opens or updates the release PR. Nothing is tagged yet                                 |
| Commit three more times     | Updates that same PR, recomputing the version on each push                             |
| Merge the release PR        | Tags `vX.Y.Z`, writes `CHANGELOG.md` and `package.json` on `main`, creates the release |
| `git pull`                  | Your working copy catches up with the version the action wrote                         |

The pull happens once per release, at the merge, never once per commit. Between
releases the local `package.json` holds the previous version, which is the
accurate state: the new version does not exist until the release does.

Or ask your agent: "wire derived versioning."

### Wire scripts as npm commands

Edit `package.json`:

```json
{
  "scripts": {
    "release:auto": "node .ai/kit/tooling/scripts/bump.mjs auto"
  }
}
```

`release:auto` is the `manual` release mode with the guesswork removed: the type
comes from the commits instead of from whoever is running the command, and the
working tree is left ready for a commit that nobody has approved yet. The plain
`bump` script is the one `init` already adds.

Or ask your agent: "wire the tooling scripts into package.json."

### Activate Biome

A fast formatter and baseline linter that runs beside ESLint. It covers
formatting and common ES style; the visual-density rules stay in ESLint.

Two things the config already handles, both of which abort Biome otherwise:
it excludes `.ai/`, because Biome 2.x reads the template copy still sitting in
`.ai/kit/tooling/biome/` as a second root config; and it sets `vcs.useIgnoreFile`,
which needs a git repository with a `.gitignore` present.

1. Install Biome:

```
npm install --save-dev --save-exact @biomejs/biome
```

2. Copy the config to your project root:

```
cp .ai/kit/tooling/biome/biome.json biome.json
```

3. Add an opt-in script to `package.json` (does NOT replace `lint`):

```json
{
  "scripts": {
    "lint:biome": "biome check .",
    "lint:biome:fix": "biome check --write ."
  }
}
```

4. Optional VSCode format-on-save (`.vscode/settings.json`):

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "biomejs.biome",
  "[javascript]": { "editor.defaultFormatter": "biomejs.biome" },
  "[json]": { "editor.defaultFormatter": "biomejs.biome" }
}
```

**Rules included:**

| Biome rule               | Coverage                                       |
| :----------------------- | :--------------------------------------------- |
| `formatter.lineWidth`    | 100 columns                                    |
| `useConst`               | No `let` for never-reassigned bindings         |
| `useTemplate`            | Template literals over string concatenation    |
| `useSingleVarDeclarator` | One declaration per `const` / `let` statement  |
| `noVar`                  | Forbid `var`                                   |
| `noUselessElse`          | Remove `else` after a guarded `return`         |
| `useArrowFunction`       | Prefer arrow functions for anonymous callbacks |
| `useConsistentArrayType` | `T[]` over `Array<T>` (TS)                     |

**Not covered: keep ESLint for these.** Checked against the Biome version the config's
`$schema` pins, with `preset: "all"`, the full catalog: none of the rules in the table above produce a diagnostic.

| SDG rule                                | Gap in Biome                                                                                |
| :-------------------------------------- | :------------------------------------------------------------------------------------------ |
| `local/semantic-spacing`                | No blank-line rhythm rule; the formatter keeps an existing blank line but never demands one |
| `local/blank-before-assertion`          | Same gap, applied to test bodies                                                            |
| `local/no-inline-assert`                | No rule for naming both sides of an assertion                                               |
| `local/no-boolean-comparison`           | `value === true` goes unreported                                                            |
| `local/duplicate-consecutive-statement` | A statement repeated verbatim on the next line goes unreported                              |

Or ask your agent: "wire Biome into my project."

### Activate line endings

Without a declaration in the repository, each machine's git config decides the
line endings, and a Windows checkout with `core.autocrlf` turns every text file
into CRLF while Linux and macOS keep LF. Hooks, linters, manifest hashes and
byte budgets then disagree with the files they read, and agents spend turns
normalizing what the repository should have settled.

`init` and `update` declare it for you:

| The project                                             | What the CLI writes                                                               | `eol` in `context.md` |
| :------------------------------------------------------ | :-------------------------------------------------------------------------------- | :-------------------- |
| Declares nothing                                        | A managed block in `.gitattributes` with LF, and `.editorconfig` if there is none | `lf`                  |
| Declares an ending in its own `.gitattributes`          | Nothing, and it removes its block if one is there                                 | that ending           |
| Declares an ending only in `.editorconfig`, under `[*]` | The block, with that ending, so git enforces it                                   | that ending           |

The block sits between `# >>> spec-driven-guide, managed block` and
`# <<< spec-driven-guide` and is rewritten whole on every run; lines outside
the markers are yours. The audit's Line Endings row reads `git ls-files --eol`
and warns, never fails, with the command for what is left:

1. Renormalize once, so the files already in git follow the rule, and commit
   that change alone:

```bash
git add --renormalize .
git commit -m "chore: one line ending, declared in the repository"
```

2. Refresh the working copy on any machine that checked the files out before
   the rule existed. Git does not rewrite files on disk when `.gitattributes`
   changes. Run it on a clean tree, since `git reset --hard` drops uncommitted
   work:

```bash
git rm --cached -r . -q
git reset --hard
```

Projects that must stay on CRLF (some Windows-only .NET solutions) declare
`* text=auto eol=crlf` outside the markers; the next `update` removes the
block and records `eol: crlf`. The point is that the repository declares an
ending, not which one it picks. Without the CLI, copy the two samples to the
project root and follow the same two steps.

### Audit the committed kit in CI

`.ai/kit/` is committed, so a pull request can change it. The `audit` compares
the kit and the manifest with the release the manifest pins, but only when the
CLI that runs it is that release; another version compares the kit with the
manifest alone and reports the release comparison as skipped. CI therefore
runs the pinned version, chosen so the pull request under audit cannot choose
its own auditor: `github-actions/kit-audit.yml` reads the pin from the base
branch, refuses a pin that is not a plain `x.y.z`, and installs that release
outside the checkout, where a package the pull request commits under
`node_modules/`, or its `.npmrc`, cannot stand in for it (`npx` run inside the
checkout would let them). It then runs
`audit --skip-hygiene --require kit,router`: `--require` turns a skipped Kit
Sync or Router Sync into a failure, and `--skip-hygiene` leaves out the
project's own `lint` and `test`, which its CI already runs. Copy it:

```
mkdir -p .github/workflows
cp .ai/kit/tooling/github-actions/kit-audit.yml .github/workflows/kit-audit.yml
```

A pull request that edits a kit file and its hash in the manifest together
fails here, naming the file. A kit with no manifest, or one the audit cannot
parse, fails too. A pull request that moves the pin forward, as an
update does, to a release from v12 on, is audited with that release, so every
kit file must match it, and the workflow announces the move. One that moves the
pin back, or to a release before v12, whose audit compares the kit with its own
manifest only, fails. The pin change shows in the manifest's diff, which the
`CODEOWNERS` recipe of the git-guard section puts in front of an owner.

### Merge `learned.md` by union (teams)

Two branches that each close a cycle with a lesson both add a line at the end
of `## Success Patterns` in `.ai/backlog/learned.md`, and git stops the merge on
that line every time. Git's `union` merge driver keeps both sides instead,
without conflict markers. Add one line to `.gitattributes` at the project root:

```
.ai/backlog/learned.md merge=union
```

- It is safe here only because each lesson is one line: union keeps every line
  of both sides, in order, so two one-line entries come out as two entries.
- Never on `troubleshoot.md`: its records span several nested lines, and union
  interleaves the lines of two records into one that belongs to neither.
- A line one branch deleted and the other kept comes back without a word. Read
  `learned.md` after the merge when either branch pruned it.
- The attribute is read by the git that runs the merge. A hosting service's
  merge button may not run it, and then the conflict shows up there as before.

Or ask your agent: "merge learned.md by union."

### Activate git-guard hook

`npx spec-driven-guide hooks --yes` registers the hook of step 1 in
`.claude/settings.json`, beside what the file already holds. The `ask`
permission and the steps after it stay yours to add.

The commit gate in `workflow.md` and the limits of an AI-Driven run in
`ai-driven.md` are advisory until a check outside the model holds them. These
pieces make them enforced on Claude Code; take any of them.

1. Register the hook and the `ask` permission in `.claude/settings.json`
   (shared with the team) or `~/.claude/settings.json` (yours alone):

```json
{
  "permissions": {
    "ask": ["Bash(git commit:*)", "PowerShell(git commit:*)"]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash|PowerShell",
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": [
              "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/git-guard.mjs"
            ],
            "onFailure": "block"
          }
        ]
      }
    ]
  }
}
```

- The `PreToolUse` hook refuses the commands in the table under
  `hooks/git-guard.mjs` above, the history rewrites only during an AI-Driven
  run. A harness or MCP server with another shell tool adds its name to the
  matcher; the hook reads the `command` of whatever tool it is given.
- `onFailure` refuses the command when the hook itself cannot run: the script is
  missing, crashes or times out. Without it, Claude Code lets the command pass.
  The cost is that a missing kit stops every shell command of the agent, so you
  run `npx spec-driven-guide restore` in your own terminal. It needs Claude Code
  2.1.295 or later, and the documentation does not say what an older release does
  with the field.
- `hooks --yes` leaves a hook that is already registered as it is. If yours has
  no `onFailure`, add the line yourself.
- The `ask` permission makes the harness ask you before every `git commit`,
  whatever the agent decided.

The `ask` permission also prompts on each local commit of an AI-Driven run,
which the run's approved package already signs off, so the run stops once per
epic until you answer. Either answer each prompt, or keep the `ask` rule in
`.claude/settings.local.json` (yours, unversioned) instead of the shared file
and take it out for the length of the run. The hook stays in place either way:
no package covers a push, a hard reset, or a merge other than the run's
closing fast-forward.

2. Optional, for unattended runs: a `Stop` hook that runs the test suite each
   time the agent ends a turn, and sends the agent back to work while the suite
   is red. Only exit code 2 does that, and the agent reads only stderr, so the
   command turns a failure into 2 and sends the output there. A plain
   `npm test` exits 1 and the turn ends anyway.

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "npm test --silent 1>&2 || exit 2"
          }
        ]
      }
    ]
  }
}
```

- Leave it out of a guided session: it also refuses a turn that ends to ask you
  a question or to hand you a Failure Report while the suite is red.
- After eight refusals in a row with no tool call between them, Claude Code
  ends the turn anyway.
- It costs one suite run per turn; skip it where the suite is slow.
- On Windows it needs Git Bash, the shell Claude Code runs the command in when
  it finds it. PowerShell cannot parse `1>&2`, so there the command exits 1 and
  refuses nothing.

3. Optional, for AI-Driven runs: `check-scope` in the git `pre-commit` hook,
   so a run's commit stages only what its impact map names. With husky, add
   the line to `.husky/pre-commit`:

```
node .ai/kit/tooling/scripts/check-scope.mjs || exit 1
```

Outside a run it warns on a guided cycle's path outside its map, or says it
skipped. `git-guard` refuses
`--no-verify` and `HUSKY=0`, so the agent cannot commit around it. The
shipped `husky/commit-msg` adds the `Scope-Map` trailer to each run commit.

4. Test without running a blocked command: pipe a payload into the hook. It
   exits 2 with `git-guard: blocked.` and the reason.

```
echo '{"tool_input":{"command":"git push"}}' | node .ai/kit/tooling/hooks/git-guard.mjs
```

5. Optional, on GitHub: a `.github/CODEOWNERS` that names an owner for the
   hooks, CI, the tooling, the tests, the kit and its manifest, so a pull
   request that changes a gate, or the text an agent obeys, waits for that
   owner's review. It binds only once branch protection, or a ruleset, turns
   on "Require review from Code Owners", a repository setting the developer
   turns on; without it the file is a list of names. A starting point, with
   your own owner and paths:

```
.ai/kit/                @your-team/governance
.ai/.sdg-manifest.json  @your-team/governance
AGENTS.md               @your-team/governance
.husky/                 @your-team/governance
.github/workflows/      @your-team/governance
```

6. Optional: keep the agent from reading secrets. `check-secrets` stops a
   credential from entering a commit; these rules stop it from entering the
   conversation. Claude Code holds a `deny` rule in every permission mode:

```json
{
  "permissions": {
    "deny": ["Read(./.env)", "Read(./.env.local)", "Read(./secrets/**)"]
  }
}
```

The rules cover the Read tool and some shell commands, such as `cat .env`. They
do not cover a script that opens the file itself, which takes the harness's
sandbox.

`init` and `update` never write these files. Harness configuration is the
developer's, so only the `hooks` command writes it, and only with `--yes`.

### Activate approval-guard hook

`npx spec-driven-guide hooks --yes` registers it beside `git-guard`. By hand,
add this entry to `hooks.PreToolUse` in `.claude/settings.json`:

```json
{
  "matcher": "Edit|Write|NotebookEdit",
  "hooks": [
    {
      "type": "command",
      "command": "node",
      "args": [
        "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/approval-guard.mjs"
      ],
      "onFailure": "block"
    }
  ]
}
```

- `onFailure` works as in the `git-guard` recipe above: a missing kit stops
  every edit of the agent, and you run `npx spec-driven-guide restore` in your
  own terminal.
- To let the agent edit with no cycle for a while, take the entry out. The hook
  has no switch of its own.

Test it in a project with no task in progress. It exits 2 with the reason:

```
echo '{"tool_input":{"file_path":"src/form.mjs"}}' | node .ai/kit/tooling/hooks/approval-guard.mjs
```

### Activate greeting hook

`npx spec-driven-guide hooks --yes` registers it beside the two guards. By hand,
add this entry to `hooks.SessionStart` in `.claude/settings.json`:

```json
{
  "matcher": "startup|clear",
  "hooks": [
    {
      "type": "command",
      "command": "node",
      "args": [
        "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/scripts/greet.mjs",
        "--session-start"
      ]
    }
  ]
}
```

- It hands the agent Cadija's opening line, the question about your name while it
  is unknown, and the language notice of a new project. Where Cadija is off, it
  says nothing.
- It runs when a conversation starts or is cleared, never when one is resumed.
- It has no `onFailure`: a hook that cannot run costs the greeting, and the
  conversation opens as usual.
- The name is asked in one conversation only. If you close it before the first
  reply, the agent does not ask again: tell it your name, or write `name:` under
  `## Developer` in `session.md`.

### Activate context-guard hook

The agent offers this recipe at session start while the hook is off. On a yes,
it takes step 1 and asks about the others. On a no, it writes
`context-guard: declined, <date>` under `## Mode` in `session.md` and does not
offer it again.

1. Register the hook in `.claude/settings.local.json` (yours, unversioned),
   because the limit is a personal choice. Merge it with the hooks already
   there. `.claude/settings.json` shares it with the team instead:

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": [
              "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/context-guard.mjs"
            ],
            "timeout": 10
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": [
              "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/context-guard.mjs"
            ],
            "timeout": 10
          }
        ]
      }
    ]
  }
}
```

2. Optional: keep long command outputs out of the conversation. Past the limit,
   Claude Code saves the output to a file and the agent gets a short preview and
   the path. The default is 30000 characters:

```json
{ "bashOutputMaxChars": 12000 }
```

3. Optional: compact the conversation when a warning goes unanswered. Set it
   above the hook's limit, so the handoff comes first. A window saved with
   `/autocompact` for one model wins over this one:

```json
{ "autoCompactWindow": 400000 }
```

4. Optional: turn off what this project does not use, before the conversation
   starts. A plugin takes `"enabledPlugins": { "<plugin>@<marketplace>": false }`
   in the same file, and an MCP server is toggled for the project in `/mcp`. A
   hook cannot do it halfway: what already loaded stays in the conversation, and
   a change to the tools sent up front discards the prompt cache.

The official pages: [hooks](https://code.claude.com/docs/en/hooks),
[settings](https://code.claude.com/docs/en/settings-reference),
[prompt caching](https://code.claude.com/docs/en/prompt-caching).

Test it with a limit any conversation passes: add `"env": {
"SDG_CONTEXT_LIMIT": "1000" }` to the same file, open a new session and send two
messages. The first has no answer to measure yet; on the second the agent
receives the warning and starts the handoff. Take the line out afterwards.

Or ask your agent: "wire the context-guard hook."

### Activate writing-lint hook

Advisory hook that scans Markdown writes against the lexicons in
`.ai/kit/skills/lexicon/`. Reports to stderr; never blocks the tool call.

It reads the harness hook payload from stdin, so it is registered rather than
copied. Nothing is written into a vendor directory: the script runs from where
the install already put it.

1. Register it as a `PostToolUse` hook in your **user-level** harness settings,
   `~/.claude/settings.json` for Claude Code, so no configuration file lands in
   the repository:

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit|MultiEdit",
        "hooks": [
          {
            "type": "command",
            "command": "node .ai/kit/tooling/hooks/writing-lint.mjs"
          }
        ]
      }
    ]
  }
}
```

2. A project-level `.claude/settings.json` works the same way and is your call.
   SDG takes no position on that directory: the managed `.gitignore` block
   leaves it alone, so a team that shares its settings commits them like any
   other file.

3. Test by editing a scoped file (e.g. `docs/test.md`) with a banned term.
   Stderr should show `<file>:<line> <class> (<language>): "<term>"`, plus
   `→ "<replacement>"` when the lexicon records one.

**Scope** (positive match): `src/assets/skills/*.md`, `src/content/**.md` and
`.mdx`, `docs/**.md`, `README*.md`, `CHANGELOG.md`.
**Excluded** (working state): `tasks.md`, `context.md`, `impact-map.md`,
`stack.md`, `troubleshoot.md`, `learned.md`, plus `writing-soul.md`,
`checklist-soul.md`, `CHANGELOG-archive.md` and the lexicon tree, which quote
banned instances by design.

**Adding a language**: drop `lexicon/<language>.md` next to the existing ones,
using the same `## Class` headings the soul declares. No code change.

Or ask your agent: "wire the writing-lint hook."

### Activate reviewer agent

Copy the adapter of the harness you use to the path it reads, renamed. Copy
it rather than linking it: a harness may not follow links, and the copy is
yours to tune.

| Harness        | Copy                        | To                                 |
| :------------- | :-------------------------- | :--------------------------------- |
| Claude Code    | `reviewer.claude-code.md`   | `.claude/agents/reviewer.md`       |
| Cursor         | `reviewer.cursor.md`        | `.cursor/agents/reviewer.md`       |
| GitHub Copilot | `reviewer.copilot.agent.md` | `.github/agents/reviewer.agent.md` |
| Gemini CLI     | `reviewer.gemini-cli.md`    | `.gemini/agents/reviewer.md`       |
| OpenCode       | `reviewer.opencode.md`      | `.opencode/agents/reviewer.md`     |
| Codex          | `reviewer.codex.toml`       | `.codex/agents/reviewer.toml`      |

1. Set the model. Only the Claude Code adapter names one, `sonnet`, because
   only Claude Code has a stable alias for it. The others ship on the parent's
   model, with a comment where the model goes: an ID the harness does not
   recognize falls back to the parent in silence, and the review then costs
   what it cost before.
2. Read-only is enforced by the harness everywhere except Codex. A Codex custom
   agent cannot narrow the parent's sandbox, so there the instructions ask for
   it and the sandbox you run Codex in is what holds it. The OpenCode
   adapter uses the V2 `permissions` list; OpenCode V1 reads a `permission` map
   instead (`edit: deny`, `bash: deny`).
3. Harnesses without agent files take one line of configuration instead.
   Hermes Agent sets the model of every subagent it delegates to, the reviewer
   included, in `~/.hermes/config.yaml`:

```yaml
delegation:
  model: "<a model one tier below the author's>"
```

4. The Claude Code adapter starts without the `CLAUDE.md` files
   (`omitClaudeMd`), and the instructions of every adapter tell the reviewer to
   skip the Session Start of `AGENTS.md` and `.ai/backlog/`: what the author
   wrote down about the change is the reading the review exists to check.
5. A harness with no subagents at all runs the review in a new session, with
   the same payload: the SPEC, `tmp/review.diff` and the new files.
6. Test by asking for the Review Gate on an [M] change: the agent writes
   `tmp/review.diff`, hands it to `reviewer`, and the report comes back as
   findings on two axes.

`init` never writes these paths, for the same reason it never writes the hook
configuration: harness directories are the developer's. When an upgrade changes
the template, compare your copy with it and carry over what you did not tune.

Or ask your agent: "activate the reviewer agent."
