# The version bump and npm commands

## `scripts/bump.mjs`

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

## Wire scripts as npm commands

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
