# Migrating to v13: no LLM in the commit hook

v13 removes the LLM review that the shipped `pre-commit` could run on the staged diff, and the CLI command `gate` behind it. The secret check and the dependency check stay in the hook.

If you copied the hook from v6.2.2 or later and never set `SDG_GATE_LLM`, nothing changes in your commits.

## What changes

| Before                                                                  | Now                                                    |
| :---------------------------------------------------------------------- | :----------------------------------------------------- |
| `pre-commit` sent the staged diff to an LLM when `SDG_GATE_LLM` was set | It runs the secret and dependency checks, and stops    |
| `spec-driven-guide gate` built the prompt and read the verdict          | The command is gone, with its `--prompt` and `--check` |
| A command the CLI did not know printed a message and exited 0           | It prints the message to stderr and exits 1            |

Your own npm script called `gate`, or the `gate` command declared in `context.md`, has nothing to do with this one and stays as it is.

## Steps

1. Run `npx spec-driven-guide@13 update`, read the plan, then `npx spec-driven-guide@<version> update --yes` with the version the plan printed.
2. Look for the review in your hook. The update never edits a hook you copied:

```
git grep -nE "SDG_GATE_LLM|gate --prompt"
```

3. In `.husky/pre-commit`, delete everything from the line `# Review command. Uncomment one line` to the end of the file. The two checks above that line stay.

   A hook copied before v11.7 has no secret or dependency check, so replace the whole file with `.ai/kit/tooling/husky/pre-commit` instead.

   If you wrote lines of your own below the review, keep them: with the review off they never ran, because the hook ended before them, and from now on they do.

4. Remove `SDG_GATE_LLM` from your shell profile and from CI.
5. Remove any call to `spec-driven-guide gate` from your scripts and CI. It exits 1 now.

## If you leave the old hook as it is

- **With `SDG_GATE_LLM` empty**, the hook exits before the review, as it always did.
- **With it set**, and v13 as the CLI your project installs, the hook prints `could not build the review prompt` on each commit that adds or changes a file, and lets the commit through. No diff reaches the LLM. A project that keeps v12 in `node_modules` keeps the review until it updates that too.
- **A hook copied before v6.2.2** that calls `spec-driven-guide gate` refuses every commit that adds or changes a file. Replace it, as step 3 says.

## Where the review went

The review worth having runs before the commit, in a fresh context, and reads the approved SPEC beside the diff. `.ai/kit/skills/review.md` describes it, and the recipe "Activate reviewer agent" installs a read-only reviewer for your harness. It is in `.ai/kit/tooling/README.md`, or in `.ai/kit/tooling/recipes/reviewer-agent.md` where the kit has that folder.
