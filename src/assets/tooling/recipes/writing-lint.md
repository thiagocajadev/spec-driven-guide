# writing-lint

## `scripts/writing-lint.mjs`

Checks Markdown against the lexicons that ship beside the writing soul, and
prints each hit as `<file>:<line> <class> (<language>): "<term>"`, plus
`→ "<replacement>"` when the lexicon records one.

```bash
node .ai/kit/tooling/scripts/writing-lint.mjs docs/page.md README.md
node .ai/kit/tooling/scripts/writing-lint.mjs --unreleased
```

`--unreleased` reads what waits at the top of `CHANGELOG.md`; `end:` runs it. The
exit code is always 0: a hit is a sentence to read again.

The rules live in `skills/writing-soul.md`, in English. The instances live in
`skills/lexicon/<language>.md`, one file per language, and the script loads every
lexicon it finds, from `.ai/kit/skills/lexicon/` or `src/assets/skills/lexicon/`.
When none resolves, it says so and names every path it tried, because a run that
loaded no list proves nothing.

A term matches on Unicode word boundaries, in `scripts/term-matcher.mjs`: a term
that starts or ends with a letter or digit matches only where the character
beside it is neither, in every language, and a term that starts and ends in
punctuation matches anywhere.

What the lexicon catches is measured, in the spec-driven-guide repository:
`scripts/fixtures/padded-text.en.md` and `padded-text.pt-BR.md` hold at least
thirty padded sentences each, and a test in `writing-lint.test.mjs` asserts that
each one is flagged by its language's entries, or that the fixture excludes it as
`exclude: <sentence> | <reason>` when an entry would fire on accurate prose.

**Adding a language**: drop `lexicon/<language>.md` next to the existing ones,
using the same `## Class` headings the soul declares. No code change.
