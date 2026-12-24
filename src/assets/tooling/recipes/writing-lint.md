# writing-lint

## `hooks/writing-lint.mjs`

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

## Activate writing-lint hook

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
