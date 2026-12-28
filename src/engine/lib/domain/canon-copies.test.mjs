import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { RunProcess } from "../../../../tests/support/run-process.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";
import { InstructionAssembler } from "./instruction-assembler.mjs";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

const ASSETS = path.join(REPOSITORY_ROOT, "src", "assets");
const ROUTER = "router";
const ROUTER_TEXT = InstructionAssembler.buildMasterInstructions({
  flavor: "lite",
});

const WORKFLOW = "instructions/templates/workflow.md";
const AI_DRIVEN = "instructions/templates/ai-driven.md";
const FAST_LANE = "instructions/templates/fast-lane.md";
const SDG_END = "instructions/commands/sdg-end.md";
const AGENT_ROLES = "instructions/templates/agent-roles.md";
const SESSION_TEMPLATE = "instructions/templates/backlog/session.md";
const TASKS_TEMPLATE = "instructions/templates/backlog/tasks.md";
const IMPACT_MAP_TEMPLATE = "instructions/templates/backlog/impact-map.md";
const SDG_DOCS = "instructions/commands/sdg-docs.md";
const SDG_LAND = "instructions/commands/sdg-land.md";
const SDG_FIX = "instructions/commands/sdg-fix.md";
const TROUBLESHOOT_TEMPLATE = "instructions/templates/backlog/troubleshoot.md";
const CHECKLIST_SOUL = "skills/checklist-soul.md";
const RECALL_COMMAND =
  "run `node .ai/kit/tooling/scripts/recall-backlog.mjs <paths>` on the files";
const REVIEW = "skills/review.md";
const REVIEWER_ADAPTER = "tooling/agents/reviewer.md";
const VERSIONING = "skills/versioning.md";
const CODE_STYLE = "skills/code-style.md";
const NARRATIVE_HEURISTICS =
  "../engine/config/heuristics/narrative-heuristics.mjs";
const LITE_PRINCIPLES = "instructions/flavors/lite/principles.md";
const ESLINT_RECIPE = "tooling/recipes/eslint.md";
const COMMIT_HOOKS_RECIPE = "tooling/recipes/commit-hooks.md";
const GUARDRAILS = "instructions/templates/backlog/guardrails.md";
const GUARDRAILS_HOOK = "tooling/guardrails/guardrails.mjs";
const SDG_UPDATE = "instructions/commands/sdg-update.md";
const CONTEXT_TEMPLATE = "instructions/templates/backlog/context.md";
const README = "../../README.md";
const README_PT = "../../docs/README.pt-BR.md";
const CHEATSHEET = "../../docs/reference/CHEATSHEET.md";
const CONCEPT_GUIDE = "../../docs/concepts/SPEC-DRIVEN-GUIDE.md";
const PROJECT_STRUCTURE = "../../docs/reference/PROJECT-STRUCTURE.md";
const ESLINT_SNIPPET = "tooling/eslint-config/snippet.mjs";
const TOOLING_LINTER_TABLE = "  sdgTestConfig,\n];";
const FORMATTER_ROW = "prettier";
const COMMIT_EXCEPTION =
  "Two exceptions: `edit` on `free` in `.ai/backlog/guardrails.md`, and the local commits of an active AI-Driven run, which its approved package signs off (`workflow.md`, Phase END).";

const NUMBER_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
};

// why: a plant must land where the row looks, so its text occurs exactly once.
const UNIQUE_OCCURRENCE = 1;
const KIT_PREFIX = ".ai/kit/";
const SECTION_REFERENCE =
  /`([\w.-]+\.md)`, `?([A-Z0-9][\w-]*(?: [A-Za-z0-9][\w-]*){0,4})(?![\w-]|\.\w)/g;
// why: a promotion target inside the kit is lost on the next install. Two
// shapes say "write here": a write verb within six words of a kit path,
// unless a negation governs it, and a row of a table whose header says where
// something goes, with a kit path as its target cell. A load or routing table
// with a kit path is not a write, so the header decides.
const KIT_WRITE =
  /(?<!\b(?:never|not|n't)\s+)\b(?:writes?|written|edit(?:s|ed)?|add(?:s|ed)?|append(?:s|ed)?|promote[sd]?|goes|moves?|moved|puts?|saves?|saved|update[sd]?|extend(?:s|ed)?|create[sd]?|insert(?:s|ed)?|document(?:s|ed)?|propose[sd]?)\b(?:\s+[^\s.;|]+){0,6}?\s+`?\.ai\/kit\//i;
const KIT_TARGET_HEADER = /^\|.*\b(?:goes|target|write|promot)/i;
const KIT_TARGET_ROW = /^\|[^|]*\|\s*`?\.ai\/kit\//;
const ASSET_TEXT_FILES = listTextFiles(ASSETS, "");
const REPOSITORY_DOCS = [
  "../../README.md",
  ...listTextFiles(path.join(REPOSITORY_ROOT, "docs"), "../../docs/"),
];

/**
 * why: each entry is a rule an agent stops for, or a name it must write,
 * stated once in its canon file and restated where another reader needs it.
 * `canon-agreement.test.mjs` pins the copies that need parsing; this table
 * pins the rest, one rule per row, so adding a guard is adding a row. A row
 * asserts structure where the text has one (a number, a heading, the last
 * step of a `<rule>` block) and a phrase only where it has none. Each row
 * carries a planted drift, and the second test proves the row can fail.
 */
const CANON_COPIES = [
  {
    rule: "the commit gate and its two exceptions",
    contains: [
      [WORKFLOW, "Then stop until the developer approves that message."],
      [
        WORKFLOW,
        "its approved package signs off local commits on its own branch.",
      ],
      [AGENT_ROLES, COMMIT_EXCEPTION],
      [AGENT_ROLES, "- Every SPEC checklist item passed, each with the output"],
      [VERSIONING, COMMIT_EXCEPTION],
      [SDG_DOCS, "but for the two exceptions of Phase END."],
      [SDG_END, "unless `release` is `free` in `.ai/backlog/guardrails.md`."],
      [
        WORKFLOW,
        "Two exceptions: `edit` on `free` in `.ai/backlog/guardrails.md`, and an AI-Driven run",
      ],
      [
        FAST_LANE,
        "Look at the `edit` row of `.ai/backlog/guardrails.md`: on `free`, show the BRIEF and go on",
      ],
    ],
    plant: [VERSIONING, "Two exceptions:", "One exception, not"],
  },
  {
    rule: "the fast lane's one stop, which approves the change and its commit message",
    contains: [
      [
        FAST_LANE,
        "That ok approves this change and this commit message; a push has its own.",
      ],
      [WORKFLOW, "A fast-lane SPEC carries the message its ok approves."],
      [AI_DRIVEN, "A routine change still takes the fast lane"],
      [
        CONCEPT_GUIDE,
        "The developer's ok approves the change and that message; a push has its own ok.",
      ],
    ],
    plant: [FAST_LANE, "a push has its own.", "and its push."],
  },
  {
    rule: "the fast lane's three steps and its size",
    sameNumber: [
      [FAST_LANE, /up to (\d+) files and about 200 changed lines/],
      [CONCEPT_GUIDE, /up to (\d+) files and about 200 changed lines/],
      [CHEATSHEET, /up to (\d+) files and about 200 lines/],
      [README, /up to (\d+) files and about 200 lines/],
      [README_PT, /até (\d+) arquivos e cerca de 200 linhas/],
    ],
    contains: [
      [FAST_LANE, "## BRIEF: three lines, one stop"],
      [FAST_LANE, "## MAKE: the change and its checks"],
      [FAST_LANE, "## END: close and deliver"],
      [
        FAST_LANE,
        "`writing-soul.md` and `checklist-soul.md` for public text longer than a label",
      ],
      [CONCEPT_GUIDE, "BRIEF   SPEC + PLAN"],
      [CONCEPT_GUIDE, "MAKE    CODE + TEST"],
      [README, "**BRIEF** joins SPEC and PLAN, **MAKE** joins CODE and TEST"],
      [README_PT, "**BRIEF** junta SPEC e PLAN, o **MAKE** junta CODE e TEST"],
      [CONCEPT_GUIDE, "END     END + DELIVERY"],
      [README, "For routine changes,"],
      [README, "For new features,"],
      [README_PT, "Para mudanças de rotina,"],
      [README_PT, "Para funcionalidades novas"],
      [CHEATSHEET, "takes one of two lanes"],
      [CHEATSHEET, "BRIEF, the one stop, then MAKE and END"],
    ],
    lacks: [
      [README, "through the same five phases"],
      [README_PT, "pelas mesmas cinco fases"],
    ],
    plant: [CHEATSHEET, "up to 8 files", "up to 5 files"],
  },
  {
    rule: "what keeps a change out of the fast lane",
    contains: [
      [
        ROUTER,
        "nothing critical (security, performance, data, money, contracts)",
      ],
      [FAST_LANE, "**Nothing critical**: no security"],
      [FAST_LANE, "performance (a hot path, a query, a loop over user data)"],
      [FAST_LANE, "`land:` and `audit:` never enter."],
      [FAST_LANE, "The ok does not carry over."],
      [
        CONCEPT_GUIDE,
        "**What never enters**: security, performance, stored or personal data, money",
      ],
    ],
    plant: [ROUTER, "security, performance, data", "security, data"],
  },
  {
    rule: "the developer's choice of the Spec Lane",
    contains: [
      [ROUTER, "unless `## Mode` says `spec lane`"],
      [FAST_LANE, "write `spec lane, until turned off, <date>,"],
      [SESSION_TEMPLATE, "A `spec lane, until turned off, <date>,"],
    ],
    plant: [SESSION_TEMPLATE, "spec lane, until", "no lane, until"],
  },
  {
    rule: "the release the developer asks for, with its subject, tag and publish",
    contains: [
      [VERSIONING, "`<type>: release v<major.minor.patch> - <description>`"],
      [SDG_END, "`<type>: release v<version> - <description>`"],
      [WORKFLOW, "No cycle bumps the version"],
      [FAST_LANE, "The version waits for a release the developer asks for."],
      [SDG_END, "**A cycle ends in a commit, never in a version.**"],
      [SDG_END, "Run the `bump` command from `context.md` with `auto`"],
      [VERSIONING, '`git tag -a v<version> -m "<subject>"`'],
      [
        VERSIONING,
        "**A release is whole: its tag and its publish, in one step.**",
      ],
      [SDG_END, "Push the branch with its tag, then publish"],
      [VERSIONING, "**A MAJOR waits for a batch.**"],
    ],
    plant: [
      WORKFLOW,
      "No cycle bumps the version",
      "Each cycle bumps the version",
    ],
  },
  {
    rule: "the review trigger",
    contains: [
      [
        REVIEW,
        "running the Review Gate on an [M] or [L] change or one touching auth, data or money",
      ],
      [
        REVIEW,
        "an [M] or [L] change, anything touching auth, data or money, or a change its author is unsure of",
      ],
      [
        WORKFLOW,
        "For an [M] or [L] change, or one touching auth, data or money, a fresh-context review",
      ],
      [
        AGENT_ROLES,
        "For an [M] or [L] change, or one touching auth, data or money, a fresh-context review",
      ],
      [
        CONCEPT_GUIDE,
        "or one its author is unsure of, a fresh-context review runs first",
      ],
      [PROJECT_STRUCTURE, "or one its author is unsure of"],
    ],
    plant: [
      WORKFLOW,
      "For an [M] or [L] change, or one touching auth, data or money,",
      "For an [M] or [L] change,",
    ],
  },
  {
    rule: "the one write to tasks.md before END, a parked AI-Driven epic",
    contains: [
      [
        WORKFLOW,
        "END removes the cycle's item from `tasks.md`, and an AI-Driven epic parks there.",
      ],
      [AI_DRIVEN, "The epic moves to `## Backlog` in `tasks.md`."],
    ],
    plant: [
      WORKFLOW,
      "END removes the cycle's item from `tasks.md`, and an AI-Driven epic parks there.",
      "`tasks.md` is written once, at END.",
    ],
  },
  {
    rule: "the review that stops at an unmet item and the one that reports it",
    contains: [
      [
        REVIEW,
        "In a human review, with the author at hand, stop at the first unmet item",
      ],
      [REVIEW, "An unmet item is a finding in the one report, never a stop"],
      [REVIEWER_ADAPTER, "read only if a hunk raises a question it answers"],
    ],
    lacks: [[REVIEW, "in order. Stop at the first unmet item"]],
    plant: [
      REVIEW,
      "An unmet item is a finding in the one report, never a stop",
      "An unmet item stops the review",
    ],
  },
  {
    rule: "the Circuit Breaker count",
    sameNumber: [
      [WORKFLOW, /Max (\w+) attempts/],
      [WORKFLOW, /the (\d+)(?:st|nd|rd|th) failure stops/],
      [CONCEPT_GUIDE, /The loop: (\w+) failed TESTs/],
      [AGENT_ROLES, /the (\w+) attempts of the Circuit Breaker/],
      [AGENT_ROLES, /; the (\w+) stops the cycle/],
      [AI_DRIVEN, /(\w+) failed attempts park the epic/],
      [WORKFLOW, /So do (\w+) identical errors,/],
      [CONCEPT_GUIDE, /, (\w+) identical errors,/],
      [WORKFLOW, /or (\w+) turns without progress/],
      [CONCEPT_GUIDE, /or (\w+) turns without progress/],
    ],
    plant: [AGENT_ROLES, "the three attempts", "the two attempts"],
  },
  {
    rule: "END writes no Done record",
    contains: [
      [WORKFLOW, "END writes no entry of its own there"],
      [TASKS_TEMPLATE, "A closed cycle is recorded in CHANGELOG and"],
    ],
    lacks: [
      [WORKFLOW, "`## Done`"],
      [TASKS_TEMPLATE, "## Done"],
    ],
    plant: [
      WORKFLOW,
      "END writes no entry of its own there",
      "END writes an entry there",
    ],
  },
  {
    rule: "the title of a conversation, asked again when Phase SPEC opens",
    contains: [
      [ROUTER, "At the first BRIEF or SPEC, title a conversation"],
      [WORKFLOW, "and title the conversation as `AGENTS.md` says."],
    ],
    plant: [WORKFLOW, ", and title the conversation as `AGENTS.md` says", ""],
  },
  {
    rule: "the stop at the end of each gated phase",
    // why: the SPEC may join the stop of the PLAN (2026-12-26), so what holds the
    // developer's word is pinned in each of its two ways, and so is what an
    // answer that is not an ok brings.
    contains: [
      [WORKFLOW, "Its Approval Gate is the only stop before the code."],
      [
        WORKFLOW,
        "An answer that changes a point is not the ok: correct the plan, show it and stop again.",
      ],
      [
        WORKFLOW,
        "when the request touches something critical (security, money, data that cannot be restored). Stop here with the questions",
      ],
      [WORKFLOW, "write no plan before the answer"],
    ],
    lastItem: [
      [WORKFLOW, "PhaseSPEC", "**Approval Gate**: one stop or two."],
      [WORKFLOW, "PhasePLAN", "**Approval Gate**: Stop."],
      [WORKFLOW, "PhaseTEST", "**Review Gate**: Stop."],
      [WORKFLOW, "PhaseEND", "**Session Gate**: Stop"],
    ],
    plant: [
      WORKFLOW,
      "8. **Approval Gate**: Stop.",
      "8. **Approval Gate**: Optional.",
    ],
  },
  {
    rule: "the stop on every routed cycle, after SPEC where the cycle has one",
    everyLine: [
      [ROUTER, /^- `\w+:` → `\.ai\/kit\/commands\/sdg-(?!end\.md)/, / → STOP$/],
      [
        ROUTER,
        /^- `\w+:` → `\.ai\/kit\/commands\/sdg-(?:feat|fix|docs|audit)\.md/,
        / → Execute Phase SPEC → STOP$/,
      ],
    ],
    contains: [
      [ROUTER, "sdg-land.md` → Execute its phases → STOP"],
      [SDG_LAND, "stand in for SPEC and PLAN"],
      [SESSION_TEMPLATE, "or the command's own phase"],
    ],
    plant: [
      ROUTER,
      "sdg-fix.md` → Execute Phase SPEC → STOP",
      "sdg-fix.md` → Execute Phase SPEC",
    ],
  },
  {
    rule: "the Persistence Policy in the router",
    contains: [
      [ROUTER, "Never both. Two copies drift, and only one is in review."],
      [ROUTER, '"Save it to memory" means here too.'],
      [ROUTER, "This file governs how work runs here."],
      [ROUTER, "the developer's global rules and harness habits"],
      [ROUTER, "never skip a stop and never widen the work"],
      [ROUTER, "A limit it sets on cost, privacy or publishing still counts."],
      [ROUTER, "Only the developer's words in this chat do"],
      [
        ROUTER,
        "Precedence: the developer's words in this chat, then this file",
      ],
      [ROUTER, "Memory never authorizes"],
      [ROUTER, "may narrow what an agent does, never widen it."],
    ],
    plant: [ROUTER, "never widen it.", "and widen it."],
  },
  {
    // why: the install finds its own router by this sentence.
    rule: "the sentence that marks the router",
    contains: [[ROUTER, "> All cycle triggers load"]],
    plant: [ROUTER, "All cycle triggers load", "Every trigger loads"],
  },
  {
    rule: "the AI-Driven safety rules",
    contains: [
      [AI_DRIVEN, "Without one, that epic runs guided."],
      [
        AI_DRIVEN,
        "**A readiness check runs before the approval is requested.**",
      ],
      [AI_DRIVEN, "otherwise it waits for its own ok."],
      [AI_DRIVEN, "**Every checklist item starts as failing.**"],
      [
        AI_DRIVEN,
        "The fresh-context review of `review.md` runs on every epic, whatever its size",
      ],
      [AI_DRIVEN, "**The checks run green before each commit**"],
      [AI_DRIVEN, "`ai-driven/<slug>`"],
      [
        AI_DRIVEN,
        "never on the default branch; only the run's closing merge moves it",
      ],
      [AI_DRIVEN, "The version bump waits for the developer"],
      [AI_DRIVEN, "The agent tries no alternative"],
      [AI_DRIVEN, "**Always an impediment**, whatever the package says:"],
      [AI_DRIVEN, "**The run ends on a clean pass.**"],
      [AI_DRIVEN, "at the first clean pass or at the third one"],
      [AI_DRIVEN, "**The run always ends.**"],
      [
        AI_DRIVEN,
        "**A finding opens no epic when its fix touches anything under Always an impediment**",
      ],
      [AI_DRIVEN, "**What still needs the developer parks**"],
      [
        AI_DRIVEN,
        "auth, secrets, permissions, personal data or money found during CODE that the SPEC did not foresee",
      ],
      [AI_DRIVEN, "a destructive or irreversible operation"],
      [AI_DRIVEN, "a new dependency, or a major version upgrade"],
      [
        AI_DRIVEN,
        "a change to governance the developer did not approve by name",
      ],
      [AI_DRIVEN, "the tests and ceilings that guard the rules"],
      [
        AI_DRIVEN,
        "the scripts they run, the manifest, the managed `.gitignore` block",
      ],
      [AI_DRIVEN, "A change that loosens a gate parks even then"],
      [AI_DRIVEN, "a file outside the epic's impact map"],
      [AI_DRIVEN, "a public contract broken"],
      [AI_DRIVEN, "a deliberate blocker: a denied permission, a refused check"],
      [
        AI_DRIVEN,
        "**Push, publish, release and a merge outside a run** wait for the developer's ok",
      ],
      [AI_DRIVEN, "`git merge --ff-only ai-driven/<slug>`"],
      [
        AI_DRIVEN,
        "A merge that cannot fast-forward stops the run for the developer",
      ],
      [AI_DRIVEN, "## The final report"],
      [
        AI_DRIVEN,
        "**Each cycle still opens with its own package and its one approval.**",
      ],
      [AI_DRIVEN, "authorizes nothing by itself"],
      [
        AI_DRIVEN,
        "**`## Mode` in `session.md` is the one place the mode lives**",
      ],
      [AI_DRIVEN, "**A developer message turns it off**"],
      [AI_DRIVEN, "`ai-driven, this run` or `ai-driven, until turned off`"],
      [
        AI_DRIVEN,
        "`guided`, `spec-driven`, or a plain request to turn the mode off",
      ],
      [AI_DRIVEN, "an `until turned off` line stays"],
      [AI_DRIVEN, "A `this run` line leaves `## Mode` after the merge"],
      [
        SESSION_TEMPLATE,
        "removed on one or with the final report of a `this run` line",
      ],
      [AGENT_ROLES, "or, in an AI-Driven run, parks the epic"],
    ],
    plant: [
      AI_DRIVEN,
      "**Every checklist item starts as failing.**",
      "**Every checklist item starts as passed.**",
    ],
  },
  {
    rule: "the git hooks of a run's worktree",
    contains: [
      [
        AI_DRIVEN,
        "**The worktree of a run gets its git hooks before the first commit.**",
      ],
      [AI_DRIVEN, "`git config core.hooksPath`"],
      [AI_DRIVEN, "copy it from the main checkout"],
    ],
    plant: [
      AI_DRIVEN,
      "before the first commit.**",
      "after the first commit.**",
    ],
  },
  {
    rule: "the sections the agent writes in the backlog templates",
    headings: [
      [SESSION_TEMPLATE, "## Now"],
      [SESSION_TEMPLATE, "## Mode"],
      [SESSION_TEMPLATE, "## Active"],
      [SESSION_TEMPLATE, "## Decision Log"],
      [TASKS_TEMPLATE, "## Backlog"],
      [TASKS_TEMPLATE, "### Decided against"],
    ],
    contains: [
      [AI_DRIVEN, "the Decided against list excluded"],
      [AI_DRIVEN, "goes into `## Decision Log`"],
      [WORKFLOW, "`## Active` in `.ai/backlog/session.md`"],
    ],
    plant: [TASKS_TEMPLATE, "### Decided against", "### Rejected"],
  },
  {
    rule: "the impact map sections Phase PLAN requires",
    sameSections: [[WORKFLOW, "**Impact Map**", IMPACT_MAP_TEMPLATE]],
    plant: [IMPACT_MAP_TEMPLATE, "`## Tests at Risk`", "`## Tests`"],
  },
  {
    rule: "the release default",
    lacks: [
      [VERSIONING, "default for new projects"],
      [VERSIONING, "`manual` (opt-in)"],
    ],
    contains: [
      [VERSIONING, "### `derived` (recommended for teams)"],
      [VERSIONING, "### `manual` (the default)"],
      [SDG_LAND, "Default to `manual` when the answer is unclear"],
      [WORKFLOW, "Absent key reads as `manual`."],
    ],
    plant: [
      VERSIONING,
      "(recommended for teams)",
      "(default for new projects)",
    ],
  },
  {
    rule: "the CHANGELOG heading the docs cycle writes and the bump emits",
    contains: [
      [SDG_DOCS, "`## [X.Y.Z] - YYYY-MM-DD`, the heading the bump writes"],
      ["tooling/scripts/bump.mjs", "## [${version}] - ${releaseDate}"],
    ],
    plant: [
      SDG_DOCS,
      "`## [X.Y.Z] - YYYY-MM-DD`",
      "`## [vX.Y.Z] - YYYY-MM-DD`",
    ],
  },
  {
    rule: "the ESLint rules the snippet configures and the table of its recipe",
    sameNames: [
      [
        [ESLINT_RECIPE, (text) => readTableNames(text, TOOLING_LINTER_TABLE)],
        [ESLINT_SNIPPET, readConfiguredRules],
      ],
    ],
    lacks: [[CODE_STYLE, "## Linter-enforced"]],
    plant: [ESLINT_SNIPPET, "'local/no-inline-assert': 'error',", ""],
  },
  {
    rule: "no canon line that sends a write into the kit, which every install rewrites",
    noLine: [
      [
        [ROUTER, ...ASSET_TEXT_FILES],
        KIT_WRITE,
        "a write verb names a kit path",
      ],
    ],
    noTableRow: [
      [[ROUTER, ...ASSET_TEXT_FILES], KIT_TARGET_HEADER, KIT_TARGET_ROW],
    ],
    plant: [
      SDG_DOCS,
      "| `## Decisions` in `.ai/backlog/context.md`, under that class name",
      "| `.ai/kit/skills/lexicon/<language>.md`, under that class name",
    ],
  },
  {
    rule: "the promotion targets the voice checklist and the docs cycle name",
    contains: [
      [
        CHECKLIST_SOUL,
        "went up into `## Decisions` in `.ai/backlog/context.md`",
      ],
      [
        CHECKLIST_SOUL,
        "into the source instead, `src/assets/skills/writing-soul.md` and `src/assets/skills/lexicon/`",
      ],
      [
        SDG_DOCS,
        "`## Decisions` in `.ai/backlog/context.md`, as a class plus the test",
      ],
      [
        SDG_DOCS,
        "the target is the source, `src/assets/skills/writing-soul.md` and `src/assets/skills/lexicon/`",
      ],
    ],
    lacks: [[CHECKLIST_SOUL, "went up into `writing-soul.md` or"]],
    plant: [
      CHECKLIST_SOUL,
      "went up into `## Decisions` in `.ai/backlog/context.md`",
      "went up into `writing-soul.md`",
    ],
  },
  {
    rule: "the troubleshoot entries a fix recalls, never the whole file",
    contains: [
      [SDG_FIX, `${RECALL_COMMAND} the incident touches`],
      [WORKFLOW, `${RECALL_COMMAND} in play`],
      [TROUBLESHOOT_TEMPLATE, "Never loaded whole"],
    ],
    lacks: [
      [SDG_FIX, "`.ai/backlog/troubleshoot.md` when it exists"],
      [TROUBLESHOOT_TEMPLATE, "whole during `fix:`"],
    ],
    plant: [
      SDG_FIX,
      "then run `node .ai/kit/tooling/scripts/recall-backlog.mjs <paths>` on the files the incident touches and read the `troubleshoot.md` entries it prints",
      "and `.ai/backlog/troubleshoot.md` when it exists",
    ],
  },
  {
    rule: "one banned-name list, the one in code-style.md, in the heuristic",
    sameNames: [
      [
        [CODE_STYLE, (text) => readBannedNames(text, "Banned abbreviations")],
        [NARRATIVE_HEURISTICS, readHeuristicAbbreviations],
      ],
    ],
    plant: [NARRATIVE_HEURISTICS, '  "fn",\n', ""],
  },
  {
    rule: "every `file.md`, Name reference, which resolves to a heading, a rule or a table row",
    sectionRefs: [ROUTER, ...ASSET_TEXT_FILES],
    plant: [
      LITE_PRINCIPLES,
      "`code-style.md`, Security first included",
      "`code-style.md`, Reliability included",
    ],
  },
  {
    rule: "the final report of an AI-Driven run, read from its commits",
    contains: [
      [
        AI_DRIVEN,
        "It reads the delivered epics from the run's commits (`git log <old tip>..<new tip>`), not from `tasks.md`",
      ],
    ],
    plant: [AI_DRIVEN, "from the run's commits", "from `## Done`"],
  },
  {
    rule: "the ceiling raise the developer approves by name",
    contains: [
      [
        AI_DRIVEN,
        "A byte or count ceiling may rise for measured growth when the developer approves that raise by name",
      ],
      [AI_DRIVEN, "the commit carries `Ceiling-Approved: <CONSTANT>`"],
      [
        PROJECT_STRUCTURE,
        "unless a commit since carries `Ceiling-Approved: <CONSTANT>`",
      ],
    ],
    plant: [AI_DRIVEN, "approves that raise by name", "approves the run"],
  },
  {
    // why: an agent once refused a push its developer had authorized, since the
    // canon said a push was never the agent's. No text may say that again.
    rule: "the developer's ok, which always opens the action",
    contains: [
      [GUARDRAILS, "**Your ok is enough.**"],
      [GUARDRAILS, "never hands the command back to you"],
      [GUARDRAILS_HOOK, "do not hand the command to them"],
      [ROUTER, "you do it, never hand it back"],
      [AI_DRIVEN, "the agent does them itself and reports them"],
      [VERSIONING, "Once the developer's ok covers it, the agent runs both"],
    ],
    plant: [
      GUARDRAILS,
      "never hands the command back",
      "hands the command back",
    ],
  },
  {
    rule: "the Scope-Map trailer the final report reads",
    contains: [
      [
        AI_DRIVEN,
        "The distinct `Scope-Map` values the run's commits carry, and any run commit that carries none.",
      ],
      [COMMIT_HOOKS_RECIPE, "it adds the `Scope-Map` trailer"],
    ],
    plant: [AI_DRIVEN, ", and any run commit that carries none", ""],
  },
  {
    rule: "the gate command a project declares",
    contains: [
      [CONTEXT_TEMPLATE, "gate: [the full CI gate"],
      [AI_DRIVEN, "and its `gate` command where it declares one"],
      [PROJECT_STRUCTURE, "`build`, `gate`, `release`"],
    ],
    plant: [
      CONTEXT_TEMPLATE,
      "gate: [the full CI gate",
      "ci: [the full CI gate",
    ],
  },
  {
    rule: "the files init writes outside .ai/",
    contains: [
      [SDG_UPDATE, "the `AGENTS.sdg.md` sidecar"],
      [PROJECT_STRUCTURE, "the governance goes to `AGENTS.sdg.md`"],
      [SDG_UPDATE, "the managed block of `.gitignore`"],
      [PROJECT_STRUCTURE, "also writes the managed block of `.gitignore`"],
      [PROJECT_STRUCTURE, "a managed block in `.gitattributes` with LF"],
      [
        SDG_UPDATE,
        "the `CLAUDE.md` pointer, and the kit's hooks in an app's settings file",
      ],
      [
        PROJECT_STRUCTURE,
        "A pointer an earlier release left behind is removed",
      ],
      [SDG_UPDATE, "the `npm test` line of `.husky/pre-push`"],
      [PROJECT_STRUCTURE, "an `npm test` line to `.husky/pre-push`"],
    ],
    lacks: [[README, "The one write outside `.ai/`"]],
    plant: [
      PROJECT_STRUCTURE,
      "A pointer an earlier release left behind is removed",
      "A pointer an earlier release left behind stays",
    ],
  },
  {
    rule: "who enforces what the linter covers",
    contains: [
      [
        CODE_STYLE,
        "ESLint enforces part of this, not the `audit`, once wired:",
      ],
    ],
    lacks: [[CODE_STYLE, "No gate check needed."]],
    plant: [
      CODE_STYLE,
      "ESLint enforces part of this, not the `audit`",
      "These run before the agent sees the code",
    ],
  },
  {
    rule: "the words that turn the AI-Driven mode on and off",
    contains: [
      [AI_DRIVEN, "such as `ai-driven on`"],
      [
        AI_DRIVEN,
        "`guided`, `spec-driven`, or a plain request to turn the mode off",
      ],
      [CONCEPT_GUIDE, "say `ai-driven on`"],
      [CONCEPT_GUIDE, "and `guided` or `spec-driven` turns it off"],
      [CHEATSHEET, "| `ai-driven on`"],
      [CHEATSHEET, "| `guided` or `spec-driven`"],
    ],
    plant: [CHEATSHEET, "| `guided` or `spec-driven`", "| `guided`"],
  },
  {
    rule: "the update request, plan first and a major only by name",
    contains: [
      [
        SDG_UPDATE,
        "Run `npx spec-driven-guide@latest update`. It writes nothing and prints the plan",
      ],
      [
        SDG_UPDATE,
        "**A major version applies only on a message that names it**",
      ],
      [README, "It shows the plan and waits for you."],
      [README, "A **major** waits for a message that names it."],
      [README_PT, "Uma **major** espera uma mensagem que a nomeie."],
      [
        CHEATSHEET,
        "The agent runs `npx spec-driven-guide@latest update`, shows the plan and stops.",
      ],
      [CHEATSHEET, "a major version only on a message that names it"],
      [
        PROJECT_STRUCTURE,
        "It runs `npx spec-driven-guide@latest update`, which prints the plan and writes nothing",
      ],
      [PROJECT_STRUCTURE, "a major version only on a message that names it"],
    ],
    plant: [CHEATSHEET, "shows the plan and stops.", "applies it."],
  },
  {
    rule: "every kit path the canon and the router name",
    kitPaths: [ROUTER, ...ASSET_TEXT_FILES, ...REPOSITORY_DOCS],
    plant: [ROUTER, ".ai/kit/skills/review.md", ".ai/kit/skills/reviews.md"],
  },
];

describe("canon copies", () => {
  for (const entry of CANON_COPIES) {
    it(`keeps ${entry.rule} in agreement`, () => {
      const expectedGaps = [];
      const actualGaps = findCanonGaps(entry, readCanon, existsInAssets);

      assert.deepEqual(actualGaps, expectedGaps);
    });

    it(`reports a planted drift in ${entry.rule}`, () => {
      const [plantFile, original, planted] = entry.plant;
      const actualIsUniquePlant =
        countOccurrences(readCanon(plantFile), original) === UNIQUE_OCCURRENCE;

      const readPlanted = (key) =>
        key === plantFile
          ? readCanon(key).replace(original, planted)
          : readCanon(key);

      const plantedGaps = findCanonGaps(entry, readPlanted, existsInAssets);
      const actualDidReport = plantedGaps.length > 0;
      const expectedTrue = true;

      assert.equal(
        actualIsUniquePlant,
        expectedTrue,
        `the plant text is not unique in ${plantFile}`,
      );

      assert.equal(
        actualDidReport,
        expectedTrue,
        "the planted drift went unnoticed",
      );
    });

    const pinnedPhrases = [
      ...(entry.contains ?? []).map(([key, phrase]) => ({
        key,
        phrase,
        plant: removePhrase,
      })),
      ...(entry.lacks ?? []).map(([key, phrase]) => ({
        key,
        phrase,
        plant: addPhrase,
      })),
    ];

    if (pinnedPhrases.length > 0) {
      it(`reports each pinned phrase of ${entry.rule}, planted on its own`, () => {
        const expectedSilentPlants = [];
        const actualSilentPlants = pinnedPhrases
          .filter(({ key, phrase, plant }) => {
            const readPlanted = (readKey) =>
              readKey === key
                ? plant(readCanon(readKey), phrase, readKey)
                : readCanon(readKey);

            const plantedGaps = findCanonGaps(
              entry,
              readPlanted,
              existsInAssets,
            );

            const isSilent = plantedGaps.length === 0;
            return isSilent;
          })
          .map(({ key, phrase }) => `${key}: "${phrase}"`);

        assert.deepEqual(actualSilentPlants, expectedSilentPlants);
      });
    }
  }
});

describe("the lint command of sdg-end.md", () => {
  it("reports a hit in the entry that waits, and none from an earlier release", async () => {
    const changelogText =
      '# Changelog\n\n## [Unreleased]\n\n- **It\'s a "quoted" entry.**\n  - It leverages a cache.\n\n## [1.0.0]\n\n- A queue \u2014 fast.\n';

    const { stdout } = await runEndLint(changelogText);

    const expected = [true, false];
    const actual = ["Banned jargon", "Banned punctuation"].map((term) =>
      stdout.includes(term),
    );

    assert.deepEqual(actual, expected);
  });
});

/**
 * why: END reads silence as a pass, so the command runs here as the file gives
 * it, over an entry with quotes and line breaks.
 */
async function runEndLint(changelogText) {
  const [, command] = readCanon(SDG_END).match(/^node (.+--unreleased)$/m);
  const projectRoot = TemporaryDirectory.make("sdg-end-lint-");
  const kitRoot = path.join(projectRoot, ".ai", "kit");

  for (const folder of ["tooling", "skills/lexicon"]) {
    fileSystem.cpSync(path.join(ASSETS, folder), path.join(kitRoot, folder), {
      recursive: true,
    });
  }

  fileSystem.writeFileSync(
    path.join(projectRoot, "CHANGELOG.md"),
    changelogText,
  );

  const outcome = await RunProcess.runChecked(
    process.execPath,
    command.split(" "),
    {
      cwd: projectRoot,
    },
  );

  return outcome;
}

/**
 * why: a phrase pinned twice in one file still passes with one copy gone,
 * so its generated plant stays silent and the row must pin a longer phrase.
 */
function removePhrase(text, phrase) {
  const plantedText = text.replace(phrase, "");
  return plantedText;
}

/**
 * why: a JSON file must still parse with the phrase in it, so the phrase goes
 * inside its first string value; any other file gets it as a line of its own.
 */
function addPhrase(text, phrase, key) {
  const isJson = key.endsWith(".json");
  const plantedText = isJson
    ? text.replace('": "', `": "${phrase} `)
    : `${text}\n${phrase}\n`;

  return plantedText;
}

function readCanon(key) {
  if (key === ROUTER) {
    return ROUTER_TEXT;
  }

  const content = fileSystem.readFileSync(path.join(ASSETS, key), "utf8");
  return content;
}

function countOccurrences(text, phrase) {
  const occurrences = text.split(phrase).length - 1;
  return occurrences;
}

function existsInAssets(relativePath) {
  const doesExist = fileSystem.existsSync(path.join(ASSETS, relativePath));
  return doesExist;
}

/**
 * why: a kit path can sit in any text the kit ships (a hook's message, a
 * config comment) or in the docs a developer follows, not only in markdown.
 */
function listTextFiles(rootDirectory, keyPrefix) {
  const textFiles = fileSystem
    .readdirSync(rootDirectory, { recursive: true })
    .filter((relativePath) => /\.(md|mjs|json|toml|ya?ml)$/.test(relativePath))
    .map((relativePath) => keyPrefix + relativePath.split(path.sep).join("/"))
    .sort();

  return textFiles;
}

/**
 * why: the reader and the existence check are injected, so the planted test
 * runs the same checker on altered text and the real test on the files.
 */
function findCanonGaps(entry, read, exists) {
  const gaps = [
    ...findMissingPhrases(entry.contains ?? [], read),
    ...findPresentPhrases(entry.lacks ?? [], read),
    ...findNumberDisagreement(entry.sameNumber ?? [], read),
    ...findLastItemGaps(entry.lastItem ?? [], read),
    ...findLineGaps(entry.everyLine ?? [], read),
    ...findForbiddenLines(entry.noLine ?? [], read),
    ...findForbiddenTableRows(entry.noTableRow ?? [], read),
    ...findHeadingGaps(entry.headings ?? [], read),
    ...findSectionGaps(entry.sameSections ?? [], read),
    ...findUnresolvedKitPaths(entry.kitPaths ?? [], read, exists),
    ...findNameSetGaps(entry.sameNames ?? [], read),
    ...findUnresolvedSectionRefs(entry.sectionRefs ?? [], read),
  ];

  return gaps;
}

function findMissingPhrases(claims, read) {
  const gaps = claims
    .filter(([key, phrase]) => !read(key).includes(phrase))
    .map(([key, phrase]) => `${key}: missing "${phrase}"`);

  return gaps;
}

function findPresentPhrases(claims, read) {
  const gaps = claims
    .filter(([key, phrase]) => read(key).includes(phrase))
    .map(([key, phrase]) => `${key}: still says "${phrase}"`);

  return gaps;
}

function findNumberDisagreement(claims, read) {
  const readings = claims.map(([key, pattern]) => {
    const captured = read(key).match(pattern)?.[1];
    const value = captured === undefined ? Number.NaN : readNumber(captured);

    const reading = { key, pattern, value };
    return reading;
  });

  const unreadable = readings
    .filter((reading) => Number.isNaN(reading.value))
    .map((reading) => `${reading.key}: no number at ${reading.pattern}`);

  const values = new Set(
    readings
      .map((reading) => reading.value)
      .filter((value) => !Number.isNaN(value)),
  );

  const disagreement =
    values.size > 1 ? [`copies disagree: ${[...values].join(" vs ")}`] : [];

  const gaps = [...unreadable, ...disagreement];
  return gaps;
}

function readNumber(captured) {
  const lowered = captured.toLowerCase();
  const value = NUMBER_WORDS[lowered] ?? Number(lowered);
  return value;
}

function findLastItemGaps(claims, read) {
  const gaps = claims.flatMap(([key, ruleName, phrase]) => {
    const block = read(key).match(
      new RegExp(`<rule name="${ruleName}">([\\s\\S]*?)</rule>`),
    )?.[1];

    const lastItem = (block ?? "")
      .split("\n")
      .filter((line) => /^\d+\. /.test(line))
      .at(-1);

    const hasStop = lastItem?.replace(/^\d+\. /, "").startsWith(phrase);
    const ruleGaps = hasStop
      ? []
      : [`${key}: ${ruleName} no longer ends in "${phrase}"`];

    return ruleGaps;
  });

  return gaps;
}

function findLineGaps(claims, read) {
  const gaps = claims.flatMap(([key, selector, requirement]) => {
    const selectedLines = read(key)
      .split("\n")
      .filter((line) => selector.test(line));

    const failingLines = selectedLines.filter(
      (line) => !requirement.test(line),
    );

    const lineGaps =
      selectedLines.length === 0
        ? [`${key}: no line matches ${selector}`]
        : failingLines.map((line) => `${key}: "${line}" lacks ${requirement}`);

    return lineGaps;
  });

  return gaps;
}

function findForbiddenLines(claims, read) {
  const gaps = claims.flatMap(([keys, pattern, label]) =>
    keys.flatMap((key) =>
      read(key)
        .split("\n")
        .filter((line) => pattern.test(line))
        .map((line) => `${key}: ${label}: "${line.trim().slice(0, 80)}"`),
    ),
  );

  return gaps;
}

/**
 * why: a table maps a case to a target in its rows, so the write verb sits in
 * the header, never in the row that names the kit path.
 */
function findForbiddenTableRows(claims, read) {
  const gaps = claims.flatMap(([keys, headerPattern, rowPattern]) =>
    keys.flatMap((key) => {
      const lines = read(key).split("\n");

      const keyGaps = lines
        .map((line, index) => ({ line, header: readTableHeader(lines, index) }))
        .filter(
          ({ line, header }) =>
            rowPattern.test(line) && headerPattern.test(header),
        )
        .map(
          ({ line }) =>
            `${key}: a target table row names a kit path: "${line.trim().slice(0, 80)}"`,
        );

      return keyGaps;
    }),
  );

  return gaps;
}

function readTableHeader(lines, rowIndex) {
  let headerIndex = rowIndex;

  while (headerIndex > 0 && lines[headerIndex - 1].startsWith("|")) {
    headerIndex -= 1;
  }

  const header = lines[headerIndex];
  return header;
}

function findHeadingGaps(claims, read) {
  const gaps = claims
    .filter(([key, heading]) => !read(key).split("\n").includes(heading))
    .map(([key, heading]) => `${key}: no "${heading}" heading`);

  return gaps;
}

function findSectionGaps(claims, read) {
  const gaps = claims.flatMap(([canonKey, lineMarker, copyKey]) => {
    const canonLine = read(canonKey)
      .split("\n")
      .find((line) => line.includes(lineMarker));

    const sectionNames = [
      ...(canonLine ?? "").matchAll(/`(#{2,3} [^`]+)`/g),
    ].map((match) => match[1]);

    const copyText = read(copyKey);
    const missingNames = sectionNames.filter(
      (name) => !copyText.includes(name),
    );

    const sectionGaps =
      sectionNames.length === 0
        ? [`${canonKey}: "${lineMarker}" names no section`]
        : missingNames.map((name) => `${copyKey}: missing "${name}"`);

    return sectionGaps;
  });

  return gaps;
}

/**
 * why: a route to a file the CLI never installs fails silently, since the
 * agent reads nothing and carries on. The mapping is the one `kit-emission`
 * writes: `commands/` sits under `instructions/` in the source, and every
 * other path, `instructions/flavors/<name>/` included, sits where it does in
 * the kit. A path with a placeholder is skipped.
 */
function findUnresolvedKitPaths(keys, read, exists) {
  const gaps = keys.flatMap((key) =>
    [...read(key).matchAll(/\.ai\/kit\/[\w./<>*-]*/g)]
      .map((match) => match[0].replace(/\.+$/, ""))
      .filter((kitPath) => !/[<*]/.test(kitPath))
      .flatMap((kitPath) =>
        resolveKitSources(kitPath)
          .filter((sourcePath) => !exists(sourcePath))
          .map(() => `${key}: ${kitPath} resolves to no source`),
      ),
  );

  const uniqueGaps = [...new Set(gaps)];
  return uniqueGaps;
}

function resolveKitSources(kitPath) {
  const relativePath = kitPath.slice(KIT_PREFIX.length);

  if (relativePath.startsWith("commands/")) {
    const commandSources = [`instructions/${relativePath}`];
    return commandSources;
  }

  const directSources = [relativePath];
  return directSources;
}

/**
 * why: the ESLint table had drifted to five rows in the tooling README while
 * the snippet configured nine rules. The snippet is the one that runs, so
 * the recipe lists exactly what it configures (plus the formatter, which is
 * a plugin, not a rule).
 */
function findNameSetGaps(claims, read) {
  const gaps = claims.flatMap(
    ([[leftKey, readLeft], [rightKey, readRight]]) => {
      const leftNames = readLeft(read(leftKey)).filter(
        (name) => name !== FORMATTER_ROW,
      );

      const rightNames = new Set(
        readRight(read(rightKey)).filter((name) => name !== FORMATTER_ROW),
      );

      const leftSet = new Set(leftNames);

      const missingRight = leftNames
        .filter((name) => !rightNames.has(name))
        .map((name) => `${rightKey}: lacks "${name}" that ${leftKey} lists`);

      const missingLeft = [...rightNames]
        .filter((name) => !leftSet.has(name))
        .map((name) => `${leftKey}: lacks "${name}" that ${rightKey} lists`);

      const emptyGap =
        leftNames.length === 0 ? [`${leftKey}: no rule names found`] : [];

      const setGaps = [...emptyGap, ...missingRight, ...missingLeft];
      return setGaps;
    },
  );

  return gaps;
}

function readTableNames(text, marker) {
  const markerIndex = text.indexOf(marker);

  if (markerIndex === -1) {
    const noTable = [];
    return noTable;
  }

  const afterMarker = text.slice(markerIndex);
  const lines = afterMarker.split("\n");
  const tableStart = lines.findIndex((line) => line.startsWith("|"));
  const tableLines = lines.slice(tableStart + 2);
  const tableEnd = tableLines.findIndex((line) => !line.startsWith("|"));

  const names = (tableEnd === -1 ? tableLines : tableLines.slice(0, tableEnd))
    .map((row) => row.match(/^\| `([\w/.-]+)/)?.[1])
    .filter(Boolean);

  return names;
}

/**
 * why: `code-style.md` is the one banned-name list, and the heuristic's copy had
 * drifted from it, so the copy is read and compared. A name after "→" is the
 * replacement, not a banned name.
 */
function readBannedNames(text, label) {
  const line = text
    .split("\n")
    .find((candidate) => candidate.startsWith(`- **${label}**`));

  if (line === undefined) {
    throw new Error(`code-style.md has no "${label}" line to read`);
  }

  const names = [...line.matchAll(/(?<!→ )`(\w+)`/g)].map((match) => match[1]);
  return names;
}

function readHeuristicAbbreviations(text) {
  const listText =
    text.match(/const BANNED_ABBREVIATIONS = \[([\s\S]*?)\]/)?.[1] ?? "";

  const names = [...listText.matchAll(/"(\w+)"/g)].map((match) => match[1]);
  return names;
}

/**
 * why: a reference such as "`workflow.md`, Phase END" sends the agent to a
 * section by name. The flavor files said "Inherits Security, Reliability,
 * Narrative" from a skill with no such sections. A reference resolves when
 * its words equal a section's (a heading, the heading's text before a colon,
 * a rule name, the first cell of a table's data row), or when the shorter of
 * the two has at least two words and is a prefix of the longer, so "Phase"
 * or "Security" alone never resolves a longer name. Only the shape
 * "`file.md`, Name" is read; an unquoted file name is not seen.
 */
function findUnresolvedSectionRefs(keys, read) {
  const gaps = keys.flatMap((key) =>
    [...read(key).matchAll(SECTION_REFERENCE)].flatMap((match) => {
      const [, fileName, sectionName] = match;
      const targetKeys = resolveReferencedFile(fileName);
      const referenceWords = splitWords(sectionName);

      const isResolved = targetKeys.some((targetKey) =>
        readSectionNames(read(targetKey)).some((name) =>
          isWordPrefixPair(splitWords(name), referenceWords),
        ),
      );

      const referenceGaps = isResolved
        ? []
        : [`${key}: "${fileName}", ${sectionName} names no section`];

      return referenceGaps;
    }),
  );

  const uniqueGaps = [...new Set(gaps)];
  return uniqueGaps;
}

function resolveReferencedFile(fileName) {
  if (fileName === "AGENTS.md") {
    const routerKeys = [ROUTER];
    return routerKeys;
  }

  const targetKeys = ASSET_TEXT_FILES.filter(
    (key) => key.split("/").at(-1) === fileName,
  );

  return targetKeys;
}

function readSectionNames(text) {
  const headings = [...text.matchAll(/^#+\s+(.+)$/gm)].map((match) => match[1]);
  const headingNames = headings.map((heading) => heading.split(":")[0]);
  const ruleNames = [...text.matchAll(/<rule(?:set)? name="(\w+)">/g)].map(
    (match) => match[1],
  );

  const tableLabels = readDataRowLabels(text);

  const sectionNames = [
    ...headings,
    ...headingNames,
    ...ruleNames,
    ...tableLabels,
  ];

  return sectionNames;
}

function readDataRowLabels(text) {
  const lines = text.split("\n");

  const labels = lines
    .filter(
      (line, index) =>
        line.startsWith("|") &&
        index >= 2 &&
        lines[index - 1].startsWith("|") &&
        !/^\|\s*:?-/.test(line),
    )
    .map((line) => line.match(/^\|\s*([^|]+?)\s*\|/)?.[1])
    .filter(Boolean);

  return labels;
}

function splitWords(name) {
  const words = name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  return words;
}

function isWordPrefixPair(sectionWords, referenceWords) {
  const shorter =
    sectionWords.length <= referenceWords.length
      ? sectionWords
      : referenceWords;

  const longer = shorter === sectionWords ? referenceWords : sectionWords;
  const isPrefix =
    shorter.length > 0 &&
    shorter.every((word, index) => word === longer[index]);

  const isEqual = isPrefix && shorter.length === longer.length;

  const isPrefixPair = isEqual || (isPrefix && shorter.length >= 2);
  return isPrefixPair;
}

function readConfiguredRules(text) {
  const configuredRules = [
    ...text.matchAll(/^\s+'?([\w/-]+)'?: \[?\s*'(?:error|warn)'/gm),
  ].map((match) => match[1]);

  return configuredRules;
}
