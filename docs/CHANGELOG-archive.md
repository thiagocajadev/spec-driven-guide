# Changelog archive

> Historical entries retired from the main `CHANGELOG.md`, newest first. The entries of a major move here once the next major ships.
> Wording is kept as originally written, including legacy paths (`.ai-backlog/`, `.ai/skill/`) and retired vocabulary ("Engineering Laws", "DNA-GATE", "PreStartGate", "EnforcementChecklist"). A claim here describes the release that shipped it, not the CLI as it stands today.
> Some links point at files that later releases moved or deleted, such as `staff-dna.md`, the `idioms/` tree and documents merged into others. They are left in place because the entry that names them is the record of why they went away.
> The main [../CHANGELOG.md](../CHANGELOG.md) carries the current major.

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

- **You wait once, not twice, when only details are open.** The agent shows the SPEC, its question, the answer it recommends and the plan in one message, and your ok accepts the whole. Another answer brings a corrected plan first. When the result itself is open, or the change is critical, the two stops stay. The agent takes the same time; [what the tests showed](reference/CANON-EVAL.md#the-plan-beside-the-question).
- **A file written by a command no longer slips past your approval unseen.** `approval-guard` sees the edits of the agent, not the commands it runs in the terminal. The new `shell-watch` hook looks at the project after each command. If a file changed before your ok, the agent gets its name and is told to stop, show you the plan and say what already changed. It blocks no command and undoes nothing, since the change may be yours. In Claude Code, `init` and `update` turn it on, and one that cannot run holds no work. It also sees what `git revert`, `git cherry-pick` and `git am` commit, but not a command left running in the background.
- **The guide comes first, even where the app hides it.** Claude Code does not read `AGENTS.md` while a `CLAUDE.md` is in the project, so the agent worked as if there were no guide. The new `guide-first` hook sends it to the guide each time a conversation opens, is resumed or is compacted. In the tests the agent skipped the approval in 5 of 5 runs without the hook, and stopped for it in 10 of 10 with it. `init` and `update` turn it on in Claude Code. It blocks nothing.
- **What the app remembers no longer decides how the work runs.** The memory of the app, old conversations and your global rules can no longer skip a stop or widen the work. In the tests, a global rule that said "apply at once, with no plan" skipped the approval in 4 of 6 runs, and now in none of 5. A limit on cost, privacy or publishing, such as "only what is free", still counts, and your words in the chat come first.
- **What the app remembered moves into the project, and you are asked nothing.** When a conversation opens in Claude Code and the app has notes on this project, the agent first moves the useful ones into the guide. A rule of the project goes to `context.md`, and a preference of yours to `session.md`, which git never sees. A habit that skips your approval or does more than you asked stays out, and a password is never copied. The originals go to a folder beside the memory as the next conversation opens, never erased, and there is no command for you to allow. Where you have not allowed edits, Claude Code still asks about the edit of those two files. A large memory goes in parts, one per conversation. To turn it off, write `memory-cleanup: off` under `## Developer` in `session.md`.
- **The evaluation now measures how the agent works, not only what it delivers.** `eval:canon` tells how many steps it took to read the guide, what it opened twice, and whether it stopped, proved and closed as the guide asks. It can also run at another effort, or with one model that plans and another that writes the code. The first round compared the lighter guide with the one before it: [the results, with what failed](reference/CANON-EVAL.md#the-lighter-guide).
- **A page tells why the guide goes the way it goes.** [Each direction and the test behind it](reference/EVIDENCE.md), with what the tests turned down and what nobody has measured. A section of the harness page says [which model to start with](reference/HARNESSES.md#which-model-to-start-with).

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
  - the table that explains the guardrails moved to the [concept guide](concepts/SPEC-DRIVEN-GUIDE.md#guardrails), and the one of the ESLint rules to its recipe. No rule left: the stop after 3 identical errors, or 3 turns without progress, is now in Phase TEST.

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
  - The plugin has its own version now, starting at 15.0.0, and a [privacy page](../plugins/spec-driven-guide/PRIVACY.md).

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
  - [Migration to v14](guides/MIGRATION-v14.md) has the steps.

### Fixed

- **The agent writes short full sentences, and each content gets its shape.** The chat read like a telegram, and long text turned into pages of bullets. No block passes three lines now, and a table, a list or an image comes in where it fits.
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
  - **What to remove by hand**: [Migration to v13](guides/MIGRATION-v13.md) names the lines.

## [12.5.1] - 2026-12-19

### Fixed

- **`check-dependencies` no longer asks npm about the packages of your own repository.** A workspace sibling written as `^1.0.0` was looked up on the public registry, which disclosed its name and refused the commit. It is now named and left alone.
  - **`.npmrc`**: the one nearest to the `package.json` applies. Before, only the root's did, so a subfolder with a private registry had its names sent to the public one.
  - **Old names**: a package with capitals, such as `JSONStream`, is asked about instead of refused.

- **`check-dependencies` sees a private Python index wherever pip or uv keeps it.** It read only the manifest, so a company index set in `pip.conf`, `uv.toml` or `PIP_INDEX_URL` went unseen, and the private names were asked of PyPI. The file is now skipped with the reason, and the address is never printed.
  - **uv**: a package that `[tool.uv.sources]` takes from a path, git or the workspace is named and left alone, and the settings of a `pyproject.toml` above the file count too.
  - **Requirements files**: every option of a line counts, not only the first.
  - **What it still does not read**: the [tooling README](../src/assets/tooling/README.md) lists each case.

- **`check-dependencies` follows a Maven parent and a git address that moved.** A module whose parent `pom.xml` names the company repository had its private names asked of Maven Central. The parent is now read, and its own parent, as long as they are in the repository.
  - **Cargo and Poetry**: a dependency moved from one git address, path or URL to another is reported as new, because the name is the same and the code is not. The address is not printed.

- **`init` warns about every file that hides `AGENTS.md` from Claude Code.** It looked only at the `CLAUDE.md` in the root, so a project with `.claude/CLAUDE.md` or `CLAUDE.local.md` ran without the router and nobody was told. The warning now names the file and the line to add.
  - **One import is enough**: `@AGENTS.md` in any of the three, or `@../AGENTS.md` inside `.claude/`, keeps it silent.
  - **Links**: a `CLAUDE.md` that links to `AGENTS.md` no longer warns.

## [12.5.0] - 2026-12-19

### Added

- **A change to the kit can now be scored by what the agent delivers.** The byte ceilings said how much text the agent loads, and nothing said whether the text helps. `npm run eval:canon`, in this repository, plays six fixed requests with a headless Claude Code and grades the files, the commits and the reply.
  - **Score**: 10 of 12 runs passed in the first round, and 12 of 12 with the kit of this release, for 0.80 USD at list price.
  - **Billing**: it runs only on a Claude subscription and passes no API key on.
  - **Method and scores**: [Canon evaluation](reference/CANON-EVAL.md).

- **The agent titles a conversation you left without a name.** At the first BRIEF or SPEC it becomes `BRIEF - <up to five words>` or `SPEC - <up to five words>`, so a list of conversations says what each one holds.
  - **Your titles**: a title you wrote stays.
  - **Where it works**: only where the harness lets the agent rename. Elsewhere the agent says nothing. [Who can name a conversation](reference/HARNESSES.md#who-can-name-a-conversation) lists each harness.
  - **Cost**: the router shortened other sentences, so no load grew past its ceiling.

- **Closing a cycle loads 44% less text.** `end:` loaded both writing skills to write one changelog entry, 52,019 bytes in all. It now loads 28,926: `sdg-end.md` holds the voice of an entry and runs `writing-lint` on it. The skills still load when END writes a README, a guide or a migration.

- **The Fast Lane works without the kit, as a Claude Code plugin.** Trying the lane meant installing the whole kit. The plugin carries one skill, and when a change outgrows the lane the agent stops and names `npx spec-driven-guide init`.
  - **Install**: `claude plugin marketplace add thiagocajadev/spec-driven-guide`, then `claude plugin install fast-lane@spec-driven-guide`.
  - **One source**: `npm run build:plugin` writes the skill from `fast-lane.md`, and a test fails when the two differ.

- **One command wires `git-guard` and the commit hooks.** Each one was a recipe to follow by hand, so most projects ran without them. `npx spec-driven-guide hooks` shows what it would write, and `--yes` writes it.
  - **`git-guard`**: one entry in `.claude/settings.json`, beside what the file already holds.
  - **Commit hooks**: they go into `.husky/` where the project uses husky, and into a new `.githooks/` elsewhere, with no dependency to install. Each file calls the kit's hook, so an update reaches it.
  - **What you already have stays**: the command never changes a hook, a `prepare` script or a settings file it cannot read. It prints the line for you to add.

### Changed

- **A request with no prefix goes straight to its first stop.** The router told the agent to ask which prefix you meant, and in every measured run it picked one instead. Now the rule says so: the agent picks the prefix that fits and names it in the banner, and you correct it at the BRIEF or the SPEC. In doubt, it asks.

### Removed

- **The kit no longer carries a SQLFluff config.** It needed Python and a setup by hand, and part of its keys were not ones SQLFluff documents. `sql-style.md` keeps the same rules, and the agent follows them when it writes SQL.
  - **Your projects**: a `.sqlfluff` you copied to your root stays yours, and the kit no longer maintains it.

- **`prune-backlog.mjs` is gone.** It trimmed the `## Done` list of `tasks.md`, which END stopped writing. Delete a list an older release left behind by hand.
  - **Your projects**: the update removes a `package.json` script that only runs it, such as `prune`, and says which one. A script that also does something else stays, and the update names it.

### Fixed

- **The npm page shows the English README on every publish.** npm shows the first root file that matches `README.*`, which was the Portuguese one, so each release needed a package built by hand. The Portuguese README now lives in `docs/README.pt-BR.md`, and a plain `npm publish` shows the right page.
  - **Old links**: a link to `README.pt-BR.md` at the root of the repository no longer opens.
  - **Your projects**: `writing-readme.md` tells the agent to keep translations in `docs/` when the project publishes on npm.

- **The harness page and the `check-dependencies` text say only what their sources say.** Each harness row was read again on its vendor's page, and each sentence about the dependency check was matched to the code. What a page did not support left the text.
  - **Claude Code**: a `.claude/CLAUDE.md` hides `AGENTS.md` too, and the setting `claude-md-and-agents-md`, in your personal settings, reads both files with no `@AGENTS.md` line.
  - **`check-dependencies`**: the text now names the cases where a private name is still asked of the public registry, such as an npm workspace sibling or an index in `pip.conf`. It also says that a subfolder's own `.npmrc` does not apply.

- **The concept guide has a Portuguese version.** The guardrails table had left the READMEs for a guide that existed only in English, so a Portuguese reader lost it. `docs/concepts/SPEC-DRIVEN-GUIDE.pt-BR.md` carries the whole guide, and the Portuguese README links to it. A test fails when only one of the two changes its sections, names or numbers.

- **`update --auto` protects every file it writes.** An install can write `.gitattributes`, `.editorconfig` and the `eol` line of `.ai/backlog/context.md`, and the list of protected files left the three out. An uncommitted edit in one of them did not hold the update back, and a rollback did not restore it.

- **Every page of the documentation was checked against the code.** The ESLint recipe in `tooling/README.md` failed as written, because its import lacked the `./`.
  - **Tooling**: the copied `pre-commit` was called inert, and it refuses a credential or an unknown dependency from the first commit.
  - **Quick reference**: `audit --require` was missing, and `clear` now says it removes your backlog.
  - **Migrations**: the v8, v10 and v11 guides now say that the kit is committed since v12, and the v12 guide names every file to add.
  - **Roadmap**: it stopped at v11.4 and now reaches v12.

- **The harness page says when a personal `CLAUDE.md` hides `AGENTS.md`.** With the default settings of Claude Code it does not. It does in a project below the home folder started with `--setting-sources project`, and [the page](reference/HARNESSES.md#a-personal-claudemd-in-claude-code) gives the flag that avoids it.

## [12.4.0] - 2026-12-19

### Added

- **Routine changes take one approval.** Every request went through the same four approvals, whatever its size. A `feat:`, `fix:` or `docs:` that is routine, small and not critical now takes the Fast Lane, where the developer approves once.
  - **Steps**: the five phases combined into three. BRIEF joins SPEC and PLAN in three lines for approval, MAKE joins CODE and TEST, and END commits the change locally.
  - **Size**: up to 8 files and about 200 lines. Of 636 past changes in seven small projects, 52% fit.
  - **Critical changes**: security, performance, stored data, money, a new dependency or a public contract take the Spec Lane, the new name of the five-phase cycle.
  - **Checks**: hooks, lint, tests, the gate and `check-scope` run as before, and the agent opens the app when the change is visual.
  - **Spec Lane every time**: a developer asks for it in chat, and the agent records it in that developer's local `session.md`.
  - **Stricter projects**: a rule of the project that asks for more, such as a review for every change, wins over the lane.
  - **Instructions loaded**: `fast-lane.md` replaces `workflow.md`, the command file and the END skills. Under 8 KB, 20 KB when the change adds logic, or 32 KB when it writes public text. The Spec Lane loads about 67 KB.

- **The kit warns when a conversation grows too long.** Every request sends the whole conversation again. In one that reached 880 thousand tokens, 94% of the rereading came after the first 300 thousand, and nothing had warned anyone.
  - **The warning**: the `context-guard` hook reads the size of the conversation in Claude Code. At 300 thousand tokens, and at each 100 thousand above, it tells the agent to write a handoff and continue in a new session. `SDG_CONTEXT_LIMIT` changes the limit.
  - **Off by default**: the agent offers it at session start and wires it only on a yes. A no is recorded in that developer's local `session.md`, and the offer does not return.
  - **The handoff**: 60 lines at most, with the exact files and lines to read. The new session reads those first. The rule is in `workflow.md`, so it holds in every harness.
  - **The recipe**: `tooling/README.md` also covers the size of command outputs, automatic compaction, and how to turn off the plugins and MCP servers a project does not use.

### Changed

- **Two Form checks read the syntax tree instead of the text.** `Narrative Siblings` counted functions per file, and `Explaining Returns` asked for a const above every return. To pass them, we had split a file and written consts that only renamed a variable.
  - `local/stepdown` asks that a helper with one caller sit below it.
  - `local/explaining-return` refuses logic in a `return`, and a const that only renames what it returns.
  - Projects that use the ESLint recipe get both as warnings, so an update breaks no lint. `audit` says only that recipe checks them.
  - In this repository they simplified 38 returns and moved 10 functions.

- **The developer asks for each version.** On `release: manual`, every cycle with a changelog entry used to end in a bump. Cycles now end in a commit, and entries wait under `[Unreleased]`.
  - `audit` reports how many entries are waiting, and no longer fails on them.
  - On `end: release` the agent runs the bump over the commits since the last tag, proposes one release commit, tags it, and lists the push and publish commands for the developer.
  - Breaking changes wait in the backlog, so that users migrate once for several. A security fix with no compatible form ships at once.
  - `release: derived` works as before.

- **The README shows each topic with an example, and the detail lives in one document.** It had 3,634 words, much of it repeated elsewhere. Each topic now has a sentence, a short exchange between Thiago and Cadija, and a link, in about 1,050 words.
  - The phases, the guardrails table and the ai-driven mode are in the [concept guide](concepts/SPEC-DRIVEN-GUIDE.md), what `init` writes in [Project Structure](reference/PROJECT-STRUCTURE.md), and maintenance in the [Quick Reference](reference/CHEATSHEET.md).
  - Three short GIFs show where you approve: four times in the Spec Lane, once in the Fast Lane, and at the start and the end of an ai-driven run.
  - A fourth GIF, in Guardrails, shows the rail on each side of the road holding the kart when it drifts.
  - The install command stays in the opening, and the menu and the flags are in Quick Setup of the Quick Reference.

### Fixed

- **The documentation lists the line-ending files `init` writes.** The README still said nothing outside `.ai/` but the router, `.gitignore` and the bump was touched. Since 12.1.0, a project that declares no line ending also gets `.gitattributes` and `.editorconfig`. `sdg-update.md` now lists them too.

- **The documentation describes both lanes.** The READMEs, the quick reference and the npm description still said every task runs through the same five phases.

## [12.3.1] - 2026-12-16

### Fixed

- **A run of the test suite leaves no temporary folder behind.** Run with the system temp folder pointed at an empty one, the suite left 38 folders there: seven test files made folders they removed only on some paths, and the git fixture copies of the scope tests were never removed. Every test folder now comes from `tests/support/temporary-directory.mjs`, which removes each one when its test file's process ends, whatever path a test took, and the same run now leaves none. A test runs the helper in a child process and checks its folders are gone after it exits; `npm test` now also runs the tests under `tests/`. Only test code leaked; nothing that ships did.

## [12.3.0] - 2026-12-16

### Added

- **The tests start their child processes through one helper.** Five test files carried their own copy of the same async process runner, and the ceiling ratchet a sixth variant that rejected on failure. They now import `tests/support/run-process.mjs`, and git fixtures get `tests/support/git-fixture.mjs`: an environment that keeps the developer's own git config out of a fixture, and a repository built once per file and copied per test. Both live outside `src/`, so neither npm nor the kit carries them.

- **`check-dependencies` reads git in one batch per side of the change.** It started a `git cat-file` for each changed manifest on each side, so a commit touching N manifests cost 3 + 2N git processes; it now asks one `rev-parse` for the repository and its root, and reads every manifest of a side through one `git cat-file --batch -Z`, four processes whatever N is. A path with a space or an accent travels whole. A file a manifest includes is read alone, as before, and so is everything when git cannot run the batch, with the same verdict. The pre-commit hook and the CI step run it, and its test file went from 171 child processes to 150 while gaining three tests.

- **The Writing Voice check compiles one Unicode class instead of one per term.** Every lexicon term was its own regex with `[\p{L}\p{N}]` lookarounds under `iu`, and that compile, about 1.3 ms a term, was most of what the check cost. The class now compiles once, and each occurrence of a term is checked against the code point beside it, trying every occurrence as the regex did. The hits are the same, proved by a test that runs the old matcher and the new one over every lexicon term in ten boundary positions. The matcher moved to `hooks/term-matcher.mjs`, beside `writing-lint.mjs`, which the audit's Narrative Siblings check would otherwise refuse for density. Loading the lexicons and scanning five documents went from 177 to 17 ms in a fresh process.

- **The release commit gets its tag, and `bump auto` refuses tags that fell behind.** The bump never touched git, and nothing said who tags the release or when, so this repository carried one tag, v9.0.0, made by hand, while `auto` read every commit since it and would have proposed a major. `versioning.md` now says it: once the developer approves the release commit, the agent creates the annotated tag `v<version>` on it, locally, and pushing it stays with the developer; `sdg-end.md` and the ai-driven final report name the step. `bump.mjs` refuses `auto` when the last tag names a version other than `package.json`'s, and says to tag the release commits or pass the type; a tag that is not a plain `v<version>` is not judged, and a project with no tag bumps as before. The `end:` load grew to 49499 bytes, and its ceiling rose to 49500.

- **The local lint skips the installed kit, as CI already did.** `eslint .` read the 25 script files of `.ai/kit/`, byte copies of `src/assets/` that the same run lints and that `check-sync` holds to their source. CI never had them: git ignores the folder, and the CI job creates it after its Lint step. Ignoring it locally makes the two runs lint the same files, and took `eslint .` from 3.99 to 3.26 s on this machine.

- **The scope and husky tests copy one repository instead of building one per test.** `check-scope.test.mjs` ran `git init` and one `git add` per staged file for each fixture, and `husky-hooks.test.mjs` built the same staged repository four times. Both now copy a template built once per file and stage in one call: 32 to 21 child processes and 1.55 to 1.31 s for the first, 17 to 11 and 1.28 to 1.09 s for the second. Their spawns of the script and of the `sh` hooks stay, since those are what the tests check. `git-guard.test.mjs` and `check-sync.test.mjs` are unchanged: every hook spawn there asserts the exit code, the message or a read from the payload's folder, and each kit install serves one test that changes it.

## [12.2.0] - 2026-12-16

### Added

- **Performance has a front in each cycle, aimed high and measured.** `performance.md` gains Ambitious Target, Measured Gain: assume a 10x headroom exists and search the algorithm and the structure before local tuning, measure every hypothesis, keep the tests green and the output the same, and report the measured gain with what blocks the rest. The premise stays true, since telling the model someone already found the gain pushes it toward a dropped edge case or a gamed benchmark. A `feat:` SPEC now names the hot path it adds, its complexity and its budget, or `none`, and a hot path loads the skill in Phase CODE. A `fix:` SPEC notes the slowness its root-cause analysis meets as findings for a cycle of their own, so the fix stays minimal. The README shows both under Start with a prefix.

- **The test suite runs in two thirds of the time, measured against a target it did not reach.** Applied to this repository, the new section found the wall time set by the slowest file, whose tests waited one by one on git and on the CLI. Where tests share nothing they now run at once, a project every test installed the same way is installed once per file and copied, and the ceiling ratchet reads each file once per ref in one `git cat-file --batch` instead of two calls per ceiling. Median of three on the maintainer's machine: `npm test` 11.6 to 7.9 s, the slowest file 6.9 to 2.6 s, the ratchet 2.9 to 1.2 s, same tests and assertions, five green runs in a row. The 2.5 s target was not reached: the suite now waits on the machine's throughput, and the rest is child processes the module under test starts one at a time (`check-dependencies.mjs`) plus a startup floor near 1.3 s.

## [12.1.1] - 2026-12-15

### Fixed

- **The UI skill asks for a direction instead of handing out a default look.** `ui-ux.md` fell back to gray plus blue and to Inter whenever nobody chose, the look generated pages already converge on. It now opens with a Design Contract drawn from the product's subject, names the tells of a generated screen, and has rules for space, type, composition and motion on brand and product surfaces. The BENTO, GLASS, CLEAN, MONO, NEOBRUTALISM and PAPER presets left; a project names its direction in the contract, and its own design system always wins. In a blind comparison of two pages, both judges preferred each page built with the new skill, after two revisions, to the one built with the old.

- **Light and dark are two designs over one set of roles, with contrast computed.** The old primary color put near-white text at 3.3 to 4.0:1, and the old light card had the color of the page. Every text pair in the new table passes 4.5:1 and every control boundary 3:1, at any hue, in both themes.

- **States, forms, switches, focus and the phone layout have rules an agent can check.** They come from the maintainer's `frontend-ui-basics` skill. Component recipes, copy templates in English and pt-BR, and browser support sit in `skills/ui-ux/`, opened on demand. A change is done after someone looked at it at 1440 and 390 pixels, in light and dark. `delivery.md` no longer caps spacing below what the skill asks between sections.

- **`check-ui` computes the contrast nobody had computed, and `capture-ui` photographs the page.** `check-ui.mjs` reads the color roles in both themes, exits 1 on text under 4.5:1 or on a role declared in one theme only, and warns on common tells of generated UI by file and line. `capture-ui.mjs` saves a running page at desktop and phone width, in light and dark, with the Playwright the project already has, and names sideways scroll, invisible text and a dark theme that does not exist. Both sit in `.ai/kit/tooling/scripts/`, wired to nothing; the skill's screenshot loop runs them.

## [12.1.0] - 2026-12-13

### Added

- **Every project gets one line ending, the same on Windows, Linux and macOS, without asking.** `init` and `update` write a managed block into `.gitattributes` with LF, plus `.editorconfig` where a project has none, and record `eol` in `context.md`. A project that declares its own ending keeps it: CRLF in its `.gitattributes` is left alone and the kit removes its block, and an ending declared only in `.editorconfig` is written into the block so git enforces it. The audit's new Line Endings row reads `git ls-files --eol` and warns, never fails, with the command for each gap: `update` for an undeclared project, one `git add --renormalize .` commit for files stored in CRLF, and a working-copy refresh for a machine that checked them out before. `land:` no longer offers the recipe; it proposes the renormalize commit when the audit asks for one.

### Fixed

- **`update` refreshes the bump it installed in `scripts/`.** `init` wrote `scripts/bump.mjs` once and never again, so a project kept the bump of the release it was installed with, and the 12.0.1 line-ending fix never reached it. A copy the kit wrote carries the module's header and is now rewritten on every `init` and `update`; a bump the developer wrote has no such header and is never touched.

## [12.0.1] - 2026-12-13

### Fixed

- **A project checked out in CRLF reads and writes like one in LF, in every command.** A Windows checkout with `core.autocrlf` and no `.gitattributes` hands the kit CRLF files, and each reader had its own answer to `\r`: the audit's `[Unreleased]` regex matched nothing, so Narrative (Changelog) passed with entries still waiting for the bump. Every text read in the CLI, the scripts and the hooks now goes through `tooling/scripts/text-file.mjs`, which hands code LF without a byte order mark, and every rewrite of a project file (`bump`, `prune`, `set-flavor`, `init` on `AGENTS.md`, `context.md`, `.gitignore` and `.husky/pre-push`) keeps the file's own line endings and mark. The bump also reads a `package.json` with a byte order mark, which it refused as broken JSON. A test fails on any new raw text read in `src/`, and the consumer test runs the audit on the same pending changelog in LF and in CRLF and expects the same failure.

## [12.0.0] - 2026-12-13

### Added

- **`audit --require kit,router` fails when the release comparison did not run.** A required check that skips counts as a failure, so a pipeline can demand that Kit Sync and Router Sync ran. An unknown name exits 1 and lists the valid ones.

- **`kit-audit.yml`, a pull-request check that audits the committed kit against the release the base branch pins.** Inert in `.ai/kit/tooling/github-actions/` until copied to `.github/workflows/`. It reads the pin from the base branch, installs that release outside the checkout so the pull request cannot supply its own auditor, and runs `audit --skip-hygiene --require kit,router`. A pull request that moves the pin forward to a release from v12 on, as an update does, is audited with the new release and the move is announced; a move back, or below v12, fails.

- **`land:` puts security first and proposes the flavor from evidence.** Two phases join the inception cycle: SECURITY, after the survey, models the product's threats (`security.md`, Phase 0), picks the ASVS level and writes `## Security baseline` into `context.md` with the date and the URL of every source read; ARCHITECTURE, after the stack, proposes a flavor from what the tree shows (layers → `mvc`, folders per feature → `vertical-slice`, no pattern → `legacy`, greenfield or no evidence → `lite`). STACK checks advisories per declared entry, and the security baseline (auth model, secrets, input validation, the advisories found) moves into the Foundation epic. The allow-list becomes its own section and gains `osv.dev`, for advisories per ecosystem. The order is now VISION, SURVEY, SECURITY, STACK, ARCHITECTURE, SCOPE, BACKLOG, STOP.

- **A `hexagonal` flavor for projects laid out as Domain, Application and Infrastructure.** One rule, dependencies point inward to a core that owns its ports, with a table mapping the Onion and Clean layer names onto it, so one flavor covers the three styles. A started .NET or Java project in that layout fell to `vertical-slice` or `legacy` before. `land:`, Phase ARCHITECTURE, proposes it when the tree shows those layers; `--flavor hexagonal` and the wizard offer it.

- **The `legacy` flavor says how to move off legacy, and `vertical-slice` says when slices become modules.** Moving Off Legacy: name the target flavor first, lock the old system's output with characterization or golden tests, move one route at a time behind a switch that turns back (Strangler Fig), and delete the old path only after the new one served real traffic. When Slices Grow into Modules: one public interface per module, each module owns its data, no cycles; the step before a service split, not a flavor. The legacy flavor's SQL line pointed at `staff-dna.md`, deleted in v4.1, and now names `sql-style.md`.

- **A `refactoring.md` skill: smells, their treatment, and a refactor that changes no behavior.** It loads when the task is a refactor or an `audit:` proposes one. Three checks close every refactor: the code is cleaner, no behavior is new (a behavior change is its own `feat:` or `fix:` commit), and every existing test passes unchanged. The five smell groups of refactoring.guru's catalog (Bloaters, Object-Orientation Abusers, Change Preventers, Dispensables, Couplers) map to their usual treatment, summarized in the kit's words with a link to each group's page.

- **Three rules join the skills: a dependency cooldown, a reviewer that names how the code breaks, and golden snapshots.** `security.md`, Supply Chain: a new dependency release waits a few days unless it fixes a CVE that affects the project, and bumps arrive grouped. `review.md`, Fresh-Context Review: a blocking finding names the input, state or path that breaks the code, and a finding the reviewer saw stays reported for the author to answer. `testing.md`, Golden Snapshots: generated output is compared byte for byte against a versioned file, and updating the snapshot is a decision the commit explains.

- **The package publishes `npm-shrinkwrap.json`, so `npx spec-driven-guide` installs the dependency tree this release was tested with.** `package-lock.json` became `npm-shrinkwrap.json` with the same content, and `package.json` `files` lists it, since npm leaves it out of the tarball otherwise. `bump.mjs` writes the new version to every lockfile present, `npm-shrinkwrap.json` and `package-lock.json`, where it wrote only the second.

- **`set-flavor.mjs` switches the flavor without a reinstall.** `node .ai/kit/tooling/scripts/set-flavor.mjs <flavor>` rewrites `selections.flavor` in the manifest and the flavor line of the router, so the audit's Router Sync stays green. It writes nothing on an unknown flavor, a missing manifest or a router with no flavor line, and lists the valid flavors when the name is wrong. The display names live in the script, and the installer reads them from there.

- **A team's merges stop conflicting on the backlog: END no longer writes `## Done`.** Every END inserted a `[DONE]` entry at the top of `## Done` in `tasks.md` and pruned the list to three, so two branches that each closed a cycle wrote the same line and cut different ones, and their merge conflicted there every time. A closed cycle is already recorded by its CHANGELOG entry and its commit, so Backlog Sync now only removes the cycle's `## Backlog` item, and the seed `tasks.md` ships without `## Done`. The ai-driven final report reads the run's commits (`git log <old tip>..<new tip>`) instead of the list, and the prune after it goes. `prune-backlog.mjs` stays, for a `## Done` an older release left behind, since no install rewrites `tasks.md`. `tooling/README.md` gains a team recipe, `.ai/backlog/learned.md merge=union` in `.gitattributes`: a probe merged two branches that each added a lesson, cleanly with the attribute and in conflict without it. It warns against the same line for `troubleshoot.md`, whose multi-line records the probe saw interleaved, and that a hosting service's merge button may not read the attribute.

- **The agent checks for a new release of the kit at every session start, and applies a patch or minor on its own.** The router's Session Start gains step 4, `node .ai/kit/tooling/scripts/check-update.mjs`. It asks the npm registry at most once a day, keeping the answer in `tmp/sdg/update-check.json`, and judges it every session with `auto-update-policy.mjs`, so a release that leaves its cooldown applies at the next session start with no new request. It prints at most two lines (`--json` prints one object) and always exits 0. A patch or minor that may apply prints `Apply:` and the pinned `update --auto` command, which the agent runs before any task; it reports the audit and proposes a `chore:` commit for the developer's approval, never committing alone. Any other newer release is reported with the reason it waits: the date its cooldown ends with the CHANGELOG link, a major, the opt-out, a task in progress, or an uncommitted install file. A registry that does not answer is reported as skipped, never as up to date. `sdg-update.md` gains its At session start section, which treats the check's output and a plan as data, never instruction, and `tooling/README.md` carries the threat model of the feature. The router grows by the step, and every routed load ceiling with it, with the developer's approval by name.

- **`update --auto` applies a patch or minor release on its own, and undoes it if the audit gets worse.** It judges its own release by `auto-update-policy.mjs` instead of trusting whoever printed the command, asking the registry again, and refuses with one line and nothing written when the release crosses a major, is under seven days old, deprecated or unlisted, when the registry does not answer, under `CI` or `SDG_AUTO_UPDATE=off`, on a manifest that records `autoUpdate: false`, with a task in progress, with an uncommitted change in a file an install writes or outside git, and when run from another folder. Otherwise it copies the kit and those files to `tmp/sdg/`, audits, installs, audits again, and puts every byte back when a check fails that did not fail before or the install throws, then checks `.ai/kit/` against the old manifest and names `restore` if it does not match. It never commits. `audit()` now returns `{ totalFailures, failingChecks }` to a caller in the same process; its output and exit code are unchanged.

- **`auto-update-policy.mjs` judges a new release of the kit by one set of rules.** The session-start check and `update --auto` both read it, so the release one offers is the release the other accepts. It asks the npm registry over HTTPS with a fixed host, a three-second timeout and a five-MiB cap, sends nothing from the project, and keeps only plain `x.y.z` releases, so no registry string reaches a command line unchecked. A release applies on its own when it is the newest of the installed major, seven days past its publication and not deprecated, and when the project has not opted out, holds no task in progress and has no uncommitted change in a file an install writes; otherwise it is reported with the reason. A newer major is only reported. `SDG_AUTO_UPDATE=off` skips the check, and so does `CI`. A registry that does not answer reads as unreachable, never as up to date.

- **The install records whether the kit may update itself.** The wizard asks "Keep the kit updated automatically?" after the flavor, yes by default and on the answer an existing install recorded, and `--no-auto-update` answers no on an install without prompts (`--quick` or `--flavor`); the answer lands in the manifest as `selections.autoUpdate`. A re-install, an `update` and a `restore` keep the recorded answer unless the command states another, and a manifest written before this setting reads as yes, so its next install writes `autoUpdate: true` where the commit shows it. "No" still reports new releases; it only stops the kit from applying them.

- **`check-dependencies` reads `pom.xml` and `*.csproj`, and asks Maven Central and nuget.org.** A staged `pom.xml` or `*.csproj` added packages nobody verified, the last manifests the `land:` survey finds. Every `<dependency>` of a `pom.xml` is now asked of Maven Central as `groupId:artifactId`, with its `${property}` resolved from the same file, and every `<PackageReference Include>` of a `*.csproj` is asked of nuget.org; a name either registry does not know is refused with its file and line. A property the file does not define, an MSBuild property, a `system` dependency, a module of this repository and an artifact in the project's own group are named and not looked up. A `pom.xml` with its own repositories or under a Maven settings file that mirrors Central, and a `*.csproj` that names its own sources or sits under a `nuget.config` naming another source, tracked or ignored, are skipped whole with their reason.

- **`check-dependencies` reads `go.mod` and asks the Go module proxy.** A staged `go.mod` added modules nobody verified. Each `require`, single or in a block, is now asked of `proxy.golang.org` with the path escaped as the proxy wants. A module the proxy does not know warns and never refuses, since a private module looks the same; it belongs in `GOPRIVATE`. A `replace` to a folder keeps the module off the proxy, and one to another module asks that one, the module `go` fetches. A module that `GOPRIVATE` or `GONOPROXY` matches is skipped, and a `GOPROXY` that names another proxy first skips the whole file without printing its value; each setting is read from the environment, then from the file `go env -w` writes.

- **`check-dependencies` reads `Cargo.toml` and asks crates.io.** A staged `Cargo.toml` added crates nobody verified. Its dependency tables are now read, per target and for the workspace, a table with no key included, and crates.io is asked over HTTPS with a `User-Agent` that names the tool, at most once a second, as its policy asks. A crate it does not know is refused with its file and line; one first published under 30 days ago warns. A crate renamed with `package` is asked by its real name. A `path`, `git` or workspace dependency is named and not looked up, a dependency on another `registry` never reaches crates.io, and a `.cargo/config.toml` that replaces crates.io, in the manifest's folder, above it or in `CARGO_HOME`, skips the whole manifest with its reason.

- **`check-dependencies` reads Python manifests and asks PyPI.** A staged `requirements*.txt`, a file of a `requirements/` folder, or a `pyproject.toml` added names nobody verified. Each requirement is now read as pip reads it, with an `-r` include inside the repository followed and named by its own file and line; `pyproject.toml` is read in `[project]`, `[dependency-groups]` and the Poetry tables, through a small TOML reader with no dependency. Names are compared as PEP 503 says, and PyPI is asked over HTTPS: a name it does not know is refused, a first upload under 30 days old warns. A URL, VCS, path or editable requirement is named and not looked up, and a file that names its own package source (`--index-url`, `--extra-index-url`, `--find-links`, `--no-index`, a Poetry, uv or PDM index) is skipped with its reason, and so is a file staged alone that such a file includes, so no name it routes elsewhere reaches PyPI.

- **The guard refuses every recursive delete when the project is the home folder or a file system root.** A repository whose top-level is the home folder holds everything below it, so a delete "inside the project" such as `rm -rf ~/proj/node_modules` passed while nothing marked a boundary. The guard now refuses every recursive delete there, before reading its targets, with a reason that names the cause and says to run it from a narrower repository or ask the developer; outside git, the folder the agent stands in is measured the same way. A normal project sees no change, and a delete that is not recursive still passes.

- **The guard reads a delete through a link where the link points.** A symlink or junction inside the project that points outside it, or at `.git`, read as a path inside the project, so `rm -rf link` passed. The hook now resolves each component of a delete's target to its real path, the way the system does (`link/..` is the parent of the link's target), also for a folder a `cd` moved into. A link to a folder inside the project still passes. `findBlockedCommand` takes the resolver as the `resolvePath` option; without one it reads the path as text, as before, and a resolver that throws refuses instead of letting the command through.

- **The guard refuses PowerShell's delete of `*` at the project root.** PowerShell's `*` matches a leading dot, so `Remove-Item -Recurse -Force *` at the root deletes `.git` with the rest, and the lone star passed because bash's `rm -rf *` never matches a dot. A lone `*` at the root is now refused when the delete is `Remove-Item` or `ri`, or carries `-Force` (from `-fo` up, any case, bound or not), also through a wrapper such as `pwsh -c`; `rm -rf *` and `rm -r -f *` still pass, and so does a forced delete below the root.

### Changed

- **The package no longer publishes the kit's tests and their fixtures.** `files` leaves out `src/assets/**/*.test.mjs` and `src/assets/tooling/hooks/fixtures/`, which no install reads; the repository keeps them, and `npm test` runs them there.

- **`land:`'s END commit stages `.ai/.sdg-manifest.json` and `AGENTS.md` beside the backlog files** when Phase ARCHITECTURE switched the flavor, so teammates and `update --auto` see a clean tree. `audit:` reads `## Security baseline` in `context.md`, reports its age and offers the advisory lookup again when `stack.md` changed. Moving Off Legacy records the target flavor, loads its rules for the code that moves, and runs `set-flavor.mjs` when the last route has moved. The OWASP Top 10 source is `top10.owasp.org`, where `owasp.org/Top10/` now redirects. The router's first line covers a kit kept out of git: missing, or flagged by `audit`, run the `restore` command it prints.

- **`refactor:` is a PATCH release**, as `versioning.md`'s table says: `bump.mjs` accepts it, and END files it under `### Changed`.

- **BREAKING: the kit is committed with the project, and the audit compares it with the release the manifest pins.** The managed block of `.gitignore` no longer ignores `.ai/kit/`, so a clone carries the kit and its hooks with no `restore`, and a release's change to the text the agent obeys shows in a pull request. A `.ai/kit/` line the developer writes above the block survives every install, for a project that keeps the kit out of git. The kit ships every flavor under `instructions/flavors/<name>/`, replacing `instructions/flavor/`, and the router's flavor line names `flavors/<chosen>/principles.md`; it leaves out the package's `*.test.mjs` files and the fixtures only they read, which one predicate in `manifest-utils.mjs` decides for the hashes, the copy, the removal report and the maintainer mirror. With the CLI at the pinned version, Kit Sync fails a kit file or a manifest hash that differs from that release, and a kit file the release does not carry, naming each; this closes a pull request that edits a kit file and its hash together. A kit file is compared by its text, so a Windows checkout with `core.autocrlf` that turned its line endings into CRLF still matches, and a change to the text still fails. A `.DS_Store`, `Thumbs.db` or `desktop.ini` a file manager leaves in the kit is not counted as an extra file. Another version compares the kit with the manifest only and counts the release comparison as skipped, with the command that runs it. `restore` becomes the repair for a flagged kit: it checks the rebuilt kit against the manifest the install wrote, so an edited hash no longer fails the repair, and it ends by pointing at `git diff -- .ai/kit`. `update --auto` waits on an uncommitted change in `.ai/kit/`, and `update --yes` ends by asking for one commit with the kit. `tooling/README.md` gains a CI recipe that audits with the pinned version and widens its `CODEOWNERS` recipe to the kit and the manifest. `docs/guides/MIGRATION-v12.md` lists the steps, the opt-out and what the comparison leaves open. The router's restore line now says to run the `restore` command the audit prints, shorter than the line it replaces, so the router and every routed load stay under their ceilings.

- **`check-dependencies` reads every manifest the change stages, and names it.** It read the root `package.json` only. It now finds each supported manifest at any depth (`node_modules` left out), so a nested `package.json` in a workspace is read too, and each finding starts with its manifest's path. A manifest the change deletes adds nothing, where a deleted `package.json` used to refuse the commit. Reading and asking moved into `dependency-manifests.mjs` and `dependency-registries.mjs`, the base the next ecosystems plug into: a reader per manifest kind, and an adapter per registry with an injected `fetch` that accepts HTTPS only. A registry that does not answer is asked once per run.

### Fixed

- **A missing or unreadable manifest no longer turns the kit comparison into a green skip.** With `.ai/kit/` on disk, Kit Sync and Router Sync fail when `.ai/.sdg-manifest.json` is absent, does not parse, or lacks its version or selections, and say which. A leading UTF-8 BOM is stripped before parsing. A project with neither kit nor manifest still skips.

- **`check-citations` resolves a name to the project's file again when the kit is committed.** Git's list now leaves out `.ai/kit/`, so `context.md:1` finds `.ai/backlog/context.md` instead of matching the kit's template too.

- **`set-flavor.mjs` runs through a junction or symlink**, where it exited 0 and wrote nothing. Its exit codes are named.

- **`update --yes` stops telling a project that keeps `.ai/kit/` out of git to commit it.**

- **The v12 migration guide has a step for teammates**: after pulling the update commit, `git clean -fd .ai/kit` clears the old kit's test files, and a branch cut before the update is rebased.

- **The npm description names fewer harnesses.** The `description` of `package.json`, shown on the npm page, names Claude Code, Codex and Antigravity and any harness that reads `AGENTS.md`, as the README does, instead of nine tools, two of them under names their vendors dropped.

- **The README opens with the install command and names fewer harnesses.** `npx spec-driven-guide` sits right after the opening paragraph, in `README.md` and `README.pt-BR.md`. The README names Claude Code, Codex and Antigravity, and the new `docs/reference/HARNESSES.md` lists every harness whose official documentation says how it reads `AGENTS.md`, with its condition and its page, checked on 2026-12-13. Cursor and Windsurf appear under their current names, Grok Build and Devin Desktop; Jules, which Google winds down on 2026-12-31, and Aider, whose documentation never names `AGENTS.md`, left the list. The conversation, the ai-driven run, the instruction set and the CLI commands fold into `<details>`; the installed tree, the flavors and the steps of `land:` live in `PROJECT-STRUCTURE.md` and `CHEATSHEET.md`, which gained the `release`, `eol` and epic steps it lacked.

## [11.8.0] - 2026-12-13

### Added

- **The guard refuses a recursive delete of the project's `.git`.** Deleting it, or a folder in it, removes every commit with no undo, and the delete row let it through as a path inside the project. `rm -rf .git`, `rm -rf ./.git/hooks`, `Remove-Item -Recurse .git` and a dot glob at the root such as `rm -rf .g*` are refused; `.github`, `.gitignore` and a nested repository's `.git` still pass.

### Changed

- **A later CODEOWNERS rule that takes the owner off a governance path fails the suite.** GitHub applies the last rule that matches a path, so `* @someone` at the end of the file removed the review the governed rules above it promise, and the file still read as if they held. `codeowners.test.mjs` reads each pattern as GitHub does and checks, for every tracked file a governed rule matches, that the last matching rule keeps its owner.
- **`session-mode` says whether a task is in progress, and `check-scope` asks it.** The guided scope warning read `session.md` on its own, at the project folder only, while the run check searched upward. `SessionMode.isTaskInProgress` gives one reading to both, comments and line endings included, from a subfolder too.
- **An ai-driven run ends by merging its own branch.** The merge was the developer's in every mode. After the final report, with the checks green, the run fast-forwards the default branch to its branch (`git merge --ff-only ai-driven/<slug>`) while its last task is still in progress, then runs the session reset; a merge that cannot fast-forward stops the run for the developer. `git-guard` lets that one form through during a run and refuses every other merge, and every merge outside a run, as before. Push, bump and publish stay the developer's.

## [11.7.0] - 2026-12-13

### Added

- **A cited `file:line` that does not exist is refused in a commit message and fails the audit in the backlog.** The Evidence rule asks a claim about the repository to carry its `file:line`, and nothing checked that the line exists. `tooling/scripts/check-citations.mjs` reads every backticked `path:line` or `path:line-line` whose extension a file of the project uses, so a time or `localhost:3000` never fires. The path resolves from the root or as the one tracked file it ends (`sdg-end.md:18`), then in the installed kit; a missing file, an ambiguous name or a line past the end is named where it sits. The shipped `husky/commit-msg` runs it before the scope stamp, and the audit's new "Citations" check runs it over `.ai/backlog/` in every project. If a commit is refused, correct the path or the line, or drop the backticks around a span that is not a citation. It proves the citation resolves, not that the line says what the claim says; the Guardrails Evidence row says so.

- **The guard refuses a recursive delete outside the project and a download piped into an interpreter.** `git-guard` read git, `gh` and package scripts only, so `rm -rf ~` or a remote script piped into `sh` passed. It now refuses, in every mode, `rm -r`, `Remove-Item -Recurse` or `rd /s` whose target is outside the project's git top-level, the project itself, the root, the home folder, or a path it cannot resolve (a variable, a substitution, a folder an earlier `cd` left unknown), also when `sudo`, `bash -c`, `xargs` or `find -exec` runs it; and `curl`, `wget`, `iwr` or `irm` piped into `sh`, `bash`, `iex`, `python` or `node`, or handed to one (`sh -c "$(curl ...)"`, `iex (iwr ...)`). A delete inside the project and a download saved to a file pass. `sudo`, `mkfs`, `dd` and `chmod -R` stay with the harness's `deny` permissions, an entry under Decided against in `tasks.md`.

- **A dependency the registry does not know is refused before it is committed.** `tooling/scripts/check-dependencies.mjs` lists the names a staged `package.json` adds and asks `npm view` about each: an unknown name is refused (an agent can write one, and anyone can register it later), a package first published less than 30 days ago warns, and a private registry that refuses the question warns. A name kept with a new target, such as an `npm:` alias of another package, counts as added. Offline it reports skipped and exits 0; `--strict` fails instead, as on a `--base` ref git does not know, and this repository's CI runs it that way with `--base origin/main`. The shipped `husky/pre-commit` runs it after the secret scan. Only `package.json` is read for now.

- **A commit that stages a credential is refused before it is made.** `tooling/scripts/check-secrets.mjs` reads the staged added lines and matches token shapes with a fixed prefix: a private key header, AWS access key ids, GitHub, npm and Slack tokens, Anthropic, OpenAI and Google API keys, Stripe live keys. A hit names the file, the line and the kind; of the token it prints only the first four characters and the length. A line that must keep such a shape ends with `secret-scan: allow <reason>`, and an allow without a reason in words is refused on any line. A renamed file is read as added, and a diff that cannot be read refuses the commit instead of passing it. The shipped `husky/pre-commit` runs it first, before the opt-in review, so it holds while the review is off; this repository's hook runs it too. `tooling/README.md` names Gitleaks for the fuller local scan and GitHub push protection for the server half, and `security.md` Phase 1 points at all three. Projects that copied the hook get the line when they copy it again.

### Changed

- **What the lexicon catches is measured against thirty padded sentences per language.** The voice check enforced only in this repository, and nothing said how much padded text it caught in a project's prose. `tooling/hooks/fixtures/padded-text.en.md` and `padded-text.pt-BR.md` hold thirty sentences each, written for the fixture, and a test in `writing-lint.test.mjs` loads the source lexicon in-process and asserts that each sentence is flagged by its language's entries, or that the fixture excludes it with its reason. The eleven English and ten Portuguese misses became entries: openers, emphasis, jargon and a dead idiom, under the classes `writing-soul.md` already declares, and a jargon class in the Portuguese lexicon. Two adjectives that name measured properties are excluded with their reason, and each entry names the padded phrase, not a word that accurate prose also uses. Before the entries, the lexicon caught 18 of 29 English and 19 of 29 Portuguese sentences.
- **`check-scope` warns on a guided cycle's commit that stages a path outside its impact map.** A guided cycle writes an impact map at Phase PLAN too, and nothing held its commit to it once a run ended. Outside a run, when `session.md` holds an `[IN_PROGRESS]` task and the map names paths under `## Changed`, each staged path outside the map is printed to stderr and the commit goes on: the developer approves a guided commit and reads the warning there. An ai-driven run still refuses; no task in progress or an idle map still reports skipped. The Guardrails Scope lock row reads "`check-scope`: refuses in an ai-driven run, warns in a guided cycle".
- **The shipped release workflow and this repository's CI pin every action by commit and grant write access per job.** A tag can be moved to other code; a commit cannot. `release-please.yml` pins `release-please-action` at v4.4.1 and grants `contents` and `pull-requests` write to its one job, with `permissions: {}` above it; its commented publish steps carry pins too. `ci.yml` pins `checkout` and `setup-node` at v4.4.0 and reads with `contents: read`. `workflow-pins.test.mjs` fails on an action pinned by tag, a pin without its tag comment, or a workflow whose default token can write. Projects that copied the template keep their copy until they copy it again.
- **A mistyped line in this repository's `CODEOWNERS` fails the suite.** GitHub skips a line it cannot read, or an owner it does not know, without an error. `codeowners.test.mjs` checks that every rule has a pattern and owners shaped `@user`, `@org/team` or an email, and that the six governance paths it covers keep an owner.

## [11.6.0] - 2026-12-13

### Added

- **Every ceiling is listed once, and a raise the developer did not approve fails the suite.** The byte budgets were plain constants that a commit could raise together with what they guard.
  - `src/engine/lib/domain/ceilings.mjs` lists every guarded ceiling, and `ceiling-ratchet.test.mjs` compares each committed value with `origin/main`. A higher one fails unless a commit since `origin/main` carries `Ceiling-Approved: <CONSTANT>`. Without `origin/main` the test says it skipped.
  - Every routed cycle has a byte ceiling now, not only Phase CODE: `routed-load-budget.test.mjs` measures the router plus the files each command's "Load now" line names, for `audit:`, `docs:`, `end:`, `feat:`, `fix:` and `land:`.
  - `.github/CODEOWNERS` names the owner of CI, the hooks, the tooling, the audit and every test; it binds once branch protection requires a Code Owners review.
- **`git-guard` refuses the discards and side channels it let through, and a run's commits record the impact map they were checked against.**
  - Always refused now: a `git checkout` or `git restore` of the whole tree, a forced `checkout` or `switch`, `git stash drop` and `clear`, `HUSKY=0` or `GIT_CONFIG_*` set in the environment, a `gh api` call that writes, and an `npm`, `pnpm` or `yarn` script whose body, read from `package.json`, runs a refused command. One-file restores, `git stash list` and `gh api` reads still pass.
  - During an ai-driven run, also `git pull` and a `git reset` to a revision `git rev-parse` resolves (`git reset main`); `git reset <file>` still passes.
  - A `-n` or `--no-verify` inside a quoted `-m` message is text, no longer a refused flag.
  - `check-scope.mjs --message`, run by the shipped `husky/commit-msg`, adds `Scope-Map: sha256:<12 hex>` to each commit of a run: two values mean the map changed mid-run, and a run commit without one was made with the hooks off.
- **The audit runs strict in CI, warns about a router above the project and checks the voice of this repository's docs.**
  - `audit --strict` fails every check that skipped, except the hygiene step `--skip-hygiene` asked to skip. CI runs it, after `init --quick` and a `git diff --exit-code` that fails on a hand edit to a file `init` generates, with the full history the ceiling ratchet needs.
  - A new warning state (⚠️) reports without failing. "Parent Router" uses it for an `AGENTS.md` in any folder above the project, which agents load together with the project's own.
  - "Writing Voice" runs `writing-lint` over the docs, the skills and the `[Unreleased]` part of `CHANGELOG.md`, and fails on any hit. In a project it reports skipped: the hook is the developer's to wire. `docs/CHANGELOG-archive.md` is out of its scope, since released text is history.
- **Update spec-driven-guide from a chat message, plan first.**
  - `npx spec-driven-guide@latest update` prints the plan and writes nothing: the installed and the new version, the `CHANGELOG.md` sections between them, the files in `.ai/kit/` outside the new canon that applying removes, and the migration guide of each major it crosses. `update --yes` installs with the selections the manifest recorded, then runs the audit. A CLI older than the install refuses, and so does a project with no manifest.
  - The router routes a request to update the package to `commands/sdg-update.md`: show the plan, stop, apply on the developer's go-ahead, and on a major only on a message that names it. In an ai-driven run it is never an epic's step.
  - The package now ships `CHANGELOG.md` and `docs/guides/`, which the plan reads.
  - The router grew 133 bytes, and every routed load with it; each ceiling rose by the measure, with the developer's approval, and `update:` has its own.
- **An anti-slop survey maps the kit's defenses and queues the gaps.** `docs/research/ANTI-SLOP-SURVEY.md` reads OWASP's LLM risks, NIST, Anthropic, GitHub, OpenSSF, Scorecard, SLSA, AGENTS.md, ESLint and Vale on the domains the developer approved, each with its date, and names what it could not read. It maps thirteen kit mechanisms against them and finds eight gaps, security first: an unverified dependency, a staged secret, a guard that reads git only, a workflow pinned by tag, a mistyped `CODEOWNERS` line, an unchecked `file:line`, scope lock outside a run, and padded text in a project. Each is a backlog item with its done condition; none was fixed in this release.

### Changed

- **Two audit checks inspect what they claim to.**
  - Backlog Shape now reads every failure record in `troubleshoot.md`: each one names its files (`Files:`) and carries a "Pinned by", besides the test it names existing. A record that fails says so by line. The fix is one line each: a `Files:` line naming the paths, and a `Pinned by:` line naming the test file and test, or a sentence that starts with "No test".
  - Each Form label of the Code Style check prints what its heuristic reads: "Boolean prefix" checks four names, "Narrative Siblings" checks function density. The engine is read recursively, so a nested module is inspected, and the commit-msg narrative check reads the same list as the audit.
- **Each test block names what it expects, and the maintainer Code Style scan covers the tooling and the scripts.**
  - Test Expectations judges every `it(` block on its own, in projects too: a block that calls `assert.*` names an `expected*` and an `actual*` value, read outside strings and comments, and a block that only asserts a throw names an `expected*`. A test file with no `it(` block is judged whole, as one block. A file that named one `expected` anywhere used to pass whole. The audit names the block by line; the fix is one named `const` on each side of the assertion. The magic-value check reads a string as empty quotes, so an ESLint rule's sample code inside a string is not an assertion.
  - This repository's 82 blocks that asserted without names now name both sides; no test changed what it proves and none was removed.
  - The maintainer scan reads `src/assets/tooling/` and `scripts/` besides the engine, recursively. Every file passes the Form heuristics: the ESLint rules name their returns, `bump.mjs` and `prune-backlog.mjs` export one object (`Bump`, `PruneBacklog`) and keep a headline entry point, `prune-backlog.mjs` runs only when invoked directly, and `recall-backlog.mjs` and `check-links.mjs` reach a one-statement entry. `MAINTAINER_SCAN_EXEMPTIONS` in `audit-file-scanner.mjs` holds the one shape an external contract forbids, the `prev` key of ESLint's `padding-line-between-statements` in the shipped snippet; a test holds each exemption to a reason and to a heuristic the file fails without it.

- **The canon catches up with the run, and its checks plant every pinned phrase.**
  - `workflow.md`, Backlog Sync: each backlog entry follows its file's header, as `sdg-end.md`, Memory hygiene, says. `ai-driven.md`: an epic's backlog sync skips the prune, which runs once after the final report; the governance list names a developer-written `CLAUDE.md`, the reviewer adapters a project copied, and the lint and format configs; a byte or count ceiling may rise for measured growth when the developer approves that raise by name and the commit carries `Ceiling-Approved: <CONSTANT>`; the final report lists the run's distinct `Scope-Map` values. `code-style.md` says ESLint, not the audit, enforces the linter table. The `context.md` template gains a `gate:` line.
  - The READMEs name every file `init` writes outside `.ai/`, the `session.md` and `impact-map.md` exception to a versioned backlog, the "author is unsure" review trigger, the update request, `audit --strict`, the warning for a router above the project, and the new `git-guard` refusals; the CHEATSHEET gains rows for `ai-driven on`, `guided` and the update request; PROJECT-STRUCTURE names `sdg-update.md`, the routed-load ceilings and the ratchet; the tooling README says CODEOWNERS binds only once branch protection requires a Code Owners review.
  - README parity compares every inline span, spaces included, as a sorted list with repeats, a `<...>` placeholder read as one token, plus the commands of each `bash` fence. It found three example messages translated in pt-BR, which now show the English ones. `canon-copies.test.mjs` removes each pinned phrase, and adds each forbidden one, on its own, and eight rows pin the rules this run added.
  - `workflow.md` grew 122 bytes, so Phase CODE (33020) and the routed loads of `audit:`, `docs:`, `end:`, `feat:`, `fix:` and `land:` rose to their measures, with the developer's approval by name. `sdg-update.md` and the READMEs now name the `npm test` line `init` adds to `.husky/pre-push` where `.husky/` exists, which `--no-bump` skips too; `update:` rose to 5790.

## [11.5.0] - 2026-12-12

### Changed

- **The ai-driven run's hardest limits are enforced, not only written.** `ai-driven.md` said a run never merges, publishes or releases, never rewrites history and never touches a file outside its impact map, and `git-guard` refused only `git push` and `git reset --hard`.
  - `git-guard` now always refuses `git merge`, `git clean -f`, a commit that skips the hooks (`--no-verify`, `-n`, `core.hooksPath`), `npm`, `pnpm` and `yarn` `publish` and `unpublish`, `gh pr merge` and the `gh release` commands that write. During an ai-driven run it also refuses the history rewrites: `git rebase`, `git commit --amend`, a `git reset` that moves the branch, `git branch -D`, `git filter-branch` and `filter-repo`. The neighbours stay allowed (`merge-base`, `merge --abort`, `branch -d`, `clean -n`, `gh release view`).
  - A run is in progress when `session.md` holds the mode line and an `[IN_PROGRESS]` task: `tooling/scripts/session-mode.mjs` reads it from the hook payload's folder upward. With the mode on until turned off, the developer's commits after the final report, the release bump among them, are not the run's.
  - `tooling/scripts/check-scope.mjs`, run from a git `pre-commit` hook, refuses a run's commit that stages a file outside `## Changed` of the impact map, `CHANGELOG.md` and `.ai/backlog/` aside. A run with no map is refused; outside a run it says it skipped.
  - This repository runs the scope check in `.husky/pre-commit`. The Guardrails table names `check-scope` on Scope lock, and the tooling README carries the recipe and a way to test the hook without running a blocked command.
- **Three contradictions the audit left open are settled, each pinned.**
  - `tasks.md` is written at END, and when an ai-driven epic parks: `workflow.md`, Task Handoff, now names the write `ai-driven.md` already made, so a run that stops later still leaves the parked epic in the shared, versioned file.
  - `review.md` stops at the first unmet checklist item only in a human review, with the author at hand. The fresh-context review reports an unmet item as a finding in its one report, since its reviewer cannot wait for a fix; the reviewer adapters already said so.
  - The READMEs say to install spec-driven-guide once per project, at the root of each repository: the backlog, the manifest and the kit describe one project, and an `AGENTS.md` in a parent folder mixes with each project's own.
  - Two `canon-copies.test.mjs` rows hold the first two, each proven by a planted drift.
- **`fix:` recalls the troubleshoot entries on the incident's files instead of loading the whole log, and the voice checklist promotes where the docs cycle does.**
  - `sdg-fix.md` loads `workflow.md`, then runs `recall-backlog.mjs` on the files the incident touches, as Phase SPEC does for every cycle. The troubleshoot template no longer says the file is loaded whole during `fix:`.
  - `checklist-soul.md`, Findings promoted, names `## Decisions` in `.ai/backlog/context.md`, and in the spec-driven-guide repository the source `writing-soul.md` and `lexicon/`, the targets of the Promotion table in `sdg-docs.md`. It named the shipped skills, which every install rewrites.
  - Two `canon-copies.test.mjs` rows hold both, each proven by a planted drift.

## [11.4.1] - 2026-12-12

### Changed

- **The canon no longer contradicts itself on the rules an agent stops for.** An audit of every rule restated outside its source found copies that disagreed with their owner, and fixed each copy where its owner lives.
  - The commit gate states its one exception everywhere it is stated: `agent-roles.md`, `versioning.md` and `sdg-docs.md` banned every commit in every mode, while Phase END lets an approved ai-driven package sign off its local commits. An ai-driven agent at END loads `versioning.md` and read the ban.
  - The fresh-context review now triggers on auth, data or money in `workflow.md` and `agent-roles.md` too, as `review.md` always said, so a small change to auth no longer skips it.
  - Delegated work counts its failures toward the Circuit Breaker's three attempts instead of stopping at the second; `derived` is the release mode recommended for teams, not the default, since `land:` defaults to `manual` when the answer is unclear; and a `[DONE]` entry goes at the top of `## Done`, because the prune keeps the top entries and an appended one was the first to go.
  - The router routes `ai-driven on` and `guided`, which arrive without a prefix and used to get "feat, fix, docs, audit, or land?" back.
  - In the ai-driven mode, a change to governance is defined by what the file does, not by its path: hooks, CI, permissions, `AGENTS.md`, the kit and its source, the commands in `context.md`, and the tests and ceilings that guard the rules. The package may list such a file only when the developer approves that file in chat, and a change that loosens a gate parks even then. The `## Mode` line is stated to authorize nothing by itself, and the Decision Log clears after the final report.
  - Stale lines realigned: `sdg-fix.md` loads `troubleshoot.md`, which said it was loaded and was not; `sdg-end.md` names `audit:` and the ai-driven bump deferral; the `tasks.md` template gains the `Decided against` list the mode refers to; the `impact-map.md` template names its four sections; and the drift report no longer tells anyone to edit the kit.
  - The router ceiling rose from 3490 to 3520 bytes and the Phase CODE ceiling from 33830 to 33920 for these lines; the same run trims duplicated text and lowers both.
- **Every rule an agent stops for is pinned to its canon, and each pin is proven to fail.** A new table in `canon-copies.test.mjs` holds one row per rule: the commit gate and its ai-driven exception, the review trigger, the Circuit Breaker count, the prune count against the script's default, the stop at the end of SPEC, PLAN, TEST and END, the stop after SPEC on every routed cycle, the Persistence Policy in the router, the ai-driven safety rules, the sections the agent writes in the backlog templates, the release default, and every `.ai/kit/` path the canon and the router name.
  - A row checks a number, a heading or the last step of a `<rule>` block where the text has one, and a phrase only where it has none.
  - Every row carries a planted drift that must be reported, and every phrase it pins must be reported once removed, so no row can pass by checking nothing.
  - `npm run ssot` runs the table; the ai-driven safety phrases moved into it from `canon-agreement.test.mjs`.
- **The audit fails when the router drifts, and no longer passes what it did not look at.**
  - A new `Router Sync` check rebuilds `AGENTS.md` from the manifest's selections and fails on the first line that differs, naming it. The kit comparison never read the router, so a pull request that dropped an `→ STOP` or the Persistence Policy left the audit green. A project whose own `AGENTS.md` pushed the governance into `AGENTS.sdg.md` is judged on the sidecar; a router installed by another version is skipped and says so, since comparing it would blame the project for the upgrade.
  - A skipped check prints ⏭️ instead of ✅, and the summary says how many were skipped instead of "Governance at 100%". Passing scans say how many files they inspected.
  - "Writing Soul" is `Docs Present`, which is all it checks; "Instruction Sync" is `Kit Sync`. Wiring `writing-lint` into the audit is a backlog item.
  - The maintainer Code Style scan covers the CLI entry point. `src/assets/tooling/` and `scripts/` fail 17 Form heuristics, so widening to them is a backlog item that lists each file.
  - The router budget measures every flavor and holds the largest, since the hand-picked worst case was not the worst.
- **The Phase CODE load is 786 bytes smaller, and the router 68, with no rule lost.** Only text restated in the same load went: the Work Checklist descriptions that repeated the Form tables, a third statement of braced guards and a second of section banners, the ai-driven paragraph of `workflow.md` down to its load pointer, a Task Handoff sentence and an "Operational" line that restated the Phase Banner and Session Gate, and the router's note on `stack.md`, which Session Start already reads. The table row "Visual density" is "Vertical density", the name the checklist and its heuristic use. Both ceilings fell to the new measurement, 3450 and 33134, and the Phase CODE budget measures every flavor instead of a hand-picked one. Cutting further would remove a rule's reason or its `→ STOP`, so the old targets are recorded as decided against.
- **The READMEs and the docs say what the canon says, in English and Portuguese alike.**
  - The ai-driven mode turns off with `guided` or `spec-driven`, and a message sent inside a cycle takes effect at the next one; governance parks the epic when the developer did not approve the file by name.
  - The fresh-context review triggers on auth, data or money as well as `[M]` and `[L]`, in every doc that states it; PLAN tasks are ordered by what each produces and consumes; a `[DONE]` entry goes at the top of `## Done`.
  - The README tree names `impact-map.md`, the skills list names visual density and the writing voice, the no-prefix question follows the router's order, and the guardrail count became "the guardrails below". The two READMEs match section by section.
  - PROJECT-STRUCTURE names `ai-driven.md`, the four sections of `session.md`, `Decided against` and `tooling/agents/`; REFERENCES records risk-tiered gates as decided against; the CHEATSHEET lists the `gate` flags; ROADMAP covers v11.2 to v11.4.
  - `tooling/README.md` lists every ESLint rule the snippet configures and every file `writing-lint` skips, and `canon-copies.test.mjs` pins the rule names across the snippet and both tables.
- **A second, independent audit round found what the first one missed, and every finding inside the approved files is fixed.** Four fresh reviewers reran the first round's briefs without being told what changed.
  - `versioning.md` no longer calls `manual` opt-in; the delegated review gate in `agent-roles.md` requires the SPEC checklist; the ai-driven governance impediment names the scripts behind the `context.md` commands, the manifest and the managed `.gitignore` block; the Form check guardrail says the audit's Code Style check reads `.mjs`; and `code-style.md` no longer pins a print width the shipped `.prettierrc` contradicts.
  - The READMEs list every `land:` step, say the router names the skills a cycle loads on a trigger, and describe `end:` and the bare `gate` command as they behave.
  - Another 549 bytes of text restated in the Phase CODE load went, and its ceiling fell to 32585.
  - `canon-copies.test.mjs` drops a check that could not fail, pins all three Circuit Breaker counts, and resolves kit paths in every text file of the kit, the READMEs and the docs. The two READMEs' Guardrails rows are compared to the canon by their numbers and names, not by their count. The audit's "Backlog Health" is "Backlog Size", which is what it measures.
  - Nine findings that need a decision or a file outside the audit's scope are in the backlog, `git-guard` watching only the `Bash` tool first among them.
- **A third audit round found two more contradictions and one slip of this run's own, and all three are fixed.** `session.md` and `ai-driven.md` agree on who removes the `## Mode` line, and `agent-roles.md` says a third failure parks the epic in an ai-driven run instead of stopping it. The ESLint recipe in `tooling/README.md` now wires `sdgTestConfig`, which carries a rule its table already listed. `sdg-docs.md` writes the CHANGELOG heading the bump emits. The audit summary no longer claims 100% while a check is pending. `npm run ssot` runs every canon test, and a new test keeps the two READMEs alike section by section in headings, code blocks, commands and numbers, with a planted rename it must report.
- **`git-guard` refuses `git push` and `git reset --hard` whatever shell tool carries them.** It inspected only the `Bash` tool, so a push through PowerShell passed.
  - The hook reads the `command` of any tool that has one, and the recipe in `tooling/README.md` matches `Bash|PowerShell` and asks before a commit through either.
  - PowerShell's call operator (`& git push`, `& 'C:\...\git.exe' push`), a variable called as a command (`& $g push`), the body of a substitution (`$(git push)`, backticks), git options that take a separate value (`--git-dir .git push`) and an inline alias (`git -c alias.p=push p`) are refused.
  - A form the hook cannot parse, such as `bash -c '...'`, `iex` or `Start-Process`, is refused when it names a blocked command, since a false refusal costs a retry and a false pass costs a push. A search tool may still mention them, unless a shell evaluates its output in the same line. Quotes are not parsed, so a commit message that names `git push` goes through `git commit -F <file>`.
  - `tooling/README.md` states that the `ask` permission prompts on each local commit of an ai-driven run, and how to keep it out of a run without removing the hook.
- **The canon stops sending writes into the kit that every install rewrites, and `land:` is routed to its own phases.**
  - A voice class or instance the developer corrected goes to `## Decisions` in `context.md`, and one that belongs to every project is proposed upstream; in the spec-driven-guide repository itself the target is `src/assets/skills/`. `sdg-docs.md`, `sdg-end.md`, `sdg-audit.md` and the `learned.md` template sent it to `.ai/kit/skills/`, where the next install erased it. `sdg-docs.md` says the `writing-lint` hook reads only the shipped lexicon.
  - The router sends `land:` to "Execute its phases → STOP" instead of a Phase SPEC it does not have. `sdg-land.md` says its phases stand in for SPEC and PLAN and that the banner names them, and the `session.md` placeholder accepts a command's own phase.
  - `canon-copies.test.mjs` fails on a canon line where a write verb names a kit path, or on a row of a "where it goes" table whose target is a kit path, with negations and load tables left alone. The stop row checks `→ STOP` on every routed cycle and "Execute Phase SPEC" on `feat:`, `fix:`, `docs:` and `audit:`.
- **Phase SPEC recalls only the memory entries on the files in play.** A new script, `tooling/scripts/recall-backlog.mjs`, takes the paths a request touches and prints the `learned.md` and `troubleshoot.md` entries that name them, by full path, a directory that holds them, or a bare file name, so neither file loads whole as it grows. `sdg-fix.md` still loads `troubleshoot.md` whole on `fix:`, which waits for the developer in the backlog.
  - With no match it prints nothing and exits 0. Its output never passes 2 KB: whole entries first, in file order, then the first line of each entry that did not fit, then a count of any still left out. An absolute path is read relative to the project.
  - `workflow.md`, Phase SPEC, step 5 runs it; `sdg-end.md` and both templates ask every new entry to name the files it concerns. Entries written before this name their files only where their text happens to, so some are never recalled.
  - The Phase CODE ceiling rose 175 bytes to 32760, at the developer's approval by name, for the one sentence in `workflow.md`.
- **Three guards stop a class of drift instead of one instance of it.**
  - `code-style.md` holds the one banned-name list. The audit's heuristic gains `fn`, which the skill bans and it missed, and `src/assets/rules/sdg-rules.json` bans the same verbs, nouns and abbreviations, without its `handle` exception for event handlers, which tightens the gate. `canon-copies.test.mjs` compares all three.
  - The audit gains `Backlog Shape`: every `Pinned by` in `troubleshoot.md` names a test file that exists, or says in a sentence starting with "No" why no test exists. A record whose test was renamed or deleted read as protection that no longer ran. An absent file, or one with only the template's placeholder, is skipped.
  - `canon-copies.test.mjs` resolves every "`file.md`, Name" reference in the canon to a heading, a rule name or a table row of that file. The four flavors said they inherit "Security, Reliability, Narrative" from `code-style.md`, which has no such sections; they now inherit all of it, Security first included.
- **This repository's narrative check can fail its hooks.** `check-narrative.mjs` printed the drift it found and exited 0, so the `.husky` commit-msg and pre-push hooks that run it could never refuse. It now exits 1 on any violation, pinned by a test that runs it on a planted file. `.husky/commit-msg` now runs the shipped commit-type check first, so a subject without a type is refused here as in every project, and each `.husky/pre-push` step stops the hook on its own failure; the hooks' comments say the narrative check reads the code, not the changelog. The `.husky/` edit was first refused by a permission check and landed once the developer approved it in chat.
- **The audit no longer fails a `release: derived` project on its changelog.** On `derived` the release tooling writes `CHANGELOG.md` from the commits and `workflow.md` tells the agent not to touch it, yet the narrative check failed staged work with an empty `[Unreleased]`. It now reads `release` from `context.md` and reports the check as skipped, "CI writes the changelog". On `manual`, or with no key, it fails as before. This relaxes a check, at the developer's approval by name.
- **The SSOT audit is an evaluation anyone can run again.** `docs/reference/AUDIT-EVAL.md`, beside the reviewer evaluation, keeps the four briefs verbatim, how a round is dispatched and scored, the record of rounds 1 to 3, when a round is worth its cost (before a release that touches the canon, and after a package of fixes) and what it costs, about 600k subagent tokens. Both READMEs link it.
- **A fourth audit round checked this package, and its slips are fixed.** The four briefs of `AUDIT-EVAL.md` ran verbatim on fresh agents, and every finding was read on both sides before it counted.
  - The two contradictions parked after round 3, voice promotions and the phases of `land:`, were not found again.
  - Three slips of this package were: `workflow.md` said Phase SPEC never loads the memory files whole while `sdg-fix.md` still loads `troubleshoot.md`, `recall-backlog.mjs` was missing from `tooling/README.md` and from the load table of `PROJECT-STRUCTURE.md`, and the README line for this page counted its briefs. All three are fixed, and the docs now say "one or more epics" where the ai-driven package was described per epic.
  - Two older contradictions surfaced and wait for a decision: `workflow.md` writes `tasks.md` only at END while an ai-driven epic that parks moves to its backlog during the run, and `review.md` tells the reviewer to stop at the first unmet checklist item while the fresh-context review returns one report. They sit in the backlog with the prose-only ai-driven limits (never the default branch, no merge or rebase), which `git-guard` could refuse.

## [11.4.0] - 2026-12-12

### Added

- **The ai-driven mode can stay on, the way a chosen model stays chosen.** Say `ai-driven on` in chat and every cycle runs ai-driven until a message says `guided`, `spec-driven` or asks to turn it off. Writing `ai-driven` after a prefix still covers one run.
  - The mode lives only in a new `## Mode` section of `session.md`. The file is local and unversioned, so no pull request can switch another developer's agent into the mode, and END's Session Reset leaves the section alone. An older `session.md` gains it the first time the mode is turned on.
  - Each cycle still opens with its own package and its one approval, and push, merge and release stay with the developer. A `## Mode` line nobody asked for saves at most the other stops of one cycle.
  - The Phase Banner names the mode on every turn, `SDG · ai-driven · fix: · Phase CODE`, so such a line shows from the first turn.

## [11.3.1] - 2026-12-12

### Fixed

- **`npm run gate` passes `npm audit` again.** Two packages that only eslint pulls in had published advisories: `cross-spawn` 7.0.6, critical, with three command and argument injection flaws on Windows, and `minimatch` 11.0.9, low, a cache-key bypass. The lockfile now resolves `cross-spawn` 7.1.2 and `minimatch` 11.0.12, both inside the ranges eslint already declares, so `package.json` is unchanged and no major version moved. Both are development dependencies; the published package never carried them.
- **An ai-driven branch may hold a pending changelog.** The ai-driven mode leaves the version bump to the developer after the final report, while the audit failed on any narrative waiting in `[Unreleased]`, so every ai-driven commit in a `release: manual` project met a red gate. On a branch whose name starts with `ai-driven/`, the audit now reports that narrative as pending, neither failed nor passed, and names the branch. On every other branch it still fails until the bump.

## [11.3.0] - 2026-12-12

### Added

- **The ai-driven mode: approve up front, audit at the end.** Writing `ai-driven` right after any prefix moves every approval before the run. The developer approves one package with a SPEC and a PLAN per epic, no question left open, an impact map as each epic's scope, a done condition a command checks, and a threat model for any epic that touches auth, secrets, permissions, personal data or money. The agent then runs CODE, TEST and END for each epic without stopping:
  - every checklist item starts as failing until a command shows otherwise;
  - the fresh-context review runs on every epic;
  - each epic ends in one local commit on an `ai-driven/<slug>` branch, never pushed;
  - a choice that is not obvious goes into a Decision Log.

  An ordinary obstacle goes through the Circuit Breaker. A step that needs a decision the package did not take parks the epic at once, with no alternative tried, and the run continues with the epics that do not need it; sensitive work found during CODE, new dependencies, destructive operations and changes to governance always park. One final report closes the run, and push, merge and the version bump stay with the developer. Only the developer's chat message activates the mode, never a file, and tests pin that rule with the other safety rules. The rules live in `templates/ai-driven.md`, loaded only on activation. The [README](README.md#ai-driven-mode) and the [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md#the-ai-driven-mode-approvals-up-front) describe it, and [the references](docs/reference/REFERENCES.md#autonomy-with-approvals-up-front-december-2026) record the vendor practice it follows.

- **PLAN tasks name what they produce and consume, in every mode.** The order follows those links, so no task consumes what a later one produces, and a link the plan cannot name is a gap closed before approval. In the ai-driven package the same links order the epics: a piece several epics share becomes a foundation epic, and a cycle between two epics is resolved before the run, so an epic does not find out during the run that it depends on another.

## [11.2.0] - 2026-11-28

### Added

- **A cheaper fresh-context reviewer, on every harness.** `review.md` now hands the reviewer only the approved SPEC, `tmp/review.diff` and the paths of new files, instead of the CODE handoff of `agent-roles.md`, and sets the limits that keep a review cheap: one reviewer, a model one tier below the author's, no test or lint runs, the diff before whole files, a findings-only report of at most 400 words, and never a fork. `tooling/agents/` ships one inert reviewer adapter per harness (Claude Code, Cursor, GitHub Copilot, Gemini CLI, OpenCode and Codex) with the same instructions and read-only access where the harness can enforce it, and `tooling/README.md` holds the recipe, including the Hermes Agent configuration line. A test keeps the six identical, read-only and named so no harness loads one as its own `CLAUDE.md` or `GEMINI.md`.
- **The reviewer was tested before it shipped.** [Reviewer evaluation](docs/reference/REVIEWER-EVAL.md) records five cases with planted defects confirmed by running them: on `sonnet` the reviewer found 10 of 10, on `haiku` 9 of 10, at about 10,000 tokens per review against about 61,000 through a general-purpose agent. The Claude Code adapter stays on `sonnet`, and the instructions now keep `blocking` for an unmet SPEC item, a bug or a security hole.

## [11.1.5] - 2026-11-20

### Fixed

- **Thiago faces Cadija in the README.** Both picture rows put Thiago on the left and Cadija on the right, as on the website, and his desk art is mirrored so he looks at her, since GitHub drops the CSS flip the website uses. The intro shows Cadija pointing at the plan checklist and calls her the "secret" agent; the baton pose moves to the SPEC and PLAN section.

## [11.1.4] - 2026-11-20

### Fixed

- **The README tells the guide the way the website does.** Both READMEs carry the website's logo, the name "Spec-Driven Guide" and its tagline, and Thiago and Cadija walk through the cycle: a pair of portraits after the intro, a `feat:` cycle as a chat with their avatars, and Cadija delivering the finished code at the end. Three sections are new, in English and Brazilian Portuguese: a guide without bureaucracy, with one line asking to avoid AI slop; SPEC and PLAN first, including outside code; and an invitation to clone and fork. The prefix table opens with the prefix and closes with the loose ask, and the closing line quotes the website's footer with a link to thiagocaja.dev.
- **Agent lists start with Claude Code and Hermes Agent.** Every list follows one order, and "Using with other agents" is a full table, read from each vendor's documentation: Hermes Agent loads one context file per session and lets `.hermes.md` win, Grok Build reads `AGENTS.md` and `CLAUDE.md` in every directory, OpenCode reads `CLAUDE.md` only where no `AGENTS.md` exists. OpenRouter is described as a model gateway, and Claude Duet and OpenAI Dots as assistants that work outside a repository.
- **Four stops, counted the same everywhere.** The README, the quick reference and the instruction-set summary said the agent stops three times; `workflow.md` stops at SPEC, PLAN, after TEST and before the commit, and all three now say four.
- **The CLI and the npm page use the same words.** The header prints "Spec-Driven Guide" with the website's tagline, the menu offers "Install the guide", and the `review` message that named the old menu label follows it. The package description and keywords follow the new agent order. The menu screenshot from v8.0.0 is now `docs/img/sdg-menu.svg`, drawn from the CLI's strings without a version number.

## [11.1.3] - 2026-11-18

### Fixed

- **The backlog holds no open item.** Risk-tiered gates, the last open question, moved to the decided-against list with its reason. A gate here is a stop, not a queue of reviewers, and what Anthropic's review tiers by risk is already tiered: the SPEC scales with the demand, and the fresh-context review runs only on larger changes or ones that touch auth, data or money. Two technical-debt entries in `troubleshoot.md` described a `CLAUDE.md` the repository no longer has and formatting violations Prettier no longer reports, so they are gone, and `stack.md` declares the stack it was missing, pointing at `engines.node` instead of a version number.

## [11.1.2] - 2026-11-18

### Fixed

- **`writing-lint` fires on Windows.** Claude Code on Windows sends `file_path` with backslashes, and `isScopedPath` tested it against patterns written for `/`, so every Markdown write fell out of scope and the hook exited without a word. The path is now normalized once, before the excluded names, the lexicon check and the scope patterns. It replaces backslashes directly rather than splitting on `path.sep`, which is `/` on Linux and leaves a backslash path as it came; four tests feed backslash paths and run on both CI systems.

## [11.1.1] - 2026-11-18

### Fixed

- **Every document says what the project is today, or is gone.** All 21 documents were read against the canon, and each got a verdict the developer approved before anything was deleted. Three concept documents explained the same five phases, and the diagram in one of them had drifted: it showed steps such as a "Narrative Gate" that `workflow.md` does not have. They are now one [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md), synced to the protocol, with the diagram corrected. `PIPELINES.md` had drifted from the flavor files and now lives as a column in the [quick reference](docs/reference/CHEATSHEET.md#architecture-flavors---flavor). The cost model moved into [Project Structure](docs/reference/PROJECT-STRUCTURE.md), with links to the two byte-budget tests instead of their numbers. The UI research list moved into [the credits](docs/reference/REFERENCES.md). Project Structure also lost five errors, among them a `flavors/` path the CLI never writes and a Session Start that read `tasks.md` instead of `session.md`.
- **Removed what no longer described the product.** Deleted: the SDLC guide, which nothing linked to; the 8-Laws Constitution, whose vocabulary earlier releases had already retired; the v2-to-v6 migration guide, whose steps install v3; and two unused icons. The v8 guide stays, because npm's deprecation notice for `sdg-agents` links to it, and it now points forward to the v10 and v11 guides.
- **The changelog keeps the promise it states.** Line 3 promised that each release moves the previous entry to the archive, and no release since v6.3.0 had done so. The entries from v6.0.0 through v10.0.0 moved to [the archive](docs/CHANGELOG-archive.md) intact, and the rule now reads per major. The roadmap gained v11.0 and v11.1 and dropped its list of four planned extension packages.
- **The README presents v11.1.0 to the people who install it**: `git-guard`, the fresh-context review, the YAGNI ladder, the line-ending recipe and waves. Its Guardrails table names what enforces each gate.

## [11.1.0] - 2026-11-18

### Added

- **`git-guard`, the enforced half of the commit gate.** A PreToolUse hook in `tooling/hooks/` refuses `git push` and `git reset --hard`, inside chains, behind environment variables and after git's global options, and hands the reason back to the agent. The tooling README carries the recipe: the hook, an `ask` permission on `git commit`, and an optional Stop hook that runs the tests. `init` never writes harness settings; the developer registers it.
- **The Guardrails table says which gates are enforced.** A new column names what holds each gate, a hook, a test or nothing but the text, so an advisory rule no longer reads as a guarantee.
- **A contract for unattended runs.** A run with no developer between turns starts with a verifiable done condition, a scope, a turn or spend cap and a sign-off, enforced by the harness (`/goal`, a Stop hook) rather than reimplemented, and it ends at a proposed commit.
- **A fresh-context review on two axes.** `review.md` gains the review an [M] or [L] change gets before the Review Gate: a reader with the SPEC and the diff, and not the conversation, reports fidelity to the SPEC and code quality apart, and every finding is answered. Delegation in `agent-roles.md` moves from task size to criteria: parallel work, noisy output, independent review.
- **Waves for broad requests.** When one cycle takes several items, Phase PLAN groups the tasks by the files they share, letters each wave, and ends each with the suite green. The banner names the wave, and the end of a wave is where a session hands over.
- **Clarification as numbered questions.** Phase SPEC settles every fact the repository can answer, and asks only for decisions, each with a recommended answer.
- **The YAGNI ladder and a never-cut list**, once in `code-style.md` and referenced by the four flavors: does it need to exist, does the codebase, the standard library or an installed dependency have it, is it a one-liner, and only then the minimal code. Validation at trust boundaries, data-loss handling, security and accessibility are never cut.
- **Skill frontmatter.** Every skill opens with `name` and `description` in the Agent Skills format, and the description replaced the "Load in" line it duplicated.
- **Canon agreement tests and `npm run ssot`.** Each rule restated outside its source is now read from both sides by a test: the changelog section mapping against release-please, the commit types against the hook, the router against the command files, the five phases, the Guardrails table and its three copies, and skill frontmatter against the router. Every check was proven by planting the defect it catches. `npm run ssot` runs them with the self-audit.
- **A byte budget on what Phase CODE loads.** The router, `workflow.md`, `code-style.md` and the largest flavor are measured together and held to 32800 bytes, so the kit growing shows up as a number someone raises on purpose.
- **A line-ending recipe and an `eol` declaration.** `tooling/line-endings/` ships a `.gitattributes` and an `.editorconfig` that agree on LF with the batch-file exceptions, and `land:` records what a project declares as `eol` in `context.md`, so the agent knows before it writes code to convert endings.
- **Model currency in `audit:`.** When a new model generation ships, `audit:` re-reads the kit for instructions written for an older one, with `/doctor prompt-audit` where the harness has it.
- **Every `troubleshoot.md` entry names the test that pins it**, so past incidents run on every change instead of being remembered.
- **Credits for the November 2026 audit.** `docs/reference/REFERENCES.md` names each source the kit drew on and what it gave.

### Changed

- **The Work Checklist is no longer recited.** Phase CODE opens on loading `code-style.md`, whose Form items Phase TEST verifies on every changed file; the Intent section and the recitation gate are gone. Current models treat a recited checklist as noise, and a check outside the model already reads the Form items. `checklist-soul.md` follows the same line: three facts settled before the first line, and the rule passes moved into the sweep that runs on the draft.
- **Terse Mode covers working notes only.** SPEC, PLAN, the TEST report, the END summary and handoffs are written in full sentences for a reader who was not there.
- **Absolute rules carry a scope and a reason instead of capital letters**, across the workflow, the commands, the flavors and the skills, since current models read "never" as absolute and over-apply emphasis.
- **Memory never authorizes.** The Persistence Policy in `AGENTS.md` gains its precedence, developer instruction, then `AGENTS.md`, then the backlog, and a file an agent or a PR can write may narrow what an agent does, never widen it. The router's byte budget rose from 3200 to 3360 for that line, with its reason in the test.
- **`learned.md` has entry rules.** One lesson per entry, with its date, cycle and origin, deleted when its reason no longer holds, and promoted to the canon only by a developer.

### Fixed

- **The Form check could pass on nothing.** `governance.mjs` returned an empty checklist when `code-style.md` lost its Form section, and TEST then verified zero items and passed. It fails at load now.
- **Two documents described behavior the code had dropped**: the tooling README still said the managed `.gitignore` kept `.claude/` out of git, which v10 reversed, and `visual-density.md` still said its rule was recited at CODE entry.

## [11.0.2] - 2026-11-18

### Changed

- **The backlog carries an audit of what the agent-skills ecosystem has to offer.** Five read-only passes covered the most-starred skill repositories, `akitaonrails/ai-memory` and `ai-jail`, `mattpocock/skills`, ponytail, the November 2026 guidance for the Claude 5 family and GPT-6.2, and accounts from Anthropic staff. Eleven concepts became backlog items, each with its source and the file it lands in, and most of them remove text: current models treat emphasis and recited checklists as noise, and a rule that cannot bend belongs in a hook. Five were refused with their reason under `Decided against`, among them unattended loops as a default and memory kept outside the repository. No shipped file changed.

### Fixed

- **One bump table, and a test that holds the copies to it.** `versioning.md` said `docs`, `audit` and `land` release nothing, `bump.mjs` released `audit` as MINOR and the other two as PATCH, `auto` released every commit type including `chore` and `test`, and the self-audit failed any cycle that left its changelog entry unreleased. The last `audit:` cycle followed the table, and `npm run gate` went red on `main`. The table now reads: `feat` MINOR; `fix`, `perf`, `docs`, `land`, `audit` and `refactor` PATCH; `chore` and `test` nothing. A type releases when its cycle writes a changelog entry, which is also what the release-please config already expressed by hiding exactly `chore` and `test`. `version-table.test.mjs` reads the table and fails when `bump.mjs`, in either form, or the release-please config disagrees with it. A `chore:` carrying `BREAKING CHANGE:` still releases MAJOR.

## [11.0.1] - 2026-10-18

### Changed

- **One bump and one prune, the same files this repository runs.** Bump lived in four scripts and prune in two, and they had drifted: the `scripts/bump.mjs` that `init` installs was an older fork of the one this repository released with, and the kit shipped a three-script pipeline beside both. There is now one `.ai/kit/tooling/scripts/bump.mjs`, which `init` installs as `scripts/bump.mjs`. It takes a cycle type or a semver level, derives the level from the commits on `auto`, keeps `package-lock.json` in step, and refuses an empty `[Unreleased]` or an already released version before it writes anything. `bump-version.mjs`, `derive-bump.mjs` and `promote-changelog.mjs` are gone; `release:auto` in the tooling README replaces their recipe. A project that already has `scripts/bump.mjs` keeps its copy, since `init` never overwrites it.

### Fixed

- **`npm run prune` keeps the second line of an entry.** This repository pruned with its own copy, which kept only the `- [DONE]` lines and dropped whatever continued them. It now runs the shipped `prune-backlog.mjs`.

## [11.0.0] - 2026-10-18

### Added

- **A link checker that runs in the suite.** `scripts/check-links.mjs` reads every tracked markdown file and reports three kinds of reference that lead nowhere: a relative link to a missing file, an anchor no heading produces, and a `.ai/kit/` path an agent is told to load with no source behind it. The repository is its own fixture, so a broken reference fails `npm test` and CI. Its first run found four, all real. `npm run links:external` also probes the web links, and reports a site that refuses an automated request (401, 403, 429) as unverified rather than broken.
- **`AGENTS.md` tells a fresh clone what to do.** The kit is not in git, and the router routed every cycle into it. The router's header now names `npx spec-driven-guide restore` for the case where `.ai/kit/` is missing, which is every clone.
- **`audit --skip-hygiene`**, for callers that ran lint and tests as their own steps. `npm run gate` and CI use it, so the suite no longer runs twice.
- **CI runs on Windows too, and runs the self-audit.** Every defect below that only Windows shows shipped while CI ran on Linux alone.

### Changed

- **One root file: `CLAUDE.md` is no longer written.** Claude Code reads `AGENTS.md` natively, but only while no `CLAUDE.md` exists, so the pointer the CLI wrote had become what stood between them. `init` removes the pointer an earlier release left, keeps a `CLAUDE.md` the developer wrote, and warns when that file does not import `AGENTS.md`. See [Migration to v11](docs/guides/MIGRATION-v11.md).
- **The protocol stops where the documents said it stops.** The README, the Constitution and the cheatsheet all promised a stop after TEST; `workflow.md` had none, so the agent could roll into END on its own. Phase TEST now ends on a Review Gate.
- **The plan stays out of the versioned queue.** PLAN wrote its task list into `tasks.md` and every checkpoint wrote there again, so a shared file took one developer's working state on each cycle. The plan and its checkpoints live in `session.md`; END writes one `[DONE]` line for the cycle.
- **END stages what the cycle changed, not `git add .`**, which swept in whatever else sat in the tree.
- **The subagent handoff carries what a cold start needs.** `agent-roles.md` named "context refs" and nothing else. The payload now lists the approved SPEC and PLAN verbatim and every path the subagent reads, the subagent never commits or writes the backlog, and a second failed correction stops the cycle. It also stopped loading on every cycle: it loads only when work is delegated.
- **`land:` and the router assume no stack.** The survey reads whichever build manifest exists instead of `package.json` alone, the examples carry no pinned versions, and `context.md` gains a `bump` command so `manual` release works outside Node.
- **The documents were pruned of what ages.** The README reads the Node.js minimum from `engines` through a dynamic badge, the duplicated `land:` allow-lists point at the one list the agent reads, the cheatsheet names gates by name instead of by step number, and the IDE table lists only the agents that still need a line of configuration. The repository's own `tasks.md` dropped from 22 KB to 8 KB of closed entries already recorded in git.
- **The pre-commit hook lints what is staged and nothing more.** It ran the full lint, the full suite and lint-staged, while pre-push ran the suite again.

### Fixed

- **`audit` exited 0 on every gap it reported**, so `npm run gate` and CI passed whatever it found. It exits 1 now.
- **The sync check approved a kit that did not exist.** A missing `.ai/kit/` produced an empty drift list and a green line; it fails now and names the rebuild command. It also compares both ways, so a file the canon carries and the kit lost is reported. Outside this repository it checks the kit against the manifest hashes instead of skipping.
- **A check with nothing to inspect reported a pass.** Code style and test expectations on a project with no `.mjs` sources, hygiene on a project with no `package.json` or no `lint` script, and the narrative check before a first `CHANGELOG.md` report skipped now, instead of a pass or a failure the project did not earn.
- **The audit header printed the audited project's version** as if it were the CLI's. It prints the CLI's.
- **Manifest keys depended on the platform.** A Windows install wrote `skills\code-style.md`, which a macOS `review` reported as a file it had never seen. Keys are POSIX on every platform, and a manifest already committed with backslashes still compares.
- **`review`'s "Sync with Core" reopened the wizard.** It handed the recorded selections through an environment variable nothing read; it passes them the way `restore` does.
- **`--no-bump` was parsed and then ignored**, so every Node install gained `scripts/bump.mjs`. The flag reaches the install now, and `--help` lists it, along with `gate`, `narrative` and their options.
- **END ran `npm run prune`, which exists only in this repository.** It runs the pruner the kit ships.
- **`clear` left `AGENTS.md` routing into the tree it had just deleted.** It removes the root files the CLI wrote, recognised by their sentinel, and its warning no longer claims `tasks.md` is outside git.
- **The managed `.gitignore` ignored `.env.example`.** The block now carries `!.env.example`, since it is written last and overrode any negation above it.
- **The hygiene check failed on Windows whatever the result**, because `npm` is `npm.cmd` there and a shell-less spawn never started it.
- **A Windows checkout failed the gate on line endings alone.** `.gitattributes` pins LF, which the hooks, the lint and the manifest hashes all assume.
- **Stale guidance in the commands**: `sdg-audit` asked for "Engineering Law" violations, a vocabulary removed in v4.1, and `sdg-feat` named `competencies/delivery.md` without its kit prefix. `brace-expansion` was bumped past a high-severity advisory.

### Removed

- **`buildClaudeContent` and the `CLAUDE.md` writer.**
- **The Context Report and Cost Estimate steps.** Each cost tool calls on every cycle to print an estimate built on constants, and `wc` does not exist in the shell many Windows agents run.
- **The Intent Routing table in `workflow.md`**, a copy of the router already in context.

## [10.0.0] - 2026-08-28

### Added

- **`.ai/` separates by ownership, and the framework's copy leaves version control.** One directory held two things belonging to different people, and only the `.gitignore` knew where the line ran. `.ai/backlog/` is what the developer and the agent write, and it stays versioned. `.ai/kit/` is what the CLI installs, and it does not: an install went from 80 tracked files and roughly 9000 lines to 11 tracked files and 254. The measurement that opened the cycle also corrected it. An update was never the noisy part, since git compares content and 73 of the 80 files come out byte-identical, so v8.0.1 to v9.0.0 produced a 7-file diff. The install is what carried the weight, and the boundary is what carried the ambiguity. A wrapper directory was chosen over a negation ladder in the `.gitignore` for a reason the ladder itself demonstrates: with `.ai/*` plus negations, a file the developer writes inside `.ai/` is discarded in silence, which is the polarity a `git check-ignore` on this repository confirmed. With the wrapper, one line is ignored and everything else is kept by default.

- **`.ai/kit/` is cleared whole before every install, and what it held is named.** Pruning by manifest inventory, shipped in v9.0.0, could never reach a file the developer added by hand, and the code said so: a file that was never in a manifest is out of reach. Clearing reaches it, and is safe only because the backlog now sits outside the directory being cleared. Every removed file the incoming canon does not carry is printed with its path, so a deletion the developer did not expect is reported rather than silent. The contract this establishes is worth stating plainly: an edit inside `.ai/kit/` is lost on the next install, with no diff to warn about it.

- **`restore` rebuilds the tree a commit describes, and verifies it.** The kit is a pure function of the pinned version and the recorded selections, both of which `.ai/.sdg-manifest.json` carries and git keeps, so a clone with no `.ai/kit/` can reproduce exactly what its commit held. The command refuses any release but the one the manifest pins, naming the exact `npx spec-driven-guide@<version> restore` to run, because restoring with a different release rebuilds a different tree under the same commit. It then hashes every restored file on disk against the manifest, rather than hashing the package the files came from, which is what makes the answer about the project instead of about the installed CLI.

- **An install reuses the selections the manifest recorded.** With the kit out of git, a re-install that asks again is a re-install that can answer differently with nothing in the diff to show it: a project installed with the MVC flavor and re-run with `--quick` silently became Lite. Whatever the caller leaves unstated is now taken from the manifest, and a stated answer still wins. Where the installed CLI differs from the pinned release, the install says so and names the command that reproduces the recorded tree.

- **`audit:` fails on any reference still pointing outside `.ai/kit/`.** The move rewrote 223 paths across 34 files, and a reference left behind resolves to nothing while an agent follows it, with no error raised anywhere. The scan runs in maintainer mode over `src/assets`, `docs` and both READMEs. Five documents are excluded by name, four because they record what earlier versions did and one because a migration guide has to print the paths its reader is about to untrack.

### Changed

- **`tasks.md` separates the queue from the session pointer.** The file was classified as session state in v6.0 and the classification was right about the principle and wrong about the unit: of its 154 lines in this repository, 141 were `## Backlog` entries carrying the reasoning behind decisions not yet taken, and 8 were the current objective. The durable half stays in `tasks.md` and is versioned now, which is the first release where a backlog entry survives a lost disk. `## Now` and `## Active` move to `session.md`, which stays local, because a shared session pointer makes one developer's agent resume another developer's task, and because a merge conflict inside markdown is read by an agent as instruction.

- **The managed `.gitignore` block covers what SDG installs, and nothing else.** `.claude/` came out: it holds `settings.json`, `commands/` and `agents/`, which the developer writes and a team shares, so the blanket entry discarded them the way the pre-v6 `.ai/backlog/` line discarded team knowledge. `.cursor/` and `.kiro/` were spared on exactly that reasoning one release earlier, and the comment stating it sat two lines above the entry that broke it. `.ai/last-prompt.md` came out with it, an entry that outlived by six majors the feature removed in v3.0.0. Both, plus `.ai/backlog/tasks.md`, are reclaimed rather than dropped, so the lines disappear from projects that already carry them.

- **A recommended `.gitignore` ships in the tooling catalog.** Generating it at install was rejected: the file would land inside the kit without being in the manifest, and the off-canon report would name it as debris on the next run. It ships as an asset, and a test writes a real `.gitignore` into a temporary directory and compares the two blocks, so changing the writer and forgetting the sample fails before release rather than after.

- **The installed tree is documented as it is.** Both READMEs open the tree with the backlog and follow with the kit, naming who writes each file and whether git keeps it. `PROJECT-STRUCTURE.md` described `.ai/backlog/` as gitignored, which stopped being true in v6.0.

### Removed

- **`pruneStaleEmissions` and `removeGeneratedInstructions`, superseded by the clearing.** Their helpers went with them, and `instruction-assembler.mjs` lost 140 lines it had been carrying past the 500-line ceiling this project sets.

- **The `.ai/last-prompt.md` machinery, dead since v3.0.0.** Five functions with no caller, two constants and two orphaned imports, 103 lines. The residue file it left in this repository was still on disk four months after the feature that wrote it was removed, because nothing has ever cleared `.ai/` outside the directory the install owns.

### BREAKING CHANGES

1. **The installed tree moved to `.ai/kit/`.** Run `npx spec-driven-guide init --quick`, then `git rm -r --cached .ai/skills .ai/instructions .ai/commands .ai/tooling`. The install removes the old tree, names any file no release wrote before removing it, and prints the command. Anything invoking the tooling by path, a `package.json` script or a husky hook among them, needs the `kit/` segment added.
2. **`.ai/kit/` is no longer versioned.** A fresh clone does not carry it. Run `npx spec-driven-guide restore`, and add that step to any CI job that reads the tree.
3. **`tasks.md` splits.** The install writes `session.md` only when none exists, so an existing `tasks.md` keeps its `## Now` and `## Active`. Move those two sections across by hand.

See [Migration v9 → v10](guides/MIGRATION-v10.md).

## [9.0.0] - 2026-08-27

### Added

- **The install converges: what the canon drops is now deleted instead of accumulating.** Only `.ai/instructions/` was ever wiped before a regen, so `.ai/skills/`, `.ai/commands/` and `.ai/tooling/` were copy-over-never-delete and every file the canon retired stayed on disk forever. A project installed at v3 still carried `staff-dna.md`, deleted in v4.1, and an agent that greps the skills directory reads a rule the framework abandoned four majors ago. The fix needed no new bookkeeping: the previous manifest's `contentHashes` keys already inventory what an earlier release emitted, so a key the current canon no longer produces names a file this version would never write. That is also what bounds the deletion. A file the developer added by hand was never in a manifest, which puts it out of reach by construction rather than by an exclusion list someone has to maintain. A directory left empty by its last stale file goes with it, the emission roots themselves always survive, and `.ai/backlog/` is excluded by an explicit scope rather than by omission. A manifest key that resolves outside its root is refused, because the manifest is a file on disk and a tampered key would otherwise steer `rmSync` at the rest of the tree.

- **The `.gitignore` is a managed block now, rewritten whole, so an entry can be retired as easily as added.** The old writer only appended and only matched literal lines, which meant the canon could add an entry and never remove one. The consequence was not theoretical: `.ai/backlog/` was emitted before the volatility policy, v6.0 identified it as the line throwing away the stack declaration, the accumulated patterns and the troubleshooting log, and then nothing migrated the projects that already carried it. Every install predating v6 has kept `learned.md` and `troubleshoot.md` out of git ever since, in a framework whose documentation promises that team knowledge is versioned. The block reclaims every line the CLI ever emitted, verified against the history of the writer rather than assumed, the two em dash headers from before the punctuation sweep included. What it ignores is one directory and not a family of them: `.claude/`, where nothing this project prescribes lives any more. The first draft generalized to `.cursor/`, `.windsurf/` and `.gemini/` for symmetry and was wrong, since the README asks the developer to commit a pointer file inside `.cursor/`, and Kiro's own documentation calls `.kiro/` non-optional in git. Ignoring a vendor directory that carries authored files is the `.ai/backlog/` defect again, aimed at another tool, and a test now names the four roots that must never enter the block. Lines outside the two markers are the developer's and survive untouched, which is what protects a `.ai/` the developer wrote on purpose, this repository's own negation ladder among them.

- **A Persistence Policy in `AGENTS.md`, and a Guardrails rule in the protocol.** The framework had nine constraints on agent behaviour and none on agent memory, so the harness default won by silence: knowledge that `learned.md` and `troubleshoot.md` exist for was going into a per-machine store invisible to the team, to git and to `audit:`. The policy is three lines and it sits in the always-loaded router rather than in a skill loaded on demand, because a default that is always on is only contradicted by a rule that is always on. `workflow.md` Phase END and the `learned.md` template now say the same thing at the two moments it is about to be violated. The Guardrails rule names the nine constraints that were scattered across five sections and one command file, and adds the tenth the repository's own record showed missing: a claim about the codebase is grounded in a file read this session and carries its `file:line`, or it ships marked unverified. That gap has cost a release already, when v7.0.1 reported that no interactive path existed for the audit and `index.mjs:226` had one. Both READMEs carry the table, and say the part that matters: no instruction stops a model from being confident, so the checks that hold on their own are the mechanical ones.

### Changed

- **The framework names its own balance, and stops calling itself the method it optimizes.** The concept doc opened as "Spec-Driven Development Guide" and declared five mandatory phases, which is the SDD label the v8.0.0 rename walked away from in writing and the ceremony reading the product exists to avoid. It is now `SPEC-DRIVEN-GUIDE.md`, it names Spec-Driven Development as the origin it keeps the core of, a specification agreed before code and a checklist that says when the work is done, and it names what it drops, the directory of artifacts to maintain and the template to fill for a typo. The thesis that was applied everywhere and stated nowhere is now a rule in `workflow.md`: the spec scales with the demand, the gates do not. It was already visible in `domain.md` refusing ceremony for small bounded contexts, in `agent-roles.md` executing `[S]` tasks without delegation, and in the Lite flavor's YAGNI, four instances of one rule that had never been written as the rule. `harness` is defined in both concept tables in the sense the field uses it, guides and sensors and memory, with this framework as the portable layer and the runtime underneath it. Kiro joins the IDE table in the group that needs no wiring at all: its documentation states that an `AGENTS.md` in the workspace root is picked up automatically and, having no inclusion modes, is always included.

- **Nothing SDG owns goes into a vendor directory, and the tooling catalog stopped teaching otherwise.** The roadmap has declared the constraint since v6.0, no `.claude/` directory and no per-harness folders, while `tooling/README.md` told the developer to `mkdir -p .claude/hooks`, copy the script in and register it there. The premise had reached the code, where a `why:` comment justified a path resolution by a copy that should never have happened. The hook reads the harness payload from stdin and so is registered rather than copied: it runs from `.ai/tooling/hooks/` where the install already put it, and the registration is documented against user-level settings so no configuration file lands in the repository at all. A project-level one remains the developer's call, and the managed block keeps it out of git along with the other runtime scratch directories.

- **The `AGENTS.md` token budget moved from 2700 to 3000 bytes**, by what the Persistence Policy costs and by nothing else. The guard exists to stop the router drifting back into the knowledge dump it was before v3, and it keeps doing that at the new line.

## [8.0.1] - 2026-08-19

### Fixed

- **The README screenshot shows the v8.0.0 menu, and its filename dropped the `-v2`.** The published capture still carried `Agents v2.12.0` in its title line, six major versions behind what the CLI prints, and the option rows still used the old separator. The replacement was cropped to the framing of the image it succeeds, 492 by 205 pixels, so the `<kbd>` frame in both READMEs keeps its proportions: the `npx spec-driven-guide` prompt line came off the top, the column of Inquirer markers came off the left, and the top padding was restored afterwards.

  The rename from `sdg-agents-menu-v2.png` to `sdg-agents-menu.png` reverses one decision recorded in 8.0.0, which kept the asset filenames so that no mirrored README would break. `raw.githubusercontent.com` serves those files with a long cache, so replacing the bytes under a path already fetched shows the old capture to anyone whose cache still holds it, and a new path is the only invalidation the host offers. The `-v2` suffix also named a revision that no longer meant anything, since the file it distinguished itself from has not existed for months.

## [8.0.0] - 2026-08-19

### Changed

- **The package is `spec-driven-guide`, and `sdg-agents` is deprecated pointing at it.** The old name carried neither the brand nor a term anyone searches: `SDG` resolves to the UN Sustainable Development Goals across every engine, and the field this project works in is written out as spec-driven, never abbreviated to SDG by anyone but this repository. The hyphens are load-bearing rather than cosmetic, since a search for `spec driven` splits on them and finds nothing inside a mashed compound, which is what ruled out the alternatives weighed along the way. npm has no rename and no alias, so `sdg-agents` stays installable and permanently deprecated with a message naming the successor, which is the only redirect the registry offers. Publishing the hyphenated form also blocks anyone else from taking `specdrivenguide` or `spec_driven_guide`, by npm's own moniker rule against names identical without punctuation.

  The version did not reset. `spec-driven-guide` is a fresh package where any starting number would have been legal, and 1.0.0 was rejected on the evidence: Babel carried `babel-core` 6.26.3 into `@babel/core` 7.0.0 and Vue carried `vue-cli` 2.9.6 into `@vue/cli` 3.0.0, both renaming the same product, while the one project that did reset had rewritten itself into a new monorepo first. A deprecation notice sending a reader from 7.0.1 to a 1.0.0 replacement reads as a downgrade at the exact moment of most doubt.

  Two of the swept sites are behaviour rather than text. `fs-utils.mjs` and `prompt-utils.mjs` both decide maintainer mode by comparing the `package.json` name against a literal, so a partial application would have left the CLI unable to recognise its own repository and would have disabled drift detection in silence; both flip in this commit, and the flag reads `isFrameworkPackage` now instead of naming the literal it compares. `version-utils.mjs` polls a package that does not exist until the first publish, verified to fail silently on its not-ok branch. Three files were left alone on purpose: the `CHANGELOG.md` history, `CHANGELOG-archive.md` and `MIGRATION-v3.md` name what the package was called at the time, and rewriting a record to match the present is how a record stops being one. The icon and menu assets keep their filenames, because renaming an asset breaks the raw URL of every README already mirrored elsewhere.

- **`SDG` stays as the internal acronym, by decision rather than by omission.** The cycle commands, `sdg-rules.json`, the `AGENTS.sdg.md` sidecar and the `SDG` phase banner are read by agents inside a repository and never by an index, so the argument that moved the package name does not reach them. Cascading the rename there would have been a breaking change for every installed project in exchange for nothing.

- **The four indexing fields that were empty are filled.** Every repository in the account carried an empty topic list, and this one also had no homepage and a seven-word description naming nothing a person would type. npm keywords went from 14 to 25, adding the high-intent terms the old list missed entirely, `agents-md`, `spec-driven-development`, `ai-governance`, `claude-code`, `agent-rules` and `prompt-engineering` among them, and `homepage` points at specdrivenguide.org rather than back at the repository's own README.

## [7.0.1] - 2026-08-08

### Fixed

- **The README's pitch now sits above the concepts instead of below them.** A reader met a six-row glossary before learning what the tool asks of them, and the one sentence that separates this project from a prompt file was nowhere on the page. `Start with a prefix` opens the file now, carrying the line the site leads with: instruct the agent the way you would write a commit message. Under it, three ways to ask the same thing, a loose sentence, a hand-written spec, and a prefix, each with what comes back. The concepts table moved inside a `details`, which puts Quick Start roughly forty lines closer to the top without deleting anything a returning reader looks for. The note about referencing `AGENTS.md` when an agent ignores the rules moved down to What Gets Installed, next to the file it talks about. `README.pt-BR.md` mirrors all of it, section for section.

- **Prefix descriptions matched to specdrivenguide.org, where they were already written.** The trigger tables in `README.md` and `CHEATSHEET.md` each carried their own wording for the same six cycles, so the site said `land:` defines vision and scope before the first line while the README said it turns a raw vision into a grounded backlog. The site's copy is now the one text in both, cycle names included, which turns a page a reader arrives from into a page that says what they just read. The tables also settled a contradiction they had been carrying: `CHEATSHEET.md` stated that `end:` takes no argument, while `sdg-end.md` opens on a section called Additional Context and the site shows `end: <optional instruction>`. Two sources against one, and the cheatsheet line is gone.

- **`versioning.md` and `writing-readme.md` were shipping undocumented.** Both are loaded by command rather than by the router, which kept them out of the `SKILL_CATALOG` correctly and out of `PROJECT-STRUCTURE.md` by accident, leaving the skill enumeration in three documents describing a set two files short. Each has a section now, naming what it owns and which command loads it, and the README skill list names them alongside the rest. `versioning.md` also gets its own line in What the instruction set covers, since the two release modes it declares are the reason a team can ship without one person owning the version number.

- **The phase diagram redrawn, with the stop between TEST and END that the protocol always had.** The old three-line sketch marked two waits and the `end:` trigger and said nothing about what any phase produces. The replacement gives each phase its subtitle from the site, what it delivers, and its stop, and it grows downward rather than sideways, so a narrow screen scrolls the page instead of the diagram. The third stop is the substantive change: the developer reads the TEST report and either sends the cycle back to CODE or types `end:`, and the diagram now shows it. `SPEC-DRIVEN-DEV-GUIDE.md` states it at Phase END, which opens on a check rather than a summary, because typing `end:` over a red report ships a changelog entry and a commit message for work that does not hold. `CONSTITUTION.md` counts the stops, the commit gate included.

- **`AGENT-DEEP-FLOW.md` described a cycle three versions old.** Its mermaid graph ran TEST straight into END with no gate between them and closed on `Commit Suggestion` followed by `Next Steps`, drawing an agent that commits on its own. Phase SPEC listed three prefixes where the router has five, `land:` and `audit:` missing. Phase END described a changelog and a commit message and knew nothing about the release modes that decide whether either gets written. The graph now carries a Review Gate that loops back to CODE and a Commit Gate that loops back to the proposal, and the breakdown covers both modes, the bump, and the lock on the commit.

- **`CHEATSHEET.md` gains a Governance Cycles section, because `land:` and `audit:` never ran the five phases.** Standard Lifecycle sat alone under a heading that implied it covered every prefix, while `land:` runs VISION through STOP and `audit:` runs Phase SPEC and stops there. Both are drawn on their own now, each in its own `details`, each closing on what the developer gets back: a `stack.md` and a task list shaped as the `feat:` prefixes to type next, or a finding list where each entry runs as its own `fix:` cycle. Keeping the audit's report separate from its repair is what leaves a change traceable to the cycle that made it.

- **The Maintenance section listed the subcommands and never mentioned the menu.** `npx sdg-agents` opens a menu whose Settings entry runs the governance audit, through the same `AuditRunner.audit()` the subcommand calls. One line above the commands says so now, since a reader who never types a subcommand still has a way to audit.

## [7.0.0] - 2026-08-07

### Added

- **`versioning.md`, a skill for what the commit says and who decides the number.** The canon had no rule for commit messages while three files pointed at one that never existed. `ci-cd.md` cited `code-style.md` `StaffGradeVCS`, a name absent from every file in the repository, and `data-access.md` cited an `SDG Linear Flow Style` that `sql-style.md` calls Vertical Style. Behind the first pointer sat a real hole: `workflow.md` mandated a release subject format, `review.md` gave a title format for pull requests, `writing-soul.md` listed commit messages as perennial artifacts, and no file held the convention. `VersionControl` is now that rule, derived from the thirty most recent commits and from the `commit-msg` hook rather than proposed, and every citation resolves to it. It landed in `code-style.md` first and was moved out before the release: that file declares itself loaded in Phase CODE, the rule is used only in Phase END, and 3.2KB of it rode along on every CODE entry of every cycle in every project. Loading a rule where it cannot be used is the same defect this cycle audited for elsewhere, so the skill is loaded by `sdg-end.md` and stays out of the Phase CODE router. `ci-cd.md` was considered as the home and rejected: it is a backend-category skill triggered by pipeline work, so a frontend-only project would never load it and would lose the commit convention entirely.

- **Two release modes, because the version is derived from the same table wherever it runs.** `derived` computes it in CI; `manual` computes it on the maintainer's machine. `release` in `context.md` declares which, `land:` asks the question once for new projects, and an absent key reads as `manual` so a project predating the rule keeps the behaviour it had. `.ai/tooling/github-actions/` ships the release-please workflow, its config and its manifest, all inert. release-please rather than semantic-release because merging the release PR is a human gate, and the alternative automates away the approval this ruleset calls non-negotiable. The shipped config maps `audit` and `land` onto changelog sections, which no stock configuration knows about and without which those cycles ship invisibly.

- **Two scripts that give the manual mode locally what CI does in the other one.** `derive-bump.mjs` reads the commits since the last tag and prints the bump they imply, applying the same table release-please runs, which is what lets a project move between the modes without renumbering a release. `promote-changelog.mjs` moves `[Unreleased]` under the new version and seeds a fresh block. With `bump-version.mjs` between them the manual release is three steps, one job each, and none of the three touches git, so staging and committing stay where the approval is. They are separate files rather than flags because reading history is a query and writing a file is a command, and because `bump-version.mjs` carries a tested guarantee that it never shells out. The promotion refuses an `[Unreleased]` block carrying no narrative, section headings with nothing under them not counting, since promoting an empty block mints a version header with no notes behind it, which is the one failure a changelog exists to prevent and which this project has already paid for once. It also refuses a second run on the same version, because stacking two headings puts the notes under the wrong number and the symptom appears releases later. Fourteen tests across the two.

- **`ui-ux.md` Phase 0.9, the layer the elevation stack was missing.** S0 to S3 rise toward the user and said nothing about controls that accept input, so a field landed on the same fill as the card holding it. S-1 is defined relative to its parent and moves the same direction in both themes, down, because a depression loses light whichever way the scale runs; where the parent already sits on the floor of the scale the fill holds and the border carries the boundary alone. Four semantic feedback roles join it, explicitly outside the 60-30-10 budget, since that distribution describes the interface at rest and counting feedback against it pressures the designer to under-signal failure. Form anatomy covers label placement, permanent help text, error text in the same slot so rows do not jump, required marking, field width and fieldset grouping. Phase 0.8 gains the light-theme foreground table that only the dark theme had, in a skill that declares light and dark peers.

- **A security baseline that names its edition.** `security.md` tracks OWASP Top 10:2025, the eighth installment, with a table mapping all ten categories onto the rules that answer them. The table was built twice: the first pass came from search summaries and had five of ten rows numbered wrong, which the pre-commit link check caught by reading `owasp.org/Top10/2025/` itself. Two categories had no counterpart here and are new rules: cryptographic discipline (A04) and authentication strength (A07). A10, mishandling of exceptional conditions, was already answered by the fail-closed policy and by explicit return, fail fast and centralized errors in `code-style.md`, and the row is what makes those count as controls rather than style. `audit:` gained the currency check, since a superseded edition is the one kind of drift a repository cannot detect from its own contents, and `sdg-land.md` gained the four canonical security sources its allow-list lacked while carrying twelve for languages.

- **The cycle now carries its own state.** A Phase Banner opens every turn with the intent, the phase and the task position, read from `tasks.md` rather than from the conversation, which is what lets it survive a new session. The `## Active` entry carries `phase:` for the same reason. `context.md` gained a `## Commands` block, since Phase TEST said "run the linter" without naming it and the agent rediscovered the build every cycle. Phase SPEC gained an assumptions line, the one Karpathy rule with no counterpart here: `none` is a valid answer and an unstated assumption is not.

### Changed

- **`testing.md` had its naming default on the minority case.** The xUnit form was the rule and natural language the exception "for JS/TS", in a framework whose every artifact is JavaScript and whose own suite uses the other form. The two are now peers with the real discriminator named: BDD frameworks nest, so the name splits between block and case; xUnit frameworks report a bare method name, so that one name carries all three parts.

- **`delivery.md` stopped contradicting the skill it defers to.** It declared `rounded-sm (6px)`, `rounded-md (10px)` and `rounded-lg (16px)`, none of them Tailwind defaults and none of them announced as custom, while `ui-ux.md` presets speak a different radius vocabulary entirely. Radius now derives from the preset and the concentric rule. The duplicated one-line entry point rule went back to its source in `code-style.md`, and the redundant surface list gave way to the pointer that was already beside it.

- **Three SSOT citations named a rule differently from the file defining it**, so a search from the pointer found the pointer. `DataShielding`, `AbstractEnvNaming` and `NoConfigTemplates` now match the spelling of the bullets they name. The Lite flavor states how its 300-line upgrade trigger relates to the 500-line ceiling, which read as a second limit. `cloud.md` moved its Dockerfile example off Node 22, two majors below the supported floor and in a fenced block, which is what agents copy verbatim.

- **The skill router gained `writing-soul.md` and corrected one description.** `ui-ux.md` Part 5 asks Phase CODE to load the soul for UI copy and no route existed. `visual-density.md` is filed under Surgical, which describes the file and not the rule: the core rule is recited on every CODE entry as a `WorkChecklist` item, and the file itself now says so.

- **`learned.md` advertised a loading contract no router honoured.** Its header claimed it loads during `feat:` cycles; nothing loaded it anywhere, and only `audit:` reads it. The header now names its real consumers, and states that it holds the evidence and never the canon.

### Fixed

- **The `commit-msg` hook rejected the breaking-change marker.** `feat!:` and `feat(engine)!:` both failed the pattern, which is the marker every release tool reads to pick MAJOR, so adopting derived versioning would have meant never publishing a major. The contradiction ran deeper than the hook: `auto-bump.mjs` had parsed `!` for MAJOR since before this cycle, so the project already read a signal it forbade anyone to write. Proven in both directions, the old hook exits 1 and the new one exits 0 on the same message, with two regression tests.

- **The version derivation was blind to scoped commits.** `detectBumpType` matched `/^feat:/` and `/^[a-z]+!:/`, neither of which accepts a scope, so `feat(engine): x` was scored patch instead of minor and `feat(engine)!: x` was scored patch instead of major. A breaking change escaping as a patch is the worst available failure for that function. Both expressions now accept the optional scope the hook has always allowed, with two tests that fail against the previous ones.

- **A test now blocks the drift class this whole cycle was about.** `release-config.test.mjs` reads the accepted type list straight out of the hook's regex rather than restating it, and fails when a type the hook accepts has no changelog section. Restating the list would have created the second source the test exists to detect.

## [6.3.0] - 2026-08-07

### Added

- **The em dash rule had no detector, which is why 779 of them accumulated after v6.1.0 declared it.** `writing-soul.md:69` has banned the character since that release, and `writing-lint.mjs` never looked for it: neither lexicon carried a punctuation class, so the hook read every document as clean. Both lexicons gain `## Banned punctuation` with the em dash and its accepted replacements. The hook needed no code change, which was the point of the lexicon split: a term bounded by punctuation is already matched as a plain substring, so the arrow that separates term from replacement and a plain hyphen both stay silent. Four tests cover it, two of them negative. `writing-soul.md` joins `checklist-soul.md` in `EXCLUDED_BASENAMES` for the reason the exclusion already existed: a document that has to spell out the banned character to ban it cannot be scanned for it.

- **The assembler now recognises the titles it emitted in earlier releases, not only the current one.** `writeManagedFile` decides whether a root `AGENTS.md` belongs to the CLI by matching one sentinel line, and this cycle rewrote that line in both files. The consequence was observed rather than reasoned about: the first regen of the cycle refused to update this repository's own `AGENTS.md`, classified it as a file the developer wrote, and dropped an `AGENTS.sdg.md` sidecar beside it. Every project installed before this release would have hit the same thing, silently, and kept receiving sidecars instead of updates. `hasManagedSentinel` matches the current sentinel or any legacy one, and the two em dashes in `LEGACY_SENTINELS` are stored data rather than prose, documented as such at the declaration. Two regression tests, both verified to fail against the unfixed function.

### Fixed

- **This repository's own README sat outside the convention its skill states, and the translation sat two directories down.** `writing-readme.md` shipped in v6.2.0 putting the translated README at the repository root; this one kept it at `docs/i18n/README.pt-BR.md`. Moved with `git mv`, taking the banner link, seventeen relative links inside the translation, and the maintainer file check at `audit-bundle.mjs:244` with it. The eight mentions in `docs/CHANGELOG-archive.md` record where the file lived at the time and stay. Checking both files against the skill's own Quick checks then found four gaps in both languages: no `## Fundamental concepts` table, the two readers unnamed in the intro, no `prettier-ignore` guard over a badge block a formatter would happily rewrap, and three badges without `logo=`. All four closed, and the guard was verified by running Prettier over the result rather than trusting the comment.

- **Both READMEs opened with seven dense bullets before the reader reached an install command.** The five blocks that are reference rather than instruction moved into `<details>`: what the instruction set covers, the full `init` tree, the `land:` cycle step by step, the per-agent config table, and the documentation index. Default visible length went from 237 lines to 114 in both languages, with the section order the skill requires (intro, concepts table, then the narrative sections) preserved. Both files verified for parity section by section. All 44 links checked, 13 internal and 15 external per file, all resolving; the three new badge logos were confirmed to actually embed an icon rather than merely return 200, and npm's 403 is its documented bot block, with the registry confirming the package.

- **779 em dashes across 79 files, open since v6.1.0 and counted at 735 in the backlog.** 755 sites were edited and 202 more cleared by regenerating `.ai/` from the swept canon. Structural forms went through ordered rules (headings, labelled list items, table cells, code-span labels); the remaining 285 were decided one at a time, since a comma, a colon and a sentence break are not interchangeable. `docs/CHANGELOG-archive.md` alone held 283 across 101KB of prose and took a scripted pass that reads the left side of each site, using a semicolon where a comma would have read as another list item. The sweep introduced two defects of its own, both caught and fixed: a colon added to a line that already had one, turning `Phase: SPEC — MODE: PLANNING` into three labels where there were two (now an arrow, in 17 sites), and a colon placed after a question mark in `CHEATSHEET.md`. Both are now named in `writing-soul.md`, which tells the next sweep to reread the line after replacing. Left untouched on purpose: the 24 sites in `.ai/backlog/`, which is working state already excluded from the hook by basename, so the new detector starts with no false alarm anywhere.

## [6.2.3] - 2026-08-07

### Fixed

- **`eslint-plugin-import` was the only thing standing between this repository and ESLint 10, and it was holding a rule that never fired.** The plugin's latest release is 2.32.0, published 2025-06-20, and it caps its peer at `eslint: ^9`, so `npm install eslint@10` fails on ERESOLVE rather than on anything in our own code. The repository consumed exactly one rule from it, `import/extensions`, configured to require explicit extensions on relative imports. A sweep found zero extensionless relative imports in `src/` and `scripts/`, so the rule was reporting on nothing, and Node's own ESM loader already fails with `ERR_MODULE_NOT_FOUND` the moment an extension goes missing, which the test suite surfaces immediately. The maintained fork `eslint-plugin-import-x` does support ESLint 10, and it was rejected: it depends on `@typescript-eslint/types` and on `unrs-resolver`, a native binary, which is a large amount of machinery to install in a project with no TypeScript in order to police a rule with no violations. The plugin is removed, along with the `import/extensions` block in `eslint.config.mjs`. The `snippet.mjs` shipped to consumer projects never declared that rule, so nothing in the published product changes.

- **The premise that ESLint 10 would break the five local rules was wrong, and checking it first was what made the cycle small.** The expectation was that the flat-config formatting rules would be deleted in the major and that `src/assets/tooling/eslint-rules/` would need rewriting. ESLint 10 keeps `operator-linebreak`, `multiline-ternary`, `no-multi-spaces` and `padding-line-between-statements`, deprecated exactly as they already were in 9, so both `eslint.config.mjs` and the published `snippet.mjs` needed no edit. The five rules were audited against the actual removal list in the migration guide and were already clean: no `context.getSourceCode()` or its siblings, no `getTokenOrCommentBefore`, no `isSpaceBetweenTokens`, no `type` key in any `RuleTester` error object. The one change that could have broken them silently, `Program` now spanning the entire source text, does not reach `semantic-spacing` or `blank-before-assertion` despite both reasoning over token positions. All 47 rule tests pass unmodified under 10.8.0, which is the evidence, not the assumption.

- **`no-useless-assignment`, new in the 10 `recommended` set, caught a dead initializer.** `let partnerInfo = ""` in `writePartnerContext` was overwritten by both branches of the `if`/`else` immediately below it, so the empty string was never read. It becomes a `const` holding a vertical ternary, which is the form this project's own style rules already prescribe for a branch too long to sit inline. The same edit extracts `name.split(" ")[0]` into `const firstName`, since the call was duplicated across the two template literals. The rule was fixed in the code and not silenced. The other two additions to `recommended`, `no-unassigned-vars` and `preserve-caught-error`, had no exposure in this repository.

- **Both dependency overrides were dead weight, and the upgrade is what killed them.** `js-yaml` was pinned because it arrived through `eslint` to `@eslint/eslintrc`, and ESLint 10 removed the eslintrc system entirely, so the package is now absent from the tree. `brace-expansion` was pinned because it arrived through `eslint-plugin-import` to `minimatch@3`, and that plugin is gone; `eslint` now brings `minimatch@10.2.6`, which asks for `^5.0.8` and resolves 5.0.9 on its own. This was verified rather than reasoned: the `overrides` block was deleted, `node_modules` and the lockfile were removed, and a clean install reported zero vulnerabilities with `brace-expansion` at 5.0.9. The v6.2.2 entry below notes that `js-yaml` stayed on the 4.x line because `@eslint/eslintrc` required `^4`; that constraint no longer exists, and the answer turned out to be removal rather than a crossing to 5.x.

- **lint-staged 17 was measured on partial commits instead of trusted, because 17.0.0 changed how the index is restored.** The release replaced `git add <originally staged files>` with `git update-index --again`, which touches the exact mechanism behind a bad commit in this repository back in April. Two probes ran in throwaway repositories against 17.3.0. With the unstaged edit on a different line than the task rewrote, the task ran, only the staged content was committed, and the working-tree edit survived intact. With the unstaged edit on the same line, lint-staged exited 1, reverted both index and working tree to their original state, and wrote the unstaged work to a recoverable `.git/lint-staged_unstaged.patch`. It is fail-safe in both, so the April incident was git semantics plus a bump script that staged two files, not a tool that destroys work. Node floors are satisfied without touching `engines`: ESLint 10 requires 24 on the 24 line and lint-staged 17 requires 22.22.1, against a declared `>=24.0.0`. Nothing prevents a future cycle from reinstalling `eslint-plugin-import` and blocking the next major again, since no gate guards that door.

## [6.2.2] - 2026-08-07

### Fixed

- **The shipped `pre-commit` was written for a shell that carries no errexit, and husky runs every hook through `sh -e`.** Line 17 of `.husky/_/h` invokes `sh -e "$s"`, and both external calls in `src/assets/tooling/husky/pre-commit` are command substitutions assigned to a variable. Under errexit an assignment whose substitution exits non-zero ends the script on the spot, so the `if [ -z "$PROMPT" ]` guard and the `LLM_EXIT=$?` capture written three lines below each call were unreachable. A missing `sdg-agents` or a missing LLM CLI ended the hook with exit 127 and no output, husky reported a failed hook, and git blocked the commit. The comment at the top of the same file states the opposite intent: an unavailable LLM is infrastructure and never a verdict. Both calls now carry `|| VAR=$?`, which places the substitution in an OR list and exempts it from errexit. Running the hook by hand hides the whole thing, because an interactive shell rarely sets errexit: on the old file `sh` exits 0 and prints the warning, `sh -e` exits 127 in silence.

- **The LLM review stage is opt-in, and off in a fresh copy.** `SDG_GATE_LLM` ships empty, and an empty value returns 0 before the staged diff is read, so the hook validates nothing until a developer wires a command into it. Three commented examples sit directly above the variable, and an exported value works as well, which is how a pipeline enables the review without editing a copied file. The rest of `.ai/tooling/` already works this way: pre-made, inert, activated on demand.

- **`commit-msg` sourced a file that husky v10 stopped shipping, and hid its own failures.** The `. "$(dirname -- "$0")/_/husky.sh"` line prints a deprecation banner on husky 9.1 and exits 2 under `sh -e` wherever the file is absent, which is what v10 makes permanent. It is gone, and nothing replaces it. A second failure in the same file came from the same shell behaviour: `head -n 1 "$1"` on an unreadable path ended the hook before any `echo` could run, so a broken invocation blocked the commit without saying why. A `[ ! -r "$1" ]` guard now names the file it could not read, and still exits 1, because an unreadable commit message is a reason to block.

- **The husky hooks had no test, which is why a shell-level defect survived several releases.** `src/assets/tooling/husky/husky-hooks.test.mjs` runs both files the way husky does, through `sh -e`, inside a throwaway git repository holding one staged file, and asserts the exit code. A `PATH` shim stands in for `npx` and for the review command, so the suite needs no network, no API key and no LLM CLI installed. Eight cases: review disabled exits 0 in silence, a failing prompt stage and an absent review command each exit 0 with a warning, a BLOCK verdict still exits 1, the prefix check answers 0 and 1, an unreadable message file is named, and no line sources the removed shim. All eight fail against the previous version of the hooks and pass against this one.

- **Every test name in the suite contradicted the naming rule this project publishes.** `TestNamingConvention` in `testing.md` states that `describe`/`it` blocks take natural language and that the `should` prefix adds no information, and 222 names across 23 files opened with `should`. The rule is the correct side of the contradiction: the tests for the ESLint rules, the newest test files in the repository, were already written in the canonical form. The 222 names are rewritten to third person, conjugated rather than stripped, since removing the prefix alone leaves an infinitive where the form needs `-s`: `should exit` becomes `exits`, `should copy` becomes `copies`, `should hash` becomes `hashes`, `should not X` becomes `does not X`, `should never X` becomes `never Xs`, `should be` becomes `is`, `should have` becomes `has`. The diff was verified as name-only, with zero changed lines outside an `it()` call.

- **Two dependency overrides had gone stale under new advisories.** `js-yaml` was pinned at `^4.2.0` and resolved 4.3.0, which GHSA-5p4m-2wfm-xmqj covers, and `brace-expansion` was pinned at `^5.0.8`, which GHSA-rgw5-rvv9-x895 covers up to and including that version. Both arrive transitively through the lint toolchain, `eslint` to `@eslint/eslintrc` and `eslint-plugin-import` to `minimatch`, so neither is a direct dependency to bump. The pins move to `^4.3.1` and `^5.0.9`. `js-yaml` stays on the 4.x line although 5.2.3 is published, because `@eslint/eslintrc` requires `^4` and crossing a major across that boundary belongs to a dependency cycle, not to an audit fix.

## [6.2.1] - 2026-08-03

### Fixed

- **A referenced host stopped resolving, and nobody noticed because nobody clicks a link in a document they wrote.** `tweak.cn` was cited in `docs/guides/UI-UX.md` and `docs/reference/REFERENCES.md` as the source for perceptual color scaling. Its DNS resolves to a parking address and no TLS handshake completes. The project it meant is `tweakcn.com`, which is also how the project spells its own name, so the visible label changed with the href. Found by sweeping all forty-four external URLs in the repository, which is the only way this class of defect surfaces: a dead link reads as a live one until someone follows it.

- **The repository was referenced under the name it carried before it was renamed.** GitHub keeps a renamed repository reachable at its old path, which is why six references to `sgd-agents-cli` opened correctly and stayed wrong for months. The redirect does not cover everything: `api.github.com/repos/thiagocajadev/sgd-agents-cli` answers 301, so any consumer reading the metadata without following redirects finds nothing. `package.json` also contradicted itself, with `repository.url` on the old name while `bugs.url` and `homepage` were already on the canonical one. Corrected in `package.json`, in both READMEs (banner image, CI badge, screenshot), in `docs/guides/MIGRATION-v3.md`, and in the local git remote.

- **An earlier fix pointed the metadata at the alias instead of the repository.** The v6.0.0 entry below records `repository.url` being moved from `sdg-` to `sgd-`, justified by the local remote reading `sgd-`. The remote was the stale side. That entry stays as written, because a changelog records what happened and this one supersedes it; the lesson is that a git remote is a local convenience, not evidence of what a repository is called.

## [6.2.0] - 2026-08-02

### Added

- **A skill for the one part of a README the soul never governed: the banner.** `writing-soul.md` starts at the first paragraph, so the block above it, the logo, the title, the tagline, the live link and the badge row, was written from memory on every cycle and came out different each time. `writing-readme.md` states it as seven rules, each one observed in at least two repositories rather than proposed from a template: a square logo carrying `width` and `height` both, since a missing dimension lets the page reflow while the image loads; the title as `<h1 align="center">` inside the block, because a markdown `#` above it leaves the title outside the centering; one sentence of tagline, then `<br>`, then the link to the translation; a live link only when the project is published; every badge on `shields.io` with `style=flat-square` and wrapped in an `<a>` that opens what it reports; the badge row ordered identity and status, then stack, then meta; and a bare `<br>` after `</div>`, without which the first paragraph sits flush against the badges. Part 2 hands everything below the banner back to the soul and restates the three rules that decide how a README reads. Four conventions that had diverged across repositories are settled here: the translated README lives at the repository root as `README.<language-tag>.md`, the badge row sits below the title, the skill ships the full skeleton as a block to copy, and the `| Area | Stack |` table is documented as the variant for documentation repositories, where a flat row would wrap over several lines. The skill loads on a `docs:` cycle that touches a README, alongside the soul and the checklist, and it stays out of `SKILL_CATALOG` for the same reason they do.

- **The shipped skeleton survives a formatter.** `prettier` reformats fenced `html`, and it rewrote the banner example into the `><img` continuation form and turned every `<br>` into `<br />`, leaving the example contradicting the rules table three lines below it. The block now carries `<!-- prettier-ignore -->`, verified by running the formatter against a copy and diffing, and the skill says so in one line, because a reader copying the skeleton into a repository with `prettier` inherits the same rewrite.

## [6.1.0] - 2026-08-02

### Added

- **The writing soul separates the rule from the lexicon, so an English rule fires on a document delivered in any language.** A rule is a defect class plus the test that detects it; a lexicon is the concrete instances of that class in one language. They changed on different days and lived in the same place, which is why a soul carrying its banned words inline only ever worked in the language those words came from. `writing-soul.md` now holds twenty-seven classes stated as tests, twelve of them backed by instances and fifteen of them shape, plus the sections it never had: delivery in a language other than English, and six language-neutral formatting rules. `lexicon/en.md` absorbs the four banlists that were hardcoded in the hook. `lexicon/pt-BR.md` is new, built from defects caught in review across several cycles rather than assembled from a dictionary, and it deliberately omits the classes that need judgment (an absolute stated without data, a verbal crutch found by counting, a jocose reading of a phrase that is also legitimate), because an advisory hook that fires on innocent prose gets ignored and then protects nothing. A project that wants a different voice from the canon swaps its lexicon and leaves the rules alone.

- **`writing-lint` reads the lexicon at runtime instead of carrying lists in code.** Adding a term, or a whole language, is a text edit. The parser takes a `##` heading as a defect class and every bullet under it as one instance, skipping fenced blocks so a file can document its own format, and an instance may carry the accepted replacement after an arrow, which the hook prints with the hit. Matching moved from `\b`, which is ASCII-only in JavaScript and misfires on accented terms, to Unicode lookarounds, so `simplesmente` is found and `adjust` still does not report `just`. The hit line now names the class and the language. Scope grew to `src/content/**` and `.mdx`, where a consumer project keeps its posts, and the lexicon tree plus `checklist-soul.md` are excluded, since a document whose job is to catalogue banned instances cannot be scanned for banned instances. The lexicon resolves from the project root rather than from the hook's own path, because installation copies the hook to `.claude/hooks/` and a relative resolution would break there. When nothing resolves, the hook says so and names every path it tried: a run that loaded no list proves nothing, and it used to look exactly like a clean run.

- **The checklist names the classes that survive a clean banlist sweep.** Part 2 said "re-read hunting fresh metaphor", too vague to fire on its own, and a cycle whose sweep came back clean on the first pass still drew fifteen corrections in review. It now runs thirteen passes, one per form class, the first five carrying the real example that escaped: dramatic turn, binary contrast, coined jargon, announcing clause, and one concept explained three times. Two process rules join them, each earned by shipping the defect first. The sweep runs after the last line of the cycle is written, because passages requested at the end reintroduced classes already corrected. A class found once is swept across the whole file with `grep`, because every defect pointed out in review had a sibling in the same file, once fifty-five lines below. Phase END of a `docs:` cycle closes the loop: a class or an instance learned this cycle is promoted into the soul or the lexicon, `learned.md` keeps the evidence and never the canon, and `sdg-audit` reports classes recorded there with no counterpart in the canon.

- **The Cascade is now the Narrative, stated the way the SDG site states it.** "Read the code like a story. High-level intent at the top, implementation details below." The old name described the shape of the call graph; the new one describes what the reader does with it. Renamed across the four architecture flavors, `check-narrative.mjs`, the `Form` table of `code-style.md`, section 4 of the Constitution, and the spec-driven guide. Release history keeps the wording it shipped with. The same pass fixed the four flavor files still inheriting from `staff-dna.md`, deleted at v4.1.

- **Four occurrences of banned jargon were living in the canon.** `deep dive` sat in `code-style.md` twice, in the project-structure reference, and in the `SKILL_CATALOG` entry that writes it into the `AGENTS.md` of every generated project. The term had been on the banlist since the hook shipped and never fired once, because `writing-lint` is a `PostToolUse` hook: it sees what is written, never what already sits on disk. Found by running the new hook over every file this cycle touched, which is now a step of Part 2.

## [6.0.3] - 2026-07-25

### Fixed

- **A freshly initialized project failed its own first `prune`.** `init` writes a `## Done` section holding `<!-- [DONE] description -->`, and `prune-backlog` read that comment as content it could not parse: `Format drift in "## Done"`, exit 1, on output the CLI had just generated and nobody had edited. The drift detector shipped in `6.0.2` was right to be loud, but it only knew one way to say "deliberately empty", the `_(placeholder)_` form a live backlog uses, while the seed template speaks the other. Both are now an answer rather than drift, in each of the two independent implementations: `src/engine/bin/lifecycle/prune-backlog.mjs` behind `npm run prune`, and `src/assets/tooling/scripts/prune-backlog.mjs` shipped to consumers. Genuine drift still exits 1, quoting the offending line.

- **The `- [DONE]` bullet was enforced by the script and modeled nowhere.** `prune` has always required the bullet, in both copies (`startsWith("- [DONE]")` in one, `/^-\s+\[DONE\]/` in the other), while every artifact the agent reads before writing an entry showed the marker bare. The seed `tasks.md` template modeled `[DONE]`, `[IN_PROGRESS]` and `[TODO]` without it, and `workflow.md` instructed `Mark [DONE] → ## Done` in the Task Handoff checkpoint and named no format at all in Phase END step 3. An agent imitating its own templates therefore wrote entries the script would refuse to recognize, and the failure surfaced cycles later as unexplained drift. Template and instructions now state the bullet everywhere the agent looks. The regression tests seed from the shipped template file itself rather than a fixture, so a future template edit that breaks the script's contract fails in this repository instead of in a consumer's first prune.

- **The `brace-expansion` override no longer covered the advisory it was written for.** [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) widened its affected range to `<=5.0.7`, which swallowed the `^1.1.16` pin and put six high-severity findings back into `npm audit` through the ESLint toolchain. The override now points at `^5.0.8`; the package ships dual CJS/ESM and requires Node 20 or newer, so CJS `minimatch@3.1.5` still resolves and the toolchain is unaffected. Development dependencies only: no consumer of the published package was ever exposed.

## [6.0.2] - 2026-07-22

### Fixed

- **The pre-commit hook the installer ships never reviewed anything.** `src/assets/tooling/husky/pre-commit` piped the raw staged diff straight into `gate --check`, a stage that expects the LLM's JSON verdict. Every commit hit the same `Invalid JSON from LLM output` path and exited 0, so the gate approved by definition. A correct four-stage hook already existed at `src/assets/hooks/pre-commit.sh` and was reachable from nothing: no code path referenced it, only a line in the archived changelog, while `writeToolingAssets` copied the broken twin into `.ai/tooling/`, and `src/assets/tooling/README.md` told the user to install exactly that one. Two divergent assets for one job is what let the wrong one ship unnoticed. The working pipeline now lives in the file that actually gets copied, and the orphan is deleted. The hook also separates its failure modes, since they are not the same event: an unavailable LLM warns and lets the commit through, because infrastructure is not a verdict, while an unreadable verdict is reported as such. The deprecated `husky.sh` shim line is gone from it, removed in husky 10; `commit-msg` still carries it and is left for its own fix.

- **A verdict the gate could not read was counted as zero violations.** `filterBlockViolations` returned an empty array for any non-array input, so a report whose shape it did not recognize produced `canCommit: true` and exited 0 with no output at all, quieter than the invalid-JSON path, which at least warned. This was not hypothetical: `claude --output-format json`, the LLM named in the shipped hook, wraps the model's answer in `{"type":"result","result":"…"}`, so even a correctly wired hook approved every commit in silence. `checkResult` now unwraps one level of agent-CLI envelope before reading the report, and rejects a report without a `violations` array instead of interpreting it as a clean review, naming the keys it did find. The defensive branch inside `filterBlockViolations` is gone rather than kept as a second, quieter fallback.

- **`gate --check` had no way to fail when it could not verify.** Failing open on a parse error is right for an automatic pre-commit hook and wrong everywhere else, and there was no way to ask for the other behavior. Unreadable input now always reports itself on stderr, and `--strict` turns the exit code into 1, which is recommended in CI, where a silent pass is worse than a false alarm. The default is unchanged, so existing hooks keep their fail-open semantics.

- **`bump` promoted its own scaffolding into released history.** `### Added` and `### Fixed` are placeholders the next cycle writes into, but promotion renamed the `[Unreleased]` header and left everything beneath it untouched, so a cycle that only fixed things shipped a released block advertising an empty `### Added`: plus a doubled blank line where the section had been. Found by hand while releasing this very version. Promotion now drops subsections the cycle left empty, and leaves the block untouched when _every_ subsection is empty, since that means there is no narrative to promote at all and the audit already reports it. Verified against the file it broke: reconstructing this release's `[Unreleased]` and re-promoting it reproduces the hand-corrected `CHANGELOG.md` byte for byte. `scripts/` had no tests because it was outside the test globs; the trailing `run()` is now guarded by `bootstrapIfDirect` so the module can be imported without executing a release, `promoteUnreleased` is exported, and `scripts/**/*.test.mjs` joins `npm test` with six cases.

- **`prune-backlog` could not tell an empty section from one it failed to parse.** A `## Done` section holding forty lines in a format the script did not recognize produced `Nothing to prune (0 ≤ 3)` and exited 0, word for word what a genuinely empty section produces. That silence is what hid a format change here for several cycles. Both are now distinct: content present with no recognizable entry is reported as drift, quoting the first unrecognized line, and exits 1. The backlog's own `_(placeholder)_` marker stays a valid answer rather than drift. The fix lands in two places, because there are two independent implementations of this script: `src/engine/bin/lifecycle/prune-backlog.mjs`, which `npm run prune` and therefore Phase END uses, and `src/assets/tooling/scripts/prune-backlog.mjs`, which ships to consumers. Same defect, different code, separate test suites: the same root cause as the two pre-commit assets.

## [6.0.1] - 2026-07-22

> First published v6, and the upgrade path from `5.9.0`: everything under `6.0.0` below arrives with it, breaking changes included. `5.10.0` and `6.0.0` were tagged in the repository but never reached npm.
> On its own this release adds nothing. It repairs a CI that had been red since `3d978b8` and a tarball that carried repo-internal tests.

### Fixed

- **The mirror test read a directory that no clone has.** `SyncCheckerMirror` called `readdirSync` on `.ai/tooling`, which is gitignored generated output, so it threw `ENOENT` on every CI run since `3d978b8` while passing on any machine that had run `init`. It now generates the tree into a temp directory through `writeToolingAssets` and compares it recursively against `src/assets/tooling`. That is strictly stronger: the old assertion compared two trees that both lived on the developer's disk, so a generator that stopped copying a directory would still pass against a mirror left over from an earlier `init`. Verified by sabotage, filtering `hooks/` out of the copy makes the new test fail and name the three missing files. Local mirror drift stays covered where it belongs, in `sdg-agents audit`, which `npm run gate` already runs.

- **Engine tests shipped to every consumer.** The tarball carried 27 test files, 18 of them repo-internal engine tests with no value outside this repository. A `.npmignore` had tried to stop this with `src/engine/lib/*.test.mjs`, which failed twice over: a single `*` does not cross directory boundaries, so everything under `lib/domain/`, `lib/core/` and `lib/infra/` slipped through, and a root `.npmignore` is superseded entirely once `package.json` declares `files`. The exclusion now lives where npm reads it, as `!src/engine/**/*.test.mjs` in `files`, and the dead `.npmignore` is gone. Package drops from 111 files and 504 kB to 93 files and 396 kB. The nine tests under `src/assets/tooling/` deliberately stay: `writeToolingAssets` copies that tree into the consumer's `.ai/tooling/`, and the ESLint rules ship with their tests so a consumer can verify and extend them. Verified by installing the tarball into a scratch project and running `init`: 24 tooling files land, and no engine test follows.

- **CI ran Node 22 while the package required Node 24.** `engines.node` has declared `>=24.0.0` since v5, so the pipeline was validating on a line the package says it does not support. The matrix now pins 24, the active LTS. Both READMEs state the requirement in prose beside the badge rather than in the badge alone.

## [6.0.0] - 2026-07-22

> Closes epic Harness Alignment 2026-07 with task E5, and names as breaking the change the epic introduced. Tagged in the repository but never published to npm: `6.0.1` is the release that carries it.

### Added

- **The backlog knowledge files are versioned in this repo.** E3 taught the generator to classify `.ai/backlog/` by volatility; E5 applies it to the generator itself. The root `.gitignore` traded its single `.ai/` line for a per-level negation ladder (`.ai/*`, `!.ai/backlog/`, `.ai/backlog/*`, then one `!` per knowledge file), since git will not descend into an excluded directory. `context.md`, `stack.md`, `learned.md` and `troubleshoot.md` are now tracked; `tasks.md`, `impact-map.md` and `.ai/last-prompt.md` stay local. The ladder is specific to this repo, where `.ai/` is a generated mirror of `src/assets/` and must be ignored. A consumer project owns its `.ai/` tree outright and versions it whole, so `writeGitignore` still emits the three volatile paths and nothing more. Those three lines are kept verbatim in the root file below the ladder, redundant as rules but load-bearing: `writeGitignore` matches literal lines, and dropping them makes every dogfood run append them back.

- **`local/duplicate-consecutive-statement`, the fifth local ESLint rule.** Two adjacent statements with identical source text are reported, in any block body, at module scope, and inside a `switch` case. Deferred since 2026-04-18, when a duplicate `console.log` in `clear-bundle.mjs` was fixed by hand and the detector was left pending; it lands as a lint rule rather than a `governance.mjs` heuristic so it runs before the agent reads the file and costs no gate tokens. Deliberately dumb by design: there is no allowlist of callees, because no static analysis separates a copy-paste slip from a side effect meant to run twice. A genuine double call carries an `eslint-disable-next-line` plus a comment saying why, which is how that intent should be stated regardless. No autofix, since deleting a statement is destructive. Verified against Biome 2.5.5 with `preset: "all"`: no diagnostic, so the rule joins the four already listed as ESLint-only in `tooling/README.md`. Eight tests, seven through `RuleTester` and one through the `Linter` API, since `RuleTester` executes the rule directly and never sees inline disable directives. Zero findings across the existing codebase.

### Fixed

- **The changelog carries one release; the rest moved to the archive.** `CHANGELOG.md` was 50KB and growing, so a reader looking for what shipped last scrolled past twenty versions to find it. Everything below the current entry now lives in `docs/CHANGELOG-archive.md`, whose header states that entries are preserved verbatim and describe the release that shipped them rather than the CLI today. Migrating the entries exposed a link defect: those entries carry repo-root-relative paths (`src/engine/...`), which resolved from `CHANGELOG.md` and break from inside `docs/`. 161 links were rewritten relative to `docs/`. Eight remain pointing at files that later releases deleted, and the header now says so.

- **Documentation caught up with six releases.** `ROADMAP.md` still ended at v5.0 and called it current; it gained v5.x and v6.0 milestone rows plus matching Detailed Vision entries. The migration guide stopped at v5.0 and now carries a v5.x → v6.0 section with the breaking table, upgrade steps, and the hand-edit the `.gitignore` needs, since `writeGitignore` only appends. `TOKEN-OPTIMIZATION.md` gained an intro separating the current cost model from the historical v3 compaction record and dropped the idiom references retired in v5.0. `CHEATSHEET.md` gained the intro paragraph the writing soul requires after an H1, lost a paragraph that restated the row above it, listed the missing `narrative` command, and dropped the "law violations" wording retired in v4.1.

- **Two concept docs contradicted the protocol they describe.** `SPEC-DRIVEN-DEV-GUIDE.md` documented the cycle triggers as `/sdg-feat` and `/sdg-fix` slash commands, which the vendor-neutral constraint rules out and the CLI has never installed; the triggers are message prefixes. The same file granted a "Reasoning Exception" at both approval gates, letting reasoning models proceed to PLAN and CODE without the developer, which `workflow.md` does not permit. `AGENT-DEEP-FLOW.md` still sent the END phase to write the next objective into `context.md`, moved to `tasks.md` in v5.10.0, and to log insights into a `## Engineering Insights` section of `context.md` that exists in no template; that knowledge goes to `learned.md` and `troubleshoot.md`.

- **README slimmed, badges added, spacing loosened.** The feature list dropped nested sub-bullets that repeated what the linked docs already say, and the `end:` explanation that appeared twice was cut to one. Seven badges replace two: npm version and downloads, CI status, Node, license, AGENTS.md compatibility, and changelog format. Both top-level lists were converted to loose lists so the bullets breathe.

- **The pt-BR README realigned with the English one, then rewritten to the writing soul.** Both carry the same seven badges, the same slimmed feature list, the same loose-list spacing, and the same eight sections. The translation also carried a defect of its own: its installed-tree diagram still listed `idiomas` under `instructions/`, retired in v5.0. The prose pass applied the soul's pedagogical rule that the English version does not need: every English term that would stop a Brazilian reader now carries a translation in parentheses on first use (`Work Checklist`, `Circuit Breaker`, `quality gates`, `flavor`, `stack`, `backlog`, `Impact Map`, `runtime`, `drift`, `RCA`, `ADR`, `slash commands`). Cut along the way: the "Sinta-se à vontade" filler, the mechanical metaphor "onde cada tipo de lógica mora", the binary contrast "Stack é dinâmico, não catalogado", and the loanwords that had plain Portuguese equivalents (`elicita`, `semeia o backlog`, `enriquecimento`, `scaffold`). The closing `_O equilíbrio é a chave._` stays in both READMEs by the author's decision: it is a personal principle, not a flourish.

- **`package.json` pointed at a repository that does not exist.** The `repository.url` field read `sdg-agents-cli` while the remote is `sgd-agents-cli`, so the repository link on the npm page was broken.

### BREAKING CHANGES

- **Governance lives at the repo root.** The canonical `AGENTS.md` left `.ai/skills/` for the project root, and `CLAUDE.md` `@`-imports the root path. An install made from any v5 release keeps a stale `.ai/skills/AGENTS.md`, and any tooling that reads governance from the old path reads a copy that no longer receives updates. **Migration:** re-run `npx sdg-agents init`. The legacy file is deleted under the same ownership sentinel that guards the writes, so an `AGENTS.md` you wrote yourself survives untouched.
- **The generated `.gitignore` no longer blankets `.ai/backlog/`.** `writeGitignore` only appends, so a project installed from a v5 release keeps its legacy `.ai/backlog/` line and continues discarding `stack.md`, `learned.md` and `troubleshoot.md`. **Migration:** delete the `.ai/backlog/` line by hand, re-run `init`, then commit the three files.

## [5.10.0] - 2026-07-22

> Epic Harness Alignment 2026-07, tasks E1 through E4.

### Added

- **`AGENTS.md` now lands at the repo root, where harnesses already look for it.** The canonical governance moved out of `.ai/skills/`, so Codex and any other tool that reads a root `AGENTS.md` pick it up with no wiring, and `CLAUDE.md` beside it `@`-imports `AGENTS.md` instead of a nested path. `.ai/skills/` holds skills only. A copy left under `.ai/skills/` by an earlier install is deleted on the next `init`, since two copies is the drift this move exists to prevent. `writeAgentConfig` returns the outcome per file (`written`, `unchanged`, `foreign`).
- **Ownership guard on both root files.** Neither is overwritten blindly: ownership is recognised by the canonical title line the CLI always emits, so a file without it belongs to the developer. A hand-written `AGENTS.md` is left untouched and the governance is written to `AGENTS.sdg.md`; a hand-written `CLAUDE.md` is left untouched with no sidecar, since Claude Code reads that exact filename or nothing. Either case prints a warning at the end of `init` naming the file and the action to take, and the run still exits `0`. The same sentinel guards the legacy cleanup, so a `.ai/skills/AGENTS.md` you wrote yourself survives.
- **`## Now` objective moved from `context.md` to `tasks.md`.** The objective sat in the project brief, one file away from the task list it describes, and drifted into a history log. It now lives beside `## Active` in `tasks.md`, and the template carries a comment saying it holds one objective, not a log. Readers updated: `workflow.md` Phase END step 4 (renamed to Objective Update), `commands/sdg-end.md`, `skills/AGENTS.md` Session Start.
- **`writeGitignore()` test suite.** The generator had no coverage at all. Six cases now hold the contract: volatile entries present, no blanket `.ai/backlog/`, knowledge files never listed, pre-existing `.gitignore` without a trailing newline preserved, header not duplicated when already present, and byte-identical output across repeated `init` runs. A seventh test scans `ui-utils.mjs` and `clear-bundle.mjs` for any line that calls a knowledge file gitignored.

### Fixed

- **Generated `.gitignore` reclassified by volatility.** The blanket `.ai/backlog/` entry discarded team knowledge along with session state. `writeGitignore` now ignores three files by name (`.ai/backlog/tasks.md`, `.ai/backlog/impact-map.md`, `.ai/last-prompt.md`), leaving `context.md`, `stack.md`, `learned.md` and `troubleshoot.md` versioned. Stale summaries corrected in `ui-utils.mjs` (two post-init lines), `clear-bundle.mjs` (deletion warning box), `README.md`, `README.pt-BR.md` and `PROJECT-STRUCTURE.md`. **Migration:** `writeGitignore` only appends, so a project installed before this release keeps its legacy `.ai/backlog/` line. Remove it by hand and re-run `init`.
- **Biome config repositioned as a baseline, not a visual-density equivalent.** Three claims in `src/assets/tooling/README.md` coupled Biome to visual density, which it does not enforce. Beyond the wording, the shipped config was invalid on Biome 2.5.5 (`$schema` pinned at 2.0.0, deprecated `suspicious.noConsoleLog`) and collided with its own template copy at the project root. Repaired alongside it: `check-sync` declared four mirrored trees but compared two, the manifest missed `tooling/` and extensionless files, and `build` / `review` / `clear` pointed at paths that no longer existed. Added `gate` and `dogfood` scripts.

## [5.9.0] - 2026-07-11

### Added

- **`checklist-soul.md`, operational companion to `writing-soul.md`.** New skill holding the writing ritual: a mental reset recited before the first write of each file (naming the training default being suspended), three rule passes that point at soul sections instead of restating them, the procedural checks the soul has no home for (gloss coverage judged by reader comprehension, explicit ASCII link anchors, fenced blocks byte-identical during a prose pass, Good examples dogfooding `code-style.md`), and a pre-checkpoint validation gate built on the `writing-lint` hook plus manual passes for the defects no banlist catches (fresh metaphor, restated point, effect closer). Loaded alongside `writing-soul.md` by `sdg-docs`, `sdg-land`, and `sdg-end`; cross-linked from `ui-ux.md`. Division of labor is strict: the soul owns the rules, the checklist owns the ritual, and no rule is stated twice.
- **`writing-soul.md` anti-patterns: three model vices.** `Metaphor for mechanics` ("the handler swallows the error") → say what the code does. `Effect closer` (aphorism or verdict ending a section) → end on the last piece of information. `Filler paragraph` → cut it. They land in the soul rather than the checklist because `writing-lint.mjs` derives its banlists from the soul.

### Fixed

- **`writing-soul.md` acronym gloss separator.** The optional functional gloss now follows an interpoint (`·`) instead of a comma: a comma reads as part of the expansion, while the interpoint marks where the expansion ends and the gloss begins. Example: `**CI/CD** (Continuous Integration/Continuous Delivery · pipeline that automates build, test, and deploy)`.

## [5.8.0] - 2026-07-08

### Added

- **`ui-ux.md` Phase 0.8, Light Theme Calibration.** New rule symmetric to Phase 0.7 (dark). Light theme now gets the same surface discipline: a graded Zinc scale with Zinc 50 (L≈98%) as the ceiling, never `#FFFFFF`; depth conveyed by soft shadows since surfaces cannot go lighter; primary text Zinc 900 (L≈20%), never `#000000`. The Elevation Stack (Phase 0.2) light column moved from `White` to `Zinc 50`, with a both-themes note banning pure white in light and pure black in dark.
- **`writing-soul.md` concision + anti-density rules.** Added `Say it once` (state the point, cut restatements, do not over-extend the subject) and `Break large blocks` (paragraphs past five lines become lists or split; three-line bullets split into sub-bullets) to `How to write`, plus three matching entries in `Quick checks before delivering`.

### Fixed

- **`delivery.md` §1 Response Envelope migrated to the `ok`-discriminated union.** The discriminator is now `ok` (literal `true` / `false`) instead of `success`, with a fixed key order `ok → meta → payload` and the irrelevant branch omitted (never `error: null` nor `data: null`). Errors follow RFC 9457 Problem Details (`type`, `title`, `status`, `detail`, `instance`, `code`, `errors`) with `error.status` equal to the real HTTP status. `meta.timestamp` (UTC, RFC 3339 `Z`) is present on errors only, keeping success bodies deterministic for ETag / idempotency. `Result<T>` / `IsSuccess` stays an internal domain pattern that the adapter converts at the controller edge. Reference norms cited: RFC 9457, JSON:API, Stripe and GitHub error objects.
- **Surface hierarchy enforced in both themes.** `delivery.md` §2 Frontend gained a both-themes surface-hierarchy bullet that holds the S0→S3 tonal steps and the Zinc 50 / Zinc 950 ceilings, pointing at `ui-ux.md` Phase 0.2 / 0.7 / 0.8.
- **README (en + pt-BR) revised for the updated writing soul.** Broke the dense multi-line bullets in the feature list into a lead sentence plus sub-bullets, removed prose em dashes (comma, colon, or sentence split), and converted the reference-list separators to colons. Links, badges, code blocks, and technical content preserved; the English and Portuguese versions kept in parity.
- **`js-yaml` moderate vulnerability resolved (GHSA-h67p-54hq-rp68).** Added a `package.json` `overrides` pinning `js-yaml` to `^4.2.0` (resolves to 4.3.0), clearing the quadratic-complexity DoS that reached the tree transitively through `eslint → @eslint/eslintrc`. This unblocks `npm audit --audit-level=moderate`, the CI step that was failing the push.
- **Tooling test stderr noise silenced.** `bump-version.test.mjs` and `prune-backlog.test.mjs` now pass `stdio: ["ignore", "pipe", "pipe"]` to `execFileSync`, so the deliberate error-path cases no longer leak `❌ Usage` / `❌ Not found` lines into `npm test` output. Production scripts are unchanged; real CLI users still see the messages.

## [5.7.2] - 2026-05-11

### Added

### Fixed

- Bump patch test, republish on npm; v5.7.1 não foi publicada.

## [5.7.1] - 2026-05-11

### Added

### Fixed

- **`src/assets/tooling/README.md`: writing-lint banlist scope wording.** The inventory entry described the hook's banlists as "English and pt-BR", but the implementation has been English-only since v5.7.0 ([writing-lint.mjs:14](../src/assets/tooling/hooks/writing-lint.mjs#L14)). Replaced the trailing clause with "Banlists are English-only, project artifacts ship in English." Doc-only correction; no behavior change.

## [5.7.0] - 2026-05-11

### Added

- **`visual-density` registered in `SKILL_CATALOG` (Surgical).** Engine now lists the skill under the Surgical tier in the rendered `AGENTS.md` (`Visual-density readability deep dive`). Token-budget guard raised from 2600 → 2700 bytes to accommodate the entry (rendered output: 2624 b). `instruction-assembler.test.mjs` updated to assert the new entry alongside `testing`, `security`, `observability`.
- **`src/assets/tooling/biome/biome.json`: opt-in Biome config.** Rule subset mirrors visual-density expectations: `lineWidth: 100`, double quotes, trailing commas, `useConst`, `useTemplate`, `useSingleVarDeclarator`, `noVar`, `noUselessElse`, `useArrowFunction`. Pairs with ESLint; does not replace it. Activation recipe added to tooling README with Biome 2.0 schema link + VSCode format-on-save snippet.
- **`src/assets/tooling/hooks/writing-lint.mjs`: advisory PostToolUse hook.** Scans Write/Edit/MultiEdit tool calls for Markdown writes against the banlists derived from `writing-soul.md` (banned adverbs, openers, emphasis, jargon; English only). Scope: `src/assets/skills/*.md`, `docs/**.md`, `README*.md`, `CHANGELOG.md`. Working-state files (`tasks.md`, `context.md`, `impact-map.md`, `stack.md`, `troubleshoot.md`, `learned.md`) excluded by basename. Hook is advisory: exit 0 always, hits reported to stderr. Ships with 19 unit tests covering scope filter, tool-shape extraction, banlist categories, and output formatting. Activation recipe in tooling README wires it via `.claude/settings.json`.

### Fixed

- **`printUpdateNotification`: ASCII box removed.** The 6-line box rendered as `┌──┐ │ │ └──┘` was breaking under several terminals. Replaced with a 2-line plain notice: headline + install hint. Cleaner, terminal-agnostic, same information density.

## [5.6.5] - 2026-05-11

### Added

### Fixed

- **`writing-soul.md`: pedagogical rewrite + COPY-language principle.** Reorganized into seven sections (`Who reads what we write`, `Tone by context`, `Default voice`, `Default structure for perennial artifacts`, `How to write`, `Anti-patterns`, `Quick checks before delivering`). Tone-by-context table now distinguishes UI copy (product-facing) from perennial artifacts and codifies the language rule: project artifacts ship in English; UI copy follows the developer-declared product language with principles invariant. Anti-patterns expanded with Portuguese banned-opener/emphasis variants. Self-violations corrected (`just`, `genuinely` removed from prose).
- **`visual-density.md`: new dedicated skill** extracted from upstream `thiagocajadev/code-style` and translated to English. Twelve fundamental concepts (`blank line`, `tight pair`, `atomic trio`, `chained semantic pair`, `explanatory return`, `multi-line block`, `fragments → assembly`, `orphan line`, `declaration + guard`, `wall of code`, `method phase`, `column alignment`) plus thirteen-row quick reference. Twenty `details`-folded examples across JS and C# covering all rules. Cross-linked from `code-style.md` (`Visual density` row + Load directive) as the deep-dive companion to the one-line summary already in the Readability table. Registration in `SKILL_CATALOG` (Surgical) deferred to next cycle.

## [5.6.4] - 2026-05-07

### Fixed

- **ESLint 10 compat in `no-inline-assert.mjs`**: replaced removed `context.getFilename()` with `context.filename`. Restores rule loading in downstream projects on ESLint 10+.
- **Prettier `trailingComma` policy bumped from `es5` → `all`**: aligns shipped assets with downstream `comma-dangle: 'always-multiline'` configs. Reformatted 42 files (commas only, no semantic change).

## [5.6.3] - 2026-05-05

### Added

- **Three new surgical skills** registered in the `SKILL_CATALOG` (`instruction-assembler.mjs`) and rendered into `AGENTS.md` Phase CODE skill loading:
  - `review.md`: PR craft (scope, size, title, description, diff hygiene, self-review) + binary `ReviewerChecklist` rule (8 items: Scope, Tests, Security, Naming, Narrative, Density, Comments, Lint+audit) + tone discipline + anti-patterns.
  - `performance.md`: Big-O discipline table (CRUD, list, aggregation, cross-collection match, sort+paginate) + hot-path rules (no N+1, no allocation in tight loops, stream over buffer, memoize at Rule of Three) + budget declaration template + profiling tools per stack (Node, Python, Go, Rust, .NET, JVM) + anti-patterns.
  - `domain.md`: DDD-Lite vocabulary (Entity, VO, Aggregate, Bounded Context, ACL) + modeling rules table + ubiquitous language discipline + anti-patterns + explicit Light vs Heavy DDD scope.

### Fixed

- **CHANGELOG split: v5+ in `CHANGELOG.md`, v0.x–v4.x in `docs/CHANGELOG-archive.md`**: archive header retitled to `Archive (v0.x–v4.x)`, archive note expanded to include pre-v5 vocabulary (`Engineering Laws`, `DNA-GATE`, `PreStartGate`, `EnforcementChecklist`); `CHANGELOG.md` footer re-pointed.
- **Doc drift cleanup: `WorkChecklist` vocabulary across cross-links**: `README.md`, `docs/i18n/README.pt-BR.md`, `docs/reference/PROJECT-STRUCTURE.md`, `docs/concepts/CONSTITUTION.md` all updated from `Pre-Code Checklist + Pre-Finish Gate` to the unified `WorkChecklist` with `Intent` + `Form` sections (matching v5.6.2 fusion). Skill listings extended with `review.md`, `performance.md`, `domain.md` in README.md (EN + pt-BR) and PROJECT-STRUCTURE.md tree + Domain Skills section.
- **SSOT markers in `data-access.md`**: `Query Performance & Pagination` section now declares `**N+1 detection (canonical)**, referenced by performance.md`; `Caching` section declares `**Caching SSOT**; referenced by performance.md`. Closes the soft SSOT ambiguity surfaced by the post-merge skill audit: cross-refs from `performance.md` now resolve in both directions (consumer → SSOT and SSOT → consumer).

## [5.6.2] - 2026-05-05

### Added

### Fixed

- **`code-style.md`: table reorganization (Form / Readability / Quality Control)**: ~33 prose bullets converted into 3 compact tables (`Principle | Rule`) aligned with the upstream taxonomy in `thiagocajadev/code-style`. Anchors block under each table preserves irreducible details (banned verbs/nouns/abbrs, braced-guards examples, import aliasing carve-outs, WHY discipline, magic values). Skill 12.5KB → 12.1KB; reading density up.
- **`code-style.md`: `WorkChecklist` fusion**: `<rule name="PreCodeChecklist">` and `<rule name="PreFinishGate">` merged into single `<rule name="WorkChecklist">` with two binary sections, **Intent** (8 items) recited at CODE entry; **Form** (8 items) recited at CODE entry **and** verified at TEST. Closes the CODE → TEST → CODE rework loop.
- **Cascade**: `governance.mjs` regex now extracts the Form section of WorkChecklist (`### Form` heading anchor); `governance.test.mjs` and `skill-content.test.mjs` updated to the new vocabulary; `workflow.md` Phase CODE step 1 + Circuit Breaker + Phase TEST step 3 references re-pointed. 235/235 tests green, lint 0 errors, audit 100%.

## [5.6.1] - 2026-05-05

### Added

### Fixed

- **`code-style.md`: WHY-comment one-liner + drift compaction**: `Code as documentation` rule now bans multi-line WHY (refactor signal, extract named const/function or move to docstring) and forbids stacked drift chains (`// update:`, `// 2026:`, `// also:`); maintenance must replace stale WHY, never accumulate. Stale WHY ≥ no comment.
- **`code-style.md`: `PreCodeChecklist` form awareness**: cross-link added at top of Pre-Code Checklist directing the agent to load `PreFinishGate` items (Pure entry, Explaining Returns, Vertical Density, etc.) into working memory at CODE entry; not at TEST. Reduces CODE → TEST → CODE rework loop. TEST verifies; it should not discover.

## [5.6.0] - 2026-05-05

### Added

- **`ui-ux.md`: Part 4.0 Gestalt Foundations**: 8 perceptual laws (`Proximity`, `Similarity`, `Continuity`, `Closure`, `FigureGround`, `CommonRegion`, `CommonFate`, `Pragnanz`) inserted as theoretical lens before `Foundational Principles`. Each rule: definition + token/preset application + anti-pattern. Cross-refs added in existing rules: `SpacingHierarchy → Proximity`, `ElevationStack → FigureGround`, `InteractionMotion → CommonFate`. Skill grew 16.4KB → 19.2KB; mirror at `.ai/skills/ui-ux.md` byte-identical. Audit 100%, lint 0 errors.

### Fixed

## [5.5.2] - 2026-04-25

### Fixed

- **`sql-style.md`: formatter-first rewrite**: formatting ownership delegated to SQLFluff. New `.ai/tooling/sqlfluff/.sqlfluff` standard config (dialect, indent, keyword/identifier casing, trailing comma, trailing `AND`/`OR`, `table.column` qualification). Activation recipe added to `.ai/tooling/README.md`. Skill reduced to: formatter-enforced table + vertical style guidance (clause-per-line, 2-space indent, Rule of 3 inline exception, JOIN single vs complex ON, no short aliases) + visual density (blank lines for function signature/body, CTEs, procedure stages). All examples in PostgreSQL `snake_case`.

## [5.5.1] - 2026-04-25

### Fixed

- **Prettier config: double quotes + printWidth 80**: `.prettierrc` updated to `singleQuote: false` and `printWidth: 80`. Full codebase reformatted. Dot-chain wrapping (chains that exceed 80 chars) now handled automatically by Prettier; `newline-per-chained-call` ESLint rule removed (irreconcilable conflict with `prettier/prettier`).
- **`blank-before-assertion`: new ESLint rule replacing `blank-before-expect`**: `src/assets/tooling/eslint-rules/blank-before-assertion.mjs` covers both `expect()` and `assert.*()` calls. Sibling-check prevents false positives on consecutive assertions. Scoped to `**/*.test.*` in `eslint.config.mjs` and exported as `sdgTestConfig` from `snippet.mjs`.
- **`semantic-spacing`: assertion carve-out for Rule 2b/2d/3**: Rules that insert/remove blanks in 4/5-statement blocks now skip blocks whose terminal statement is an `assert.*` or `expect()` call. Eliminates conflict with `blank-before-assertion`.
- **Test files: AAA grouping sweep**: all 20 `*.test.mjs` files updated to "melhor" pattern: arrange (inputs) | blank | expected + actual + derivations (no blank between) | blank | all asserts (no blank between). 235/235 tests green, lint 0 errors.
- **`code-style.md` + `testing.md`: visual density hierarchy clarified**: formatter (Prettier) is the base authority; visual density layers on top. Linter-enforced table updated with `blank-before-assertion` and `no-inline-assert`; `semantic-spacing` description expanded. `testing.md` `NamedExpectations` example updated to new grouping pattern.

## [5.5.0] - 2026-04-24

### Fixed

- **`code-style.md`: function line-limit semantics clarified**: `Small functions` rule rewritten to state the 4–30 ceiling counts **logical statements, not raw LoC**. Three formatting patterns that inflate raw line count without adding logical statements are explicitly excluded: vertical dot-chain breaks (one expression split across indented lines), density-driven paragraph blank lines, and multi-line function signature expansions. Rule is now unambiguous: a three-line dot-chain method call counts as one statement. `.ai/skills/code-style.md` synced.

## [5.4.0] - 2026-04-24

### Added

- **`gate-preflight`: deterministic regex pre-filter for gate detection**: new [`gate-preflight.mjs`](../src/engine/lib/domain/gate-preflight.mjs) module (`GatePreflight.runPreflight(diff)`) scans the staged diff for high-signal patterns before the LLM call. Phase 1 covers form (a), method-call-as-subject inside `assert.*()` calls (`assert.ok`, `equal`, `notEqual`, `deepEqual`, `strictEqual`, `throws`, `rejects`); near-zero FP because `assert.*` is a consagrated API. Matches surface as a `## Pre-filter Signals` section injected into the gate prompt immediately before the diff; clean diffs produce no section. Architecture is hint-mode (signal boost to the LLM), not standalone BLOCK; avoids duplicating LLM semantics in regex code while raising the LLM's attention to already-detected violation sites. [`gate-prompt.mjs`](../src/engine/lib/domain/gate-prompt.mjs) updated: imports `GatePreflight`, calls `runPreflight(diff)`, conditionally injects the signals section. 4 new tests in [`gate-preflight.test.mjs`](../src/engine/lib/domain/gate-preflight.test.mjs) (positive match, clean diff, multi-method, snippet+line shape) + 2 new integration tests in [`gate-prompt.test.mjs`](../src/engine/lib/domain/gate-prompt.test.mjs) (section present on match, section absent on clean diff). 225/225 tests green, lint 0 errors.

### Fixed

## [5.3.2] - 2026-04-24

### Fixed

- **`no-inline-assert`: full sweep**: rule promoted from `governance.test.mjs`-only `files:` override to global enforcement in [`eslint.config.mjs`](../eslint.config.mjs). 129 violations extracted across 13 test files: `MemberExpression` (`actual.isSuccess`, `actual.removed`, `actual.canCommit`, etc.), `CallExpression` (`fileSystem.existsSync(path)`, `stdout.includes(msg)`, `content.includes(fragment)`), `BinaryExpression` (`actualTs >= before && actualTs <= after`), `LogicalExpression`, and `ArrayExpression` (`[]` as second arg to `assert.deepEqual`); all converted to named consts (`actual<Property>` / `expected<Name>` convention from governance.test.mjs beachhead). `files:` override block removed from `eslint.config.mjs`. Mirrored `.ai/tooling/scripts/` copies updated to match `src/assets/`. 219/219 tests green, lint 0 errors.

## [5.3.1] - 2026-04-24

### Added

- **`local/no-inline-assert` ESLint rule**: new custom rule shipped to [`src/assets/tooling/eslint-rules/no-inline-assert.mjs`](../src/assets/tooling/eslint-rules/no-inline-assert.mjs) enforcing that every argument to `assert.*()` calls is a named `Identifier`, no inline literals, property accesses, call expressions, or regex literals. Scoped to test files (`*.test.[mc]?[jt]sx?`). Carve-outs: `ArrowFunctionExpression`/`FunctionExpression` as first arg of `throws`/`doesNotThrow`/`rejects`/`doesNotReject`; string or template literal as the message parameter (method-aware: `ok`/`ifError` trigger at 2+ args, all others at 3+ args). Rule wired into [`eslint-config/snippet.mjs`](../src/assets/tooling/eslint-config/snippet.mjs) and into [`eslint.config.mjs`](../eslint.config.mjs) via a `files:` override scoped to `governance.test.mjs` (full sweep of remaining 13 test files deferred to next cycle). 9 test cases in [`no-inline-assert.test.mjs`](../src/assets/tooling/eslint-rules/no-inline-assert.test.mjs) using `RuleTester` + `describe/it` pattern. **Ternary style rules** added globally to `eslint.config.mjs` and `snippet.mjs`: `no-nested-ternary: error`, `operator-linebreak: after` (with `?`/`:` before override), `multiline-ternary: always-multiline`.

### Fixed

- **`governance.test.mjs`: full style conformance**: all `\n`-stuffed multi-line string fixtures converted to per-line array-join (`['line1', 'line2', ''].join('\n')`); all `assert.match(result.reason, /pattern/)` and `assert.equal(result.pass, ...)` calls refactored to extract `const actualReason`/`const actualPass`/`const expectedReasonPattern` before the assert. `no-inline-assert` now passes with zero violations. Test count stable at 219/219 green.
- **`narrative-heuristics.mjs`: nested ternary removed**: `validateRevealingModulePattern` converted its `reason` nested ternary to an `if/else if` block assigning to `let revealingReason`, eliminating the `no-nested-ternary` lint error.
- **`testing.md`: AAA pattern corrected**: `NamedExpectations` rule rewritten with the correct grouping: `actual` and `expected` share a group (no blank between them), separated from the `assert.*` call by one blank line. Derivation carve-out documented (`actualPrice = actual.price` groups with `expected`, main call stays alone). `TestNamingConvention`: added `No \`should\` prefix` note.

### Added

### Fixed

## [5.3.0] - 2026-04-24

### Added

- **ESLint custom rules + config snippet (tooling)**: two new auto-fixable ESLint rules shipped as optional tooling assets under [`src/assets/tooling/eslint-rules/`](../src/assets/tooling/eslint-rules) and a plug-in config snippet at [`src/assets/tooling/eslint-config/snippet.mjs`](../src/assets/tooling/eslint-config/snippet.mjs). **`local/semantic-spacing`**: enforces _Paragraphs of Intent_ visual-density grouping within block bodies, 7 sub-rules: (1) blank line after any multiline statement; (2) blank before `[action, const, return]` tail when action is non-VD; (2b) 2+2 split in exactly 4-statement `[c, c, c, sideEffect]` blocks; (2c) 2+2 split for `[*, c, c, c, return]` tail in any block size (fires when exactly 3 consecutive VDs precede `return`, guarded so 4+-VD runs don't trigger it); (2d) 2+2 split for `[c, c, c, c, sideEffect]` in exactly 5-statement blocks; (3) remove wrong blank between consecutive VDs when next statement is an ExpressionStatement in 5+ blocks; (4) remove blank between explaining-const and its `return` (tight-pair enforcement). Both INSERT and REMOVE directions are handled so `lint:fix` achieves an idempotent stable state without manual intervention. 11 test cases in [`semantic-spacing.test.mjs`](../src/assets/tooling/eslint-rules/semantic-spacing.test.mjs) covering all sub-rules including the two-directional "blank moved" co-fire scenario. **`local/no-boolean-comparison`**: flags `=== true`, `=== false`, `!== true`, `!== false` comparisons and auto-fixes to bare value or negation. Config snippet exports `sdgEslintConfig` wiring `curly: all`, `local/semantic-spacing`, `local/no-boolean-comparison`, and `padding-line-between-statements`; activation recipe in [`src/assets/tooling/README.md`](../src/assets/tooling/README.md).

### Fixed

- **PreFinishGate checklist shrunk 9 → 8 (Braced guards + const-touching promoted to ESLint)**: removed `Braced guards` from the [`PreFinishGate`](../src/assets/skills/code-style.md) checklist: `curly: all` now enforces it deterministically at lint time and a narrative-audit checkpoint for a linter-blocked rule is redundant ceremony. `validateBracedGuards` removed from [`narrative-heuristics.mjs`](../src/engine/config/heuristics/narrative-heuristics.mjs) and unregistered from `NARRATIVE_VALIDATION_STRATEGIES` in [`governance.mjs`](../src/engine/config/governance.mjs); 11 characterization tests removed from [`governance.test.mjs`](../src/engine/config/governance.test.mjs); `expectedChecklistSize` reverted 9 → 8. `scanHelperTouching` also removed from `validateVerticalDensity`, the const-touching-function spacing pattern is now covered by `semantic-spacing` Rule 1 and `padding-line-between-statements` in ESLint. [`code-style.md`](../src/assets/skills/code-style.md) updated: **Braced guards** rule annotated as ESLint-auto-fixed; **Low visual density** paragraph notes ESLint enforcement; **PreFinishGate** `Braced guards` checkbox removed; new **Linter-enforced** section added listing all 5 ESLint rules with the activation-recipe pointer.
- **Dogfooding sweep: semantic-spacing + no-boolean-comparison auto-fix**: `lint:fix` applied new rules across the engine, [`gate-bundle.mjs`](../src/engine/bin/maintenance/gate-bundle.mjs) (2+2 split in 4-statement side-effect block; `args?.prompt === true` → `args?.prompt`), [`build-bundle.mjs`](../src/engine/bin/init/build-bundle.mjs) (blank insertions after multiline calls), [`prune-backlog.mjs`](../src/engine/bin/lifecycle/prune-backlog.mjs) (blank repositioned from between `const prunedResult` and `return` to between `const pruned` and `const prunedResult`, 2+2), [`narrative-heuristics.mjs`](../src/engine/config/heuristics/narrative-heuristics.mjs) (blank inserted before `const isMatching` in `isCanonicalDelegationShape`), [`auto-bump.test.mjs`](../src/engine/lib/core/auto-bump.test.mjs) (blank before `const expected` in each `bumpVersion` test block, 2+2 `[inputVersion, inputType] + [expected, actual]`), and ~35 other sites across audit, lifecycle, and maintenance modules. 209/209 tests green, lint pass, drift 0.

## [5.2.0] - 2026-04-24

### Added

- **Braced guards rule + heuristic + flavor principles rebalance (audit cycle)**: new **Braced guards** rule in [`code-style.md`](../src/assets/skills/code-style.md) under Readability → Control flow: every `if` / `else if` / `else` / `for` / `while` body wrapped in `{ }` with body on its own line, applies to any single-instruction body (`return`, `throw`, `break`, `continue`, assignment, method call). Rationale: one-liner braceless guards like `if (x) return y;` pile up as a wall and defeat **Low visual density, Paragraphs of Intent**; forcing braces forces a blank line between adjacent guards. New label **Braced guards** added to the Pre-Finish Gate checklist (now 9 items) wired to a new `validateBracedGuards` heuristic in [`narrative-heuristics.mjs`](../src/engine/config/heuristics/narrative-heuristics.mjs) and registered in the `NARRATIVE_VALIDATION_STRATEGIES` map in [`governance.mjs`](../src/engine/config/governance.mjs). Detector uses a line-structure approach (prefix-match for `if|else|for|while`, reject multi-line openers ending in `(` / `,` / `&` / `|` / `?` / `{`, reject bare `else` continuation lines, require a braceless body after `)` or `else`); chosen after an initial regex-based attempt (`\([^)]*\)`) failed on conditions with nested call expressions like `if (!fileSystem.existsSync(path)) return;`. Eleven characterization tests added to [`governance.test.mjs`](../src/engine/config/governance.test.mjs) under `validateBracedGuards` (return / throw / break / continue / assignment / else-if / else / while keyword coverage + pass cases for braced form + reason-string format check), written in canonical form (per-line array-join fixture, vertical-scansion AAA, semantic-assert with named `actualPass` / `expectedPass` pairs). `expectedChecklistSize` bumped 8 → 9. Flavor-principles rebalance in [`lite/principles.md`](../src/assets/instructions/flavors/lite/principles.md): **KISS** retired (agents read "simples" as "skip edge cases / drop validation": opposite of robustness), list renumbered 1–4 → 1–3, `No Boilerplate` annotated as YAGNI, explicit note that **SRP** stays core via `code-style.md` Small functions (not duplicated per flavor).

### Fixed

- **Dogfooding sweep: braceless guards across engine + tooling**: rewrote ~40 braceless guards as braced form (body on its own line) across 13 files, [`narrative-heuristics.mjs`](../src/engine/config/heuristics/narrative-heuristics.mjs) (largest concentration, ~20 guard clauses incl. two self-referential cases the initial `^\s*(if|…)\s*\([^)]*\)` grep missed due to nested parens in `/^(if|for|…)\b/.test(lineText))` and `isCanonicalDelegationShape(bodyLines)` conditions), [`instruction-assembler.mjs`](../src/engine/lib/domain/instruction-assembler.mjs) (10 sites: skill grouping, `writeStackFile` / `writeTasksFile` / `writeLearnedFile` / `writeTroubleshootFile` existence guards, `writeAutomationScripts` early returns, `writeToolingAssets` existence guard, husky hook chmod, partner section injection), [`wizard.mjs`](../src/engine/lib/domain/wizard.mjs), [`cli-parser.mjs`](../src/engine/lib/infra/cli-parser.mjs), [`prompt-utils.mjs`](../src/engine/lib/infra/prompt-utils.mjs), [`fs-utils.mjs`](../src/engine/lib/core/fs-utils.mjs), [`display-utils.mjs`](../src/engine/lib/core/display-utils.mjs), [`ruleset-injector.mjs`](../src/engine/lib/domain/ruleset-injector.mjs), [`audit-file-scanner.mjs`](../src/engine/bin/audit/audit-file-scanner.mjs), [`check-sync.mjs`](../src/engine/bin/audit/check-sync.mjs), [`auto-bump.mjs`](../src/engine/bin/lifecycle/auto-bump.mjs), [`clear-bundle.mjs`](../src/engine/bin/maintenance/clear-bundle.mjs), [`build-bundle.mjs`](../src/engine/bin/init/build-bundle.mjs), [`index.mjs`](../src/engine/bin/index.mjs), [`prune-backlog.mjs`](../src/engine/bin/lifecycle/prune-backlog.mjs), and the tooling seed [`src/assets/tooling/scripts/prune-backlog.mjs`](../src/assets/tooling/scripts/prune-backlog.mjs). Mid-cycle the initial `^\s*(if|…)\s*\([^)]*\)\s*(return|throw|break|continue)` grep was replaced by running the new heuristic directly against the repo (via one-off Node snippet) which revealed an additional ~12 sites missed by the narrow grep (nested-paren conditions, method-call bodies, assignment bodies).
- **Explaining Returns false-positives surfaced by the sweep (9 sites)**: converting inline `if (x) return <literal>;` guards to braced multi-line form exposed nine pre-existing gaps in `validateExplainingReturns`, the heuristic only inspects lines starting with `return ` and its whitelist covers `null` / `false` / `true` / `return;` but not other bare literals (`''`, `[]`, `{ … }`) or bare function calls. Fixed at each site by extracting a named const before the return (v2.4.3 `Explaining Returns` pattern): [`display-utils.mjs`](../src/engine/lib/core/display-utils.mjs) `emptyOutput`, [`instruction-assembler.mjs`](../src/engine/lib/domain/instruction-assembler.mjs) `defaultLanguage`, [`wizard.mjs`](../src/engine/lib/domain/wizard.mjs) `emptyPartner`, [`prompt-utils.mjs`](../src/engine/lib/infra/prompt-utils.mjs) `emptyInput` + `backSignal`, [`audit-file-scanner.mjs`](../src/engine/bin/audit/audit-file-scanner.mjs) `noSourceFiles` + `noTestFiles` + `noRecursiveFiles`, [`check-sync.mjs`](../src/engine/bin/audit/check-sync.mjs) `skipResult`. Trivial-literal carve-out (`return '';` / `return [];` / `return {};` as whitelisted bare returns) remains as a separate backlog item, not expanded in this cycle. 207/207 tests green (196 + 11 new), audit 100%, lint pass, drift 0.

## [5.1.2] - 2026-04-24

### Added

### Fixed

- **Visual-density: const-touching-function convergence (scanner tightening + new test-style beachhead)**: tightened `scanHelperTouching` in [`narrative-heuristics.mjs`](../src/engine/config/heuristics/narrative-heuristics.mjs) against two shapes the first-pass (v5.1.1) scanner missed, (a) **destructuring-const LHS**: widened `singleLineConstPattern` from `\w+` to `(\w+|\{[^}]*\}|\[[^\]]*\])` so `const { helper } = Utils;` counts as a single-line declaration end (previously regex-skipped, so `const { helper } = Utils;\nfunction run()` passed silently); (b) **multi-line const closers**: new `multiLineCloserPattern` recognizes column-0 `)`, `]`, `` ` `` (optionally `;`-terminated) as a declaration boundary, so `const config = buildConfig(\n  ...\n);\nfunction apply()` is now flagged (previously `blockClosePattern` only accepted `}` / `};`). Three characterization tests added to [`governance.test.mjs`](../src/engine/config/governance.test.mjs) under `validateVerticalDensity` covering destructuring-const → function, `);`-closer → function, `];`-closer → function: all three fail before the tightening and pass after. Real-world sweep at cycle start showed **zero** offenders for the new shapes (repo already cleaned manually in v5.1.1); scope is therefore defensive (future-regression guard), not source sweep. Mid-cycle feedback from user turned the 3 new tests into a **beachhead** for the scoped `fix: test source-string style` backlog item, written directly in the canonical form (per-line `[...].join('\n')` source fixture, vertical-scansion AAA with blank-line phase separation, semantic-assert with both `actualX` / `expectedX` named on each `assert.*`) instead of the `\n`-stuffed inline style of the surrounding 14 tests. Intermediate attempt with `// Arrange` / `// Act` / `// Assert` comments tripped the project's own `narrative slop` detector in [`audit-bundle.mjs:141`](../src/engine/bin/audit/audit-bundle.mjs#L141) which treats those labels as narrative slop, resolved by using Vertical Scansion (blank-line separation) instead. Intermediate attempt with raw backtick template literals broke visual indentation (forced fixture content to column 0 inside indented `it()` body), resolved by switching to per-line array-join. Detector expansion stays inside `scanHelperTouching`; `blockClosePattern` kept untouched, new pattern is purely additive. 196/196 tests green (193 + 3 new), audit 100%, lint pass, drift 0.

## [5.1.1] - 2026-04-24

### Added

### Fixed

- **Premise sweep (dogfooding pass: magic-date workaround + concat→interpolation)**: eliminated the `toLocaleDateString('en-CA')` magic-locale workaround in four sites, [`scripts/bump.mjs`](../scripts/bump.mjs), [`src/engine/bin/lifecycle/auto-bump.mjs`](../src/engine/bin/lifecycle/auto-bump.mjs), [`src/engine/bin/audit/audit-bundle.mjs`](../src/engine/bin/audit/audit-bundle.mjs), [`src/assets/instructions/templates/bump.mjs`](../src/assets/instructions/templates/bump.mjs), replacing with `new Date().toISOString().split('T').at(0)` whose surface declares the ISO format it produces (no magic locale, no magic slice index). Converted string `+` concatenation to template literals across eleven sites in [`ui-utils.mjs`](../src/engine/lib/core/ui-utils.mjs) (seven divider calls), [`audit-bundle.mjs`](../src/engine/bin/audit/audit-bundle.mjs) (three header/summary dividers), [`check-narrative.mjs`](../src/engine/bin/audit/check-narrative.mjs) (three header/footer dividers), [`index.mjs`](../src/engine/bin/index.mjs) (two divider/output composers), [`prompt-utils.mjs`](../src/engine/lib/infra/prompt-utils.mjs) (two prompt dividers), [`clear-bundle.mjs`](../src/engine/bin/maintenance/clear-bundle.mjs), [`review-bundle.mjs`](../src/engine/bin/maintenance/review-bundle.mjs), [`fs-utils.mjs`](../src/engine/lib/core/fs-utils.mjs) (trailing newline on atomic JSON write), [`auto-bump.mjs`](../src/engine/bin/lifecycle/auto-bump.mjs) (trailing newline on package.json serialize), with a single documented carve-out preserved at [`narrative-heuristics.mjs:359-360`](../src/engine/config/heuristics/narrative-heuristics.mjs#L359-L360) where `'export ' + 'default'` is a self-flag evasion (a literal `'export default'` would make that detector trip its own file). Registered the premise in [`code-style.md`](../src/assets/skills/code-style.md) under **Readability → names**: new **Template literals over `+`** rule ("build dynamic or multi-part strings with template literals; `+` reserved for documented self-flag evasion and similar one-line workarounds where the reason is annotated inline") and expanded the **No magic values** rule to cover magic-as-string (e.g. `'en-CA'` for ISO date emission, single-letter locale codes for formatting side-effects: prefer expressions whose surface declares the output). Visual-density exploration (`scanHelperTouching` sub-detector + characterization tests) shipped alongside but **partial**: real-world sweep still shows const-touching-function patterns uncaught; deferred to next `fix:` cycle for full convergence. 193/193 tests green, audit 100%, lint pass, drift 0.

## [5.1.0] - 2026-04-24

### Added

### Fixed

## [5.0.0] - 2026-04-24

### Added

- **Dynamic stack context via `land:` phase (dynamize idioms + competencies; preserve flavors)**: retired the static idiom catalog in favor of developer-declared stack, persisted in `.ai/backlog/stack.md` and read by Phase CODE on every session. Demolished [`src/assets/instructions/idioms/`](src/assets/instructions/idioms/) (15 language subdirectories, ~50KB), [`src/engine/config/stack-display.mjs`](src/engine/config/stack-display.mjs), [`src/engine/config/stack-versions.mjs`](src/engine/config/stack-versions.mjs), and the `sdg-agents update` + `sdg-agents sync` maintenance commands that depended on them. Fused `competencies/backend.md` + `competencies/frontend.md` into a single [`competencies/delivery.md`](../src/assets/instructions/competencies/delivery.md) with two internal discriminated sections (`## Backend (load if the task is server-side)`, `## Frontend (load if the task is UI)`) preserving the full BFF envelope SSOT and frontend contract execution content. Reshaped [`sdg-land.md`](../src/assets/instructions/commands/sdg-land.md) with a new **Phase STACK** between SCOPE and BACKLOG: the agent elicits languages/runtimes/frameworks in a single free-form round, classifies entries by role (Backend / Frontend / Data / Scripts), and offers optional `WebFetch` enrichment from a fixed allow-list of 12 canonical doc sources (`tc39.es`, `typescriptlang.org`, `nodejs.org/api`, `react.dev`, `docs.astro.build`, `docs.python.org`, `go.dev/doc`, `doc.rust-lang.org`, `kotlinlang.org/docs`, `dart.dev`, `learn.microsoft.com/dotnet`, `developer.apple.com/documentation/swift`). Added [`src/assets/instructions/templates/backlog/stack.md`](../src/assets/instructions/templates/backlog/stack.md): placeholder seed with the four canonical role headers (`### Backend`, `### Frontend`, `### Data`, `### Scripts`), written by [`instruction-assembler.mjs`](../src/engine/lib/domain/instruction-assembler.mjs) `writeBacklogFiles` on every install but never overwritten when present (developer state protected). [`wizard.mjs`](../src/engine/lib/domain/wizard.mjs) collapsed from five steps to three (`INITIAL → FLAVOR → PARTNER → DONE`), idiom multi-selects, code-style picker, and `versions`/`idioms`/`codeStyle` selection fields all removed; surface shrunk to `{ gatherUserSelections, validateSelections }`. [`cli-parser.mjs`](../src/engine/lib/infra/cli-parser.mjs) dropped the `--idiom`/`--idioms` flags and their validation. [`instruction-assembler.mjs`](../src/engine/lib/domain/instruction-assembler.mjs) SKILL_CATALOG refactored: idiom injection block removed; `delivery.md` placed in a new top-level `Delivery` category; backend/frontend/surgical skills always listed so the agent self-filters per task domain (no more stack-gated conditional loading). New helper `removeGeneratedInstructions(targetDirectory)` nukes `.ai/instructions/` on every regen so stale files from prior versions (including v4.1.0 idioms and split competencies) cannot survive, silent migration, no user prompt. Phase CODE header note points at `stack.md` loaded at Session Start, avoiding a duplicate path ref that would break the Token Budget Guard's no-duplicates assertion. Dependency demolition cascade: [`ruleset-injector.mjs`](../src/engine/lib/domain/ruleset-injector.mjs) dropped the idiom-copy loop and the role-gated competency switch, now copies a single `delivery.md`; [`manifest-utils.mjs`](../src/engine/lib/domain/manifest-utils.mjs) stopped hashing `instructions/idioms/` and the orphan `workflows/` directory; [`ui-utils.mjs`](../src/engine/lib/core/ui-utils.mjs) dropped `STACK_DISPLAY_NAMES` import and the idioms build-summary row, gained a post-install hint "First task is `land:`; discover the project stack and seed backlog"; [`display-utils.mjs`](../src/engine/lib/core/display-utils.mjs) reduced to flavor-only display names; [`fs-utils.mjs`](../src/engine/lib/core/fs-utils.mjs) lost `filterContentByVersion` plus its helpers `parseVersionNumber` + `evaluateVersionCondition` (orphan after idiom version-filter removed) and their tests; [`bin/index.mjs`](../src/engine/bin/index.mjs) dropped the `update` and `sync` subcommand dispatch cases and the idiom label from the `update-instructions` header; [`review-bundle.mjs`](../src/engine/bin/maintenance/review-bundle.mjs) dropped idiom label rendering; [`check-sync.mjs`](../src/engine/bin/audit/check-sync.mjs) `MIRRORED_DIRS` updated from `['core', 'idioms', 'templates', 'competencies']` to `['templates', 'competencies', 'commands', 'flavors']`. Documentation updated lockstep: [`README.md`](../README.md) replaced the "Language Idioms" section with "Stack Declaration via `land:`", updated the Quick Start block (no `--idiom` examples), simplified the Maintenance Commands block; [`docs/reference/CHEATSHEET.md`](reference/CHEATSHEET.md) rewritten with a WebFetch allow-list table and a `land:` usage section replacing the idiom table; [`docs/reference/PROJECT-STRUCTURE.md`](reference/PROJECT-STRUCTURE.md) tree updated (no `idioms/` directory; `stack.md` added under `backlog/`), `instructions/competencies/` description rewritten to describe the single fused `delivery.md`; [`docs/ROADMAP.md`](ROADMAP.md) gained `v4.1 Governance Slim-Down` (Shipped) and `v5.0 Dynamic Stack Context` (Current) milestone rows plus detailed-vision entries, declared the core **closed** with this release, and moved the former "v4.1/v4.2/v4.3" backlog items into a new **Extensions** section as companion packages (`sdg-registry` for remote instruction imports, `sdg-mcp` for semantic context retrieval, `sdg-visual` for auto-generated diagrams, `sdg-pedagogy` for documentation detectors); [`docs/guides/MIGRATION-v3.md`](guides/MIGRATION-v3.md) gained a v4.1 → v5.0 migration section at the bottom with breaking-change table and step-by-step instructions. Test rewrites: [`wizard.test.mjs`](../src/engine/lib/domain/wizard.test.mjs) rewritten from scratch around the new flavor-only surface (6 tests); [`cli-parser.test.mjs`](../src/engine/lib/infra/cli-parser.test.mjs) dropped all `--idiom` cases and added a guard test asserting the `idioms` field is no longer exposed; [`instruction-assembler.test.mjs`](../src/engine/lib/domain/instruction-assembler.test.mjs) dropped idiom-injection and split-competency assertions, added positive tests for `stack.md` seed-write + seed protection when pre-existing + `removeGeneratedInstructions` behavior; [`ruleset-injector.test.mjs`](../src/engine/lib/domain/ruleset-injector.test.mjs) switched idiom/fullstack cases for a delivery-fusion case plus a negative "no idioms/ directory" case; [`skill-content.test.mjs`](../src/engine/lib/domain/skill-content.test.mjs) gained three new describes covering Phase STACK shape (heading position between SCOPE and BACKLOG + doc-source allow-list + stack.md output ref), `stack.md` seed (four role headers + land hint), and `delivery.md` fusion (discriminated sections present). 187/187 tests green (net -19 idiom tests + 13 new stack/delivery/cleanup tests), audit 100%, lint pass, drift 0.

### Fixed

---

> **Older entries (v0.x–v4.x):** see [docs/CHANGELOG-archive.md](CHANGELOG-archive.md), preserved verbatim for historical accuracy.

## [4.1.0] - 2026-04-24

### Added

- **Governance slim-down: Akita-shape code style + consolidated gates**: stripped the ceremonial governance layer in favor of a pragmatic, single-source code style. Deleted [`src/assets/skills/staff-dna.md`](src/assets/skills/staff-dna.md) (4.1KB, 8 Engineering Laws) and rewrote [`code-style.md`](../src/assets/skills/code-style.md) from 16.7KB → 5.8KB (-65%) in an Akita-inspired shape: 2-line Security-First block at the top; seven lean sections (Code style / Comments / Tests / Dependencies / Structure / Formatting / Logging); a single `PreCodeChecklist` (8 binary items, Mental Reset, Target Files, Naming, Narrative, Comments, Tests planned, Security, Blockers) replacing the old 17-item `PreStartGate`; and a single `PreFinishGate` (8 items wired to narrative heuristics) replacing the old 14-item `EnforcementChecklist`. [`workflow.md`](../src/assets/instructions/templates/workflow.md) Phase CODE dropped the DNA-GATE SUPREME BLOCK ceremony, step 1 is now a direct "Pre-Code Checklist (BLOCKING)" pointer into `code-style.md`; Phase TEST Audit Gate now references `PreFinishGate` instead of "Engineering Laws". [`instruction-assembler.mjs`](../src/engine/lib/domain/instruction-assembler.mjs) SKILL_CATALOG lost the `core: staff-dna` entry; the AGENTS.md header now points at `code-style.md` and `workflow.md` instead of the Universal Engineering Manifesto. [`audit-bundle.mjs`](../src/engine/bin/audit/audit-bundle.mjs) lost `checkSovereignCompliance()` (Law 1 / Law 8 validators) and its dashboard row; `checkLawsCompliance()` renamed to `checkCodeStyleCompliance()` and labeled "Code Style Compliance" in the summary. [`governance.mjs`](../src/engine/config/governance.mjs) lost the unused `GOVERNANCE_RULES` export (`LAW_2_HARDENING` / `LAW_3_RESILIENCE` / `LAW_4_NARRATIVE`) and the `loadDynamicRules()` regex updated to read `<rule name="PreFinishGate">` instead of `EnforcementChecklist`; a Revealing Module `Governance = { NARRATIVE_CHECKLIST }` footer added to satisfy the pattern heuristic. [`check-narrative.mjs`](../src/engine/bin/audit/check-narrative.mjs) header and summary dropped "Law 4 Compliance" wording in favor of "Narrative Cascade Compliance". [`display-utils.mjs`](../src/engine/lib/core/display-utils.mjs) docstring dropped "Follows Law 8". Tests rewritten in lockstep: [`skill-content.test.mjs`](../src/engine/lib/domain/skill-content.test.mjs) replaced the Law 1 / PreStartGate / twin-gate describes with Security-First + PreCodeChecklist + PreFinishGate + "ban Laws vocabulary" assertions (8 tests total); [`manifest-utils.test.mjs`](../src/engine/lib/domain/manifest-utils.test.mjs) fixture keys `core/staff-dna.md` → `core/code-style.md`; [`instruction-assembler.test.mjs`](../src/engine/lib/domain/instruction-assembler.test.mjs) staff-dna expectation replaced with positive `code-style.md` + `workflow.md` header assertions plus a negative "must not reference staff-dna" guard; forbidden-patterns list in the Token Budget Guard now also bans `DNA-GATE` and `Engineering Laws`; [`ruleset-injector.test.mjs`](../src/engine/lib/domain/ruleset-injector.test.mjs) expected skill file switched from `staff-dna.md` to `code-style.md`; [`governance.test.mjs`](../src/engine/config/governance.test.mjs) checklist-size expectation `14 → 8`, required-labels set now `['Pure entry point', 'Explaining Returns', 'Boolean prefix']` (SLA dropped from the enforced set; still a concept in code-style, but no real heuristic behind it). Docs cleanup: [`README.md`](../README.md), [`CONSTITUTION.md`](concepts/CONSTITUTION.md), [`PROJECT-STRUCTURE.md`](reference/PROJECT-STRUCTURE.md), [`UI-UX.md`](guides/UI-UX.md), [`README.pt-BR.md`](i18n/README.pt-BR.md) all trimmed; staff-dna tree entries removed, DNA-GATE phrasing replaced with "Pre-Code Checklist", "Engineering Laws" pointers now read as philosophical-only references into the surviving `CONSTITUTION.md` mental-model doc. Round-trip regen via `sdg-agents init --quick` verified the generated `.ai/` matches SSOT (drift = 0). 206/206 tests green, audit 100%, lint pass. Cycle 2 (next) will dynamize idioms / flavors / competencies via `land:` discovery, out of scope here to keep the governance-layer change atomic.

### Fixed

## [4.0.0] - 2026-04-23

### Added

- **Narrative heuristics back-port (patch bundle absorption)**: external dogfood project contributions absorbed into the seed. [writing-soul.md](../src/assets/skills/writing-soul.md) Pedagogical Tone rewritten with three distinct first-occurrence formats (acronym with full English expansion + optional gloss, non-acronym term with short explanation, heading short form only) plus new `Default Content Structure` section mandating intro paragraph after H1 and `## Fundamental concepts` glossary table whenever a doc introduces 3+ technical terms. Narrative heuristics in [governance.mjs](../src/engine/config/governance.mjs) expanded to the full patch spec: `validateNamingDiscipline` now covers the complete 12-token banned set (`req, res, ctx, idx, tmp, arr, val, cb, mgr, ctrl, svc, prev`) with word-boundary regex plus `[,)=:.]` lookahead (drops the noisy single-letter detector); `validateExplainingReturns` now classifies logic-in-return patterns into specific hints (Ternary / Template literal / Arithmetic / Constructor / String interpolation) via the new `classifyReturnLogic` helper; `validateVerticalDensity` promoted from no-op to real implementation covering three sub-detectors, (a) double blank lines, (b) Explaining Return Tight (no blank between canonical prep+return pair), (c) Orphan-of-1 (single atomic literal between blanks after a literal pair); `validateNoSectionBanners` rewritten with multi-language regex `/^\s*(\/\/|#|--)\s*[-=]{3,}/m` covering JS, Python/shell, and SQL banner styles. All narrative validators extracted into the new sibling module [heuristics/narrative-heuristics.mjs](../src/engine/config/heuristics/narrative-heuristics.mjs) via Revealing Module Pattern; `governance.mjs` reduced to a thin strategy-map + loader. [ROADMAP.md](ROADMAP.md) gained a `v4.0, Narrative Heuristics Maturity` milestone row and detailed-vision entry describing this release. Patch 03 (pedagogy detectors for documentation artifacts) evaluated and routed to a future standalone package rather than into the CLI, to preserve mission focus on code governance. 206/206 tests green (+26 new positive/negative cases across the 6 expanded detectors), audit 100%, lint pass.

### Fixed

## [3.9.0] - 2026-04-18

### Added

- **Inert tooling catalog at `.ai/tooling/`**: `sdg-agents init` now copies a pre-made, non-invasive tooling bundle into every generated project: [prune-backlog.mjs](../src/assets/tooling/scripts/prune-backlog.mjs) (trims `## Done` to last N via `--keep N`, default 3, idempotent), [bump-version.mjs](../src/assets/tooling/scripts/bump-version.mjs) (minimal semver bump: only rewrites `package.json.version`, zero git/CHANGELOG side-effects), husky [pre-commit](../src/assets/tooling/husky/pre-commit) + [commit-msg](../src/assets/tooling/husky/commit-msg) templates, and a [README.md](../src/assets/tooling/README.md) with activation recipes. New `writeToolingAssets()` function in [instruction-assembler.mjs](../src/engine/lib/domain/instruction-assembler.mjs) performs recursive copy + `chmod 755` on hook templates; wired into both quick and agents pipelines in [build-bundle.mjs](../src/engine/bin/init/build-bundle.mjs). Generated [context.md](../src/assets/instructions/templates/backlog/context.md) now includes `## Tooling (optional)` section pointing developers to the bundle. Design principle: ship pre-made scripts as inert assets, no `package.json` edit, no `.husky/` creation, no devDep auto-install. Activation is agent-assisted on demand. Test glob expanded in `package.json` to include `src/assets/tooling/**/*.test.mjs`. 180/180 tests green (+17: 5 prune + 8 bump + 3 writeToolingAssets + 1 context hint assertion), audit 100%, lint pass.

### Fixed

## [3.8.0] - 2026-04-18

### Added

### Fixed

- **Engine full-scan fix sweep + `named-const-before-call` form (a) detector gap closure**: full manual audit of `src/engine/**` against the 10 SDG rules surfaced ~40 BLOCK sites uncaught by previous sweeps. Real bugs fixed: duplicate `console.log` at [clear-bundle.mjs:89](../src/engine/bin/maintenance/clear-bundle.mjs#L89) (success message was printed twice). Boolean-prefix renames (leaf utilities, zero external callers): `missingVersion`/`sameVersion` → `is*` ([version-utils.mjs:41,45](../src/engine/lib/domain/version-utils.mjs#L41)), `defaultMatch` → `isDefaultMatch` ([fs-utils.mjs:106](../src/engine/lib/core/fs-utils.mjs#L106)), `abortSignal` → `isAborted` ([prompt-utils.mjs:44](../src/engine/lib/infra/prompt-utils.mjs#L44)), `strictMagicMatch` → `hasStrictMagicMatch` ([audit-bundle.mjs:162](../src/engine/bin/audit/audit-bundle.mjs#L162)). Taboo-verb function renames (single-file scope): `executeWizardStep` → `dispatchWizardStep`, `handleQuickSetup` → `buildQuickSetup` ([wizard.mjs:59,67,114,155](../src/engine/lib/domain/wizard.mjs#L114)), `handleContextInjection` → `injectPartnerSection` ([instruction-assembler.mjs:292,311](../src/engine/lib/domain/instruction-assembler.mjs#L311)). `dryRun` full-chain rename to `isDryRun` across cli-parser, bin/index, clear-bundle, build-bundle (10 sites) + test adjustment. Method-call-as-boolean-subject sweep across test files surfaced 27 hits of `assert.ok(x.includes(y))` / `.startsWith()` / `.endsWith()` / `.match()`, each extracted into a named const (`hasExpected`, `hasPrefix`, `hasSurgicalHeader`, etc.) before the call. Carve-outs respected per `feedback_audit_vs_tests_contradiction.md`: `fs.existsSync(path.join(...))` FP class and trivial-literal returns remain on the backlog queue.
- **`named-const-before-call` form (a) rule priming expanded**: [sdg-rules.json](../src/assets/rules/sdg-rules.json) description now explicitly covers the high-frequency test idiom, `assert.ok(actual.includes(expected))` / `.startsWith()` / `.match()` / nested property paths like `obj.error.message.includes(text)`, with zero-tolerance wording ("MUST be extracted … even when the method argument is a plain literal"). `exampleViolation` + `exampleFix` extended with two new forms. Fixture [named-const-before-call.diff](../tests/fixtures/gate/violations/named-const-before-call.diff) gained 2 lines covering non-negated method-call subjects. 2 new assertions: one in [gate-prompt.test.mjs](../src/engine/lib/domain/gate-prompt.test.mjs) verifying the fixture case propagates to the LLM prompt, one in [rules-loader.test.mjs](../src/engine/lib/domain/rules-loader.test.mjs) blinding the description fragment against regression. 163/163 tests green, audit 100%, lint pass.

## [3.7.0] - 2026-04-18

### Added

### Fixed

- **Full test-suite scan + inline-assertion-literals sanitization**: systematic audit of all 16 colocated `*.test.mjs` files against the 10 SDG rules surfaced 6 BLOCK violations clustered in [instruction-assembler.test.mjs](../src/engine/lib/domain/instruction-assembler.test.mjs), template-literals with interpolation passed directly as the message argument to `assert.ok` / `assert.deepEqual` (lines 278, 293-298, 310-314, 334-337, 351-354, 358). Extracted each interpolated message into a named const before the call (`sizeFailureMessage`, `tokenLeakMessage`, `duplicatesMessage`, `leakMessage`, `sectionBloatMessage`, `missingSectionMessage`). Bonus pass; extracted the assertion subjects that the rule description was silent about: `actualBytes < 2700` → `isUnderSmallBudget`, `actualBytes <= TOKEN_BUDGET_BYTES` → `isWithinTokenBudget`, `!actual.includes(pattern)` → `isPatternAbsent`, `h2Matches.length <= 5` → `isWithinH2Limit`. Remaining 15 test files clean; grep for taboo-verb prefixed methods, standalone taboo-nouns, and boolean-without-prefix returned zero hits.

- **`named-const-before-call` detector gap closed: forms (f) and (g) enumerated**: expanded [sdg-rules.json](../src/assets/rules/sdg-rules.json) rule description to explicitly cover (f) binary-comparison expressions (`<`, `<=`, `>`, `>=`, `===`, `!==`, `==`, `!=`) passed as boolean subjects, and (g) unary-negation of a call or property access (`!fn(x)`, `!arr.includes(x)`) passed as boolean subjects; the patterns surfaced 6 live sites in the inline-assertion-literals sweep above. Added Test-framework title exemption clause (positional template-literal titles in consagrated APIs like `it(\`...\`)`/`describe(\`...\`)`are test-name composition, not process-narrative; do not extract; carve-out honors existing`feedback_printer_carveout.md`principle). Added requirement that extracted boolean consts must honor`boolean-prefix`(is/has/can/should/did/needs/supports/allows). Updated`exampleViolation`+`exampleFix`to show binary-comparison and unary-negation extractions. New fixture [named-const-before-call.diff](../tests/fixtures/gate/violations/named-const-before-call.diff) covers the 3 patterns; 2 new loader assertions verify the rule description carries`binary-comparison`+`unary-negation`fragments and the test-framework title exemption; 2 new`GatePrompt` assertions wire the fixture (diff content propagates) and verify the rule id is injected into the gate prompt. 161/161 tests green, audit 100%, lint pass.

## [3.6.3] - 2026-04-18

### Added

### Fixed

- **Full-repo gate audit + 2 sanitization residuals closed**: audit sweep across `src/engine/lib/**` (14 files) and cross-grep of `bin/**` surfaced a ceremonial-void-return regression at [gate-bundle.mjs:21](../src/engine/bin/maintenance/gate-bundle.mjs#L21) (`const usageResult = printUsage(); return usageResult;`, the `print*`-prefixed wrap missed in the previous sanitization sweep) and a real `named-const-before-call` hit at [wizard.mjs:373](../src/engine/lib/domain/wizard.mjs#L373) (template literal `Unknown flavor: "..."` passed inline to `fail()`). Both sites now follow the established pattern: `gate-bundle` uses bare `printUsage();` terminator; `wizard` extracts the interpolated message into `invalidFlavorMessage` before calling `fail()`, mirroring the sibling shape at L386-388. Audit also enqueued two rule-precision follow-ups, `named-const-before-call` needs carve-outs for pure data-access composition (`path.*` / `JSON.parse(fs.readFileSync(...))` / read-or-default ternaries) and `explaining-returns` needs a trivial-literal carve-out (~30 `const X = <atomic>; return X;` sites surfaced, including an internal contradiction in `wizard.mjs` where `return 'fullstack';` is bare but `return defaultScope;` is extracted). 157/157 tests green, audit 100%.

## [3.6.2] - 2026-04-18

### Added

### Fixed

- **`ceremonial-void-return` detector + `explaining-returns` void-terminator exemption**: Audit sweep surfaced 11 `const X = console.log(...); return X;` wraps across `src/engine/bin/**` where the rule was being satisfied mechanically while destroying its intent. `explaining-returns` now carries an explicit carve-out, functions whose last statement is a void side-effect call (`console.*`, `process.stdout.write`, `BundleUI.print*`) use the bare statement and an implicit return. A new WARN rule `ceremonial-void-return` catches the anti-pattern against regression, scoped strictly to leaf sites where the RHS is a known void-returning primitive (orchestrators using the canonical `const X = call(); return X;` Pure Entry Point form are exempt by design).
- **`named-const-before-call` tightened with enumeration + printer-function carve-out**: rule description now explicitly lists the five computed forms that must be extracted before any callsite, function/method calls, ternaries, template-literals with interpolation, `+` concatenations, and anonymous object literals used as configuration. Plain string/number/boolean literals and direct function references (`fs.existsSync`) remain exempt as ceremony-free positional arguments. Added printer-function carve-out: when a function's body is one `console.*` / `process.stdout.write` call and its name already carries the intent (`printX`, `logX`, `warnX`), the function name serves as the semantic const; the template stays inline to avoid semantic duplication.
- **14 composition-real callsites extracted into named consts**: `src/engine/bin/lifecycle/auto-bump.mjs` (3 sites, `syncAllPackages` restructured with clean input/output phases; `JSON.stringify(...) + '\n'` hoisted; `filter(fs.existsSync)` replaces arrow wrapper), `src/engine/bin/maintenance/gate-bundle.mjs` (3 sites; parse-error, block-violation, warn-violation outputs), `src/engine/bin/maintenance/sync-rulesets.mjs` (1 site), `src/engine/bin/maintenance/review-bundle.mjs` (2 sites), `src/engine/bin/audit/audit-bundle.mjs` (1 site), `src/engine/bin/lifecycle/prune-backlog.mjs` (1 site), `src/engine/bin/init/build-bundle.mjs` (3 sites). Pure presentation printers (`ui-utils.mjs`, `printManifestSummary`, `printComparisonReport`) remain untouched per carve-out. 157/157 tests green (+3 new assertions for `ceremonial-void-return` in prompt + loader), audit 100% compliant.

## [3.6.1] - 2026-04-18

### Added

### Fixed

- **Gate dogfooding violations eliminated across `src/engine/bin/**` and shared utils**: renamed taboo-verb function/method names (`run`→ domain verb per module,`handle*`/`perform*`/`execute*`→`apply*`/`process*`/`dispatch*`/`report\*`); renamed `runIfDirect`→`bootstrapIfDirect` across 13 importers; replaced taboo-nouns (`data`→`jsonText`/`registryPayload`, `fn`→`entryFunction`, `item`→`entry`/`itemName`, `v`→`violation`); extracted template literals and `!result.isFailure`negations into named consts at`printResult`and`console.log`callsites. Residuals accepted:`SpecDrivenGuide.run()`public API (breaking-change parked for major bump) and top-level`run()`in`index.mjs` (entry-point convention). 154/154 tests green, audit 100% compliant.

## [3.6.0] - 2026-04-18

### Added

### Fixed

- **`gate-checker` strips markdown fences from LLM output**: `parseJson` now calls `stripFences()` before `JSON.parse`, handling ` ```json ``` ` and ` ``` ``` ` wrappers that most LLMs emit despite the "ONLY valid JSON" prompt instruction. Without this fix the real-world pipeline was silently skipping every review.
- **`sdg-rules.json` rule descriptions calibrated via dogfooding**: `named-const-before-call` description now explicitly states the violation is at the argument position, not in variable assignment RHS, object property values, or array elements. `taboo-nouns` now states the full identifier must equal the banned word, compound names like `packageData`, `ruleObj`, `existingItems` are not violations. Reduces LLM false positive rate observed during 3-round audit against the sdg-agents-cli codebase itself.

## [3.5.0] - 2026-04-18

### Added

- **`sdg-agents gate`: language-agnostic pre-commit code review gate**: new command `sdg-agents gate --prompt | --check` that pipes `git diff --staged` through any LLM CLI and blocks commits on BLOCK-tier violations. Architecture is agent-neutral: `--prompt` builds a structured review prompt from `sdg-rules.json` and prints it to stdout; `--check` reads the LLM JSON response and exits 0 (pass) or 1 (block). No Anthropic SDK dependency. Includes `src/assets/rules/sdg-rules.json` as SSOT with 7 rules (5 BLOCK, 2 WARN): `explaining-returns`, `taboo-verbs`, `boolean-prefix`, `inline-assertion-literals`, `named-const-before-call`, `taboo-nouns`, `sla-violation`, `arrow-antipattern`, `visual-density`. Template hook at `src/assets/hooks/pre-commit.sh` wires any LLM CLI in one line. 14 fixture-based tests across `rules-loader`, `gate-prompt`, and `gate-checker` modules. 154/154 tests green, lint PASS.

### Added

### Fixed

## [3.4.0] - 2026-04-18

### Added

- **Dark Theme Calibration (Phase 0.7) in `ui-ux.md`**: new rule maps dark mode surfaces to the existing Zinc/OKLCH scale (950→700), applies chroma reduction via C×0.80–0.90 instead of raw hex overrides, anchors text opacity to semantic tokens (`text-foreground` at 87%, `text-muted-foreground` at 65%, disabled at 45%), replaces `rgba(0,0,0,0.6)` overlay pattern with `bg-background/70`, and adds three perceptual heuristics (heavy→lighten, vibrating→desaturate, faded→increase contrast). Perception beats math principle made explicit.
- **String Density rule in `code-style.md`**: new rule in Part 2 (Visual Aesthetics) governs long Tailwind class strings and `cva` usage. Monolithic class strings >5 tokens must be split into named groups by semantic concern (layout, surface, typography, state). `cva` is a composition layer, not a string dump. Anti-fragmentation constraint: no single-token lines. PreStartGate updated with binary String Density check.
- **`writing-soul.md` as standalone skill**: Writing Soul extracted from `ui-ux.md` Part 5 into its own file at `src/assets/skills/writing-soul.md`. Adds explicit **no-dash rule** (never use em dash, use comma, parentheses, or sentence split). `ui-ux.md` Part 5 replaced with a load reference.
- **Writing Soul coverage across all flows**: `sdg-docs.md`, `sdg-end.md`, and `sdg-land.md` now load `writing-soul.md` at entry. `AGENTS.md` Frontend section updated to list writing-soul as a separate load target from ui-ux. Covers changelog entries, commit messages, backlog content, and READMEs across every cycle type.

## [3.3.1] - 2026-04-18

### Added

### Fixed

- **Supreme Gate: Law 1 hardening blocks training-default drift in Phase CODE**: agents were entering Phase CODE and writing code in default LLM style (dense walls, no vertical scansion, no "Paragraphs of Intent") because the existing DNA-GATE was declarative prose, not a binary ceremony. Three coupled changes close the loop: (1) [staff-dna.md:7-19](src/assets/skills/staff-dna.md#L7-L19) Law 1 gets a third subrule **Recited Gate (SUPREME BLOCK)**, agent MUST emit a `DNA-GATE CONFIRMED` block with Mental Reset + Laws Applied + Pre-Start Checklist + Target Files + Blockers before the first `Edit`/`Write`/`NotebookEdit`; missing block = Law 1 violation. (2) [workflow.md:57-71](../src/assets/instructions/templates/workflow.md#L57-L71) Phase CODE step 1 promoted to **BLOCKING** with a Circuit Breaker clause that auto-fails Phase TEST if the block was skipped. (3) [code-style.md:261-289](../src/assets/skills/code-style.md#L261-L289) new `PreStartGate` rule with 17 binary items (twin of the existing `EnforcementChecklist` at Pre-Finish), with **"Paragraphs of Intent"** promoted from diluted `VerticalScansion` prose to an explicit binary item: _"a blank line separates logical groups; NO blank lines within a group"_. Coverage: 9 characterization tests in new [skill-content.test.mjs](../src/engine/lib/domain/skill-content.test.mjs) reproduce the bug class (missing gate text in the 3 skill files). 137/137 tests green, lint PASS, audit 100%.

## [3.3.0] - 2026-04-17

### Added

- **Auto-prune of `tasks.md ## Done` at Phase END**: new binary [prune-backlog.mjs](../src/engine/bin/lifecycle/prune-backlog.mjs) + `npm run prune` script truncates the Done section to the last 3 entries after each cycle closes. Pure function `pruneBacklog(content, keepCount)` is deterministic, idempotent, preserves `## Active`/`## Backlog` and any sections after `## Done`. Wired into [workflow.md](../src/assets/instructions/templates/workflow.md) Phase END step 3 so every agent, every session, ends with a clean backlog; `CHANGELOG.md` + `git log` remain the authoritative history trail. Rationale: backlog is ephemeral working state, not archive; bloat in `## Done` was costing ~6K tokens per session start for redundant context. Covered by 6 tests (truncation, no-op under threshold, missing-section handling, trailing-section preservation, idempotency, single-blank-line formatting).

### Fixed

## [3.2.4] - 2026-04-17

### Added

### Fixed

- **`npm test` glob silently dropped 10/11 test files**: [package.json:19-20](../package.json#L19-L20) `test` and `test:watch` scripts used unquoted `src/engine/**/*.test.mjs`. npm executes scripts via `sh`, where `globstar` is off by default, so `**` collapsed to single-level `*` and matched only `src/engine/config/governance.test.mjs` (1 of 11 files = 3 of 122 tests). [audit-bundle.mjs:260](../src/engine/bin/audit/audit-bundle.mjs#L260) Code Hygiene gate spawned `npm test` and reported PASS over the 3-test slice, masking potential law-compliance regressions in the other 119 tests. Fix: quote the pattern (`"src/engine/**/*.test.mjs"`) so Node ≥22 resolves it via its native `--test` glob, shell-independent. Verified: `npm test` now reports `tests 122`; audit Code Hygiene PASS over full suite.

## [3.2.3] - 2026-04-17

### Added

### Fixed

- **D1: `sync-rulesets.mjs` template literals dedented**: two left-flushed templates at [sync-rulesets.mjs:104-109](src/engine/bin/maintenance/sync-rulesets.mjs#L104-L109) (section render) and [:120-148](src/engine/bin/maintenance/sync-rulesets.mjs#L120-L148) (sync prompt) broke narrative flow with surrounding 2-space code. Extracted 3 pure render helpers (`renderTargetSection`, `renderMaintainerNote`, `renderSyncPrompt`) using `dedent` (already an in-project dep). Output byte-shape preserved; function body now reads with natural indentation.
- **F4: Sovereign Protocol validator contradiction resolved**: [audit-bundle.mjs:198-205](../src/engine/bin/audit/audit-bundle.mjs#L198-L205) required AGENTS.md to contain `DNA-GATE & MENTAL RESET [LOCKED]`, directly contradicting the M1.1 router-identity design enforced by 4 tests in [instruction-assembler.test.mjs](../src/engine/lib/domain/instruction-assembler.test.mjs) (minimal registry, ≤2600 bytes, no inline DNA-GATE ceremony). Removed the AGENTS.md check; Sovereign Protocol coverage remains intact via the existing `staff-dna.md` Law 1 + Law 8 validators ([:186-196](../src/engine/bin/audit/audit-bundle.mjs#L186-L196)). Reconciles architectural drift between validator and router-identity tests.
- **F3: Named Expectations triad applied to `clear-bundle.test.mjs`**: refactored all 5 test cases to the `input` → `expected` → `actual` pattern required by [testing.md:47-66](../src/assets/skills/testing.md#L47-L66). Previously magic-literal assertions (`assert.deepEqual(actual, [])`) replaced with named `expected` variables. Test Expectations gate now ✅.
- **Audit report (2026-04-17)**: sweep of `src/engine/` with the active Laws Compliance gate (v3.2.2) surfaced **zero** real law violations across 25 non-test files, confirming the v3.2.2 restoration was not masking silent regressions. Only 2 governance gaps (F3 + F4) and 1 code-quality item (D1) were found, all resolved in this cycle.

## [3.2.2] - 2026-04-17

### Added

### Fixed

- **Laws Compliance gate restored (5 coupled bugs)**: previously inert because `NARRATIVE_CHECKLIST.length === 0`. Five coupled defects in [governance.mjs](../src/engine/config/governance.mjs) addressed:
  - **Bug X (parser)**: regex required `**bold**` markers around checklist labels, but [code-style.md:267-280](../src/assets/skills/code-style.md#L267-L280) uses plain text. Relaxed to `(?:\*\*)?` optional + handle trailing parenthetical (`No section banners (...)`, `Reads like a short story (...)`).
  - **Bug Y (label drift)**: 5/12 strategy keys diverged from real labels (`'SLA applied'`→`SLA`, `'Vertical Density applied'`→`Vertical Density`, `'Boolean names carry a prefix'`→`Boolean prefix`, `'No Section Banners'`→`No section banners`, `'Code reads like a "Short Story"'`→`Reads like a short story`). Realigned.
  - **Bug Z (missing mappings)**: 2/14 checklist items had no strategy entry. Added `Destructuring inside function body, not in parameters` and `Pure entry point` (the latter aliases `validateSlaCompliance`).
  - **Bug W (canonical entry-point form)**: previous v3.2.1 fix collapsed `run()` to a single-line ternary, which violated **Explaining Returns** (no logic/ternary on return line, [code-style.md:134](../src/assets/skills/code-style.md#L134)). Established canonical form `const X = call(); return X;` and applied to 4 entry points: [check-sync.mjs:17](../src/engine/bin/audit/check-sync.mjs#L17) (with guard clause moved into `orchestrateSyncCheck`), [sync-rulesets.mjs:22](src/engine/bin/maintenance/sync-rulesets.mjs#L22), [review-bundle.mjs:22](../src/engine/bin/maintenance/review-bundle.mjs#L22), [index.mjs:24](../src/engine/bin/index.mjs#L24).
  - **Bug V (validator misalignment)**: `validateSlaCompliance` enforced strict 1-line bodies, falsely flagging the new canonical 2-line form. Replaced length check with shape detector: accepts (a) single-statement bodies (side-effect form), (b) canonical `const X = call(); return X;` (2 statements). Rejects ternaries and any other multi-statement shape.
  - **Cleanup**: removed `SLA Exemption` hack in `validateExplainingReturns` (`if (functionContext === 'run') continue;`), entry points now follow Explaining Returns universally. Removed orphan `scanForFunctionHeader` helper.
- **Regression test added** ([governance.test.mjs](../src/engine/config/governance.test.mjs)): 3 cases covering `NARRATIVE_CHECKLIST.length === 14`, no orphan rules, and presence of `SLA`/`Pure entry point`/`Explaining Returns` labels. 122/122 tests green.

## [3.2.1] - 2026-04-17

### Added

### Fixed

- **One-Line Entry Point Mandate restored on `check-sync.mjs`**: `function run()` collapsed from a 6-line `if`-guard / early-return / orchestrate / return block to a single ternary delegation: `return isMaintainerMode() ? orchestrateSyncCheck() : success();`. Aligns the synchronous sync checker with Law 4 (Pure Entry Point), now matching the 9 other `bin/` entry points already compliant.
- **Audit blind spot in `validateSlaCompliance`**: both regexes in [governance.mjs](../src/engine/config/governance.mjs) (entry-point matcher at line 69 and `run()`-body matcher at line 88) required an `async` prefix and silently skipped synchronous declarations like the one above. Made the prefix optional via `(?:async\s+)?`. Restores SLA enforcement coverage for sync entry points. (NOTE: full Laws Compliance gate restoration depends on a separate critical fix logged to backlog, `NARRATIVE_CHECKLIST` currently loads zero rules due to a parser/label drift in the same file.)

## [3.2.0] - 2026-04-17

### Added

- **SSOT alignment cycle (`audit:`)**: ruleset realigned with user-declared governance across 3 conflicts, 6 duplications, 5 gaps, and 11 partial items (16 total changes). Net delta +2KB / ~500 tokens after compaction pass.
  - **Conflicts resolved**: entry point mandate unified to **1 line** (`backend.md`); HTTP Envelope canonicalized in `backend.md` with `code-style.md` + `api-design.md` reduced to pointers; comment stance tightened to `// why:` only for hidden constraints.
  - **Duplications consolidated**: NarrativeCascade canonical in `code-style.md` (staff-dna Law 4 shrunk to pointer); Health/RED/structured logging canonical in `observability.md` (cloud.md references); PII/secret redaction canonical in `security.md` (observability references); abstract env naming + no `.env.example` canonical in `security.md` (`code-style.md` + `cloud.md` reference); Conventional Commits canonical in `code-style.md` (ci-cd references).
  - **Gaps filled**: `Migrations` rule in `data-access.md` (Rails `YYYYMMDDHHMMSS_*` naming + forward-only + idempotent guards); `Delivery Strategy` in `ci-cd.md` (trunk-based, short-lived branches, deploy ≠ release, feature flags off by default, post-deploy validation); `Part 3; Incident Correction Strategy` in `security.md` (fix-forward preference, rollback as critical exception, flag-based safety, main consistency); `Builder/Options via extension methods` in `code-style.md` AbstractConfig rule.
  - **Partial items enriched**: `code-style.md` gained explicit `LanguagePurity` rule (English-only, small functions, immutability default, CQS, explicit dependencies, async I/O, ≤3 params/line); `sql-style.md` gained `Query Discipline` (early filtering, descriptive aliases, named parameters, explicit `ORDER BY`) and `CTE vs Temp Table` decision rule; `ui-ux.md` gained `Structured Components` (steps/tabs/modals + progression + error prevention), `Anti-Patterns (UI/UX)` block (information overload, uncontrolled tables, visual noise, decorative motion, fixed-layout bias, platform bias), and Lucide as canonical icon library.
  - **Token efficiency**: compaction pass removed `<rule>` cerimonial wrappers on new sections and densified prose; net addition ~500 tokens for 16 new/consolidated rules (~31 tokens per governance change). `.ai/` regenerated from `src/assets/`; Instruction Sync passes.

### Fixed

## [3.1.1] - 2026-04-17

### Added

### Fixed

- **Docs folder restructured**: 14 flat files in `docs/` regrouped into thematic subfolders, `docs/concepts/` (CONSTITUTION, SPEC-DRIVEN-DEV-GUIDE, AGENT-DEEP-FLOW, SOFTWARE-DEVELOPMENT-LIFECYCLE-SDLC), `docs/reference/` (PROJECT-STRUCTURE, CHEATSHEET, PIPELINES, REFERENCES), `docs/guides/` (MIGRATION-v3, TOKEN-OPTIMIZATION, UI-UX), `docs/i18n/` (README.pt-BR). ROADMAP stays at `docs/` root. All cross-links updated in `README.md`, `docs/i18n/README.pt-BR.md`, and internal doc-to-doc references. Maintainer-mode file check in `audit-bundle.mjs` repointed to the new pt-BR path.
- **CHANGELOG history split**: Entries `< v3.0.0` (v1.0.0 → v2.16.0, 63 releases) moved verbatim to `docs/CHANGELOG-archive.md`. Main `CHANGELOG.md` kept lean (Unreleased + 3.x only) with a footer link to the archive. `bump.mjs` regex still matches `[Unreleased]` at the top (verified).
- **Version correction (`3.0.1` → `3.1.1`)**: The prior fix cycle produced a misordered patch (`3.0.1` released after `3.1.0`, violating semver). Merged the content of `[3.0.1]` into `[Unreleased]` and deleted the misordered block so the next release promotes cleanly to `3.1.1`. The local commit `281fc13` labeled `v3.0.1` stays as historical record, the release never reached npm, so no external breakage.
- **Backlog folder relocated**: `.ai-backlog/` → `.ai/backlog/`. Removes a top-level directory from project root; backlog now lives inside the governance tree as local working state. All SSOT references updated (`templates/workflow.md`, `commands/sdg-end.md`, `commands/sdg-land.md`), engine paths repointed (`instruction-assembler.mjs` `writeBacklogFiles` + `writeGitignore` BLOCKS, `audit-bundle.mjs:checkBacklogHealth`, `ui-utils.mjs` success log), docs aligned (README, README.pt-BR, PROJECT-STRUCTURE, REFERENCES). Consumer `.gitignore` generator now writes `.ai/backlog/` (was `.ai-backlog/`). CHANGELOG history left untouched (historical accuracy).
- **Clear-bundle backlog-loss guard**: `clear-bundle.mjs` now performs a second confirmation when `.ai/backlog/` contains files (tasks/learned/troubleshoot are not in git and have no remote recovery). Pure predicate `Cleaner.findBacklogsAtRisk(items)` extracted for testability; covers root projects and monorepo `packages/*` layouts. New regression suite: 5 tests in `clear-bundle.test.mjs`. Test glob widened to `src/engine/**/*.test.mjs` to discover bin-level tests.

## [3.1.0] - 2026-04-15

### Added

- **Part 0: Visual Architecture Principles**: new foundational section in `ui-ux.md` covering solution-first stance, interface structure, themes/depth philosophy, styling/implementation, interaction/experience, accessibility as default, and anti-patterns. Frames the WHY before the tactical Parts 1–5.
- **"Using with other IDEs" section**: both READMEs now include a pointer-line table for Cursor, Windsurf, Copilot, Codex, Gemini, and Cline/Roo; replacing the old multi-agent wizard section.
- **`docs/UI-UX.md` rewrite**: now a reader overview with narrated map of the skill file and external research references (Shadcn/UI, Tailwind v4, Radix, OKLCH, Refactoring UI, WCAG 2.2, Bento Grid patterns, and more).

### Changed

- **Single canonical output**: `writeAgentConfig` now produces only `.ai/skills/AGENTS.md` + root `CLAUDE.md` pointer. Removed IDE selection step, `getActiveAgents`, `buildAgentStub`, `--agents`/`--ide` CLI flags, and all multi-agent stub generation (Cursor `.mdc`, Gemini `GEMINI.md`, Codex root `AGENTS.md`, Windsurf `.windsurfrules`, Roo `.clinerules`, Copilot `.github/copilot-instructions.md`).
- **Design preset removed from wizard**: `DESIGN` step and `designPreset` field purged from wizard, assembler, CLI parser, UI utils, and tests. Presets remain in the `ui-ux.md` skill; agents apply them at runtime, not at install time.
- **Docs filenames uppercased**: `agent-deep-flow.md` → `AGENT-DEEP-FLOW.md`, `software-development-lifecycle-sdlc.md` → `SOFTWARE-DEVELOPMENT-LIFECYCLE-SDLC.md`, `spec-driven-dev-guide.md` → `SPEC-DRIVEN-DEV-GUIDE.md`. All internal cross-references updated.
- **Images moved**: `src/assets/img/` → `docs/img/`. README image paths updated.

### Fixed

## [3.0.0] - 2026-04-15

> **Major release: Reformulation & Multi-Agent Support.** `sdg-agents` shifts from a knowledge-dump model to a router model, `AGENTS.md` is now a minimal registry and skills load on demand per cycle phase. Multi-agent and multi-idiom generation are first-class. The 8 Engineering Laws are renumbered 1–8 (was 0–7). See [docs/guides/MIGRATION-v3.md](guides/MIGRATION-v3.md) for the v2→v3 migration guide.

### Added

- **Router identity (`.ai/skills/` + on-demand load)**: `.ai/skill/` → `.ai/skills/` (plural); canonical Single Source of Truth for all engineering rules. 11 skill units: `staff-dna`, `code-style`, `testing`, `security`, `api-design`, `data-access`, `observability`, `ci-cd`, `cloud`, `sql-style`, `ui-ux`. Each loads only when the current cycle phase needs it (`staff-dna.md` always activates in Phase CODE; `testing.md` in Phase CODE and TEST; domain skills when the task touches the relevant domain).
- **Multi-agent support**: single `init` run writes entry files for every selected agent. `cli-parser.mjs` gained `--all-agents` and `--idioms` (alias for `--idiom`, back-compat preserved). Wizard's single-select IDE step became a multi-select covering Claude Code, Cursor, GitHub Copilot, Gemini, Codex, Windsurf, and Roo Code. `writeAgentConfig` now targets `GEMINI.md` (Gemini), root `AGENTS.md` stub (Codex), and adds `alwaysApply: true` to Cursor frontmatter. New `buildAgentStub()` renders thin 5-line pointer files for Codex and Gemini. `getActiveAgents` dedupes and excludes the `none` sentinel.
- **Multi-idiom support**: `--idiom typescript,python,go` in a single command; wizard multi-select for polyglot projects.
- **8 Engineering Laws (renumbered 1–8)**: Law 1 Protocol · Law 2 Hardening · Law 3 Resilience · Law 4 Narrative Cascade · Law 5 Visual Excellence · Law 6 Boundaries · Law 7 Reflection · Law 8 Contextual Efficiency. Law 1 (Protocol) formalizes the DNA-GATE and Mental Reset that must be crossed before any code modification. Law 8 (Contextual Efficiency) formalizes Token Discipline (Smart Truncation, Programmatic Analysis, Reference-Based Snapshots, Self-Purge).
- **Minimal `AGENTS.md` template**: `buildMasterInstructions()` in `instruction-assembler.mjs` rewritten to emit a ~83-line minimal output (manifesto + DNA-GATE + Session Start + Cycle Protocol + Agent Roles + dynamic Skill Registry + Cycle Commands). Removed 7 routing functions (UI/UX, creative toolkit, core governance table, architectural, technical, working cycles, project context) that previously inlined knowledge.
- **Terse Mode as default output**: 6 rules from the legacy `core/caveman.md` migrated into `templates/workflow.md` `TokenDiscipline` rule as the new "Terse Mode (Default)" sub-section. Pedagogical Mode is now opt-in (previously default). Tonal tables in `skills/ui-ux.md` and `writing-soul` updated to reflect the flip.
- **Assembler single source of truth**: `instruction-assembler.mjs` refactored to a single `SKILL_CATALOG` constant (13 entries) as the source for the dynamic Skill Registry; `buildSkillRegistry` filters by category and renders grouped output.
- **`docs/guides/MIGRATION-v3.md`**: v2→v3 migration guide with breaking changes table, step-by-step instructions, and v2→v3 file mapping.
- **`README.md` v3 updates**: new "Multi-Agent Support" section, new "Multi-Idiom" examples, v3 feature block replacing the Creative Design Toolkit bullet, fixed broken links to `src/assets/dev-guides/*` (moved to `docs/`), and updated "What Gets Installed" tree to show `.ai/skills/` layout. `docs/README.pt-BR.md` mirrors all changes.
- **`docs/CONSTITUTION.md` rewrite**: now presents all 8 Laws (was 7), includes Protocol (Law 1) and Contextual Efficiency (Law 8), fixes broken `staff-dna.md` pointer.
- **`docs/PROJECT-STRUCTURE.md` rewrite**: reflects the v3 tree (`.ai/skills/` on-demand, no `core/`, no `creative/`, no `workflows/`, no `dev-guides/`), documents load conventions per phase, and lists every skill file with its purpose.
- **`docs/UI-UX.md` update**: the four UI concerns (design thinking, standards, presets, architecture) are now top-down sections within the single consolidated `.ai/skills/ui-ux.md` skill, not four separate files.

### Changed

- **BREAKING: Engineering Laws renumbered 0–7 → 1–8**: `src/assets/skills/staff-dna.md`, `api-design.md`, `cloud.md`, `instructions/templates/workflow.md`, `src/engine/config/governance.mjs` (`GOVERNANCE_RULES` label shift), `src/engine/lib/core/display-utils.mjs`, `src/engine/bin/audit/check-narrative.mjs`, and `src/engine/bin/audit/audit-bundle.mjs` (sovereign check pattern strings shift from "Law 0"/"Law 7" to "Law 1"/"Law 8"). `src/engine/lib/domain/instruction-assembler.mjs` now emits "8 Engineering Laws" (was "6+ Engineering Laws") in the DNA-GATE Law Activation step.
- **BREAKING: `.ai/skill/` → `.ai/skills/`** (plural): all cross-references updated across the engine, the 11 skill files, templates, and command files. `ruleset-injector.mjs` now copies `src/assets/skills/` → `.ai/skills/` (this copy was missing in v2.x, generated AGENTS.md referenced skill files that were never populated in consumer projects).
- **BREAKING: `src/assets/instructions/core/` deleted** (16 files, ~90KB). Content dissolved into `.ai/skills/*`: `staff-dna` → `skills/staff-dna.md`; `code-style` + `naming` + `engineering-standards` → `skills/code-style.md`; `testing-principles` → `skills/testing.md`; `security` + `security-pipeline` → `skills/security.md`; `sql-style` → `skills/sql-style.md`; `api-design` → `skills/api-design.md`; `data-access` → `skills/data-access.md`; `observability` → `skills/observability.md`; `ci-cd` → `skills/ci-cd.md`; `cloud` + `containers` → `skills/cloud.md`; `ui/*` (4 files) + `writing-soul` → `skills/ui-ux.md` + Law 4 of `staff-dna.md`. `governance.mjs` `STANDARDS_PATH` repointed from `core/code-style.md` to `skills/code-style.md`. `audit-bundle.mjs` sovereign check repointed to `.ai/skills/staff-dna.md`.
- **BREAKING: `agent-roles.md` moved**: from deprecated `core/` to `src/assets/instructions/templates/agent-roles.md`. All 6 cycle command files (`sdg-feat.md`, `sdg-fix.md`, `sdg-docs.md`, `sdg-audit.md`, `sdg-land.md`, `sdg-end.md`) repointed.
- **BREAKING: multi-agent entry files**: `GEMINI.md` replaces the legacy `AI_INSTRUCTIONS.md` Gemini target. Codex adds an `AGENTS.md` stub. Cursor entry files now carry `alwaysApply: true` in the frontmatter.
- **BREAKING: agent stubs live under `.ai/<agent>/`**: all multi-agent entry files are now written inside namespaced subfolders of `.ai/` for reference and organization (`.ai/cursor/rules/sdg-agents.mdc`, `.ai/copilot/copilot-instructions.md`, `.ai/gemini/GEMINI.md`, `.ai/codex/AGENTS.md`, `.ai/windsurf/.windsurfrules`, `.ai/roocode/.clinerules`). `CLAUDE.md` at repo root is the **sole exception**; Claude Code auto-loads it natively and its single `@`-import points back at `.ai/skills/AGENTS.md`. Downstream projects using Cursor/Copilot/Gemini/Codex/Windsurf/Roo must either symlink the file to the native root location or reference the `.ai/<agent>/` path manually; native auto-discovery at the repo root no longer applies. Affected: `instruction-assembler.writeAgentConfig()` `ideTargets` map and `ui-utils.renderPreviewIdeTargets()` dry-run preview.
- **package.json description** rewritten for v3: "AI-Native Governance Framework: router-model instruction set with on-demand skills, 8 Engineering Laws, and multi-agent support for Claude, Cursor, Copilot, Gemini, Codex, Windsurf, and Roo Code."

### Removed

- **BREAKING: Creative Design Toolkit**: `src/assets/dev-guides/prompt-tracks/` and `src/assets/creative/*` deleted. Out of scope for v3. The `src/engine/bin/init/creatives-bundle.mjs` binary, the `injectCreativeToolkit` and `injectPrompts` engine functions, the `--dev-guides`/`--no-dev-guides` flags, and the `prompts`/`creatives` wizard modes are all gone.
- **BREAKING: `.ai/workflows/governance.md`**: the 01–08 roadmap was unused operationally and the 7 Laws it restated live canonically in `skills/staff-dna.md`. Working Protocol now lives exclusively in `.ai/instructions/templates/workflow.md`.
- **BREAKING: `core/caveman.md`**: 6 rules migrated to `templates/workflow.md` TokenDiscipline as "Terse Mode (Default)".
- **BREAKING: `.ai/dev-guides/`**: removed from the generated `.ai/` tree. Reference versions (`spec-driven-dev-guide.md`, `agent-deep-flow.md`, `software-development-lifecycle-sdlc.md`) now live in `docs/` of this repository only.
- **`add-idiom` subcommand**: removed (scope cut, idioms are now selected via the wizard checkbox or `--idiom` flag).
- **`.ai/last-prompt.md`** feature removed.

### BREAKING CHANGES

1. **`.ai/` layout changed.** Run `npx sdg-agents clear` before upgrading, then re-run `npx sdg-agents init` to write the new layout.
2. **`core/` directory is gone.** Local edits under `.ai/instructions/core/` must be migrated to the corresponding `.ai/skills/*` file. See [docs/guides/MIGRATION-v3.md](guides/MIGRATION-v3.md) §5 for the mapping table.
3. **Engineering Laws renumbered.** Any project documentation that references "Law 0", "Law 1", …, "Law 7" by number (not by name) must shift by +1. Referencing by name (Protocol, Hardening, Resilience, Narrative Cascade, Visual Excellence, Boundaries, Reflection, Contextual Efficiency) remains stable.
4. **Creative Toolkit removed.** Projects that used `injectCreativeToolkit` or `--dev-guides` will fail on upgrade. Remove those references.
5. **`.ai/skill/` → `.ai/skills/`.** Any custom tooling that hardcoded the singular path must be updated.
6. **Gemini entry file renamed.** `AI_INSTRUCTIONS.md` → `GEMINI.md`. Delete the old file manually if your project retained it.
7. **Agent stubs relocated under `.ai/<agent>/`.** Only `CLAUDE.md` remains at repo root. If you rely on native auto-discovery for Cursor/Copilot/Gemini/Codex/Windsurf/Roo Code, you must symlink the generated file to the native path (`.cursor/rules/sdg-agents.mdc`, `.github/copilot-instructions.md`, `GEMINI.md`, `AGENTS.md`, `.windsurfrules`, `.clinerules`) after running `init`, or configure your agent to read from `.ai/<agent>/` directly.

### Fixed

- **`ruleset-injector` skills copy gap**: skills are now copied to `.ai/skills/` during init. In v2.x the `.ai/skill/AGENTS.md` referenced skill files that were never populated in generated projects, this silent gap is now closed.
- **`manifest-utils.computeHashes`** swapped its `core/` scan for a `skills/` scan, hashes now reflect canonical SSOT.

## [2.16.0] - 2026-04-15

### Added

- **v3.0 M1 completion (M1.4 + M1.5 SSOT audit)**: Closed Milestone M1 by eliminating all remaining redundancy under `src/assets/instructions/**`. Deleted `workflows/governance.md` (01–08 roadmap unused operationally; the 7 Laws it restated already live canonically in `skills/staff-dna.md`); the empty `workflows/` directory was removed. Deleted `core/caveman.md` after migrating its 6 rules into `templates/workflow.md` under the `TokenDiscipline` rule as a new **"Terse Mode (Default)"** sub-section: and flipped the tonal default: **Terse Mode is now the default output mode**, Pedagogical Mode is opt-in (previously Pedagogical was the default chat mode). Updated the Mouth-vs-Soul tonal tables in `skills/ui-ux.md` and `core/writing-soul.md` to reflect the new default, rename "Caveman" → "Terse", and point callers to `workflow.md` TokenDiscipline for the 6 rules. Ran a full SSOT audit across `commands/`, `competencies/`, `flavors/`, `idioms/`, `templates/`, `workflows/`, and `core/`: all non-skill rulesets (cycle commands, phase-SPEC competencies, architectural flavors, per-language idioms, templates) confirmed as legitimate KEEP; all legacy `core/*` files remain PENDING-M3.6 (untouched until round-trip validation); `agent-roles.md` deferred to M3.6 as a meta-protocol rather than a domain skill. Zero broken references (grep-verified). 107/107 tests green. Unblocks M2.1 (multi-agent stub refactor).

### Fixed

## [2.15.0] - 2026-04-15

### Added

- **v3.0 M1.3: Skills directory + SSOT clarification**: Renamed `src/assets/skill/` → `src/assets/skills/` (plural) via `git mv` to preserve history. Propagated the new path across the engine (`instruction-assembler.mjs`, `instruction-assembler.test.mjs`, `ui-utils.mjs`, `wizard.mjs`, `audit-bundle.mjs`), the skill cross-references (`.ai/skill/*` → `.ai/skills/*` across all 11 skill files), and `README.md`. Explicit SSOT rule added to M1.3 backlog entry: `src/assets/skills/*` is canonical; `src/assets/instructions/core/*` is deprecated-pending-M3.6 and preserved only for round-trip validation. Aligns the project with its router-oriented identity, a minimal `AGENTS.md` registry + on-demand skill loading per cycle phase. 107/107 tests green.

### Fixed

## [2.14.0] - 2026-04-15

### Added

- **v3.0 M1.2: Testing Skill Unit**: Converted `src/assets/instructions/core/testing-principles.md` into `src/assets/skill/testing.md` with the skill-unit header and a Phase-CODE/TEST load convention note. All 10 rules preserved 1:1 (`TestingStrategy`, `TestNamingConvention`, `TestStructure`, `NamedExpectations`, `WhatNotToTest`, `TestDoubles`, `FlakyTestManagement`, `CoverageStrategy`, `TestDataEnvironments`, `LegacyApproach`) with their examples, admonitions, and AI Agent Self-Audit intact. Fixed the broken `security-pipeline.md` cross-reference with an inline `<!-- TBD: .ai/skill/security.md -->` marker (mirrors the pattern used in `code-style.md`). Legacy source preserved for M3.6 round-trip.

### Fixed

## [2.13.0] - 2026-04-15

### Added

- **v3.0 M1.2: Skill Units (staff-dna + code-style)**: Relocated `staff-dna.md` to `src/assets/skill/staff-dna.md` with updated `.ai/skill/*` cross-references and a Phase-CODE-only load convention note. Merged `code-style.md` + `naming.md` + `engineering-standards.md` into `src/assets/skill/code-style.md`, a unified, top-down skill (Naming → Scansion → Narrative → Tactical) with 15 rules. Deduped `AbstractConfig`, `StaffGradeVCS`, `DefinitionOfDone` (each previously defined twice) and rebuilt the broken `NarrativeSLA` carousel fence from the legacy source. Source files in `src/assets/instructions/core/` preserved (deletion deferred to M3.6 cleanup).

### Fixed

## [2.12.3] - 2026-04-15

### Added

### Fixed

- **Governance Audit Compliance: Laws & Sovereign Protocol**: Extracted file-scanning utilities (`getMaintainerFiles`, `getMaintainerTestFiles`, `getFilesRecursive`) from `audit-bundle.mjs` into a dedicated `audit-file-scanner.mjs` lib, reducing top-level function density from 15 to 12 (Laws Compliance pass). Added `DNA-GATE & MENTAL RESET [LOCKED]` section to `AGENTS.md` to satisfy the Sovereign Protocol check (audit now at 100%).
- **Workflow Protocol Enforcement in Source**: Added `buildDnaGateBlock()` to `instruction-assembler.mjs` so all generated `AGENTS.md` files include the DNA-GATE section. Rewrote `buildWorkflowPointer()` to make phase execution mandatory, explicit steps with approval gates, token estimate requirements (`📊`), and a protocol violation warning for skipping phases.

## [2.12.2] - 2026-04-15

### Added

### Fixed

- **JavaScript isFrontend Classification**: Corrected `isFrontend` flag for the `javascript` (Vanilla / ESM) idiom from `true` to `false`. ESM/Node stacks no longer trigger the Frontend framework prompt, Design Preset step, or `frontend.md` competency injection; those remain exclusive to `typescript` and other UI-oriented idioms.

## [2.12.1] - 2026-04-15

### Added

### Fixed

- **Token Efficiency & Context Loading Hardening**: Fixed duplicate `javascript/patterns.md` entry in Technical Execution table (assembler deduplicates idioms array). Moved `ci-cd.md` and `cloud.md` from always-visible Technical Execution to On Demand backend section. Replaced `agent-roles.md` On Demand entry with `observability.md` (agent-roles is already loaded via command file footers). Split Project Context into session-start essentials (`context.md`, `tasks.md`) and On Demand (`learned.md`, `troubleshoot.md` with explicit load conditions). Added Task Recovery directive to Session Start step 5, agents now load `workflow.md` immediately when an `[IN_PROGRESS]` task is found, without waiting for a cycle command. Added `Load now: workflow.md` directive to `sdg-audit.md` (parity with all other command files). Added Core Rules always-exempt clause to Phase CODE step 2 to resolve implicit conflict with Impact Map skip rule.

## [2.12.0] - 2026-04-15

### Added

- **Aggressive Context Lazy Loading**: `workflow.md` is no longer inlined in the generated `AGENTS.md`. Session start now loads ~1.000 tokens (manifesto + session-start + pointer + tables) instead of ~4.000. Workflow is deferred until a cycle starts (`feat:`, `fix:`, `docs:`, `end:`), when each command file explicitly instructs loading it.
- **Self-Contained Command Files**: `sdg-feat.md`, `sdg-fix.md`, `sdg-docs.md`, and `sdg-end.md` each received an explicit `Load now: workflow.md` directive, making every cycle entry point self-sufficient without relying on auto-loaded context.
- **Session Gate (Hard Stop at END)**: Phase END step 8 replaced "suggest next step" with a mandatory hard stop: write one-line next objective to `context.md ## Now`, then halt the session. Next task starts fresh in a new session.
- **Creative Toolkit Opt-In**: Creative toolkit injection is now off by default (`noCreative = true`). Consumer projects that don't use creative assets no longer pay ~300 token overhead in AGENTS.md or receive unused creative files.
- **Backend Domain Files On Demand**: `data-access.md`, `sql-style.md`, and `api-design.md` moved from the always-visible Technical Execution table to an "On Demand" sub-table, load only when the task touches DB layer, queries, or endpoint design.

### Fixed

## [2.11.0] - 2026-04-15

### Added

- **Context Load Optimization: Lean Default Install**: Dev-guides are now off by default (opt-in via `--dev-guides`), removing ~32K tokens from the standard install. Deprecated `--no-dev-guides` flag with a warning. Removed unused `workflows/` directory from consumer project install. Slimmed the Core Governance reference table in the assembled AGENTS.md from 10 files to 4 essentials (`staff-dna`, `engineering-standards`, `code-style`, `naming`) plus an explicit "On Demand" section for context-specific files.
- **Token Visibility in Working Protocol**: Added Context Report step to Phase SPEC (shows tokens loaded at session start) and Cost Estimate step to Phase PLAN (shows estimated task token count before approval gate). Calculated via `wc -c ÷ 4` on read files plus conversation overhead.
- **workflow.md Condensed**: Impact Map instructions, Session Start protocol, and Token Discipline rule condensed without loss of behavior. 3789 → 3303 tokens.

## [2.10.1] - 2026-04-15

### Fixed

- **UI/UX Tonal Scale Integration & Single Source of Truth**: Integrated the tonal hierarchy rule (S0–S3 nesting, +1 level per container, 4–8% OKLCH Lightness delta per level) into `design-thinking.md` Phase 0.2, including composition anti-patterns and a standard reference model. Eliminated documentation duplication: Spacing L1–L4 removed from `architecture.md` (owner: `standards.md`), States section collapsed in `presets.md` to a reference link (owner: `standards.md`). Declared single source of truth per domain across all four UI files. Created `docs/UI-UX.md` with the design hierarchy, tonal scale explanation, preset table, and ownership map. Updated `README.md` and `docs/README.pt-BR.md` with links to `UI-UX.md` and corrected Quick Start: added `--quick` flag, removed obsolete `--toolkit creative`.

## [2.10.0] - 2026-04-15

### Added

- **CLI Streamlining: Menus, Quick Flag & Smart Defaults**: Simplified the interactive wizard by removing the explicit scope question (scope now inferred from selected idioms), replacing N per-idiom version prompts with a single "Code Style" choice (Latest / Conservative), reducing design presets from 8 to 4, auto-detecting bump from JS/TS idioms, and merging the two partner prompts into one. Added `--quick` CLI flag for zero-prompt installs. Restructured the main menu to 3 items (Build Project · Settings · Exit) with Governance Audit moved inside Settings. Updated `package.json` description for better SEO and value clarity.

### Fixed

## [2.9.2] - 2026-04-15

### Added

### Fixed

- **Consumer Mode Audit Isolation**: Implemented `isMaintainerMode()` in `fs-utils.mjs` to distinguish between the core `sdg-agents` repo and consumer projects. The Instruction Sync check is now automatically skipped in consumer projects, Laws Compliance scans `src/**/*.mjs` instead of hardcoded internal paths, and Writing Soul only requires `README.md` (making `docs/` files optional). Eliminates false-positive "Drift detected" and "Instruction Sync" errors when running `npx sdg-agents audit` in any downstream project.

## [2.9.1] - 2026-04-14

### Added

- **Hardened Changelog Gate**: Updated the audit engine to detect and block commits when staged changes exist but the `[Unreleased]` section of the changelog is empty, ensuring all code changes are documented.

### Fixed

- **Auditor Naming Compliance**: Fixed Law 2 (No Abbreviations) violations in the audit engine's internal scansion logic.

## [2.9.0] - 2026-04-14

### Added

- **Stricter Commit Approval Gate**: Implemented a mandatory `[LOCKED: COMMIT-GATE]` in `workflow.md` and `agent-roles.md` that explicitly forbids autonomous `git commit` actions and requires verbal human approval.

### Fixed

- **Creative Toolkit Zero-Project Support**: Hardened the creative injection flow to provide core governance rules and backlog files even in empty project states.
- **Resilient Instruction Assembly**: Fixed malformed tables and broken links in `AGENTS.md` for projects without a tech stack.

## [2.8.1] - 2026-04-14

### Added

- _Internal release synchronization._

### Fixed

- **Creative Bundle Pure Entry Point**: Fixed a missing `return` in `Creatives.run` and refactored it to a one-line delegator to satisfy SLA governance.

## [2.8.0] - 2026-04-14

### Added

- **Engineering Laws Semantic Refactor**: Decoupled law numbering project-wide to ensure future scalability and resilience.
- **Project References & Credits**: Created `docs/REFERENCES.md` to acknowledge external philosophies (Caveman, Context-mode, Writing Soul) and UI research (UI/UX Pro Max, TypeUI, Tweak/Shadcn).
- **DNA-GATE & MENTAL RESET [LOCKED]**: Formalized mandatory mental reset step in `workflow.md` and `AGENTS.md` to satisfy Sovereign Protocol (Law 0) requirements.

- **Test Suite Governance Hardening**: Total refactor of `fs-utils.test.mjs` to satisfy Testing Principles (Atomic Actions, Triad Pattern, Vertical Scansion).

### Fixed

- **Test Suite Alignment**: Refactored `package.json` and unit tests (`fs-utils`, `cli-parser`) to achieve 100% compliance with recursive basin architecture and naming standards.
- **Audit Consistency**: Resolved sync drift between `.ai/` instructions and source assets.

## [2.7.0] - 2026-04-14

### Added

- **Sovereign Protocol (Law 0)**: Hardened governance by introducing Law 0, establishing project instructions as the ultimate authority over general AI training bias.
- **DNA-GATE [LOCKED]**: Implemented a mandatory 'Mental Reset' gateway at the start of Phase: CODE to ensure strict adherence to engineering laws.
- **Contextual Efficiency (Law 7)**: Integrated project philosophies for token reduction, including Smart Truncation (60/40 Split) and Reference-Based Snapshots.
- **Backlog Health Audit**: Added automated detection for context bloat in `.ai-backlog/` directories.

### Fixed

- **Explaining Returns (Law 3)**: Refactored engine utilities and audit runner to eliminate literal/bare returns and satisfy scansion laws.
- **Named Expectations**: Hardened unit tests to eliminate magic values and enforce the `actual`/`expected` triad.

## [2.6.0] - 2026-04-13

### Added

- **Laws Compliance Protocol**: Renamed "Law 3 compliance" to "Laws Compliance" and hardened the auditor's symbol scansion to 100% strictness.
- **Smart-Strict Scansion**: New auditor logic that enforces Explaining Returns even for literal objects and multi-line assignments.
- **High-Visibility Auditing**: Updated the audit runner to report all violations in a single pass, eliminating "blind spots" in governance.

### Fixed

- **Narrative Cascade (Law 3)**: Eliminated 15+ bare and literal returns across `fs-utils.mjs`, `ui-utils.mjs`, `wizard.mjs`, and all engine binaries.
- **SLA Drift**: Standardized all CLI entry points to a strict One-Line Pure Entry Point pattern.
- **Governance Engine Hardening (`init/`)**: refactored the project initialization and injection binaries (`add-idiom`, `build-bundle`, `creatives-bundle`) to satisfy the One-Line Entry Point mandate (v2.4.3).
- **Core Binary Resilience**: extracted logic from `runIfDirect` entry points into local sibling helpers, achieving 100% SLA compliance in the init domain basin.
- **Narrative scansion alignment**: standardized return patterns across the `init/` basin for improved vertical scansion.

## [2.5.2] - 2026-04-13

### Added

### Fixed

- **Governance Engine Hardening (`audit/`)**: refactored the audit bundle and checkers to achieve 100% compliance with the One-Line Entry Point mandate (v2.4.3).
- **Audit Tool Scansion**: hardened internal scansion logic and return narratives in `audit-bundle.mjs`, ensuring the governance engine satisfies its own strict scansion laws.

## [2.5.1] - 2026-04-13

### Added

- **Hardened Naming Governance**: updated the `audit` engine with programmatically enforced heuristics to block single-letter variables (`a, b, i, v`) and abbreviations across all engine basins.
- **Improved Heuristic Depth**: increased the Explaining Returns scansion depth and refined regex to ignore template interpolations (`${`), eliminating false positives in heavy template orchestrations.
- **Narrative Siblings Refactor**: refactored the central `NARRATIVE_VALIDATION_STRATEGIES` engine to adopt a delegator pattern with local sibling helpers, achieving 100% SLA and Law 3 compliance within the governance config itself.

### Fixed

- **Naming Discipline Debt**: resolved residual single-letter variable violations in `wizard.mjs`, `cli-parser.mjs`, and `version-utils.mjs`.
- **Governance Drift Prevention**: synchronized all core instruction assets (`code-style.md`) to ensure perfect alignment between the generator and the auditor.

## [2.5.0] - 2026-04-13

### Added

- **0-Drift Governance Achievement**: hardened all engine basins (`src/engine/lib/`) and binaries (`src/engine/bin/`) to reach 100% compliance with Law 3 (Narrative Cascade) and Explaining Returns.
- **Audit Tool Self-Hardening**: refactored the governance engine and audit runner (`governance.mjs`, `audit-bundle.mjs`) to satisfy the same strict engineering standards they enforce on the project.
- **Unified Lifecycle Hardening**: standardized `auto-bump`, `clear-bundle`, `review-bundle`, and `sync-rulesets` to follow the Pure Entry Point pattern and Narrative Siblings architecture.

### Fixed

- **Engine Structural Debt**: resolved residual bare returns and entry point violations across the maintenance and lifecycle basins, achieving a total 0-drift status.

## [2.4.3] - 2026-04-13

### Added

- **One-Line Entry Point Mandate**: formalized the rule that `run()`, `start()`, and `init()` must be limited to a single line of delegation.
- **Automated SLA Heuristics**: updated the governance auditor to programmatically detect Pure Entry Point violations and enforce Explaining Returns Project-wide.

### Fixed

- **Narrative Cascade (Law 3) in index.mjs**: refactored the main CLI entry point to 100% compliance, implementing a pure one-line `run()` delegator and narrative sibling patterns.
- **Audit Tool Blind Spots**: expanded scansion scope to include the project root bin and hardened regex-based heuristics for complex multi-line orchestrations.

## [2.4.2] - 2026-04-13

### Added

### Fixed

## [2.4.1] - 2026-04-13

### Added

- **Narrative Siblings Pattern (Law 3 Evolution)**: redefined the Lexical Scoping rule to favor local module-level functions (siblings) over nested functions. This transition standardizes function placement immediately following their caller (Stepdown Rule) to eliminate nesting debt and simplify maintenance of growing logic.

### Fixed

## [2.4.0] - 2026-04-13

### Added

- **Domain-Driven Basin Architecture (src/engine/)**: refactored the entire engine into logical basins: `bin/` (orchestrators for init, audit, maintenance, lifecycle) and `lib/` (core, infra, and domain layers), improving scannability and modularity.
- **Narrative Cascade (Law 3) Hardening**: achieved 100% compliance by enforcing the **Pure Entry Point** pattern across all binaries and systematically eliminating shorthand variables (`targetDir`, `pkg`, etc.) in favor of narrative identifiers.
- **Improved Governance Observability**: updated the `audit` suite to support the new basin structure and implemented self-detection resilience for engineering law enforcement.

### Fixed

- **Engine Structural Debt**: resolved fragmented logic and naming inconsistencies across 40+ files, achieving 100% compliance in the Governance Audit.
- **Audit Runner Stability**: fixed a critical syntax error and variable scope issue in the narrative scansion loop.

## [2.3.1] - 2026-04-13

### Added

### Fixed

- **Audit Runner Stability**: resolved `DeprecationWarning: [DEP0190]` in `audit-bundle.mjs` by refactoring `spawnSync` calls to avoid `shell: true` with argument arrays.

## [2.3.0] - 2026-04-13

### Added

- **Markdown-Driven Governance SSOT**: refactored the governance engine to dynamically parse rules and checklists directly from `engineering-standards.md`, establishing the documentation as the single source of truth for automated audits.
- **Narrative Cascade (Law 3) Hardening**: implemented automated heuristics for "Revealing Module Pattern" enforcement and "Prefix-based Boolean Naming" within the audit suite.

### Fixed

- **Engine Refactoring (Law 3 Compliance)**: refactored 10+ core library files to adopt the `export const Module = { ... }` pattern, achieving 100% narrative compliance.
- **Audit Runner Stability**: fixed a `TypeError` in the `runIfDirect` utility and resolved linting regressions in the configuration manifest.

## [2.2.0] - 2026-04-13

### Added

- **Hardened Governance Audit**: implemented narrative slop detection in `audit-bundle.mjs` to flag structural meta-comments (`// Arrange/Act/Assert`) and non-descriptive numbered variables (`input1`, `actual2`).
- **Transformation Scansion Protocol**: formalized the `actualRaw` vs. `actual` pattern in `testing-principles.md` to separate computation from presentation check.

### Fixed

- **Narrative Debt Removal**: refactored the entire unit test suite (9 files) to eliminate structural meta-comments in favor of vertical scansion.
- **Expressive Test Naming**: refactored `auto-bump.test.mjs` and `fs-utils.test.mjs` to replace numbered input variables with intent-based identifiers.

## [2.1.0] - 2026-04-13

### Added

- **Governance Audit Command**: implemented a dedicated `audit` subcommand in the CLI that performs comprehensive project health checks, including drift detection, narrative health, and Law 3 compliance analysis.
- **Audit Runner**: created `src/engine/bin/audit-bundle.mjs` to consolidate all governance checks into a single reportable audit summary.

### Fixed

- **Law 3 Compliance (Lexical Scoping)**: refactored `FsUtils` to encapsulate internal versioning helpers inside `filterContentByVersion`, aligning with the project's Narrative Cascade standards.
- **FsUtils Test Regression**: refactored unit tests to cover internal logic via the public API after the Lexical Scoping refactor.

## [2.0.0] - 2026-04-13

### 🏆 Milestone: Governance Observability

This major release marks the transition from static instruction sets to active **Governance Observability**. With the introduction of the Audit Gate and Circuit Breaker, the SDG ecosystem now provides a feedback loop that proactively detects architectural drift and prevents infinite refactoring cycles, establishing a new industrial standard for AI-driven engineering.

### Added

- **Audit Instruction & QA Gate**: introduced `.ai/commands/sdg-audit.md` to trigger full governance audits, and integrated the "Audit Gate" directly into the TEST phase of the Working Protocol to act as a governance drift detector during `feat` and `fix` cycles.
- **Circuit Breaker Rule**: hardened the Working Protocol's Fix Loop by enforcing a 3-strike mechanism; agents must now explicitly STOP and deliver a Failure Report after 3 failures (test, lint, or audit) instead of looping endlessly.
- **Improved Project Structure**: Inverted the documentation hierarchy to prioritize instructions (`.ai/`) over backlog (`.ai-backlog/`) and simplified the root-level tree for enhanced readability.

## [1.24.0] - 2026-04-13

### Added

- **Writing Soul v2**: upgraded `writing-soul.md` with an explicit pedagogical tone as the default: technical terms are kept in English (when field-standard) and followed by a contextual explanation in parentheses describing what the term **does**, not just what the acronym expands to (e.g., `CI/CD (pipeline that automates build, test, and deploy on every commit)`). Added a 5-row context table under `## Mouth vs Soul` covering chat, Caveman, source code, code comments, and perennial artifacts. Integrated a curated `## Anti-Patterns Reference (Stop-Slop)` section with banned phrases, structural anti-patterns (false agency, narrator-from-a-distance, binary contrasts, passive voice, dramatic fragmentation), and an 11-point quick-checks checklist for pre-delivery self-review. Credits [stop-slop](https://github.com/hardikpandya/stop-slop) by Hardik Pandya.

### Fixed

## [1.23.0] - 2026-04-13

### Added

- **Impact Map Protocol**: introduced `.ai-backlog/impact-map.md`, a volatile blast-radius file created at Phase PLAN (via `git diff` + import scanning) and cleared at Phase END. The map restricts the agent's read-list to only the files affected by the current cycle, changed files, their dependents, and tests at risk; keeping context lean and focused. Includes regeneration logic at Session Start for backlog recovery scenarios. Inspired by the structural philosophy of [code-review-graph](https://github.com/tirth8205/code-review-graph).

## [1.22.0] - 2026-04-13

### Added

- **Standardized Release Commits**: updated workflow instructions to explicitly require the `<intent>: release v<version> - <description>` pattern for all automated bumps.

### Fixed

## [1.21.3] - 2026-04-13

### Added

### Fixed

- **Documentation Sync**: updated `README.md`, `docs/README.pt-BR.md`, and `docs/PROJECT-STRUCTURE.md` to reflect the new Creative Design Toolkit features, Item 4 menu logic, and centralized architecture.

## [1.21.2] - 2026-04-13

### Added

### Fixed

- **Shared Engine Logic**: Centralized `getActiveAgents` in `InstructionAssembler` to eliminate code duplication across injection bundles.
- **Toolkit Manifest Traceability**: Integrated `writeManifest` into the `creatives` flow to ensure CLI version and selections are recorded in `.sdg-manifest.json` after standalone injections.
- **Enriched Agent Routing**: Expanded the `AGENTS.md` Creative Toolkit table to include direct links to Templates and Tactic Guides, improving AI discoverability of specialized assets.
- **Local Asset Context**: Updated skill assets with explicit local path references for better multi-agent coordination.
- **Governance Resilience**: Removed `CLAUDE.md` from git tracking and enforced it via `.gitignore` to prevent IDE-specific meta-contamination in the repository.

## [1.21.1] - 2026-04-13

### Added

- **Creative Dev-Guides Hub**: added specialized guides for Instagram, TikTok, LinkedIn, and YouTube (including safe zones and prompt logic).
- **Hardened Ruleset Injection**: restored recursion for dev-guides subfolders in the injection engine.

### Fixed

- **Creative Toolkit Menu Navigation**: Moved the "Creative Design Toolkit" option from the main menu into the `Setup` submenu (Option 1) to align with standard project initialization workflows; removed the 🎨 emoji to maintain visual consistency.
- **Centralized Creative Assets**: Refactored the injection engine to centralize all toolkit assets under `.ai/instructions/creative/` (Skills, Templates, and Guides), eliminating fragmented directories in `prompts/` and `dev-guides/`.
- **Governance Path Synchronization**: Updated `AGENTS.md` and the internal assembler to reflect the new centralized paths; implemented automatic cleanup of legacy creative folders during new injections.

### Added

- **Creative Design Toolkit (Option 4)**: Implemented a specialized "Injection" flow for brand identity, logos, social media (IG, TikTok, LinkedIn, YouTube), and landing page blueprints; added `core/creative`, `prompts/creatives`, and specialized `dev-guides/creatives/` assets to the instruction ecosystem.

### Fixed

## [1.20.1] - 2026-04-13

### Added

- **Roadmap Revision (Vision 2.x)**: Updated `ROADMAP.md` to reflect `v1.20.0` resilience achievements and projected the next maturity stages: Governance Observability (`sdg audit`), Global Instruction Registry (`sdg use`), MCP Semantic Indexing, and Visual Governance.

### Fixed

## [1.20.0] - 2026-04-13

### Added

- **Partner Metadata Step**: Added Step 9 to the interactive wizard to capture developer name and role; implemented `## Partner` section in `context.md` with localized greetings (PT-BR/EN).
- **Hardened Input Sanitization**: Implemented `safeInput` with Unicode normalization, HTML/Script stripping, and Markdown escaping; enforced 2-50 character limits for developer names.
- **Wizard Architectural Refactor**: Replaced magic numbers with semantic `WIZARD_STEPS` identifiers and implemented an index-based `STEP_ORDER` for resilient navigation.
- **Intelligent Context Injection**: Upgraded the instruction assembler to safely inject the `## Partner` section into existing `context.md` files without overwriting user changes.
- **Backend-Only UI Optimization**: Modernized the wizard flow to automatically skip design-related presets when the project scope is set to Backend single-idiom.

### Fixed

## [1.19.2] - 2026-04-12

### Added

### Fixed

- **Harness Engineering (Memory) Label**: refined the terminology label from "Harness Engineering" to "Harness Engineering (Memory)" across all documentation for conceptual clarity.

## [1.19.1] - 2026-04-12

### Added

### Fixed

- **Harness Engineering Terminology**: updated `README.md`, `README.pt-BR.md`, and `PROJECT-STRUCTURE.md` to replace "Session memory & Expertise" with the official term "Harness Engineering" across all documentation.

## [1.19.0] - 2026-04-12

### Added

- **Universal Cycle Coverage**: extended `Phase: END` governance (`sdg-end.md`, `workflow.md`, `AGENTS.md`) to enforce CHANGELOG entries for all cycle types (`docs:` and `land:` now have explicit section mappings); bumped `scripts/bump.mjs` and template to accept `docs` and `land` as valid intents mapping to `patch`.
- **SSOT Consolidation**: refactored `sdg-end.md` from a full 7-step redefinition into a thin pointer to the canonical `Phase: END` in `workflow.md`/`AGENTS.md`, eliminating protocol duplication across governance files.

### Fixed

## [1.18.2] - 2026-04-12

### Added

### Fixed

- **Phase END: Dynamic Bump Protocol**: `workflow.md` and `AGENTS.md` updated to auto-detect the `bump` script and execute it before every release commit, eliminating pre-push narrative blockers across all cycle types.

## [1.18.1] - 2026-04-12

### Added

### Fixed

- **Dynamic Semantic Delivery**: hardened `Phase: END` instructions in `workflow.md` to autonomously verify the existence of a `bump` script in `package.json` and execute `npm run bump` before proposing commits, preventing `pre-push` narrative blockers.
- **Documentation Alignment**: updated `README.md`, `README.pt-BR.md`, and `PROJECT-STRUCTURE.md` to accurately reflect the `.ai/` tree structure, including the decoupled `.ai/instructions/templates/` and centralized `.ai/workflows/` directories.

## [1.18.0] - 2026-04-12

### Added

- **Micro-Governance Resilience**: Refactored FsUtils to use pure error bounds (`safeReadJson`); decoupled context templates into `src/assets/instructions/templates/backlog/` resolving script entanglement; optimized rule injection with substring fast-paths.

### Fixed

- **Wizard State Tracking**: Replaced fragile loops with an immutable `historyStack` in the CLI wizard to fix progression errors and state bleeding on back navigation.

## [1.17.1] - 2026-04-12

### Added

### Fixed

- **Single Source of Truth**: Centralized all Claude Code and multi-agent governance logic directly into `AGENTS.md` and `workflow.md`; migrated the "Terminal Sanity Check" to the universal Session Start protocol to enforce execution checks across all IDEs; replaced bloated `CLAUDE.md` generation with a minimal reference pointer.

## [1.17.0] - 2026-04-12

### Added

- **Agent Governance Refactor**: Hardened the SDG Agents CLI workflow instructions. Redefined the 6 core Staff DNA laws as the undisputed Single Source of Truth (SSOT), removing duplication from the Assembler.
- **Environment-Agnostic Roles**: Refactored `.ai/instructions/core/agent-roles.md` to define Single-Agent as the universal standard execution trace across IDEs, treating sub-agent orchestration (`claude`) strictly as an enhanced extension.
- **Token Discipline Consolidation**: Streamlined `CAVEMAN.md` generation to eliminate redundant path allocations within the workspace.

### Fixed

## [1.16.0] - 2026-04-12

### Added

- **Zero-Leak END Resilience**: hardened the delivery cycle with mandatory workspace audits and catch-all staging (`git add .`) to prevent uncommitted side-effects.
- **Self-Healing Technical Quality**: integrated automatic lint-repair (`lint --fix`) into the END phase to resolve formatting blockers without interrupting the delivery.
- **Automated Context Bootstrapping**: added fallback logic to the END cycle to automatically recreate `.ai-backlog/context.md` if it is missing or lost.
- **Contextual Narrative Guard**: refactored the engine to allow semantic release commits by validating against specifically promoted version headers.

### Fixed

## [1.15.0] - 2026-04-12

### Added

- **Hardened Action Workflow**: refactored the Working Protocol to a strict 5-phase execution flow (SPEC, PLAN, CODE, TEST, END) with mandatory manual approval gates for delivery.
- **Token Discipline 2.0**: retired upfront "Step 0" context loading in favor of just-in-time loading during SPEC and CODE phases based on specific demand.
- **Narrative Gate Restoration**: reintegrated the full function-level quality checklist into the CODE phase.
- **Official English Standardization**: synchronized all instruction assets with official English terminology and "MODE: PLANNING/FAST" mindset labels.

### Fixed

## [1.14.2] - 2026-04-11

### Fixed

- **Hardening Agent Governance**: decoupled versioning from committing in `bump.mjs` and `auto-bump.mjs`. All manual and automated bumps now require an explicit, approved commit after files are updated.
- **Protocol instructions update**: hardened `sdg-end.md` to reflect the decoupling of the release cycle.

## [1.14.1] - 2026-04-11

### Added

### Fixed

- **CHANGELOG Date Timezone Drift**: switched from UTC-based `toISOString()` to local `en-CA` formatting in all bump scripts and templates; ensures dates in promoted headers match the developer's machine clock instead of jumping +1 day ahead in late-night releases.

## [1.14.0] - 2026-04-11

### Added

- **UI/UX Governance Evolution**: formalized the "Elevation Stack" (S0-S3) to replace the basic theme inversion law; introduced dedicated logic for dark mode elevation where surfaces become lighter as they "ascend" towards the user.
- **Component Nesting (Anilhamento)**: codified the "Concentric Radius Rule" (Outer - Padding = Inner) and border hierarchy standards for complex structural interfaces.
- **OKLCH Adaptive Chroma**: refined the perceptual color progression scale with "Vibe Control" (Vibrant vs Muted) modifiers to prevent visual weight issues in dark themes.
- **Visual Density Standards**: quantified spacing levels L1 through L4 with specific pixel/Tailwind targets to ensure information density consistency.

### Fixed

## [1.13.0] - 2026-04-11

### Added

- **CLI Update Suggestion**: implemented a non-blocking check for new versions of `sdg-agents` on the npm registry; displays a professional "Update Available" notification when a newer version is detected during interactive sessions.

### Fixed

## [1.11.3] - 2026-04-11

### Added

### Fixed

- **Missing Skill Recovery**: Fixed a bug where `.ai/skill/CAVEMAN.md` was not generated during project initialization.

## [1.11.2] - 2026-04-11

### Added

- **Zero Context Leak Protocol**: Hardened `end:` cycle and bump scripts to enforce 100% workspace synchronization; switched to `git add .` in release commits to catch `package-lock.json` and mirrored assets automatically.

### Fixed

## [1.11.1] - 2026-04-11

### Added

### Fixed

- **Release Sync Recovery**: synchronized missing source assets in `src/assets/` and updated backlog context after metadata-only bump.

## [1.11.0] - 2026-04-11

### Added

- **Token Discipline 2.0**: Integrated **CAVEMAN Full** linguistic compression for chat interactions; hardened **GSD (Get Shit Done)** protocol with mandatory session purges in `sdg-end.md` to prevent "context rot".
- **Technical Density Poda**: Aggressively pruned instruction set to minimize token usage during cold-starts; reduced `engineering-standards.md`, `backend.md`, and `frontend.md` by approximately 70% in line count while maintaining core engineering constraints.
- **Mouth vs Soul Duality**: Formalized interaction style in `writing-soul.md`: high-density technical fragments for chat (The Mouth) and inviting engineering prose for project documentation (The Soul).

### Fixed

### Changed

- **AGENTS.md Context Core**: Consolidated Token Discipline into the working protocol template (v2.0).

## [1.10.4] - 2026-04-11

### Added

- **Gatekeeper Delivery Workflow**: Hardened the `pre-push` hook to block pushes when unversioned narratives exist in `CHANGELOG.md`; eliminated the automatic `post-commit` versioning loop to prevent history noise and race conditions.
- **Atomic Release Cycle**: Upgraded `scripts/bump.mjs` to perform an all-in-one release delivery (changelog promotion + version bump + release commit); formalized the use of `npm run bump` as the standard cycle termination tool.
- **Narrative Guard Refinement**: Updated `check-narrative.mjs` to support dual-mode validation (staged `commit-msg` and full-repo `pre-push` checks).

### Fixed

## [1.10.2] - 2026-04-11

### Added

### Fixed

## [1.10.1] - 2026-04-11

### Fixed

- **Indentation-Awareness & Idempotency**: hardened `package.json` and `.ai/.sdg-manifest.json` updates to detect and preserve project-specific indentation; implemented `writeJsonAtomic` to prevent redundant file rewrites when content is already in sync.
- **Husky Resilience**: fixed a bug in `.husky/pre-push` synchronization that caused redundant command appends; added explicit idempotency guards to agent configuration files (`CLAUDE.md`, etc.).

## [1.10.0] - 2026-04-11

### Added

- **Narrative Guard**: implemented a Husky `commit-msg` hook to prevent version-bumping commits when the `CHANGELOG.md` is empty.

### Fixed

## [1.9.0] - 2026-04-11

### Added

- **Maintainer Mode Sync**: integrated automatic drift detection and synchronization for the CLI project itself; when running in its own repository, the CLI now automatically ensures that core instructions in `src/assets/instructions` are reflected in the live `.ai/` directory and `AGENTS.md`.

### Fixed

## [1.8.0] - 2026-04-11

### Added

### Fixed

## [1.7.4] - 2026-04-11

### Added

- Narrative Discipline, hardened `sdg-end.md` to mandate populating the `[Unreleased]` section before every commit when automation is active.

### Fixed

- Changelog Narrative Restoration, retroactively added descriptions for versions 1.7.1 through 1.7.3.

## [1.7.3] - 2026-04-11

### Added

- Governance Hardening (Zero Mutation Push), removed the `npm run bump` command from pre-push hooks to prevent workspace drift during the delivery cycle; enforced "Validate at Commit, Zero Mutation at Push" strategy.

## [1.7.2] - 2026-04-11

### Fixed

- Husky Shell Syntax, resolved shell compatibility issues in `.husky/pre-push` hooks caused by incorrect NVM shims and deprecated Husky boilerplate.

## [1.7.1] - 2026-04-11

### Fixed

- Automated Changelog Promotion, corrected the `auto-bump.mjs` script to properly read and migrate `[Unreleased]` content to the active version header.

## [1.7.0] - 2026-04-11

### Added

- Smart Auto-Bump, integrated `CHANGELOG.md` promotion into the automated versioning pipeline; the `post-commit` hook now automatically moves entries from `## [Unreleased]` to the new version header.

### Fixed

## [1.6.0] - 2026-04-11

### Added

- Pedagogical Writing Soul, refined `writing-soul.md` instruction set with inviting, prose-centric guidance; eliminated em dashes and negation-affirmation patterns in favor of direct engineering wisdom.
- Internal Governance Sync, automated the synchronization of project assets to the local `.ai/` directory via CLI `init` protocol.

## [1.4.0] - 2026-04-11

### Fixed

- Governance terminology synchronization in Portuguese and English documentation.

## [1.3.0] - 2026-04-11

### Added

- Automated Bump & Changelog Governance, integrated a standard semantic versioning strategy into the SDG ecosystem; added `scripts/bump.mjs` template and unconditional Husky `pre-push` integration for JS/TS projects.
- Interactive Bump Opt-out, added Step 8 to the `sdg init` wizard to allow users to toggle automated versioning.
- CLI `--no-bump` flag, support for bypassing automation in CI/CD or specialized environments.

## [1.2.3] - 2026-04-11

### Fixed

- Internal Terminal Resilience, hardened Husky hooks with a Path Discovery block to ensure `node`/`npm` availability in non-interactive agent shells; codified abstract "Toolchain Discoverability" principle in global engineering standards; added generic "Terminal Sanity Check" to agent session start protocol.
- Version-Aware CHANGELOG, hardened `Phase: END` instructions to include finding the next package version (patch/minor) instead of defaulting to generic `[Unreleased]` headers.
- npm publish `bin` validation, removed invalid relative `./` prefix from `package.json` bin path that was causing npm to remove the CLI executable.

## [1.2.0] - 2026-04-10

### Added

- AI Backlog Knowledge Triad, separated project state from technical expertise by introducing dedicated `.ai-backlog/learned.md` (success patterns and research) and `.ai-backlog/troubleshoot.md` (RCA and failure logs); implemented Selective Lazy Loading to inject knowledge into the agent's context only when relevant (`feat:` for learned, `fix:` for troubleshoot)
- `end:` intent prefix, universal cycle terminator that forces sequential execution of the END Phase checklist (SUMMARIZE → CHANGELOG → BACKLOG → CURATE → LINT → COMMIT → PUSH); adapts CHANGELOG category by active cycle type; accepts no argument
- `land:` intent prefix, inception cycle that turns a raw vision into a grounded backlog of sequenced `feat:` tasks before any code is written
- Multi-agent execution protocol, Planning (SPEC/PLAN/Review) and Fast (CODE/TEST) roles for Claude Code; auto-enabled when `ide: claude` or `ide: all`; graceful single-agent fallback for all other environments
- Scope rule for multi-agent handoff in `agent-roles.md`, `[S]` tasks run single-agent; `[M]`/`[L]` tasks always spawn Fast after PLAN approval

### Changed

- Governance consolidation, eliminated structural redundancies to reduce cold-context overhead per session: removed duplicate Session Start block, Governance Oath, and bootstrap template from `AGENTS.md`; converted verbose XML `<context_routing>` to markdown tables; removed redundant Phase: END sections from command files; trimmed multi-agent TIP blocks from all command files (now a single reference to `agent-roles.md`)
- Context Load in Phase: CODE is now domain-scoped, loads `backend.md`/`frontend.md` only when the task domain requires it, rather than always loading all competency files
- Bootstrap process now reads `CHANGELOG.md` in addition to `package.json`, `README.md`, and entry points

### Fixed

- `post-commit` hook path corrected from monorepo layout (`packages/cli/src/engine/bin/auto-bump.mjs`) to standalone repo path (`src/engine/bin/auto-bump.mjs`), version bump was silently failing after every commit
- `auto-bump.mjs` `ROOT_DIR` traversal fixed (5 levels → 3) and `PACKAGE_PATHS` pruned to single root `package.json`; removed dead workspace-detection logic in `resolveRootPackagePath`

## [1.0.0] - 2026-04-08

### Added

- Interactive CLI (`sdg init`) to scaffold AI governance context into any project
- Governance instruction assembler, generates `.ai/skill/AGENTS.md` at runtime
- Asset bundle system, packages governance templates into a distributable bundle
- Support for backend, frontend, and fullstack competency profiles
- TypeScript and JavaScript idiom layers
- Multi-language support (EN/PT-BR) for governance assets
- Working Protocol: SPEC → PLAN → CODE → TEST → END lifecycle
- Feature, Fix, and Docs cycle commands (`sdg-feat.md`, `sdg-fix.md`, `sdg-docs.md`)
- Session backlog system (`.ai-backlog/context.md` + `tasks.md`) for cross-session continuity
- CLAUDE.md governance integration for Claude Code
