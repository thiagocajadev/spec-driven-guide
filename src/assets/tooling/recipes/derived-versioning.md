# Derived versioning

## `github-actions/release-please.yml`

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

## Activate derived versioning (GitHub Actions)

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
