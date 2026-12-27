# Changelog

This file carries the releases of the current major. When the next major ships, these entries move to [docs/CHANGELOG-archive.md](docs/CHANGELOG-archive.md), which holds every earlier release back to v1.0.0.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **BREAKING CHANGE: your ok always opens the action.** Say "push it", and the agent pushes; say "pushes are free from now on" or "you can do everything on your own", and it stops asking. What waits for you is in one file, `.ai/backlog/guardrails.md`, which any agent reads and no update changes. The agent does the work you allowed and never hands the command back. [Migration to v15](docs/guides/MIGRATION-v15.md) has the steps.
- **One optional hook, for Claude Code and Codex.** `npx spec-driven-guide hooks --for <app>` turns it on and `--off` takes it out. It reads the same file before a command or an edit, is silent on what you allowed, and reminds an agent that forgot to ask or to record. It is off after the install. It does not see a click in a browser.

### Removed

- **BREAKING CHANGE: the hooks of Claude Code.** `git-guard`, which refused a push you had asked for, leaves with `approval-guard`, `shell-watch`, `browser-watch`, `guide-first`, `plan-reminder`, `context-guard` and the greeting hook. An update takes their entries out of the settings before it replaces the kit, and keeps yours. The install writes in no folder of an app. Without a hook, a habit in the memory of the app skipped the ok in 2 of 35 test runs, and in none of 52 with `guide-first` on.
- **BREAKING CHANGE: `npx spec-driven-guide permissions` and the reviewer adapters.** The permissions of an app are between you and the app. The reviewer is now one text for any harness that defines subagents in a file.

### Fixed

- **The agent no longer says that a push, a release or a merge is yours to run.** Six texts of the guide told it to hand the command back even after your ok.

## [14.9.0] - 2026-12-27

### Added

- **A change outside the repository waits for your ok too.** A setting in a dashboard, a DNS record or a form sent now enters the plan as a task, with how to undo it, and runs only after the approval. Reading there stays free. Such a change never takes the fast lane, and the agent asks for an ok only at a gate, with the plan in view.
- **The agent is told the phase at each message.** A cycle is on record from its SPEC, and in Claude Code `approval-guard` brings the agent one line as each turn starts: the phase and that nothing changes before your ok. A SPEC on record counts as no plan, so it opens no edit by itself. The tests cover the hook and the text, not yet how an agent behaves with them.
- **A request to change something outside the repository opens a cycle.** The router now sends it to the Spec Lane, even when it is one command. Played five times by an agent, the same request went from two changes made at once, with no plan, to five cycles that waited for the ok. It held on two more models, and a push you ask for is not sent to a SPEC.
- **The agent is warned when it acts in a browser before your ok.** In Claude Code, the new `browser-watch` hook comes on with the install. With no approved cycle, the first click, text or form of a turn in the browser tells the agent that reading is free and a change there waits for your ok. It never blocks, and the warning comes with the result of that first call. It does not see a browser driven by another server, such as Playwright.
- **The README says five things it left out.** SPEC and PLAN take one stop when only details are open, the ok of a BRIEF also commits, a project with no stack opens `land:`, in Claude Code what the app remembers of the project moves into `.ai/backlog/`, and every test ran in Claude Code on Windows, where a request that states every rule gets the same code at 3 times the cost. Its word limits rose to hold them, from 1030 to 1140 in all and from 450 to 530 on the open page.

### Fixed

- **`git-guard` refuses a commit that skips the hooks behind a quoted `&` or `;`.** `git commit --author="R&D <a@b.org>" -m x --no-verify` passed: only the message was blanked before the command was split, so the flag landed in a piece that no longer named git. The command is now also read as the shell reads it, with the separators inside quotes taken out.
- **A first install keeps your `.gitignore` whole.** In a project that never had the guide, your own `.claude/` or `.ai/backlog/` line was taken out with no message. A line an old release wrote now leaves only while a header of the guide is still in the file.
- **`plan-reminder` stays quiet right after your ok.** The app asks for the task list in the first step, before the record moves to the approved phase, so the reminder told the agent to cut the steps of the change you approved.
- **The `no-inline-assert` lint rule accepts `assert.fail("message")`.** A lone message was reported as a value to name.
- **The README says what a first install meets.** It shows `.claude/settings.json` among what is installed, asks for git, says that a hook holds an edit in Claude Code only, and points to the uninstall. It stays inside its word limit, so words were swapped, not added. The closing message of `init` now names the warnings on a command and on a browser, and that the memory of the app moves into the backlog, with how to keep it.
- **The pages say what was measured, and where.** The guardrails section now says that an instruction can be skipped, with two measured cases, and that every run was in Claude Code, on Windows. The harness page says that what is verified is that each harness loads the file. The evidence page lists three more things nobody has measured: another harness, an AI-Driven run and a change made through a browser.

## [14.8.0] - 2026-12-26

### Added

- **You wait once, not twice, when only details are open.** The agent shows the SPEC, its question, the answer it recommends and the plan in one message, and your ok accepts the whole. Another answer brings a corrected plan first. When the result itself is open, or the change is critical, the two stops stay. The agent takes the same time; [what the tests showed](docs/reference/CANON-EVAL.md#the-plan-beside-the-question).
- **A file written by a command no longer slips past your approval unseen.** `approval-guard` sees the edits of the agent, not the commands it runs in the terminal. The new `shell-watch` hook looks at the project after each command. If a file changed before your ok, the agent gets its name and is told to stop, show you the plan and say what already changed. It blocks no command and undoes nothing, since the change may be yours. In Claude Code, `init` and `update` turn it on, and one that cannot run holds no work. It also sees what `git revert`, `git cherry-pick` and `git am` commit, but not a command left running in the background.
- **The guide comes first, even where the app hides it.** Claude Code does not read `AGENTS.md` while a `CLAUDE.md` is in the project, so the agent worked as if there were no guide. The new `guide-first` hook sends it to the guide each time a conversation opens, is resumed or is compacted. In the tests the agent skipped the approval in 5 of 5 runs without the hook, and stopped for it in 10 of 10 with it. `init` and `update` turn it on in Claude Code. It blocks nothing.
- **What the app remembers no longer decides how the work runs.** The memory of the app, old conversations and your global rules can no longer skip a stop or widen the work. In the tests, a global rule that said "apply at once, with no plan" skipped the approval in 4 of 6 runs, and now in none of 5. A limit on cost, privacy or publishing, such as "only what is free", still counts, and your words in the chat come first.
- **What the app remembered moves into the project, and you are asked nothing.** When a conversation opens in Claude Code and the app has notes on this project, the agent first moves the useful ones into the guide. A rule of the project goes to `context.md`, and a preference of yours to `session.md`, which git never sees. A habit that skips your approval or does more than you asked stays out, and a password is never copied. The originals go to a folder beside the memory as the next conversation opens, never erased, and there is no command for you to allow. Where you have not allowed edits, Claude Code still asks about the edit of those two files. A large memory goes in parts, one per conversation. To turn it off, write `memory-cleanup: off` under `## Developer` in `session.md`.
- **The evaluation now measures how the agent works, not only what it delivers.** `eval:canon` tells how many steps it took to read the guide, what it opened twice, and whether it stopped, proved and closed as the guide asks. It can also run at another effort, or with one model that plans and another that writes the code. The first round compared the lighter guide with the one before it: [the results, with what failed](docs/reference/CANON-EVAL.md#the-lighter-guide).
- **A page tells why the guide goes the way it goes.** [Each direction and the test behind it](docs/reference/EVIDENCE.md), with what the tests turned down and what nobody has measured. A section of the harness page says [which model to start with](docs/reference/HARNESSES.md#which-model-to-start-with).

### Fixed

- **An install, an update or `clear` no longer deletes a file of yours in silence.** The guide now removes only what it can prove it wrote. Each of these was lost before, with no message:
  - your own `.ai/skills/`, `.ai/commands/`, `.ai/instructions/` or `.ai/tooling/`, on every install, and other files in `.ai/` on `clear`, even in a project that never had the guide;
  - an `AGENTS.md` of yours with the guide merged into it, or an old `CLAUDE.md` you had added rules to;
  - the lines of `.gitignore` after a block that lost its end marker, and a line of yours equal to one of the block;
  - the notes of the app's memory that the cleanup never handed over: they lost the index that led to them.
- **Your rules in `.gitattributes` win again.** The block of the guide was written last and overrode them. It now comes first, and the next update moves it.
- **`restore --dry-run` writes nothing.** It repaired the kit all the same.
- **A file with accents that is not saved as UTF-8 is left alone.** Rewriting it broke the accents. The command now names it.
- **`clear` removes the `AGENTS.md` of each package of a monorepo**, which kept pointing at a kit that was gone.
- **The guards refuse what they promise.** Each of these got past them:
  - a commit with `--no-verify` after a message with a line break, `;`, `&` or `|` in it;
  - a refused command split over two lines, such as `git \` and then `push`;
  - `git -c user.name="A B" push`, `git restore "."` and `gh api -X "DELETE"`;
  - a script that publishes, run from a subfolder, or from the folder `--prefix`, `-w` or a `cd` names;
  - a credential in a file git calls binary, such as one PowerShell saves in UTF-16;
  - an edit with no approved plan, by a link to the project or a path written as `/c/...`.
- **A check that read nothing, or could not finish, no longer passes.**
  - `audit` passed a test suite that failed after printing more than 1 MB, and a link inside `.ai/kit/` that leads to other files.
  - `update` said "Updated" when it could not write the manifest.
  - `check-citations` found no backlog in a project below the root of its repository, and stopped with an error on a cited file that was deleted and not staged.
  - `recall-backlog` found no `Dockerfile` and no path with an accent.
  - The CI of this repository compared each size limit of the guide with itself on a push.
  - `capture-ui` took the page of an error, such as a 404, for the screen, and wrote one image over another when two addresses gave the same name.
- **The commands do what they say.**
  - `npx spec-driven-guide --yes update` installed the guide in a folder called `update`. A command written after an option is now read as a command, and nothing is installed in a folder that does not exist.
  - The command a plan tells you to run names the folder you gave. Without it, it acted on the folder you were in.
  - `restore` says it puts back every file of the guide, `AGENTS.md` and the hooks among them. It said it repaired `.ai/kit/` alone.
  - `clear` keeps the kit and says why when it cannot write `settings.json`. It stopped halfway with a stack.
  - `init` in a folder of a larger repository follows the line ending and the `.editorconfig` of the folders above. It wrote its own over them.
  - `permissions` suggests the command alone. From `test: none, no suite yet` it made a rule of the words.
  - A manifest that holds no object, such as `null`, is reported as unreadable.
- **`bump` gives the right number, and writes all or nothing.**
  - It reads the commits since the last version tag. A tag of another kind hid a `feat:` and made it a patch.
  - The merge message git writes no longer counts as a patch, and a history over 1 MB is read.
  - A lockfile it cannot read stops it before the first write. It changed `package.json`, and running it again skipped a version.
  - It refuses a version such as `2.0.0-beta.1`, dates the release by your clock, keeps the indentation of your files, and takes a link at the end of the changelog for no text.
- **The lint rules no longer change what the code does.** `no-boolean-comparison` offers the new form and leaves the choice to you, since `undefined === false` is not `!undefined`. The two spacing rules leave a comment on the line it speaks of.
- **Small stops in the scripts and hooks.** A line of `requirements.txt` nobody can read is named with its number, `greet` answers through a link, `writing-lint` works from a subfolder, and two hooks keep their notes apart for each user of a shared machine.
- **The rules say one thing, and their examples pass their own lint.** Your agent was taught two answers to the same question:
  - the page on spacing showed `if (!x) throw ...` on one line and a `return` that builds an object, which the lint of the guide refuses, and its bad example of alignment was equal to the good one;
  - one page blocked a critical vulnerability in a dependency and another only one already exploited. Both now block the two kinds;
  - the border of a field had less contrast than the page promised when it sat on a gray surface. It is a little darker in the light theme;
  - the Dockerfile left the dependencies out, so an app that is not bundled fell at the start. It now carries them and a health check;
  - an ETag was to be made from an answer that changes on every request. It now leaves out the part that changes.
- **A subagent costs less of your plan.** The guide said when to open one, and not on which model or how long its report may be, so four readers could run on the most expensive one. The agent now opens as few as the work needs, on the smallest model that does the job, asks for a short report, and tells you before it starts more than one.
- **A long conversation no longer sends you to a new one.** The agent saved its handoff and asked you to open another session. The work now stays where it is: the agent saves the checkpoint, the app compacts the conversation, and the agent reads the checkpoint back and goes on. With `context-guard` on, it is reminded of both. An AI-Driven run also stays in one conversation. Only an app that cannot compact still asks you for a new one.
- **The guards of an AI-Driven run hold in its worktree.** In a worktree beside the project, a rebase and a file outside the plan passed unseen, and in one inside it a correct commit could be refused. The checks now read the session and the plan of the main checkout.
- **An AI-Driven run turns on the git hooks of its worktree.** With husky, a new worktree lacks the folder git reads the hooks from, so the commits of a run skipped every check and nothing said so. The run now copies the folder from the main checkout before its first commit.
- **A commit you approved no longer meets a false stop.** The Spec Lane cleared the task and the plan before the commit that reads them, so the warning of a file outside the plan never came, and `shell-watch` could tell the agent to stop. It now clears them after the commit.
- **`docs:`, `land:` and the update at session start go on after your ok.** Their pages left out the phase that opens the edits, or said nothing of the warning an update raises.
- **A finished AI-Driven run removes its branch and its worktree.** They stayed in the repository, one pair for each run.
- **Two pages no longer switch off the commit hooks of a project with husky.** They told you to point git at `.githooks/`, or to unset the setting husky uses. The first line is now only for a project with no `prepare` script that turns the hooks on, and the second only for the folder the guide created.
- **The READMEs say what happens to an `AGENTS.md` of your own, and when an update applies alone.** The guide goes to `AGENTS.sdg.md` and needs one line in your file. A patch or minor waits 7 days, and `SDG_AUTO_UPDATE=off` turns it off.
- **The concept guide, three migration guides and two recipes match the code again**: which request opens a BRIEF, what one approval leaves out, how to roll back, where a recipe is, and what the install turns on.
- **`clear` no longer leaves a project where every commit fails.** In a hook file of your own, `hooks --yes` printed a line to paste that called the kit with no check that it exists. The line now has the check, and `clear` names a git hook that would fail and removes nothing until you fix it.
- **`audit <folder>` stops instead of auditing another project.** It read the current folder and said nothing. It now says to run it inside the folder you named.
- **The help names what it left out**: the folder a command takes, `shell-watch`, and how to turn `--no-auto-update` back on. `--mode` and `--track` are still accepted and change nothing.
- **The agent now sees the report of `writing-lint`.** The hook wrote it where Claude Code shows it to nobody. It still blocks nothing.
- **Six pages say what was left out**: the hooks an update turns on and puts back, what they do not see, what a round of the canon evaluation skips, and what `hooks --yes` wires. A `perf:` commit now has its place in the changelog, under Fixed.
- **The audit no longer tells you to remove your own `AGENTS.md`.** In a git worktree inside the project, it took the router of the project itself for a leftover.
- **Two pairs of rules no longer contradict each other.** A flaky test in quarantine, with an owner and a date, is the one skip CI accepts. A secret reaches the process at runtime from the secret manager, never from plain text in a manifest.
- **A project may commit its `.env.example`.** The security skill refused the file that the `.gitignore` of the guide lets in. The file now holds names and no value, not even a test one. Any other `.env` file with values never goes in.
- **The git guard no longer refuses these, which are right.** What it refused around each one is still refused:
  - a delete inside the project in a PowerShell block, such as `if (Test-Path dist) { Remove-Item -Recurse -Force dist }`;
  - a delete with `&> /dev/null`, or of a folder with parentheses in quotes, such as `"app/(auth)"`;
  - `git restore --staged .`, which leaves your files as they are, and reading `core.hooksPath`;
  - `gh api -X GET` with fields, which only reads.
- **The git guard refuses a piped delete that names no folder of its own.** In `Get-ChildItem C:\x | Remove-Item -Recurse -ErrorAction SilentlyContinue` it took `SilentlyContinue` for the folder, and let the delete through.
- **The dependency check and the commit hooks no longer stop right work:**
  - `npm:^1.2.3` is asked by the name of the package. `portal:`, `jsr:`, `~/` and `.tgz` are named and not looked up, since npm does not serve them;
  - a `pyproject.toml` with an extra that cites the project itself passes, and the name of your project no longer goes to PyPI;
  - a manifest that starts with a byte order mark is read;
  - `commit-msg` lets git finish a merge that is no fast-forward, and takes `fixup!`, `squash!` and `amend!` before a valid subject;
  - `npm test` goes into `.husky/pre-push` only once the project has a test to run. Without one it refused every push. A line an earlier install wrote stays: take it out by hand if you have no test;
  - in the impact map, `src/**/*.ts` covers `src/a.ts`.
- **The lint rules and the audit no longer refuse right code:**
  - `eslint . --fix` no longer rewrites the kit in `.ai/`. If you already use the rules of the guide, add `sdgIgnores` to your `eslint.config.mjs`, as the recipe shows: the rules of the guide leave the kit alone without it, those of ESLint and Prettier do not;
  - the two rules on blank lines read a file with Windows line endings, and write in its ending. They now also name a blank line too many there;
  - an assertion with `await` counts as one for the line after it;
  - the rule for test files reads code only, never a snapshot, a JSON or a Python file;
  - `// Active users` in a test is no longer taken for `// Act`;
  - "Pinned by" takes a test of Cypress, one in `__tests__/` and one in `tests/`, such as `tests/login.rs`;
  - `run()`, `start()` and `init()` may spread their one call over many lines. A second statement, a ternary or an `if` block is still refused.
- **Each task loads only what it needs.** Measured on 248 sessions, about 8% of the cost was the texts of the guide and of the backlog, and part of it served nothing:
  - the agent reads what a task needs in one message, and reads nothing twice;
  - the queue opens only when you ask for it or at the close, and a SPEC reads of `learned.md`, `troubleshoot.md` and the queue only what `recall-backlog.mjs` prints: the entries on the files in play, and the titles of what else waits;
  - `docs:` no longer loads the code style, unless code changes or a page carries an example;
  - the table that explains the guardrails moved to the [concept guide](docs/concepts/SPEC-DRIVEN-GUIDE.md#guardrails), and the one of the ESLint rules to its recipe. No rule left: the stop after 3 identical errors, or 3 turns without progress, is now in Phase TEST.

## [14.7.0] - 2026-12-24

### Added

- **The guardrails come on when you install.** In Claude Code, `init` and `update` turn on `approval-guard`, the greeting and `plan-reminder` in `.claude/settings.json`, with no question. The rest of the file stays as it is. One that cannot run holds no work. An `approval-guard` entry you already had stays as it is, `onFailure` included. `git-guard` and the commit hooks still wait for `npx spec-driven-guide hooks --yes`.
- **A rule you give stays in your project.** Ask the agent to remember something, and it shows you the line and writes it in `.ai/backlog/context.md`, where git and your team see it. Before, it went to the memory of the app, which is lost with the machine.
- **A habit the app remembers no longer skips your approval.** With "apply it at once" saved in the memory of the app, the agent changed the code with no plan in 4 of 4 test runs. It now stops for your ok in 9 of 10, and `approval-guard` holds the edit when it does not.

### Changed

- **AI-Driven solves what it finds, and calls you once.** A problem outside the scope of an epic parked it, and you had to answer each one. It now becomes a new epic of the run, under the approval you already gave, and the run ends when a review of the whole branch finds nothing, or at the third one. A push, a release, money, secrets, data loss, a new dependency, a change to a guardrail and a choice only you can make still wait for you, all in the final report.
- **`approval-guard` waits for your message.** The agent writes down that you approved, so it could approve itself and edit in the same turn. The hook now opens the edits only after a message of yours that follows the plan. An ok given with a button counts too. It knows that a message came, not what it says. `CHANGELOG.md` is no longer free to edit before that.
- **Documentation is written in three levels.** The page keeps what you need to decide or to start. The detail goes inside `<details>`, and the full reference to a linked document. The writing skills also keep out of a document the versions and counts that go stale.
- **The README is shorter.** What shows on opening the page went from 737 to 410 words, in both languages. The rest is one click away.

### Fixed

- **`clear` leaves no empty settings file.** Where only the hooks of the guide were in `.claude/settings.json`, the file goes with them.

## [14.6.0] - 2026-12-24

### Added

- **One plan updates many projects.** A major waits for your word in each project, so the ones you do not open fall behind. `npx spec-driven-guide update --each <folder>` lists every project under a folder, its version and the guide of each major it crosses. With `--yes` it updates the clean ones, says why it skips the others, and commits nothing.
- **A command shows what Claude Code may run in your project.** Rules live in three files, and a missing one shows up as a question in the middle of the work. `npx spec-driven-guide permissions` lists each rule and its file, and prints the exact ones your `test`, `lint`, `build` and `gate` commands miss. It writes nothing, since what an agent may do is your decision.
- **A hook reminds the agent that a task list ends at your approval.** In an app that shows the plan as a list, the steps ran on to the change, as if your ok were not a stop. `npx spec-driven-guide hooks --yes` turns `plan-reminder` on, in Claude Code. It also asks for the title of the conversation, and it never blocks.
- **Each tooling recipe has a file of its own.** An agent that needed one recipe could read all of them, 82 KB in one README. `.ai/kit/tooling/README.md` is now a short index, and each recipe is a file under `recipes/`, the largest with 13 KB. The rules of the kit point straight at the one they mean.

### Changed

- **The plugin carries the new icon, version 15.0.4.** It shows the face of Cadija alone, which reads better at the small size of a list.
- **The code that wires the hooks is in five files, each on one concern.** It was one file of 772 lines. `npx spec-driven-guide hooks` and `clear` work as before.
- **Long code files are split, each file on one concern.** The reader of dependency manifests was one file of 2375 lines and is now fourteen, one per format. `git-guard` went from 1520 lines to eight files. The code that writes `AGENTS.md` and the starting files is in nine. The one behind `audit` is in seven. `check-ui` is in six. `check-dependencies` is in four. The one behind `update` is in three. The check that compares the kit with its source is in five. What each one does, and the command that runs it, stay the same.

### Fixed

- **A tool you ask only for yourself comes whole in the first task.** `land:` planned it like a team's product, so after eight approvals none of four test runs had anything to use. The first task is now the tool with its screen, in a page that opens with a double click, and the extras wait in the queue. The four runs of the final text delivered a tool that works. Still, open the page before you approve it, since the agent cannot always see the screen.
- **Cadija has every finger in the README and in the concept guide.** Her hands on the keyboard, on the box and at the wheel had one missing. The pictures and the five animations are drawn again.
- **The agent gives the conversation its title as it writes the SPEC.** The rule sat in one line at the end of `AGENTS.md`, and the agent often skipped it. Phase SPEC now opens with it. A title you chose stays as it is.
- **One command installs the plugin, from this project's own catalog.** The READMEs asked for two commands. They now give `claude plugin install spec-driven-guide --marketplace thiagocajadev/spec-driven-guide`, so a new version does not wait for Claude's directory. If you installed it from the directory, first remove that copy with `claude plugin uninstall spec-driven-guide@anthropic-plugin-directory`.

## [14.5.0] - 2026-12-24

### Added

- **A hook stops the agent from editing before your approval.** In Claude Code, `approval-guard` refuses a change to a project file while no approved plan is open, and the agent has to ask you first. `npx spec-driven-guide hooks --yes` turns it on together with `git-guard`. It catches a slip, not every path: the agent records your approval itself, and a file written by a shell command passes.
- **A hook hands the agent the greeting in each new conversation.** Some models skipped the step that says hello, asks your name and tells which language the project keeps. `npx spec-driven-guide hooks --yes` turns it on, in Claude Code. If it fails, the conversation opens without the greeting.

### Changed

- **Every delivery ends with a proposed next step.** The agent brings another problem it saw on the way, with its cause and the fix, or else the next item of your queue that can start, and asks whether to begin. Before, such a problem could end as a note, or go unsaid. It changes nothing without your ok.
- **`land:` goes straight to the proposal.** It asked you for the stack, the security level and who cuts the releases before it showed a plan. It now chooses what you left open, shows each choice in the proposal, and you approve or change it there. It stops earlier only for a doubt about the product itself.
- **The guide says when your agent is not reading it.** In a project with an `AGENTS.md` or a `CLAUDE.md` of its own, the install said the agent was ready, and `audit` passed with nobody reading the guide. The install now prints the exact line to add to each file, and `audit` fails until the lines are there. An audit that passed before can fail for this reason.
- **A short plan names every file in full.** Some plans said "a test, if one is missing", so you approved a change without knowing which files it touched.
- **The agent records your approval before it touches the code.** Some models edited first and wrote the task down later, so a session cut short in between left no trace of what you had approved. A plan still waiting for your ok now says so in `session.md`.

### Fixed

- **Removing the guide no longer locks Claude Code.** `clear` deleted the kit and left its hooks behind, so Claude Code refused every command and every edit. It now takes those hooks out of the settings first and leaves yours. If a project is already locked, run `npx spec-driven-guide clear --yes` again.
- **The pages promise only what the guide does.** The README says that most guardrails are instructions, and that the guards refuse only after you run `hooks --yes`. The cheat sheet no longer says that `audit` fails without a `README.md`, and a share of past commits with no recorded method left the concept guide.
- **The agent asks your name in the greeting itself.** The question came as a separate line at the end of the first reply, and some models left it out.
- **The help lists everything `hooks` turns on.** `npx spec-driven-guide --help` left the greeting out.
- **The README shows Cadija at work.** She types at a keyboard where she used to point with a baton, and hands over the finished box at the end of the page.
- **The line above a plan names the type of change again.** Since version 14.2.0, some models wrote the title of the change there, such as `BRIEF · Save button copy`, in place of `BRIEF · feat`. The plugin gets the same fix in version 15.0.3.
- **The Claude Code plugin no longer suggests running another package.** Version 15.0.0 mentioned the npm command after a larger delivery, and the Claude directory's policy check refused that version. Since version 15.0.1, it only links to the site, and its icon is now Cadija with the clipboard, on a background that shows on a dark screen.
- **The plugin's own text names no command and no agent file.** The Claude directory's check matches words, and refused version 15.0.1 for them. Version 15.0.2 asks for the same plan and approval in plain words. The commands to add it are in this repository's README.

## [14.4.0] - 2026-12-22

### Changed

- **The Claude Code plugin teaches the method and installs nothing.** It ran the npm package in each new project, which the Claude directory's rules do not fit. Its skill, `plan-first`, now shows a plan and waits for your yes, in any project.
  - If you have the plugin, new projects stop getting the guide on their own. Run `npx spec-driven-guide` in each one. Projects that have the guide keep it.
  - The plugin has its own version now, starting at 15.0.0, and a [privacy page](plugins/spec-driven-guide/PRIVACY.md).

### Fixed

- **The install page says who receives your name.** It said the name stays on your machine. It is saved only there, and your agent reads it to greet you, so the company behind your agent receives it.

## [14.3.0] - 2026-12-22

### Added

- **The plugin page says what leaves your machine.** It named only the npm registry. It now also names the registries the optional dependency check asks, and what it sends: the name of each package you add.
- **`--new-only` installs only in a new project.** With it, `npx spec-driven-guide` writes nothing where there are files or commits. The plugin uses it, so it never enters a project you did not name.

### Changed

- **The Claude Code plugin is text only.** It carried a copy of the kit and a script, and the Claude directory takes scripts from verified companies alone. Its skill now has the agent run the npm package at the plugin's exact version. The install needs a connection to npm, and the plugin fell from 116 files to 6.
- **`npx spec-driven-guide` installs at the root of the repository.** Run in a folder below it, it wrote `AGENTS.md` there, where an agent opened at the root does not read it. `init` still installs in the folder you run it in.

### Fixed

- **`npx spec-driven-guide` no longer deletes files it did not write.** In a project new to the guide, it removed your own `.ai/commands/`, `.ai/skills/` or `.ai/kit/`, and wrote over your own `AGENTS.sdg.md`. It now refuses and names what is in the way.
- **A second run says which file your agent reads.** From a folder below the root, it said the guide was there and not where.

## [14.2.0] - 2026-12-22

### Added

- **The agent solves now what it can.** It used to report a problem and leave it for later. The Resolve First rule has it solve what the approved work allows, and prepare the rest up to your yes.
  - When something cannot be done, it says what blocks it and brings up to three ways forward.
  - The approvals, the scope and the stop at the third failure still hold.
- **One command installs, and your agent takes it from there.** `npx spec-driven-guide` opened a menu and asked for a flavor, updates and your name. It now installs at once: `land:` proposes the flavor, and the agent asks your name.
  - Run it again and it writes nothing: it says what is installed and what you can do.
  - The package has no runtime dependency any more.
- **`init --dry-run` names every file.** Of the files at the root it named only `AGENTS.md`. It now runs the real install in a scratch copy and lists what it would create, change or remove.

### Changed

- **`clear` removes only with `--yes`, and keeps your backlog.** It asked twice in the terminal, then deleted everything. It now lists what would go. `--with-backlog` takes the backlog too.
- **`review` shows the update plan.** Its first choice reinstalled the kit, across a major version too, with no plan and no migration guide. It now writes nothing, as `update` does.

### Fixed

- **A command that refuses exits 1.** `init --quick` took a flavor that does not exist and wrote a router that points nowhere, and `restore` refused with exit 0. **A CI step that ignored a refused `restore` now fails.**
- **A manifest that does not parse is left alone.** An install replaced it with the defaults, and `update` said there was no install. Every command now stops and says how to bring it back from git.
- **An option the CLI does not know is named.** `--flaver mvc` installed the default flavor with no word, and so did `--flavor=mvc`, which now works.
- **`audit` passes in a new project with no `README.md`.** The install writes none, so a project failed on its first day. The check is now skipped there, as it is with no `CHANGELOG.md`; `--strict` still fails it.
- **A file the system will not write is named in one line.** The failure printed a stack of this package.
- **A new `init` keeps `--no-bump`.** It forgot the choice and added the bump script on the next install.
- **The quick reference and the project structure page are shorter.** Both explained the lifecycle and each file at length, again. They now keep the exact syntax and the facts, and link to the concept guide for the rest.
- **The concept guide is shorter, in both languages.** It opened with a sample conversation the README already shows, and said some rules twice. Each phase, lane and guardrail now has one short explanation.
- **The README is shorter, in both languages.** It carried a table of prefixes and a block about Cadija that the quick reference already has. One line now names the shortcuts, and a link opens the rest.
- **The Roadmap is one table.** Its second half told every release again in long paragraphs. Each row now says what the release brought in one line and links to its changelog entry or migration guide.
- **The reference, evaluation and migration pages read in short blocks.** Paragraphs and table cells ran past 300 characters. They are split into blocks and lists, with every number, source and command in place.
- **The README says what you need before how to install.** Node.js and the agent came after the commands. Cadija is now the logo and has her own section, and push and release read as a default you can change. In Portuguese, the agent is now "a agente".
- **Cadija's pocket square stays on one side.** The logo pose and the guardrails animation showed it on the other side of her jacket. The logo also shows her name badge.
- **On `derived`, the commit subject is the changelog entry.** The kit and the docs told you to put it in the commit body, which release-please drops. The body now keeps the why.
- **The docs say what the code does.** An audit of the pages found 20 false claims, all older than this version. They ranged from a hook step that left `pre-commit` empty to the reach of the evaluation agent.
- **The README warns about more of what an install rewrites.** It named only `.ai/kit/`, and edits to the `AGENTS.md` it created and to `scripts/bump.mjs` also went, with no message.
- **The quick reference explains what it only named:** what the hooks refuse and how to turn them off, what `clear` leaves, how to stop the automatic update in an installed project, and how to switch the flavor.
- **The plugin asks for Claude Code 2.1.277.** From 2.1.275 it installed, but Claude Code read `AGENTS.md` only two versions later. Its page now says how to remove it.
- **The setup skill reads the router file the installer names.** In a project with its own `AGENTS.md`, it opened that one instead of `AGENTS.sdg.md`.

## [14.1.0] - 2026-12-21

### Fixed

- **A divider separates the groups of a long answer.** Two topics split only by a bold line ran together in chat. Each group now has a real heading and a line before the next one.
- **The line above each answer is shorter.** It read `SDG · feat: · Fast lane · BRIEF`, and now reads `BRIEF · feat`: the step comes first and already says the lane.
- **A SPEC has a visual hierarchy.** Every part had the same weight in chat. The conclusion now comes first, then short sections, and last the file count, with a link to the full list. Where the app asks the question, the message no longer repeats it.

## [14.0.0] - 2026-12-21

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
  - [Migration to v14](docs/guides/MIGRATION-v14.md) has the steps.

### Fixed

- **The agent writes short full sentences, and each content gets its shape.** The chat read like a telegram, and long text turned into pages of bullets. No block passes three lines now, and a table, a list or an image comes in where it fits.
- **The README shows the Spec Lane before it explains it.** The first animation came after about 900 words. It now opens the page, the text fell from 2011 to under 1100 words, and a test keeps both languages that way.
