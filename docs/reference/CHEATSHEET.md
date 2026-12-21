# Quick reference: commands and triggers

Every CLI command and agent trigger on one page, for the reader who already knows what the tool does and needs the exact syntax. If you are meeting the project for the first time, start at the [README](../../README.md).

---

## Quick Setup

The CLI needs a current **Node.js LTS**. The minimum is `engines.node` in `package.json`, the line it is built and tested on.

The command opens this menu:

<p align="left">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/sdg-menu.svg" alt="The spec-driven-guide menu in a terminal: install the guide, settings, exit" width="600" height="330">
</p>

The wizard asks for an architectural flavor, whether the kit may update itself and what the agent should call you. The name stays on your machine, and pressing Enter uses the one from Git. `land:` proposes a flavor from what the project's tree shows, and `set-flavor.mjs` switches it later without a reinstall.

The fastest paths from zero to a governed project:

```bash
# Interactive wizard: walks you through the flavor, the updates and your name
npx spec-driven-guide

# Zero-prompt install (lite flavor + stack.md placeholder)
npx spec-driven-guide init --quick

# Non-interactive, naming the flavor
npx spec-driven-guide init --flavor vertical-slice

# Preview what would be written without touching the filesystem
npx spec-driven-guide init --flavor mvc --dry-run

# Skip scripts/bump.mjs and the bump script in package.json
npx spec-driven-guide init --quick --no-bump

# Keep the update reports, never let the kit apply a release on its own
npx spec-driven-guide init --quick --no-auto-update

# When audit flags a changed .ai/kit/ (the kit is committed; a clone needs nothing)
npx spec-driven-guide@<pinned version> restore
```

Install once per project, at the root of each repository. Many agents also read an `AGENTS.md` from parent folders, so one install over a folder of several projects mixes its router with each project's own. `audit` warns when it finds one.

After install, open the agent chat and say what you want to build. In a project with no stack declared, that opens `land:`, whose shortcut is `land: <one-line vision>`. The agent elicits the stack, writes `.ai/backlog/stack.md`, and seeds the backlog.

---

## Architecture Flavors (`--flavor`)

Select the flavor that matches your project's data flow and structure. The pipeline column is the backend path a request takes through the code, as each flavor file states it in [`src/assets/instructions/flavors/`](../../src/assets/instructions/flavors/):

| Flavor           | Pattern                                 | Pipeline                                                                                               | Use when                                     |
| :--------------- | :-------------------------------------- | :----------------------------------------------------------------------------------------------------- | :------------------------------------------- |
| `vertical-slice` | Feature-driven vertical cuts            | `Endpoint/Handler → UseCase → Validator → Domain → Repository → Presenter → Response DTO`              | Monorepo or domain-heavy API                 |
| `mvc`            | Classic layered (Model-View-Controller) | `Request → Controller → Service → Repository → Response`                                               | Standard REST service                        |
| `lite`           | Minimal governance scaffold             | Logic at the point of interaction, in a flat module                                                    | Small scripts, CLIs, utilities               |
| `hexagonal`      | Ports & Adapters (Onion, Clean)         | `Request → Driving Adapter → Input Port (Use Case) → Domain → Output Port → Driven Adapter → Response` | Domain, Application, Infrastructure projects |
| `legacy`         | Refactor-safe bridge patterns           | `Request → UI (Event) → Service → Repository → UI (Response)`                                          | Migrating existing codebases                 |

```bash
npx spec-driven-guide init --flavor vertical-slice
npx spec-driven-guide init --flavor mvc
npx spec-driven-guide init --flavor lite
npx spec-driven-guide init --flavor hexagonal
npx spec-driven-guide init --flavor legacy
```

---

## Stack Declaration (`land:`)

There is no `--idiom` flag: stack is declared at project inception through the `land:` cycle:

```
land: a Node.js + TypeScript API serving a React dashboard
```

The cycle, step by step:

1. Captures your vision, and surveys the code when the project already exists.
2. Models the product's threats (`security.md`, Phase 0), proposes the ASVS level, and writes `## Security baseline` in `context.md`, dated, with the URL of each allow-list source it read or "not fetched" when you decline.
3. Asks you to list every language, runtime and framework with its version (free-form).
4. Classifies each entry by role (Backend / Frontend / Data / Scripts).
5. Offers **optional** enrichment from the allow-list below, and an advisory lookup per versioned entry at `osv.dev` and `nvd.nist.gov`.
6. Writes `.ai/backlog/stack.md`, which Phase CODE reads on every session. Edit it directly when versions change; no regen needed.
7. Records in `context.md` who cuts releases (`release`, `manual` when the answer is unclear), the line endings the repository declares (`eol`) and, when the first conversation did not, the language the project keeps (`language`).
8. Proposes the flavor from what the tree shows (`lite` when nothing points elsewhere) and, when you pick another than the installed one, runs `set-flavor.mjs`.
9. Draws the scope, in and out.
10. Writes the ordered epics to `tasks.md`, the security baseline among the foundation tasks, then stops for your approval before any `feat:`.

### WebFetch allow-list

The agent may only fetch enrichment from the official sources listed in `.ai/kit/commands/sdg-land.md`, one per language plus the security references `audit:` checks. The list lives there alone, so it cannot drift from what the agent reads.

---

## Maintenance Commands

`npx spec-driven-guide` opens a menu. Its **Settings** entry offers the governance audit, an update that re-applies the saved choices, and a clear of the generated files. The same actions from the command line:

```bash
npx spec-driven-guide review     # List the instruction files this release changes, against the installed manifest
npx spec-driven-guide@<pin> restore   # Repair .ai/kit/ to the release the manifest pins
npx spec-driven-guide audit      # Run the governance audit; exits non-zero on any gap, never on a warning (⚠️)
npx spec-driven-guide audit --skip-hygiene  # Same, without lint and tests (when the caller already ran them)
npx spec-driven-guide audit --strict  # Same, and any check that skipped fails; made for this package's own repository
npx spec-driven-guide audit --require kit,router  # Fails when a named check skipped; a project's CI uses it with --skip-hygiene
npx spec-driven-guide update     # Print the update plan and write nothing: the installed and the new version,
                                 # the CHANGELOG sections between them, the kit files applying removes, and
                                 # the migration guide of each major it crosses
npx spec-driven-guide update --yes  # Apply that plan with the manifest's selections, then run the audit
npx spec-driven-guide@<version> update --auto  # Apply a patch or minor on its own: refuses unless the policy allows it,
                                 # audits before and after, and puts the old kit back if the audit gets worse
npx spec-driven-guide hooks      # Print the plan to wire git-guard and the commit hooks, and write nothing
npx spec-driven-guide hooks --yes  # Write it; what the project already has stays
npx spec-driven-guide narrative  # Check the code style of this package's own .mjs files
npx spec-driven-guide clear      # Remove .ai/, your backlog included, and the router (AGENTS.md or AGENTS.sdg.md)
```

---

## Instruction Triggers (AI Agent)

Say what you want in your own words, and the agent picks the cycle. Each trigger below is a shortcut that names it:

| Trigger                               | Cycle           | Intent                                                                                                                                                                                                                                                                                                                                  |
| :------------------------------------ | :-------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Your own words, no prefix             | Any             | The agent picks the cycle and the lane, and says under the banner how it read the request. Correct it in plain words. When two readings would build different things, it asks one question first.                                                                                                                                       |
| An open question or a loose idea      | n/a             | A recommendation and an offer to start. No cycle opens and no file changes.                                                                                                                                                                                                                                                             |
| `spec <request>`                      | Path            | Take the Spec Lane, however small the change.                                                                                                                                                                                                                                                                                           |
| `brief <request>`                     | Path            | Take the Fast Lane. When the change does not fit it, the agent says why and opens the SPEC.                                                                                                                                                                                                                                             |
| `land: <your vision here>`            | First contact   | Define your project's vision and scope before writing the first line.                                                                                                                                                                                                                                                                   |
| `feat: <describe the feature>`        | Feature         | Walk through SPEC → PLAN → CODE → TEST → END for any new feature.                                                                                                                                                                                                                                                                       |
| `fix: <describe the problem>`         | Bug fix         | Diagnose the root cause, fix it, and confirm nothing else broke.                                                                                                                                                                                                                                                                        |
| `docs: <what to document>`            | Documentation   | Write ADRs, changelogs, and technical specs with the right template.                                                                                                                                                                                                                                                                    |
| `audit: <scope to audit>`             | Audit           | Check whether the governance rules are applied to the project and get back a correction plan.                                                                                                                                                                                                                                           |
| `end: release`                        | Release         | On `manual`: bump from the commits since the last tag, one release commit for your approval, its tag, and the push and publish commands for you to run.                                                                                                                                                                                 |
| `end: <optional instruction>`         | Close the cycle | Summarize what was done, update the changelog in `manual` mode, and propose the commit. Also recovers a cycle if the agent loses track mid-conversation.                                                                                                                                                                                |
| `always the spec lane`                | Path            | Take the Spec Lane, the five phases, for every request, until you ask for the Fast Lane back. Replying `spec` to one BRIEF does it once.                                                                                                                                                                                                |
| `ai-driven on`                        | Mode            | Keep the AI-Driven mode on across cycles. Each cycle still opens with its own package for you to approve; `ai-driven` right after a prefix runs one cycle that way.                                                                                                                                                                     |
| `guided` or `spec-driven`             | Mode            | Turn the AI-Driven mode off. A run in progress stops at its next gate and continues guided.                                                                                                                                                                                                                                             |
| A request to update spec-driven-guide | Package update  | The agent runs `npx spec-driven-guide@latest update`, shows the plan and stops. `--yes` applies it on your go-ahead, and a major version only on a message that names it.                                                                                                                                                               |
| `turn Cadija off` or `turn Cadija on` | Greeting        | The agent opens each conversation with a hello by your name, or stops. Off is for you alone, in `session.md`; ask for the whole team, and it leaves `context.md`. On in a new project, off in one installed before the greeting existed.                                                                                                |
| `this project is in Japanese`         | Language        | The agent writes the language in `context.md`, and docs, changelog entries, screen text and commit descriptions follow it for the whole team. Any language works. Code, commit types and changelog section names stay in English. A new project gets it in the first conversation; one installed before stays in English until you ask. |
| A conversation with no title          | n/a             | At the first BRIEF or SPEC the agent titles it, [where the harness lets it](HARNESSES.md#who-can-name-a-conversation). A title you wrote stays.                                                                                                                                                                                         |

> The argument after `end:` is optional. Bare `end:` runs the END checklist; anything after it is context for that closure.

> **Auto-update**, on by default. At every session start the agent runs `node .ai/kit/tooling/scripts/check-update.mjs`, which asks the npm registry at most once a day and sends nothing from the project.
>
> - A patch or minor release past its cooldown prints an `Apply:` line. The agent runs it between cycles, with the installed files committed, and proposes a `chore:` commit for your approval.
> - `update --auto` audits before and after, and puts the old kit back if a check fails that did not fail before.
> - Every other newer release is reported with the reason it waits.
> - To keep the reports and stop the apply, answer no in the wizard or pass `--no-auto-update`. `SDG_AUTO_UPDATE=off` turns the check off, and `CI` skips it.

---

## Guardrails

The constraints the protocol enforces on every cycle. Full text in `.ai/kit/instructions/templates/workflow.md`, rule `Guardrails`.

| Guardrail                | Where it applies                                                                                               |
| :----------------------- | :------------------------------------------------------------------------------------------------------------- |
| Prefix named             | `AGENTS.md` router, and the banner names the pick when the request has no prefix                               |
| Mid-cycle classification | `workflow.md`, Mid-cycle Messages                                                                              |
| Assumptions stated       | Phase SPEC, Assumptions                                                                                        |
| SPEC and PLAN gates      | Phase SPEC and Phase PLAN, Approval Gate                                                                       |
| Form check               | Phase TEST, Form items verified on changed files                                                               |
| Scope lock               | Phase CODE, Plan Adherence; `check-scope` refuses in a run, warns in a guided cycle                            |
| Blocker surface          | Phase CODE, Blocker Surface                                                                                    |
| Circuit Breaker          | Phase TEST, Circuit Breaker                                                                                    |
| Commit gate              | Phase END, Commit; `git-guard` hook where installed                                                            |
| Evidence                 | Rule Guardrails, binding SPEC research, TEST and END; `check-citations` on the commit message and in the audit |

---

## Standard Lifecycle

A `feat:`, `fix:` or `docs:` request takes one of two lanes: the Spec Lane, this sequence, or the Fast Lane when it is routine. For `land:` and `audit:`, see Governance Cycles below.

```
  SPEC    the contract        what and why, in writing      ⏸  you approve
   │
  PLAN    the strategy        tasks ordered by their links  ⏸  you approve
   │
  CODE    the execution       the plan, nothing more
   │
  TEST    the verification    built matches agreed          ⏸  you review
   │
  END     the delivery        changelog, backlog, commit    ▸  you say "close it", or end:
```

In the Spec Lane the Agent **stops and waits for the Developer** four times: at SPEC and at PLAN before proceeding, after TEST, where it reports the verification and the Developer settles the last details before the cycle closes, and before the commit, which waits for the Developer to approve the message.

- **Routine requests**: a button, theme, copy, simple field, setting or small clear bug, up to 8 files and about 200 lines, takes the Fast Lane in three steps: BRIEF, the one stop, then MAKE and END. Anything critical takes the Spec Lane, the sequence above. Rules: [`fast-lane.md`](../../src/assets/instructions/templates/fast-lane.md).
- **Broad requests**: PLAN groups the tasks into waves by the files they share, lettered A, B, C, each closed with the tests green.
- **`[M]` and `[L]` changes, and any touching auth, data or money**: before the TEST stop, a fresh-context review reads the SPEC and the diff, without the conversation, and reports fidelity to the SPEC and code quality apart. How the reviewer was tested: [Reviewer evaluation](REVIEWER-EVAL.md).
- **`ai-driven` after any prefix**: the Developer approves one package of SPEC and PLAN for one or more epics, ordered by what each produces and consumes, and the Agent runs CODE, TEST and END for each without stopping. Each epic ends in a local commit on an `ai-driven/<slug>` branch; sensitive or unforeseen work parks instead of being decided, and one final report closes the run. Only the Developer's message activates it, for one run or, with `ai-driven on`, until `guided` or `spec-driven` turns it off, a message inside a cycle taking effect at the next one; the Phase Banner names the mode on every turn. Rules: [`ai-driven.md`](../../src/assets/instructions/templates/ai-driven.md).

The phases in full: [Spec-Driven Guide](../concepts/SPEC-DRIVEN-GUIDE.md).

---

## Governance Cycles

`land:` and `audit:` do not touch code, and they are not meant to. Their output is the task list the coding cycles read afterwards: `land:` writes that list when the project starts, `audit:` rewrites it when the project has drifted away from its own rules. Neither runs the five phases above, so each one is drawn on its own below.

Both close like any other cycle, in plain words or with `end:`, which is what writes the changelog entry, where releases are `manual`, and proposes the commit.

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

What you get back: `stack.md` for Phase CODE to load on every later cycle, and a `tasks.md` whose entries are already shaped as the `feat:` requests that come next.

</details>

<details>
<summary><strong>How <code>audit:</code> runs</strong></summary>

Phase SPEC, and it stops there. Nothing is repaired inside the audit:

```
  SCOPE      full codebase, one layer, or doc alignment
   │
  FINDINGS   drift against .ai/kit/, checklist violations, canon coverage
   │
  PLAN       every gap as an actionable correction task             ⏸  you approve
```

What you get back: each finding as a task you can run as its own `fix:` or `feat:` cycle. Keeping the report separate from the repair is what leaves every change traceable to the cycle that made it.

</details>

---

## Developer vs AI Agent

| Responsibility                              | Developer | AI Agent |
| :------------------------------------------ | :-------: | :------: |
| Run `init`, `audit` and `clear`             |    ✅     |    -     |
| Run `update`, with `--yes` on your go-ahead |     -     |    ✅    |
| Declare the stack during `land:`            |    ✅     |    -     |
| Approve SPEC and PLAN                       |    ✅     |    -     |
| Execute CODE and TEST phases                |     -     |    ✅    |
| Update CHANGELOG and backlog                |     -     |    ✅    |
| Propose commit message                      |     -     |    ✅    |
| Authorize commit and push                   |    ✅     |    -     |
