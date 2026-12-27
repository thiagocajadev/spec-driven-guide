# Quick reference: commands and triggers

Every CLI command and agent trigger, for whoever needs the exact syntax. New to the project? Start at the [README](../../README.md).

---

## Quick Setup

The CLI needs a current **Node.js LTS**. The minimum is `engines.node` in `package.json`, the line it is built and tested on.

The install asks nothing. [`land:`](#stack-declaration-land) proposes the flavor from what it finds in the project, and the agent asks what to call you. The name is saved only on your machine, and your agent reads it to greet you, so the company behind your agent receives it.

```bash
# Install in a project that has no guide; anywhere else it writes nothing and says why
npx spec-driven-guide

# The same, only where there are no files and no commits yet
npx spec-driven-guide --new-only

# Name every file it would create, change or remove, and write nothing
npx spec-driven-guide init --dry-run

# Pick the flavor yourself
npx spec-driven-guide init --flavor vertical-slice

# Skip scripts/bump.mjs and the bump script in package.json
npx spec-driven-guide init --no-bump

# Keep the update reports, never let the kit apply a release on its own
npx spec-driven-guide init --no-auto-update
```

In a folder inside a repository, `npx spec-driven-guide` installs at the root of that repository, and `init` installs in the folder itself. On a first install, both stop before they replace an `AGENTS.sdg.md` the guide did not write.

`init` installs again over a kit that is there, with the choices the last install recorded. `init --quick` does the same: it is the name from when the install had a menu.

Install at the root of each repository, not over a folder of several projects: many agents also read an `AGENTS.md` from parent folders, which mixes the routers. `audit` warns when it finds one.

After install, open the agent chat and say what you want to build. In a project with no stack declared, that opens [`land:`](#stack-declaration-land).

---

## Architecture Flavors (`--flavor`)

Pick the flavor that matches your project's data flow. The pipeline is the backend path a request takes, as each flavor file states it in [`src/assets/instructions/flavors/`](../../src/assets/instructions/flavors/):

| Flavor           | Pattern                                 | Pipeline                                                                                               | Use when                                     |
| :--------------- | :-------------------------------------- | :----------------------------------------------------------------------------------------------------- | :------------------------------------------- |
| `vertical-slice` | Feature-driven vertical cuts            | `Endpoint/Handler → UseCase → Validator → Domain → Repository → Presenter → Response DTO`              | Monorepo or domain-heavy API                 |
| `mvc`            | Classic layered (Model-View-Controller) | `Request → Controller → Service → Repository → Response`                                               | Standard REST service                        |
| `lite`           | Minimal governance scaffold             | Logic at the point of interaction, in a flat module                                                    | Small scripts, CLIs, utilities               |
| `hexagonal`      | Ports & Adapters (Onion, Clean)         | `Request → Driving Adapter → Input Port (Use Case) → Domain → Output Port → Driven Adapter → Response` | Domain, Application, Infrastructure projects |
| `legacy`         | Refactor-safe bridge patterns           | `Request → UI (Event) → Service → Repository → UI (Response)`                                          | Migrating existing codebases                 |

To switch later, run `node .ai/kit/tooling/scripts/set-flavor.mjs <flavor>`. It needs no reinstall.

---

## Stack Declaration (`land:`)

There is no `--idiom` flag. You declare the stack once, when the project starts:

```
land: a Node.js + TypeScript API serving a React dashboard
```

[How `land:` runs](#governance-cycles) shows its phases. What each one writes:

- **Security**: the product's threats (`security.md`, Phase 0) and the ASVS level, as `## Security baseline` in `context.md`. It is dated, with the URL of each allow-list source read, or "not fetched" when you decline.
- **Stack**: every language, runtime and framework you list, or the agent's choice where you name none, with its version and role (Backend, Frontend, Data, Scripts), in `stack.md`. Phase CODE reads it on every session, and you edit it directly when versions change.
- **Declarations** in `context.md`: who cuts releases (`release`, `manual` when neither you nor the project says) and, when the first conversation did not set it, the `language`. `init` already recorded the line endings (`eol`).
- **Flavor**: proposed from what the tree or the vision shows, `lite` with no evidence. `set-flavor.mjs` runs when you pick another than the installed one.
- **Epics**: in order, in `tasks.md`, the security baseline among the foundation tasks.

A tool you ask only for yourself skips that order. The first task is the whole tool, with its screen and nothing to install unless you name a stack, and what you did not ask for waits in the queue. A tool with a login, a server, money or data of other people gets the full plan.

What you leave open, the agent chooses. The proposal shows each choice, and you approve it or change it there.

### WebFetch allow-list

Enrichment is optional. The agent may only fetch it from the official sources listed in `.ai/kit/commands/sdg-land.md`: one per language, plus the security references `audit:` checks. It also offers, and you may refuse, an advisory lookup for each versioned entry at `osv.dev` and `nvd.nist.gov`.

---

## Maintenance Commands

No command asks a question. The ones that replace or remove files print a plan, and `--yes` applies it. A command that refuses exits 1.

```bash
npx spec-driven-guide@<pin> restore   # Put back every file of the guide, at the release the manifest pins, when audit flags a change
npx spec-driven-guide audit      # Run the governance audit in the current folder; exits non-zero on any gap, never on a warning (⚠️)
npx spec-driven-guide audit --skip-hygiene  # Same, without lint and tests (when the caller already ran them)
npx spec-driven-guide audit --strict  # Same, and any check that skipped fails; made for this package's own repository
npx spec-driven-guide audit --require kit,router  # Fails when a named check skipped; a project's CI uses it with --skip-hygiene
npx spec-driven-guide update     # Print the update plan and write nothing: the installed and the new version,
                                 # the CHANGELOG sections between them, the kit files applying removes, and
                                 # the migration guide of each major it crosses
npx spec-driven-guide review     # The same plan, under an older name
npx spec-driven-guide update --yes  # Apply that plan with the manifest's selections, then run the audit;
                                 # exits 1 only on a check the update broke, and lists older gaps apart
npx spec-driven-guide update --each <folder>  # One plan for every project right under a folder; --yes applies it,
                                 # skips, with the reason, one it cannot update safely, and commits none
npx spec-driven-guide@<version> update --auto  # Apply a patch or minor on its own: refuses unless the policy allows it,
                                 # audits before and after, and puts the old kit back if the audit gets worse
npx spec-driven-guide hooks      # Print the plan to wire git-guard, the commit hooks and any guardrail that is off, and write nothing
npx spec-driven-guide hooks --yes  # Write it; what the project already has stays
npx spec-driven-guide permissions  # List the permission rules of Claude Code in force and the ones your commands miss, and write nothing
npx spec-driven-guide narrative  # Check the code style of this package's own .mjs files
npx spec-driven-guide clear      # List what the guide wrote and remove nothing
npx spec-driven-guide clear --yes  # Remove it, and keep .ai/backlog/, which your team wrote
npx spec-driven-guide clear --yes --with-backlog  # Remove the backlog too; session.md and impact-map.md are not in git
```

**What the audit checks**:

- **The guide**: the kit and the router against their release, whether your own `AGENTS.md` or `CLAUDE.md` keeps an agent from reading it, and any router in a folder above.
- **Your code**: the style and the tests of the `.mjs` files under `src/`, the line endings, and your own lint and tests.
- **Your records**: a `README.md`, a changelog entry for staged changes on `manual`, the size and shape of the backlog, and each `file:line` it cites.

A ❌ is a gap and prints its cause, and a ⏭️ was skipped. A project with no `README.md` or no changelog yet has that check skipped.

**What `permissions` shows**, for Claude Code alone:

- **The rules in force**: from `.claude/settings.json`, `.claude/settings.local.json` and your user settings, with the file each came from. A rule that looks like it holds a credential is hidden.
- **The ones that are missing**: an exact rule for each `test`, `lint`, `build` and `gate` of `context.md` that has none. A command joined with `&&` gets one for each part. You add them, since a rule widens what an agent may do.
- **The ones auto mode ignores**: a broad rule, such as `Bash(*)`.

The rules a company enforces are not read. When a settings file does not parse, it says which, suggests nothing and exits 1.

**What `clear` leaves**: every file in `.ai/` the guide did not write, which it names, the git commit hooks, which skip without the kit, `.gitignore`, `.gitattributes`, `.editorconfig` and the bump.

It takes the hooks that call the kit out of `.claude/settings.json` and `.claude/settings.local.json` first, and leaves yours. When it cannot edit one of those files, it says which and removes nothing. A project cleared by an older release, where Claude Code now refuses every command, is fixed by running `clear --yes` again.

---

## Instruction Triggers (AI Agent)

Say what you want in your own words, and the agent picks the cycle. A trigger names it.

**What you ask for:**

| Trigger                               | What it does                                                                                                                                                                                     |
| :------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Your own words, no prefix             | The agent picks the cycle and the lane, and says under the banner how it read the request. Correct it in plain words. When two readings would build different things, it asks one question first |
| An open question or a loose idea      | A recommendation and an offer to start. No cycle opens and no file changes                                                                                                                       |
| `land: <your vision here>`            | Defines the vision, the stack and the scope before the first line of code                                                                                                                        |
| `feat: <describe the feature>`        | Builds a new feature, from SPEC to END                                                                                                                                                           |
| `fix: <describe the problem>`         | Finds the root cause, fixes it and confirms nothing else broke                                                                                                                                   |
| `docs: <what to document>`            | Writes ADRs, changelogs and technical specs with the right template                                                                                                                              |
| `audit: <scope to audit>`             | Checks the project against the governance rules and returns a correction plan                                                                                                                    |
| `end: <optional instruction>`         | Closes the cycle: summary, changelog in `manual` mode, commit proposal. Also recovers a cycle when the agent loses track                                                                         |
| `end: release`                        | On `manual`: the bump from the commits since the last tag, one release commit for your approval, its tag, and the push and publish commands for you to run                                       |
| A request to update spec-driven-guide | The agent runs `npx spec-driven-guide@latest update`, shows the plan and stops. `--yes` applies it on your go-ahead, and a major version only on a message that names it                         |

**How the agent works:**

| Trigger                               | What it does                                                                                                                              |
| :------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------- |
| `spec <request>`                      | Takes the Spec Lane, however small the change                                                                                             |
| `brief <request>`                     | Takes the Fast Lane. When the change does not fit it, the agent says why and opens the SPEC                                               |
| `always the spec lane`                | Takes the Spec Lane for every request, until you ask for the Fast Lane back. Replying `spec` to one BRIEF does it once                    |
| `ai-driven on`                        | Keeps the AI-Driven mode on across cycles, each with its own package to approve. `ai-driven` right after a prefix runs one cycle that way |
| `guided` or `spec-driven`             | Turns the AI-Driven mode off. A run in progress stops at its next gate and continues guided                                               |
| `turn Cadija off` or `turn Cadija on` | The agent stops or starts opening each conversation with a hello by your name                                                             |
| `this project is in Japanese`         | Sets the language, any language, of docs, changelog entries, screen text and commit descriptions for the whole team                       |

<details>
<summary><strong>More on the greeting, the language and the title</strong></summary>

- **Greeting**: off is for you alone, in `session.md`. Ask for the whole team, and it leaves `context.md`. It is on in a new project, and off in one installed before the greeting existed. An agent can skip it, so in Claude Code a hook, on since the install, hands it the line in each new conversation.
- **Language**: the agent writes it in `context.md`. Code, commit types and changelog section names stay in English. A new project gets it in the first conversation, and one installed before stays in English until you ask.
- **Title**: at the first BRIEF or SPEC the agent titles a conversation that has none, [where the harness lets it](HARNESSES.md#who-can-name-a-conversation). A title you wrote stays.
- **Task list**: in an app that shows one, the list ends at your approval. In Claude Code a hook, on since the install, reminds the agent of it, and of the title. [The recipe](../../src/assets/tooling/recipes/plan-reminder.md)

</details>

<details>
<summary><strong>Auto-update, on by default</strong></summary>

At every session start the agent runs `node .ai/kit/tooling/scripts/check-update.mjs`, which asks the npm registry at most once a day and sends nothing from the project.

- A patch or minor release past its cooldown prints an `Apply:` line. The agent runs it between cycles, with the installed files committed, and proposes a `chore:` commit for your approval.
- `update --auto` audits before and after, and puts the old kit back if a check fails that did not fail before.
- Every other newer release is reported with the reason it waits.
- To keep the reports and stop the apply, install with `--no-auto-update`. In an installed project, set `"autoUpdate": false` under `selections` in `.ai/.sdg-manifest.json`.
- `SDG_AUTO_UPDATE=off` turns the check off, and `CI` skips it.

</details>

<details>
<summary><strong>When a conversation grows too long</strong></summary>

The work stays in the same conversation. The agent saves where it stopped in `session.md`, the app compacts the conversation, and the agent reads that back and goes on. A new conversation is for another subject, or for when you want one. No evaluation has played a conversation that long.

In Claude Code, it offers a hook that reminds it to save in time, `context-guard`. Say no, and it does not ask you again. `SDG_CONTEXT_LIMIT` changes the limit, in tokens. [The recipe](../../src/assets/tooling/recipes/context-guard.md#activate-context-guard-hook)

</details>

---

## Guardrails

What each one prevents, and what enforces it: [Guardrails](../concepts/SPEC-DRIVEN-GUIDE.md#guardrails) in the concept guide.

<details>
<summary><strong>What the hooks refuse, and how to turn them off</strong></summary>

The install turns on the first one, plus `shell-watch`, `browser-watch`, the greeting, `guide-first` and the plan reminder, which refuse nothing. `npx spec-driven-guide hooks --yes` adds the other two:

- **`approval-guard`**, in Claude Code alone, refuses an edit to a project file until a message of yours, or an ok by button, follows the plan. The backlog stays free. It knows that a message came, not what it says, and it does not see a file written by a shell command. `shell-watch` warns the agent of that one, after the command, and undoes nothing. As each turn starts in an open cycle, `approval-guard` also tells the agent the phase on record and that nothing changes before your ok.
- **`git-guard`**, in Claude Code alone, refuses the agent's push, merge, publish and release, commands with no undo, a recursive delete outside the project, and a download piped into a shell. To run a refused command, use your own terminal.
- **The commit hooks**, in git, refuse a credential, a package the registry does not know, a subject with no type, and a cited `file:line` that does not exist.

`npx spec-driven-guide clear --yes` takes the hooks of Claude Code out with the guide. If a git hook of yours would fail without the kit, it names the line and removes nothing until you fix it. An update turns `approval-guard`, `shell-watch`, `browser-watch`, the greeting, `guide-first` and the plan reminder back on.

To turn off what `hooks --yes` added, delete the `git-guard` entry from `.claude/settings.json`, the hook files and the `prepare` script.

If the command created `.githooks/`, also run `git config --unset core.hooksPath`. With husky or a hooks folder of your own, leave that setting.

[Every refusal](../../src/assets/tooling/recipes/git-guard.md#hooksgit-guardmjs), and [how the wiring works](../../src/assets/tooling/recipes/commit-hooks.md#activate-the-commit-hooks)

</details>

<details>
<summary><strong>Where each guardrail applies</strong></summary>

| Guardrail                | Where it applies                                                                                                                           |
| :----------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| Prefix named             | `AGENTS.md` router and the banner                                                                                                          |
| Mid-cycle classification | `workflow.md`, Mid-cycle Messages                                                                                                          |
| Assumptions stated       | Phase SPEC, Assumptions                                                                                                                    |
| SPEC and PLAN gates      | Phase SPEC and Phase PLAN, Approval Gate; `approval-guard` and `shell-watch` in Claude Code                                                |
| Outside the repository   | The router of `AGENTS.md`; `workflow.md`, Outside the Repository; the turn reminder of `approval-guard` and `browser-watch` in Claude Code |
| Form check               | Phase TEST, on changed files                                                                                                               |
| Scope lock               | Phase CODE, Plan Adherence; `check-scope`                                                                                                  |
| Blocker surface          | Phase CODE, Blocker Surface                                                                                                                |
| Resolve first            | Every lane, by the `AGENTS.md` router; `workflow.md`, Resolve First                                                                        |
| Circuit Breaker          | Phase TEST, Circuit Breaker                                                                                                                |
| Commit gate              | Phase END, Commit; `git-guard` where installed                                                                                             |
| Evidence                 | SPEC research, TEST and END; `check-citations` on the commit message and in the audit                                                      |

</details>

---

## Standard Lifecycle

A `feat:`, `fix:` or `docs:` request takes one of two lanes. The AI-Driven mode moves the approvals to the start. The [concept guide](../concepts/SPEC-DRIVEN-GUIDE.md) explains each phase.

| Path               | What takes it                                                         | Steps                                                               | Where it stops for you                                                                     |
| :----------------- | :-------------------------------------------------------------------- | :------------------------------------------------------------------ | :----------------------------------------------------------------------------------------- |
| **Spec Lane**      | A new feature, anything critical, and what does not fit the Fast Lane | SPEC, PLAN, CODE, TEST, END                                         | At SPEC and PLAN, in one stop when only details are open, after TEST and before the commit |
| **Fast Lane**      | A routine change, up to 8 files and about 200 lines                   | BRIEF, the one stop, then MAKE and END                              | At the BRIEF                                                                               |
| **AI-Driven mode** | Any prefix followed by `ai-driven`                                    | One package of SPEC and PLAN, then CODE, TEST and END for each epic | At the package, and at the final report                                                    |

The rules in full: [`workflow.md`](../../src/assets/instructions/templates/workflow.md), [`fast-lane.md`](../../src/assets/instructions/templates/fast-lane.md) and [`ai-driven.md`](../../src/assets/instructions/templates/ai-driven.md). How the reviewer that reads larger changes was tested: [Reviewer evaluation](REVIEWER-EVAL.md).

---

## Governance Cycles

`land:` does not touch code: it writes the task list the coding cycles read afterwards. `audit:` opens with a SPEC that lists where the project drifted from its rules and a correction plan.

Both close like any other cycle, in plain words or with `end:`.

<details>
<summary><strong>How <code>land:</code> runs</strong></summary>

Once per project, before the first `feat:`. Its phases are its own, and none of them is CODE:

```
  VISION     what is being built, for whom, and the core problem
   │
  SURVEY     the existing code, on legacy projects only
   │
  SECURITY   threat model, ASVS level, ## Security baseline in context.md
   │
  STACK      languages and versions, written to stack.md
   │
  ARCHITECTURE  the flavor, proposed from evidence
   │
  SCOPE      the MVP boundary, with what is out named explicitly
   │
  BACKLOG    epics split into sequenced feat: tasks
   │
  STOP       vision, scope, stack, security baseline, flavor and epics  ⏸  you approve
```

</details>

<details>
<summary><strong>How <code>audit:</code> runs</strong></summary>

Nothing changes before you approve the plan:

```
  SCOPE      full codebase, one layer, or doc alignment
   │
  FINDINGS   drift against .ai/kit/, checklist violations, canon coverage
   │
  PLAN       every gap as an actionable correction task             ⏸  you approve
```

What you get back: each finding as a task you can run as its own `fix:` or `feat:` cycle, so every change is traceable to the cycle that made it.

</details>
