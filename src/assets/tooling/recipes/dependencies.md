# The dependency check

## `scripts/check-dependencies.mjs`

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
  target, and `npm:^1.2.3`, a plain version to Yarn, pnpm and Bun, by its own
  name. A path, git, workspace, `portal:`, `jsr:` or local archive (`.tgz`) spec
  is named and not looked up, and so is a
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
  it in the repository, is named and not looked up; so is the project's own
  name, which an extra may cite (`all = ["app[dev]"]`); so is a `[project]` name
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
