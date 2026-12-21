# Changelog

This file carries the releases of the current major. When the next major ships, these entries move to [docs/CHANGELOG-archive.md](docs/CHANGELOG-archive.md), which holds every earlier release back to v0.x.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Install the guide once in Claude Code, and every new project gets it.** You had to run the installer in each project. The `spec-driven-guide` plugin runs it on your first request to build something.
  - A project that already has files gets the guide when you ask, and a question installs nothing.
  - The guide still lives in the project, so whoever clones it gets it too.

### Changed

- **The installer needs one package less.** `init --quick` asks nothing, and still it loaded the package that draws the questions and one that trims text. The first now loads only when a question appears, and the second left.

### Removed

- **BREAKING: the `fast-lane` plugin gives way to the whole guide.** Two plugins asked you to choose before you knew either, and the Fast Lane is already inside the guide, no longer offered alone. If you installed it, switch:
  - `claude plugin uninstall fast-lane@spec-driven-guide`
  - `claude plugin marketplace update spec-driven-guide`
  - `claude plugin install spec-driven-guide@spec-driven-guide`

### Fixed

- **The agent writes in short blocks, and each content gets its shape.** The three-line limit left out changelog entries and chat, and long text turned into pages of bullets. It now covers both, and `writing-soul.md` says when to use a table, a list or an image.
- **The README shows the Spec Lane before it explains it.** The first animation came after about 900 words. It now opens the page, the text fell from 2011 to under 1100 words, and a test keeps both languages that way.

## [13.3.0] - 2026-12-21

### Added

- **You say what you want, and the guide finds the cycle.** The docs opened with a table of prefixes, so a newcomer thought one was required. A plain request in any language now gets its cycle and its lane, and one line under the banner says how the agent read it, which you correct in plain words. A question or a loose idea gets an answer and an offer to start, with no cycle opened. `spec <request>` and `brief <request>` name the lane, and a critical change asked as a `brief` still opens the SPEC. Every stop ends by saying what comes next and what to reply. The prefixes work as before, and the AI-Driven mode, a release and a push still start only when you ask.

- **The agent opens each conversation with a hello, by your name.** A new project greets you as Cadija, the agent of the README, with "Oi" when you write in Portuguese and "Hello" in English, and with a different line each time. Your name comes from Git, or she asks once, and it stays on your machine. On bad news she says only the hello, and her name never enters code, commits or docs. A project you already have keeps its own greeting: ask the agent to turn Cadija on. Whoever prefers something more serious says "turn Cadija off", and only their machine stops greeting.

- **A project keeps one language, whatever it is, and declares it in one line.** The guide wrote every project in English unless you asked for another language in each task. In a new project the agent now says, in the first conversation, which language docs, screen text and commits stay in, and writes `language:` in `context.md`, so the whole team follows it. It takes the language the project's docs already use, or yours when there are none. Code stays in English. A project you already have stays as it is until you ask, for example with "this project is in Japanese".

### Changed

- **The setup asks only what to call you, and your name stays out of the files the team shares.** It used to ask for a name and a role, wrote both in `context.md` and in the manifest, and guessed the language of the greeting from `package.json`. The name now goes to `session.md`, which Git ignores, and the agent writes to each person in the language they write in. It also keeps the accents, where "João" used to become "Joao", and says so when it cannot use what you typed. The next update takes the old name out of the manifest and leaves your `context.md` as it is.

- **The characters are no longer under the ISC license.** That holds for Cadija, Thiago and any character who joins them later. The code and the guide stay under ISC, and you can still talk with Cadija in any project, commercial ones included. Using the characters in another product or brand now needs permission. `CHARACTERS.md`, which also ships in the npm package, says what you can do without asking. Releases already published keep the license they came with.

### Fixed

- **An update says it worked, and blames only what it broke.** In a project with a gap of its own, `update --yes` ended on "PROJECT DRIFT" and exited 1, so a good update looked broken. It now ends on "Updated to v" and the version, names the gaps that were already there, and exits 1 only when a check that passed before fails now. It no longer warns, halfway through, how to go back to the old release, nor welcomes you as a newcomer, and the menu names the command that updates the project instead of `npm install -g`.

- **The guide's own instructions are in English only.** The interface skill carried a table of Portuguese screen texts, with part of the instructions in Portuguese too. One rule that holds in any language takes its place.

## [13.2.0] - 2026-12-20

### Added

- **Parallel code respects a service's limit with several users at once.** An agent asked for speed capped the calls inside the function, so each user got a cap of their own and two together passed the service's limit. `performance.md` now says that a limit belongs to the resource and is shared by every call, and asks for a test with three calls at once and one right after a failure. In 36 measured runs of one model on three small projects, the solutions that broke with three calls at once went from 12 of 18 to none.

## [13.1.0] - 2026-12-19

### Added

- **The TEST report shows the evidence for each checklist item.** A guided cycle could report an item as passed with nothing behind it. Each item now carries the command run and what it printed, or the screenshot, and an item without either is reported as not verified.

- **`context.md` declares how to run a single test file.** The new `test one:` line saves the agent from running the whole suite, or searching for the command, on every attempt, and the project structure reference lists it. An existing `context.md` is never rewritten, so add the line yourself.

- **A recipe keeps the agent from reading your secrets.** The kit stopped a credential from entering a commit and said nothing about the agent opening `.env`. The `git-guard` section of `tooling/README.md` now carries the `deny` rules for Claude Code, and names what they leave open: a script that reads the file itself.

### Fixed

- **`git-guard` refuses the command when the guard itself cannot run.** Claude Code lets a command pass when its hook is missing, crashes or times out, so a broken kit left `git push` unguarded. `npx spec-driven-guide hooks --yes` now registers the hook with `"onFailure": "block"`.
  - **Already registered**: the command leaves your entry as it is, so add the line yourself.
  - **The cost**: with the kit missing, every shell command of the agent is refused until you run `npx spec-driven-guide restore` in your own terminal.
  - **Version**: the field needs Claude Code 2.1.295 or later.

- **The `Stop` hook recipe sends the agent back when the suite is red.** It ran `npm test --silent`, which exits 1 on a failure, and Claude Code only acts on 2, so the turn ended anyway. The recipe now exits 2, says when to leave it out, and hands the agent the output.

## [13.0.2] - 2026-12-19

### Fixed

- **The third mode is written AI-Driven, like Spec Lane and Fast Lane.** The docs, the instructions and the messages of `git-guard` and `check-scope` wrote it in lowercase, which read as a typo. What you type stays the same: `ai-driven` after a prefix, or `ai-driven on`.

## [13.0.1] - 2026-12-19

### Fixed

- **The migration guide to v13 covers a hook copied before v6.2.2.** That hook has no `SDG_GATE_LLM` line, so the guide's search missed it. Once it calls `spec-driven-guide gate`, it refuses every commit that adds or changes a file, and the guide now says to replace it.

- **The docs and `--help` say what each command does today.** `narrative` checks the package's own code, not the changelog; `review` lists the instruction files a release changes; `clear` removes the router too. The README no longer calls the project early development.

## [13.0.0] - 2026-12-19

### Changed

- **BREAKING: the CLI exits 1 on a command it does not know.** It exited 0, so a script with a typo passed, and `spec-driven-guide gate` would now have passed without reading anything. The message goes to stderr.

### Removed

- **BREAKING: the LLM review of the commit hook leaves the package, with the CLI command `gate`.** The shipped `pre-commit` keeps the secret and dependency checks and starts no LLM. The review was off by default; a project that never set `SDG_GATE_LLM` sees no change.
  - **A hook copied before v13** keeps working. With the review turned on, it warns that it could not build the prompt and lets the commit through.
  - **What to remove by hand**: [Migration to v13](docs/guides/MIGRATION-v13.md) names the lines.
