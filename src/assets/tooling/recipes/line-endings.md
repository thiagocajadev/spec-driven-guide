# Line endings

## `line-endings/sdg.gitattributes` and `line-endings/sdg.editorconfig`

One line-ending policy for git and for the editor: every text file is LF,
except `.bat` and `.cmd`, which `cmd.exe` reads as CRLF, and binaries, which
are never touched. A test keeps the two samples on the same policy. `init` and
`update` write the first into a managed block of `.gitattributes` and the
second where a project has no `.editorconfig`; see "Activate line endings".

## Activate line endings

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
