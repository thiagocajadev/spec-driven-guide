# Merging learned.md in a team

## Merge `learned.md` by union (teams)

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
