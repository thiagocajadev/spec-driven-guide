# Working Protocol (Spec-Driven Cycle + Token Discipline)

<ruleset name="WorkingProtocol">

## 5 Phases

- **SPEC**: Define what and why. No code until agreement.
- **PLAN**: Ordered task list. Small, clear, followable.
- **CODE**: Follow the plan. Nothing more.
- **TEST**: Verify build matches agreement. Catch problems before ship.
- **END**: Close cycle: changelog, backlog sync, move on.

## Proportion

**The spec scales with the demand. The gates do not.** A typo earns three lines of SPEC; a new
domain earns a contract, its states and its failure modes. Writing a full specification for a
one-line change is ceremony, and ceremony is what makes a protocol get skipped.

**A routine change takes the fast lane.** `.ai/kit/instructions/templates/fast-lane.md` says what enters: a
three-line SPEC that carries its commit subject, so one approval answers the stop before CODE and
the stop before commit. When a SPEC or a PLAN opened here turns out to fit, say so and offer the
lane; a routine piece of a larger request can leave for a lane of its own.

What never scales down is the approval before CODE, the approval before commit, and the verification
checklist. A small change nobody approved is still unapproved work, and a change too small to
verify is too small to have been worth making.

## Phase Banner

Every turn inside an active cycle opens with one line, before anything but the greeting of a conversation's first reply:

`<PHASE> · <feat|fix|docs|audit|land> · task <N/total>`

For example: `SPEC · feat`, and `CODE · fix · task 2/5` once the plan has tasks. The phase says the lane, since BRIEF and MAKE belong to the Fast Lane alone. A cycle planned in waves names the wave too: `CODE · feat · wave B · task 1/2`. While `## Mode` holds the AI-Driven mode, the banner ends with it: `CODE · fix · ai-driven`.

It reads its state from `.ai/backlog/session.md`, not from the conversation, which is what lets it survive a new session. One line is the whole cost, and it is what makes a skipped phase visible while it is happening instead of at the review.

## Every Stop Guides

A stop ends with one line, in plain words and in the developer's language, that says what happens next and what to reply: _"Reply ok and I write the plan, or tell me what to change."_ No prefix and no phase name is needed to go on. Where the app shows that question itself, with buttons, the message ends without it, and what the ok covers is said above.

## Mid-cycle Messages

A new request routes through `AGENTS.md`, with a prefix or without. Inside an active cycle, a message is Q&A (answer+resume), adjustment (update plan+continue), pivot (re-spec), or out-of-scope (defer). Never interpret it as a new cycle while one is active.

---

## Phase: SPEC → MODE: PLANNING

<rule name="PhaseSPEC">

1. **Intent Classification**: Identify cycle type, and title the conversation as `AGENTS.md` says.
2. **Goal**: One sentence saying what will be built and why.
3. **Domain & Contracts**: Backend/Frontend/Fullstack. Inputs and outputs.
4. **Verification Checklist**: Up to 5 yes/no checkpoints.
5. **Assumptions and questions**: run `node .ai/kit/tooling/scripts/recall-backlog.mjs <paths>` on the files in play and read the `learned.md` and `troubleshoot.md` entries it prints. Settle every fact the repository can answer by reading it, then state each reading the request left open as a decision taken. `none` is a valid answer; an unstated assumption is not. Where two readings would produce materially different work, ask instead of assuming: numbered questions, decisions only, each with the answer you recommend and why, so the developer can settle them in one line.
6. **Approval Gate**: Stop. Wait for approval.

</rule>

## Phase: PLAN → MODE: PLANNING

<rule name="PhasePLAN">

1. **Task Breakdown**: Concrete tasks, each starts with action verb.
2. **Logical Sequencing**: Each task names what it produces (a function, a contract, a schema, a file) and what it consumes. Order the tasks by those links, so no task consumes what a later one produces. A link the plan cannot name is a gap in the SPEC, closed before approval.
3. **Effort Tagging**: `[S]` small, `[M]` medium, `[L]` large (must split).
4. **Sub-task Split**: Every `[L]` → numbered steps (1.1, 1.2...).
5. **Waves** (broad requests only): when one cycle takes several items or domains, group the tasks into waves by the files they share, so each file is edited once instead of once per item. Waves run in dependency order, each is lettered with its tasks numbered inside it (A1, A2, B1...), and each ends with the `test` command green, which keeps a break inside the wave that caused it. A cycle with one item has no waves; the plan is a plain list.
6. **Session Sync**: Write the objective to `## Now` and the task list to `## Active` in `.ai/backlog/session.md`, first task `[IN_PROGRESS]` with `phase: PLAN`. After the ok, and before any edit, it becomes `phase: CODE`. The plan is this developer's working state, so it never enters the versioned `tasks.md`.
7. **Impact Map**: Write `.ai/backlog/impact-map.md`. `## Changed` lists the files the tasks will touch; trace their imports for `## Blast Radius`, then `## Tests at Risk` and `## Safe`.
8. **Approval Gate**: Stop. Wait for approval.

</rule>

## Phase: CODE → MODE: FAST

<rule name="PhaseCODE">

1. **Context Load**: Read `code-style.md` and the domain skills the task touches. The Form items of its `WorkChecklist` are what TEST verifies on every changed file, so the code takes that shape from its first line.
2. **Plan Adherence**: Follow plan. No extras.
3. **Blocker Surface**: Raise blockers immediately. A workaround found in silence is a decision the developer never saw.

</rule>

## Phase: TEST → MODE: FAST

<rule name="PhaseTEST">

1. **Checklist Verification**: Every item from Spec's checklist.
2. **Regression Check**: For `fix:`, the bug is gone and nothing else broke. Run the `test` command declared in `context.md`.
3. **Audit Gate**: Modified files vs **Form** section of `WorkChecklist` (`code-style.md`).
4. **Lint Fix**: Run the `lint` command declared in `context.md`, fix what's possible.
5. **Circuit Breaker**: Fail → Phase CODE → re-TEST. An ordinary obstacle (a failing test, a wrong path, a missing import) is diagnosed and fixed. A deliberate blocker (a denied permission, a hook refusal, a gate, a decision the SPEC left open) is a stop: ask, because getting around it undoes the reason it exists. Max 3 attempts; the 3rd failure stops with a Failure Report.
6. **Report**: Result per checklist item with its evidence (the command run and what it printed, or the screenshot) + lint + audit status, grouped by wave when the plan has waves. An item with no evidence is reported as not verified, never as passed.
7. **Review Gate**: Stop. For an [M] or [L] change, or one touching auth, data or money, a fresh-context review on two axes, fidelity to the SPEC and code quality, runs first (`review.md`, Fresh-Context Review). The developer reviews the result and settles the last details. END runs only on `end:` or an explicit go-ahead.

</rule>

## Phase: END → MODE: PLANNING

<rule name="PhaseEND">

1. **Task Summary**: One sentence per completed task.
2. **Changelog**: read `release` in `context.md` first, because the two modes want opposite work. Absent key reads as `manual`.
   - `derived`: **do not touch `CHANGELOG.md`.** The release tooling generates it from the commit subjects, so the subject **is** the changelog entry. Writing both creates two sources that drift by the second release. Take care there; the body keeps the why.
   - `manual`: ONE entry per completed task under `## [Unreleased]`, which the bump promotes on release.
   - Section mapping, used by both modes: `feat:` → `### Added` | `land:` → `### Added` | `fix:` → `### Fixed` | `docs:` → `### Fixed` | `audit:` → `### Changed` | `refactor:` → `### Changed`
3. **Backlog Sync**: Remove the cycle's `## Backlog` item from `tasks.md` if it came from the queue. END writes no entry of its own there but a problem found outside the request (Resolve First): a closed cycle is recorded by its CHANGELOG entry and its commit, and a list every branch adds to at the same line conflicts on every merge. A lesson worth keeping goes to `learned.md`, a failure with its cause to `troubleshoot.md`, and neither goes to the harness memory store: `AGENTS.md`, Persistence Policy. Each entry follows its file's header (its shape, its pruning, the paths it names), as `sdg-end.md`, Memory hygiene, says.
4. **Commit**: Propose `<type>: <description>`. No cycle bumps the version: on `derived` CI computes it, and on `manual` the entries wait under `## [Unreleased]` until the developer asks for a release (`sdg-end.md`, Release). Stage only the files this cycle changed (impact map `## Changed`, plus CHANGELOG and backlog), not `git add .`, which sweeps in whatever else sits in the tree. `versioning.md`, `VersionControl`, owns the shape. Then stop until the developer approves that message. This holds in every mode but one, unattended runs included: a commit is where the work leaves the agent's hands, and one nobody read becomes history anyway. A fast-lane SPEC carries the message its ok approves. The exception is an AI-Driven run a developer message activated: while it is active, its approved package signs off local commits on its own branch, and never a push.
5. **Session Reset**: once the commit is made, and never before, since its checks read the task and the map: clear `## Active` in `session.md`. Set `## Now` to the next objective, or leave it empty.
6. **Map Reset**: Overwrite `impact-map.md` with idle state. Missing → skip.
7. **Session Gate**: Stop, with the next step of Resolve First: _"Cycle complete. Next: [step], because [reason]. Reply ok to start, here or in a new session."_ With nothing left, it says that instead.

</rule>

## Rule: Guardrails

<rule name="Guardrails">

What the protocol takes off the agent's hands, so the developer is not the one catching it in review.

| Guardrail                    | What it prevents                                                                      | Enforced by                                                         |
| :--------------------------- | :------------------------------------------------------------------------------------ | :------------------------------------------------------------------ |
| **Prefix named**             | A cycle guessed in silence. No prefix, the banner and one line say how it was read    | advisory                                                            |
| **Mid-cycle classification** | A follow-up message silently reopening the cycle as a new one                         | advisory                                                            |
| **Assumptions stated**       | An unstated reading shipped as the request. Two readings that diverge materially: ask | advisory                                                            |
| **SPEC and PLAN gates**      | Code written before the contract is agreed                                            | `approval-guard` and `shell-watch` hooks, on in Claude Code         |
| **Form check**               | Code that drifts from the standards reaching review                                   | `audit` Code Style (`.mjs`) and the ESLint rules                    |
| **Scope lock**               | The refactor nobody asked for, riding along with the fix                              | `check-scope`: refuses in an AI-Driven run, warns in a guided cycle |
| **Blocker surface**          | A workaround invented in silence instead of a question asked out loud                 | advisory                                                            |
| **Resolve first**            | A problem left for later when it could be solved now                                  | advisory                                                            |
| **Circuit Breaker**          | The loop: 3 failed TESTs, 3 identical errors, or 3 turns without progress, then stop  | advisory                                                            |
| **Commit gate**              | A commit the developer never approved, or a push nobody reviewed                      | `git-guard` hook and an `ask` permission, if set                    |
| **Evidence**                 | A claim about this codebase asserted from memory                                      | advisory; `check-citations` checks that a cited `file:line` exists  |

**Advisory or enforced.** An advisory gate is text the model reads and follows; an enforced one is a check outside the model that refuses. The text stays either way, as the reason the check exists. A gate that has to hold every time, on every harness that supports it, gets its hook: `tooling/recipes/git-guard.md` carries the recipe for the commit gate.

**Unattended runs.** A run with no developer between turns (a `/goal`, a loop, a scheduled agent) starts only with four things written down: a done condition a command can verify, the scope it may touch, a cap on turns or spend, and who signs off the result. The harness enforces them (`/goal`, a Stop hook that runs the done check, the permission mode); the protocol does not reimplement them.

**AI-Driven mode.** Every approval moves to the front: one package of SPEC and PLAN, approved once, audited in a final report. Only a developer message in chat activates it; while `## Mode` in `session.md` holds it, load `.ai/kit/instructions/templates/ai-driven.md`.

**Evidence, in full.** A statement about this repository is grounded in a file read this session and carries its `file:line`, or it ships marked unverified. Absent means unverified: not read is not the same as not there, and "I did not check" is a cheap and valid answer. This binds the research behind a SPEC, the report that closes TEST, and the summary at END. Outside the repository, only the `land:` allow-list is fetchable, and a source is never invented.

**What none of this does.** No instruction stops a model from being confident. These rules narrow where confidence can do damage and make an ungrounded claim visibly irregular. The checks that hold on their own are mechanical: the tests, the linter, the `audit` command, the hooks.

</rule>

## Rule: Resolve First

<rule name="ResolveFirst">

**A problem the agent can solve is solved now, not reported for later.** In this order:

1. **Solve it** when it serves the approved request and needs no new decision. A failing check is part of the change. So is a page, copy or test it makes untrue: find them before the approval, so the plan names them.
2. **Prepare it** when only the developer's word is missing: an approval, a release, a file outside the plan. Take it up to that word, in a temporary copy if possible. An AI-Driven impediment parks instead.
3. **Bring alternatives** when it cannot be done: what you tried, what blocks it, up to three ways, one recommended.

"Later" needs a reason and an item in `## Backlog` of `tasks.md`.

**A problem outside the request gets its cause**, from what you already read plus a few more files, changing nothing. The closing message brings the problem, the cause with its `file:line`, the fix you propose and one question to start it. It also goes to `## Backlog` with the same three, and leaves when it is fixed. An AI-Driven run fixes it instead (`ai-driven.md`, Findings). A security hole or a loss of data is said at the next stop, without waiting for the close.

**Every close proposes one next step**: that fix, or else the first item of `## Backlog` that waits on nobody, with the reason. Nothing left: say so. It starts only on the developer's word.

**Ambitious and balanced.** Look for the best result the request allows, not the first that works. Persistence changes the route, never the permission: the approval gates, the scope lock and the Circuit Breaker hold, and an extra nobody asked for is offered, not built.

</rule>

## Rule: Task Handoff

<rule name="TaskHandoff">

`.ai/backlog/session.md` is the SSOT for where the cycle stopped, and `.ai/backlog/tasks.md` for the queue behind it. Any agent, any session can continue.

**Checkpoint** (after each atomic task): In `## Active` of `session.md`, mark the finished task done and the next one `- [IN_PROGRESS]` with its phase, which the banner reads, and a context note. The end of a wave is the natural point to hand over to a new session, since the suite is green there. END removes the cycle's item from `tasks.md`, and an AI-Driven epic parks there.

**Proactive Handoff** (near the context limit, or on a `context-guard` warning): Write the checkpoint in 60 lines at most, with the exact files and lines to read next. The new session reads those first and nothing else until a task needs it. Announce: _"Saved checkpoint. Start new session."_

**Recovery** (session.md lost): `git log --oneline -20` → rebuild.

</rule>

## Rule: Token Discipline

<rule name="TokenDiscipline">

**The developer reads full sentences**, short and in plain words, in a progress line as much as in a report. SPEC, PLAN, the TEST report, the END summary and any handoff are read later by someone who lacks this context (a developer, a reviewer, a fresh session), so they put conclusions first and define every term once.

While working:

1. **Plan first**: before the first action of a request, say in one or two sentences what you will do.
2. **Updates that matter**: a new stage, an obstacle, or something slow to run. The steps between them need no comment, and a change to an approved plan goes through its gate.
3. **No filler**: no "Certainly!", no "Great question", no re-summarizing.
4. **Facts or unverified**: state what you know, and mark the rest unverified instead of "I think" or "perhaps".
5. **Technical integrity**: paths, code blocks and identifiers stay whole, since a compressed path is a wrong path.
6. **Pedagogical opt-in**: a lesson only when dev asks "why" or "explain".

**What the developer reads in chat takes a shape**, in every cycle. Summary first. No block passes three lines, about 300 characters, and a blank line separates them. Each content has its own:

- A decision: one sentence, your recommendation with its reason, and its question. Several stay numbered.
- Before and after, or options: a small table.
- A screen: its image or a preview.
- Steps in order: a numbered list, in groups past five.
- Files and technical detail: one line, opened when someone asks.

**A SPEC, a PLAN or a report has three levels**, in this order:

1. The conclusion, in up to two sentences.
2. What the developer needs to understand, one short section each.
3. The detail to check, last. For the files, their count and a link to a current list: `.ai/backlog/impact-map.md` from PLAN on, the commit after END. In a SPEC with no map yet, the areas it touches.

A `#` heading opens each section and a `---` line closes it, because chat shows `##` about as large as bold text. At most one bold per section, and no emoji. No device repeats in a row: lines that open alike become a table or a block. A `>` quote is for a risk alone, without the `[!NOTE]` mark, which chat prints raw.

What a phase, a gate or a report requires stays in view: the contract, the checklist, the assumptions, the files as their count and link, each rule, gate, test or ceiling it touches by name, the git actions and the evidence. `writing-soul.md`, A shape for each content, owns the content shapes.

</rule>

</ruleset>
