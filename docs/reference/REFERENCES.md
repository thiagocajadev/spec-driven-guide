# Credits and Philosophies

spec-driven-guide adapts ideas from the open-source community and from the people who build the models. Each entry below says what was taken and where it landed, so the credit and the reason travel together.

## Core Philosophies

### [Caveman](https://github.com/JuliusBrussee/caveman)

**Maximize technical density, minimize linguistic fluff.**
Caveman philosophy (by Julius Brussee) advocates for a high-density, low-token interaction style that prioritizes conclusions and technical fragments over conversational filler, maximizing the agent's contextual efficiency.

From v11.1.0 to v13 SDG applied it to working notes. Since v14 the developer reads full sentences everywhere, and what stays is the rule against filler and whole identifiers.

### [Context-mode](https://github.com/mksglu/context-mode)

**Treat the context window as a finite resource.**
Under context-mode, instructions load at the moment a task needs them, and memory lives outside the context window.

SDG applies it through `.ai/backlog/`, which holds what the project learned across sessions, and `impact-map.md`, which names the files a plan touches and what imports them.

### [Writing Soul](https://github.com/hardikpandya/stop-slop)

**Keep a human pulse in technical artifacts.**
Inspired by [stop-slop](https://github.com/hardikpandya/stop-slop) (by Hardik Pandya), this philosophy bans "AI-isms" (e.g., "Certainly!", "Great question") in favor of direct, inviting, and pedagogical engineering prose.

### [code-review-graph](https://github.com/tirth8205/code-review-graph)

**Give the agent the blast radius, not the repository.**
The tool builds a knowledge graph from Tree-sitter syntax trees and serves it over MCP, so an agent reads only the code a change can reach.

`impact-map.md` takes the idea without the tooling: at Phase PLAN the agent lists the files the tasks will touch and traces their imports by hand, with no parser and no server.

---

## Agent practice, 2026

The v7 alignment cycle checked SDG against what practitioners were publishing during 2026. Most of it was already here, which is the useful half of the result, so the credits below are scoped to what was taken.

### [Clean Code for AI Agents](https://akitaonrails.com/2026/04/20/clean-code-para-agentes-de-ia/)

**Names are searched, not read.**
Fabio Akita's list of agent-facing rules mostly matched `code-style.md` already: files under 500 lines, banned generic nouns, explicit types, injected dependencies, structured JSON logging, F.I.R.S.T tests.

Two items had no counterpart here and were adopted:

- A new identifier returns under five `grep` hits across the repository, which catches the generic names no banlist knows about yet.
- A sound `// why:` survives refactor, because it records the constraint the code cannot show, so deleting it discards the only copy.

### [Four rules for AGENTS.md](https://aridanemartin.dev/blog/karpathy-4-lines-claude-md/)

**State the assumption or ask.**
The working protocol already answered three of Andrej Karpathy's four behavioural rules:

- **Simplicity First**, by the Lite flavor.
- **Surgical Changes**, by the minimal-surface rule of the `fix:` cycle.
- **Goal-Driven Execution**, by the verification checklist.

The fourth, Think Before Coding, was covered only in part, since the protocol raised blockers and said nothing about assumptions. Phase SPEC now carries an assumptions line where `none` is a valid answer and silence is not.

### [Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)

**Load names first, bodies on demand.**
Progressive disclosure names what SDG has done since v3: `AGENTS.md` is a registry of skills and one-line descriptions, and the bodies load per cycle phase. The check confirmed the model rather than changing it.

The router carries a byte budget with a test behind it for the same reason, and this cycle hit that budget and shortened a description rather than raising the limit.

### Instruction files, measured

**Content decides whether the file helps or costs.**
Two 2026 studies reached opposite conclusions on `AGENTS.md`:

- One measured roughly 20 percent higher inference cost when context was added without curation.
- The other measured roughly 29 percent shorter runtime and 17 percent fewer output tokens across 10 repositories and 124 pull requests.

The rule that reconciles them: an instruction earns its place only when it changes a command, a limit, a risk, a patch style or an acceptance criterion.

SDG passed as a router and failed on one count, since it named no commands. `context.md` now declares `test`, `lint`, `build` and `release`, so Phase TEST stops rediscovering the build every cycle.

---

## Subtraction and enforcement, November 2026

The 2026-11-18 `audit:` read the skill ecosystem and current vendor guidance for what the kit could gain without growing heavier. The sources agreed more on what to remove than on what to add, and v11.1.0 shipped both halves.

### [Claude Code best practices](https://code.claude.com/docs/en/best-practices) and [memory](https://code.claude.com/docs/en/memory)

**If something has to happen every time, make it a hook.**
The "What you can stop doing" table lists emphasis and delegation for its own sake as advice current models no longer need.

v11.1.0 made three changes: the Work Checklist stopped being recited, absolute rules now carry a scope and a reason instead of capital letters, and the commit gate gained an enforced half in the `git-guard` hook.

The memory page set the frame for the `AGENTS.md` byte budget and named the `/doctor prompt-audit` that `audit:` now runs when a model ships. The [goal](https://code.claude.com/docs/en/goal) page shaped the contract for unattended runs.

### [Solving code review at Anthropic](https://claude.dev/blog/solving-code-review-at-anthropic)

**A second reader helps only when it reads fresh.**
The fresh-context review in `review.md`, with its two axes, fidelity to the SPEC and code quality, follows this account.

So does the rule that every `troubleshoot.md` entry names the regression test that pins it, which turns past incidents into cases the suite runs on every change. Its risk-tiered approval was weighed and decided against, with the reasoning under Decided against in the backlog.

### Vendor prompting guides

**Write for the reader who was not there.**
Anthropic's guides for the Claude 5 family and OpenAI's guide for its latest models both favor full sentences for anything a later reader depends on, and warn that current models read "never" as absolute.

Terse Mode was scoped to working notes, and the unattended-run contract separates an ordinary obstacle from a deliberate blocker.

In December 2026 the [guide for Claude Opus 5.6](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6) went further: remove old rules that drop grammar for brevity, and ask for the plan in a sentence or two before the work. v14 took both, and Terse Mode left.

### How people read an agent

**Answer first, detail on demand.**
[NN/g](https://www.nngroup.com/articles/less-chat-more-answer/) watched 9 people use 8 site chatbots: long answers put them off. It advises paragraphs of two or three sentences and the essential answer first.

A study of [11,429 reviews of agent code](https://arxiv.org/abs/2606.22721) saw the same reviewers approve more over seven months, from 30 to 37 percent, with fewer comments. The authors read it as habit. So a stop carries few decisions, and a risk stands apart. Neither source measures how a developer reads a plan in chat.

### [mattpocock/skills](https://github.com/mattpocock/skills)

**Guardrails as code, questions with answers attached.**
Matt Pocock's `git-guardrails-claude-code` is the model for `git-guard`, and his grilling skill is the model for Phase SPEC asking numbered questions, each with a recommended answer.

### [akitaonrails/ai-memory](https://github.com/akitaonrails/ai-memory) and [ai-jail](https://github.com/akitaonrails/ai-jail)

**Memory informs; it never authorizes.**
Fabio Akita's design notes on rule promotion and poisoned memory gave `learned.md` its entry rules: one lesson, its origin, pruned when untrue, promoted only by a developer.

The `ai-jail` principle that untrusted repository config may only tighten became the precedence line in the Persistence Policy. Both projects keep memory or isolation outside the repository, which SDG declined; their review rules were what it took.

In December 2026 the [page of `ai-memory`](https://aimemory.sh/) and [his post on the three tools](https://akitaonrails.com/en/2026/05/24/akita-ai-tips-toolkit-ai-jail-ai-memory-ai-usagebar/) went into the cleanup of the app memory in `guide-first`. His tool redacts a credential before it stores a note, and records whether a person, a tool or the model wrote each one. Here a password never enters the backlog, and what no developer said is kept as a guess, or left out. He built it so that one memory serves every agent; SDG gets that from files in the repository.

### [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail)

**Climb the ladder before writing.**
The YAGNI ladder in `code-style.md` and its never-cut list come from the ponytail `AGENTS.md`.

### Agent Skills format

**A skill describes itself.**
The `name` and `description` frontmatter on every skill follows the format published at [agentskills.io](https://agentskills.io) and used by [anthropics/skills](https://github.com/anthropics/skills) and [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills), whose routing evaluations also suggested the test that holds the router to the skills it names.

### Also read

superpowers (two-stage review, brainstorming), gstack (labels that mark a gate as enforced or advisory), [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill), and Simon Willison's coverage of Anthropic staff talks, including an "always verify" rule misfiring on small changes and incidents turned into a daily eval set.

---

## Autonomy with approvals up front, December 2026

**The one who writes the code does not decide when it is done.** Three sources shaped this:

- The [goal](https://code.claude.com/docs/en/goal) page hands the completion check to a separate model after every turn.
- [anthropics/cwc-long-running-agents](https://github.com/anthropics/cwc-long-running-agents) uses a fresh-context evaluator without write tools, starts every feature as failing, works one feature per session and keeps a progress file.
- [Cursor's agent guide](https://cursor.com/blog/agent-best-practices) approves a detailed plan before any build.

The AI-Driven mode takes all of this: a package approved up front, a fresh-context review per epic, checklists that start failing, one epic per session, `session.md` as the progress file, and `/goal` with auto mode as the engine where the harness has them.

---

## Hooks that hold, December 2026

**A hook that cannot refuse is advice.** A second reading of [Claude Code best practices](https://code.claude.com/docs/en/best-practices), checked against the [hooks](https://code.claude.com/docs/en/hooks) page, found two recipes that promised more than they did:

- `git-guard` let a command pass when the guard itself could not run, and now registers with `onFailure`.
- The `Stop` recipe exited 1, which ends the turn anyway, and now exits 2.

The same reading gave Phase TEST its evidence per checklist item, `context.md` its command for a single test file, and the tooling README its rules against reading secrets.

Features that only one harness has, such as `.claude/rules/`, stayed out, because the kit serves several.

---

## Standards tracked by edition

A standard cited without its edition goes stale in silence. These carry the version SDG tracks and the cycle that rechecks it.

- **[OWASP Top 10:2025](https://owasp.org/Top10/2025/)**, the eighth installment. `security.md` maps all ten categories onto the rules that answer them, and the `audit:` cycle checks whether the edition is still the current one, reading the source rather than any summary of it.
- **[Conventional Commits](https://www.conventionalcommits.org/)**: the subject grammar behind the `VersionControl` rule, including the `!` marker that signals a breaking change.
- **[release-please](https://github.com/googleapis/release-please)** (Google): derived versioning through a release pull request. Chosen over publishing on every merge, because merging that pull request keeps the approval SDG treats as non-negotiable.
- **[Keep a Changelog](https://keepachangelog.com/)** and **[Semantic Versioning](https://semver.org/)**: the shape of `CHANGELOG.md` and the meaning of the three numbers.

---

## UI research

The rules in [`ui-ux.md`](../../src/assets/skills/ui-ux.md) and its [reference files](../../src/assets/skills/ui-ux/components.md) draw on the sources below. Everything is paraphrased; no licensed text is copied.

### Direction and the tells of generated UI

- **[frontend-design](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/frontend-design)** (Anthropic, Apache-2.0): direction grounded in the subject, the plan attacked before the code, one bold element, and the looks generated pages cluster around.
- **[Improving frontend design through Skills](https://claude.com/blog/improving-frontend-design-through-skills)** (Anthropic): why an unguided model converges on the same fonts and gradients.
- **[Impeccable](https://github.com/pbakaus/impeccable)** (Paul Bakaus, Apache-2.0): a catalog of patterns a program can detect, read as a reference for the tells. The kit does not install it.

### Evidence for the method

- **[GameUIAgent](https://arxiv.org/html/2603.14724v1)**: on game interfaces, a structured specification scored 7.9 against 4.8 without one, and screenshot repair gained the most on weak first drafts and close to nothing on good ones. It backs the Design Contract and the two-round limit. One study, one domain.
- **[FigmaEval](https://arxiv.org/html/2611.32321v1)**: the faults agents leave most often are excessive empty space, incoherent data and misalignment, which the pass checks by name.
- **[Design2Code](https://arxiv.org/abs/2403.03163)**: self-revision from a screenshot helped some models and not others, so the loop has a stop rule and a fresh reviewer.
- **[A scan of 137 sites](https://webyansh.com/post/top-web-design-trends)** (Webyansh, an agency that sells design work): which trends appear on award sites and on business sites, and which are fading.

### Interface behavior

- **[UI/UX Behaves](https://github.com/lohbrandt/ui-ux-behaves)** (MIT): state keys, friction that grows with the damage, and disabled controls with a reason.
- **[VectorLab UI/UX Skills](https://github.com/vectorlabau/skills)** (MIT): loading thresholds, density and button copy.
- **[UXKIN agent](https://github.com/uxkin/agent)** (MIT): the review from rendered screens, and never calling a screen checked from its code.
- **[benjitaylor/skills](https://github.com/benjitaylor/skills)** (license per skill): craft rules for icons, insets and nested radii.
- **[NN/g on toggle switches](https://www.nngroup.com/articles/toggle-switch-guidelines/)**: a switch takes effect at once.

### Design systems and color

- **[shadcn/ui](https://ui.shadcn.com)**: the token names the color roles use.
- **[Tailwind CSS](https://tailwindcss.com)**: tokens in plain CSS through `@theme`.
- **[OKLCH](https://oklch.com)**: perceptually uniform color. Contrast is still computed from luminance, because OKLCH lightness does not equal it.
- **[Refactoring UI](https://www.refactoringui.com)** by Adam Wathan and Steve Schoger: hierarchy from size, weight and space, and grouping before borders.

### Platform and accessibility

- **[web-features](https://webstatus.dev)**: the support status behind Baseline, read for every feature in `platform.md`.
- **[WCAG 2.2](https://www.w3.org/TR/WCAG22/)**: the AA floor for contrast, keyboard, focus and target size.
- **[WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/)**: contrast for a single pair by hand.
