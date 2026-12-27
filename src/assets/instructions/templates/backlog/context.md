# {{PROJECT_NAME}}: [what this project does in one sentence]

stack: {{STACK}}
pattern: [architecture pattern]
entry: [main entry point file]

## Commands

> Phase TEST runs these by name. Without them the agent rediscovers the build on every cycle.

test: [command that runs the full suite]
test one: [command that runs a single test file, with `<path>` where the file goes, or `none`]
lint: [command that lints and auto-fixes]
build: [command that produces the artifact, or `none`]
gate: [the full CI gate, if the project has one, or `none`]
release: [`derived` if CI computes the version from the commits, `manual` if a maintainer runs the bump locally. See `versioning.md`, `VersionControl`.]
bump: [on `manual`, the command that bumps the version, such as `npm run bump <type>`; otherwise `none`]
eol: [written by `init` and `update`: `lf`, or the `crlf` the project's own `.gitattributes` declares. Write in that ending and never add code that converts between endings.]
language: [undeclared]. What people read follows it: docs, changelog entries, screen text and commit descriptions. Code, names, comments, tests, commit types and changelog section names stay in English.

## Decisions

- [decision]: [rationale]

## Tooling (optional)

Pre-made scripts live in `.ai/kit/tooling/`. In Claude Code, `approval-guard`, `shell-watch`, `browser-watch`, the greeting, `guide-first` and `plan-reminder` come on with the install. The rest waits for a request.
Ask the agent: "set up husky hooks", "wire the bump script".
See `.ai/kit/tooling/README.md` for inventory.

## Partner

<!-- `agent: Cadija` greets each developer by name at the start of a conversation, and is on in new projects. The team shares this line: write it to turn her on, delete it to turn her off for everyone. One person turns her off for themself in `session.md`. -->

agent: Cadija

Write to each developer in the language they write in.
