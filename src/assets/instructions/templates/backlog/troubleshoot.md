# Troubleshooting & RCA Logs

> Persistent repository for failure records, Root Cause Analysis (RCA), and technical debt.
> Loaded whole during `fix:` cycles to prevent regression. Phase SPEC of every cycle recalls the
> entries on the files in play (`recall-backlog.mjs`), so every entry names the files it concerns
> by path.

## Failure Records (RCA)

- [date] [topic]: [what failed, why, and the "gotcha" to avoid]. Files: [paths]. Pinned by: [test file and test name]

## Technical Debt & Risks

- [topic]: [known limitation or fragile area]. Files: [paths]
