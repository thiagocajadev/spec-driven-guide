# The kit audit in CI

## Audit the committed kit in CI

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
`CODEOWNERS` recipe of [git-guard](git-guard.md) puts in front of an owner.
