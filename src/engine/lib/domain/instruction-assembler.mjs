/**
 * Instruction Assembler: Builds and writes the final master instructions.
 * Assembles agent config files and the project manifest.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { DisplayUtils } from "../core/display-utils.mjs";
import { ManifestUtils } from "./manifest-utils.mjs";
import { FsUtils } from "../core/fs-utils.mjs";
import { TextDedent } from "../core/text-dedent.mjs";
import { KitEmission } from "./kit-emission.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const { displayName } = DisplayUtils;
const { dedent } = TextDedent;
const { computeHashes, isPackageOnlyAsset, loadManifest } = ManifestUtils;
const { getDirname, writeJsonAtomic, safeReadJson } = FsUtils;
const { resolveKitPath } = KitEmission;

const __dirname = getDirname(import.meta.url);
const SOURCE_INSTRUCTIONS = path.join(
  __dirname,
  "../../..",
  "assets",
  "instructions",
);

const SOURCE_TOOLING = path.join(__dirname, "../../..", "assets", "tooling");

// Ownership markers: the canonical title line each generated file always
// carries. Their absence means the developer wrote the file, so we leave it.
const AGENTS_SENTINEL = "# Staff Engineer: Governance Command Center";

/**
 * why: both titles carried an em dash until the punctuation sweep replaced it.
 * A project installed before that release still holds the old line on disk, and
 * matching only the current sentinel would read it as a file the developer
 * wrote, emitting a sidecar instead of the update the developer asked for.
 * The em dash below is stored data, not prose, and stays for that reason.
 */
const LEGACY_SENTINELS = ["# Staff Engineer — Governance Command Center"];

/**
 * why: earlier releases wrote a `CLAUDE.md` whose only job was `@AGENTS.md`.
 * Claude Code now reads `AGENTS.md` itself, but only while no `CLAUDE.md`
 * exists, so the pointer the CLI left behind is what would stand between them.
 * These titles identify that pointer for removal; nothing writes them anymore.
 */
const CLAUDE_POINTER_SENTINELS = [
  "# SDG Agents: Claude Code Governance",
  "# SDG Agents — Claude Code Governance",
];
// why: Claude Code reads any of these instead of `AGENTS.md`, and loads them
// together, so one import among them is enough.
const CLAUDE_FILES = ["CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md"];
const AGENTS_NAME = "AGENTS.md";
const AGENTS_SIDECAR_NAME = "AGENTS.sdg.md";
const SIDECAR_POINTER = `Read \`${AGENTS_SIDECAR_NAME}\` first and follow it.`;
// why: a developer may merge the router into their own file instead of
// pointing at the sidecar. Naming a path of the kit is no merge, so the mark is
// a sentence only the router says.
const MERGED_ROUTER_MARK = "All cycle triggers load";
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const CODE_FENCE =
  /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[`~]*[ \t]*$|(?![\s\S]))/gm;
const CODE_SPAN = /(`+)[^\n]*?\1/g;
const MAXIMUM_IMPORT_HOPS = 4;

const PARTNER_LANGUAGE =
  "Write to each developer in the language they write in.";

/**
 * Canonical skill catalog: single source of truth for AGENTS.md rendering.
 * All skills are always listed; the agent self-filters per task domain via the
 * category header ("Backend", "Frontend", "Surgical"). Stack specificity now
 * lives in `.ai/backlog/stack.md`, declared by the developer during `land:`.
 */
const SKILL_CATALOG = [
  {
    path: ".ai/kit/skills/code-style.md",
    category: "core",
    description: "code style",
  },
  {
    path: ".ai/kit/instructions/competencies/delivery.md",
    category: "delivery",
    description: "BFF envelope + Frontend contract execution",
  },
  {
    path: ".ai/kit/skills/api-design.md",
    category: "backend",
    description: "API Design",
  },
  {
    path: ".ai/kit/skills/data-access.md",
    category: "backend",
    description: "DB layer",
  },
  {
    path: ".ai/kit/skills/sql-style.md",
    category: "backend",
    description: "SQL queries",
  },
  {
    path: ".ai/kit/skills/ci-cd.md",
    category: "backend",
    description: "Pipelines & deploy",
  },
  {
    path: ".ai/kit/skills/cloud.md",
    category: "backend",
    description: "Cloud & Containers",
  },
  {
    path: ".ai/kit/skills/ui-ux.md",
    category: "frontend",
    description: "design system, writing voice",
  },
  {
    path: ".ai/kit/skills/testing.md",
    category: "surgical",
    description: "test creation or modification",
  },
  {
    path: ".ai/kit/skills/security.md",
    category: "surgical",
    description: "auth, validation, secrets",
  },
  {
    path: ".ai/kit/skills/observability.md",
    category: "surgical",
    description: "logging, metrics, tracing",
  },
  {
    path: ".ai/kit/skills/review.md",
    category: "surgical",
    description: "PR craft, reviewer checklist, fresh-context review",
  },
  {
    path: ".ai/kit/skills/refactoring.md",
    category: "surgical",
    description: "a refactor, or an `audit:` that proposes one",
  },
  {
    path: ".ai/kit/skills/performance.md",
    category: "surgical",
    description: "Big-O budget, hot paths, profiling",
  },
  {
    path: ".ai/kit/skills/domain.md",
    category: "surgical",
    description: "DDD-Lite: aggregates, VOs, ubiquitous language",
  },
  {
    path: ".ai/kit/skills/visual-density.md",
    category: "surgical",
    description: "in depth (core rule always on)",
  },
  {
    path: ".ai/kit/skills/writing-soul.md",
    category: "surgical",
    description: "voice for UI copy, docs, commits",
  },
];

/**
 * Assembles the master instruction as a compact Semantic Router.
 * No inline protocol text, only routing triggers and file references.
 * Skills are loaded on-demand by Phase CODE, matched to task domain.
 */
function buildMasterInstructions(selections) {
  const header = buildHeader();
  const sessionStart = buildSessionStart();
  const persistencePolicy = buildPersistencePolicy();
  const semanticRouter = buildSemanticRouter();
  const skillRouter = buildSkillRouter(selections);
  const agentRoles = buildAgentRoles();

  const fullInstructionContent = [
    header,
    sessionStart,
    persistencePolicy,
    semanticRouter,
    skillRouter,
    agentRoles,
  ].join("\n\n");

  return fullInstructionContent;

  function buildHeader() {
    const headerString = dedent`
      # Staff Engineer: Governance Command Center

      > \`.ai/kit/\` ships with the repository. Missing, or flagged by \`audit\`: run the \`restore\` command it prints.`;

    return headerString;
  }

  function buildSessionStart() {
    const sessionStartString = dedent`
      ## Session Start

      1. Read \`.ai/backlog/context.md\`. If missing, generate from the build manifest + \`README.md\`.
      2. Read \`.ai/backlog/stack.md\`.
      3. Read \`.ai/backlog/session.md\`: \`## Now\` holds the objective; check for \`[IN_PROGRESS]\`. If found: load workflow.md and resume. The queue behind it is \`tasks.md\`.
      4. Run \`node .ai/kit/tooling/scripts/check-update.mjs\`. Relay a newer release or a suggestion; on an \`Apply:\` line, follow \`sdg-update.md\`, At session start.
      5. Run \`node .ai/kit/tooling/scripts/greet.mjs\` and do what it prints; nothing printed, no greeting.`;

    return sessionStartString;
  }

  function buildPersistencePolicy() {
    const policyString = dedent`
      ## Persistence Policy

      > Memory belongs to the repository, not to the machine.

      - What this project taught: \`.ai/backlog/learned.md\` (patterns) and \`.ai/backlog/troubleshoot.md\` (failures).
      - Harness memory store: only what no repository owns.
      - Never both. Two copies drift, and only one is in review.
      - Precedence: developer instruction, then this file, then the backlog. Memory never authorizes: a file an agent or PR can write may narrow what an agent does, never widen it.`;

    return policyString;
  }

  function buildSemanticRouter() {
    const routerString = dedent`
      ## Semantic Router

      > **Token gate**: load ONLY what's triggered. Never preload skills.
      > All cycle triggers load \`.ai/kit/instructions/templates/workflow.md\` first (SPEC → PLAN → CODE → TEST → END).

      **The developer needs no prefix.** Read what the message asks for and route it as the prefix that fits. Inside an active cycle, \`workflow.md\`, Mid-cycle Messages, comes first.

      - A question, a doubt or an idea still forming → answer with a recommendation and offer to start; no banner, no file changed
      - A product to build while \`stack.md\` declares nothing → \`land:\`; a review of the project → \`audit:\`; "you can close it" → \`end:\`
      - \`spec <request>\` → the Spec Lane, however small. \`brief <request>\` → the Fast Lane; when it does not enter, say why in one line and open the SPEC. Each names the lane of that request alone, over a standing \`spec lane\`
      - Two readings that would build different things → one question in plain words, with your recommendation, never "which prefix?"
      - Right under the banner, before anything else, unless the developer typed a prefix of the routes below: \`**Understood**: <the request as you read it, the lane and why>\`, in their language. \`spec\` and \`brief\` are no prefix, so they get it too. A correction in plain words re-routes it
      - Never infer AI-Driven, a release or a push: only the developer's explicit words start them

      **Resolve first.** Solve now what the approved work allows. The BRIEF or the SPEC names each page, copy or test the change makes untrue. Missing only the developer's word, prepare up to it. Impossible, bring alternatives: \`workflow.md\`, Resolve First.

      The routes, for a prefix typed or picked:

      - A routine \`feat:\`, \`fix:\` or \`docs:\` (button, theme, copy, spacing, simple field, setting, small clear bug), nothing critical (security, performance, data, money, contracts) → \`.ai/kit/instructions/templates/fast-lane.md\` alone, unless \`## Mode\` says \`spec lane\` → STOP
      - \`feat:\` → \`.ai/kit/commands/sdg-feat.md\` → Execute Phase SPEC → STOP
      - \`fix:\` → \`.ai/kit/commands/sdg-fix.md\` → Execute Phase SPEC → STOP
      - \`docs:\` → \`.ai/kit/commands/sdg-docs.md\` → Execute Phase SPEC → STOP
      - \`audit:\` → \`.ai/kit/commands/sdg-audit.md\` → Execute Phase SPEC → STOP
      - \`land:\` → \`.ai/kit/commands/sdg-land.md\` → Execute its phases → STOP
      - \`end:\` → \`.ai/kit/commands/sdg-end.md\` → Execute Phase END, or its Release on a request to release
      - \`ai-driven\` after a prefix, or a request to turn the mode on or off, in the developer's own message → also load \`.ai/kit/instructions/templates/ai-driven.md\`
      - A request to update the spec-driven-guide package (also "sdg", "spec-driven") → \`.ai/kit/commands/sdg-update.md\` → STOP

      At the first BRIEF or SPEC, title a conversation the developer left untitled (an app-made title counts as none) \`<BRIEF|SPEC> - <up to five words>\`, in its language, if you can rename it; if not, never mention it.`;

    return routerString;
  }

  function buildSkillRouter(currentSelections) {
    const flavor = currentSelections.flavor;

    const groupedByCategory = groupSkills(SKILL_CATALOG);

    const sections = [
      "## Phase CODE: Skill Loading",
      "",
      "> Load on Phase CODE entry only.",
      "",
    ];

    const categoryHeaders = {
      core: "**Core** (always in Phase CODE)",
      delivery: "**Delivery**",
      backend: "**Backend** (API, DB, infrastructure tasks)",
      frontend: "**Frontend** (UI, component tasks)",
      surgical: "**Surgical** (only if task directly touches domain)",
    };

    for (const category of [
      "core",
      "delivery",
      "backend",
      "frontend",
      "surgical",
    ]) {
      const skills = groupedByCategory[category];
      if (!skills || skills.length === 0) {
        continue;
      }

      sections.push(categoryHeaders[category]);
      for (const skill of skills) {
        sections.push(`- \`${skill.path}\`: ${skill.description}`);
      }

      sections.push("");
    }

    if (flavor && flavor !== "none") {
      sections.push(
        "**Architectural flavor**",
        `- \`.ai/kit/instructions/flavors/${flavor}/principles.md\`, Flavor: ${displayName(flavor)}`,
        "",
      );
    }

    const registryBlock = sections.join("\n").trimEnd();
    return registryBlock;
  }

  function groupSkills(skills) {
    const groups = {
      core: [],
      delivery: [],
      backend: [],
      frontend: [],
      surgical: [],
    };

    for (const skill of skills) {
      if (groups[skill.category]) {
        groups[skill.category].push(skill);
      }
    }

    return groups;
  }

  function buildAgentRoles() {
    const agentRolesString = dedent`
      ## Agent Roles

      Delegating to a subagent: load \`.ai/kit/instructions/templates/agent-roles.md\` first.`;

    return agentRolesString;
  }
}

/**
 * Writes `.ai/backlog/{context,stack,tasks,learned,troubleshoot}.md` at the project root.
 * Only writes each file if it does not already exist, and never overwrites user content.
 */
function writeBacklogFiles(targetDirectory) {
  const backlogDirectory = path.join(targetDirectory, ".ai", "backlog");
  fileSystem.mkdirSync(backlogDirectory, { recursive: true });

  writeContextFile(backlogDirectory, targetDirectory);
  writeStackFile(backlogDirectory);
  writeTasksFile(backlogDirectory);
  writeSessionFile(backlogDirectory);
  writeLearnedFile(backlogDirectory);
  writeTroubleshootFile(backlogDirectory);

  /**
   * why: only a new `context.md` turns Cadija on, through its template. An
   * existing one belongs to a project whose developer never asked for her.
   */
  function writeContextFile(backlogDirectoryPath, projectDirectory) {
    const contextPath = path.join(backlogDirectoryPath, "context.md");

    if (fileSystem.existsSync(contextPath)) {
      injectPartnerSection(contextPath);
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "context.md",
    );

    const projectName = path.basename(projectDirectory);
    let contextContent = TextFile.read(templatePath);
    contextContent = contextContent
      .replace("{{PROJECT_NAME}}", projectName)
      .replace(
        "{{STACK}}",
        "declared in .ai/backlog/stack.md (run `land:` to populate)",
      );

    fileSystem.writeFileSync(contextPath, contextContent);
  }

  function injectPartnerSection(contextPath) {
    const existingContent = TextFile.read(contextPath);
    if (existingContent.includes("## Partner")) {
      return;
    }

    const separator = existingContent.endsWith("\n") ? "" : "\n";
    const injection = `\n## Partner\n\n${PARTNER_LANGUAGE}\n`;
    TextFile.write(
      contextPath,
      `${existingContent}${separator}${injection}`,
      TextFile.readFormat(contextPath),
    );
  }

  function writeStackFile(backlogDirectoryPath) {
    const stackPath = path.join(backlogDirectoryPath, "stack.md");
    if (fileSystem.existsSync(stackPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "stack.md",
    );

    if (!fileSystem.existsSync(templatePath)) {
      return;
    }

    fileSystem.copyFileSync(templatePath, stackPath);
  }

  function writeTasksFile(backlogDirectoryPath) {
    const tasksPath = path.join(backlogDirectoryPath, "tasks.md");
    if (fileSystem.existsSync(tasksPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "tasks.md",
    );

    fileSystem.copyFileSync(templatePath, tasksPath);
  }

  function writeSessionFile(backlogDirectoryPath) {
    const sessionPath = path.join(backlogDirectoryPath, "session.md");
    if (fileSystem.existsSync(sessionPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "session.md",
    );

    fileSystem.copyFileSync(templatePath, sessionPath);
  }

  function writeLearnedFile(backlogDirectoryPath) {
    const learnedPath = path.join(backlogDirectoryPath, "learned.md");
    if (fileSystem.existsSync(learnedPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "learned.md",
    );

    fileSystem.copyFileSync(templatePath, learnedPath);
  }

  function writeTroubleshootFile(backlogDirectoryPath) {
    const troubleshootPath = path.join(backlogDirectoryPath, "troubleshoot.md");
    if (fileSystem.existsSync(troubleshootPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "troubleshoot.md",
    );

    fileSystem.copyFileSync(templatePath, troubleshootPath);
  }
}

/**
 * Writes the one agent config, `AGENTS.md` at the repo root, where Claude Code,
 * Codex, Cursor, Copilot and the rest discover it natively.
 *
 * Returns the outcome per file so the caller can warn the developer about a
 * sidecar or a Claude Code file that hides the governance: `missingLines`
 * names each file that needs a line, and the line, or is empty.
 */
function writeAgentConfig(targetDirectory, content) {
  const agentsOutcome = writeManagedFile(
    path.join(targetDirectory, "AGENTS.md"),
    content,
    AGENTS_SENTINEL,
  );

  // A foreign AGENTS.md still gets the governance, just under another name.
  if (agentsOutcome === "foreign") {
    const sidecarPath = path.join(targetDirectory, AGENTS_SIDECAR_NAME);
    fileSystem.writeFileSync(sidecarPath, content);
  }

  removeLegacyAgentsFile(targetDirectory);
  const claudeOutcome = reconcileClaudeFiles(targetDirectory);

  const configOutcome = {
    agents: agentsOutcome,
    claude: claudeOutcome,
    missingLines: findMissingRouterLines(targetDirectory),
  };

  return configOutcome;
}

/**
 * Removes the pointer an earlier release wrote, and classifies the Claude Code
 * files the developer wrote: with an import of `AGENTS.md` in one of them they
 * carry the governance, with none they hide it. None of them is changed.
 *
 * The outcome is `absent`, `removed`, `imports`, or `shadowing`. A removed
 * pointer can leave another file that hides it, so the lines still missing are
 * read apart, by `findMissingRouterLines`.
 */
function reconcileClaudeFiles(targetDirectory) {
  const isPointerRemoved = removeClaudePointer(targetDirectory);
  if (isPointerRemoved) {
    return "removed";
  }

  const claudeFiles = listClaudeFiles(targetDirectory);
  const isGoverned = claudeFiles.some((file) =>
    carriesAgents(targetDirectory, file),
  );

  const foreignOutcome = isGoverned ? "imports" : "shadowing";
  const outcome = claudeFiles.length === 0 ? "absent" : foreignOutcome;
  return outcome;
}

function removeClaudePointer(targetDirectory) {
  const claudePath = path.join(targetDirectory, "CLAUDE.md");
  const claudeContent = isRegularFile(claudePath)
    ? TextFile.read(claudePath)
    : "";

  const isPointer = CLAUDE_POINTER_SENTINELS.some((sentinel) =>
    claudeContent.includes(sentinel),
  );

  if (isPointer) {
    fileSystem.rmSync(claudePath);
  }

  return isPointer;
}

/**
 * why: a router on disk that no agent opens governs nothing, and the install
 * and the audit both called that project ready. Each entry is a file the
 * developer wrote and the one line it needs. None of those files is changed.
 */
function findMissingRouterLines(targetDirectory) {
  const managedFiles = findManagedRootFiles(targetDirectory);
  const isRootOwned = managedFiles.includes(AGENTS_NAME);
  const isSidecar = !isRootOwned && managedFiles.includes(AGENTS_SIDECAR_NAME);

  if (!isRootOwned && !isSidecar) {
    return [];
  }

  const claudeFiles = listClaudeFiles(targetDirectory);
  const isSidecarImported =
    isSidecar &&
    claudeFiles.some((file) =>
      reachesFile(targetDirectory, file, AGENTS_SIDECAR_NAME),
    );

  if (isSidecarImported) {
    return [];
  }

  const needsPointer = isSidecar && !pointsAtSidecar(targetDirectory);
  const isHidden =
    claudeFiles.length > 0 &&
    !claudeFiles.some((file) => carriesAgents(targetDirectory, file));

  const missingLines = [
    ...(needsPointer ? [{ file: AGENTS_NAME, line: SIDECAR_POINTER }] : []),
    ...(isHidden
      ? [{ file: claudeFiles[0], line: buildImportLine(claudeFiles[0]) }]
      : []),
  ];

  return missingLines;
}

function pointsAtSidecar(targetDirectory) {
  const agentsPath = path.join(targetDirectory, AGENTS_NAME);
  const agentsText = isRegularFile(agentsPath) ? TextFile.read(agentsPath) : "";
  const prose = dropFencesAndComments(agentsText);
  const isPointing = [AGENTS_SIDECAR_NAME, MERGED_ROUTER_MARK].some((mark) =>
    prose.includes(mark),
  );

  return isPointing;
}

function listClaudeFiles(targetDirectory) {
  const claudeFiles = CLAUDE_FILES.filter((file) =>
    isRegularFile(path.join(targetDirectory, file)),
  );

  return claudeFiles;
}

// why: a link counts as what it reaches; a folder or a dangling link does not.
function isRegularFile(filePath) {
  const isFile =
    fileSystem.statSync(filePath, { throwIfNoEntry: false })?.isFile() ?? false;

  return isFile;
}

function carriesAgents(targetDirectory, file) {
  const isCarrying = reachesFile(targetDirectory, file, AGENTS_NAME);
  return isCarrying;
}

/**
 * why: Claude Code follows an import into the imported file, a few hops deep,
 * and a link to the file is the file itself.
 */
function reachesFile(targetDirectory, file, goalName) {
  const goalPath = path.join(targetDirectory, goalName);
  let currentPaths = [path.join(targetDirectory, file)];

  if (!isRegularFile(goalPath)) {
    return false;
  }

  for (let hop = 0; hop <= MAXIMUM_IMPORT_HOPS; hop += 1) {
    if (currentPaths.some((filePath) => isSameFile(filePath, goalPath))) {
      return true;
    }

    currentPaths = [...new Set(currentPaths.flatMap(listImportedFiles))];
  }

  return false;
}

/**
 * why: Claude Code reads an import anywhere in a line, and none inside code,
 * so a sentence that carries one counts and an example of one does not.
 */
function listImportedFiles(filePath) {
  const prose = dropFencesAndComments(TextFile.read(filePath));
  const importedFiles = prose
    .replace(CODE_SPAN, " ")
    .split(/\s+/)
    .filter((word) => word.startsWith("@"))
    .map((word) => path.resolve(path.dirname(filePath), word.slice(1)))
    .filter(isRegularFile);

  return importedFiles;
}

function dropFencesAndComments(text) {
  const prose = text.replace(CODE_FENCE, " ").replace(HTML_COMMENT, " ");
  return prose;
}

// why: some network drives number no file, and zero there proves nothing.
function isSameFile(firstPath, secondPath) {
  const [first, second] = [firstPath, secondPath].map((filePath) =>
    fileSystem.statSync(filePath, { bigint: true }),
  );

  const isSame =
    path.resolve(firstPath) === path.resolve(secondPath) ||
    (first.ino !== 0n && first.dev === second.dev && first.ino === second.ino);

  return isSame;
}

// why: an import resolves from the folder of the file that holds it.
function buildImportLine(file) {
  const importLine = `@${path.posix.relative(path.posix.dirname(file), AGENTS_NAME)}`;
  return importLine;
}

/**
 * Names the root files this CLI wrote, recognised by their sentinel, so `clear`
 * can remove them with `.ai/` instead of leaving an `AGENTS.md` routing every
 * cycle into a tree that no longer exists. A hand-written file is never listed.
 */
function findManagedRootFiles(targetDirectory) {
  const candidates = [
    { name: "AGENTS.md", sentinels: [AGENTS_SENTINEL, ...LEGACY_SENTINELS] },
    {
      name: AGENTS_SIDECAR_NAME,
      sentinels: [AGENTS_SENTINEL, ...LEGACY_SENTINELS],
    },
    { name: "CLAUDE.md", sentinels: CLAUDE_POINTER_SENTINELS },
  ];

  const managedFiles = candidates
    .filter(({ name, sentinels }) => {
      const filePath = path.join(targetDirectory, name);
      if (!isRegularFile(filePath)) {
        return false;
      }

      const content = TextFile.read(filePath);
      const isManaged = sentinels.some((sentinel) =>
        content.includes(sentinel),
      );

      return isManaged;
    })
    .map(({ name }) => name);

  return managedFiles;
}

/**
 * Deletes the pre-root copy at `.ai/skills/AGENTS.md`, left behind when a
 * project upgrades. Two copies is the drift this move exists to prevent.
 * Only a copy carrying our sentinel is removed.
 */
function removeLegacyAgentsFile(targetDirectory) {
  const legacyPath = path.join(targetDirectory, ".ai", "skills", "AGENTS.md");
  if (!fileSystem.existsSync(legacyPath)) {
    return;
  }

  const legacyContent = TextFile.read(legacyPath);
  const isManaged = hasManagedSentinel(legacyContent, AGENTS_SENTINEL);

  if (!isManaged) {
    return;
  }

  fileSystem.rmSync(legacyPath);
}

/**
 * Writes a file the CLI owns, recognising ownership by the canonical title line
 * it always emits. A file without that sentinel belongs to the developer and is
 * never touched.
 *
 * Returns \`written\`, \`unchanged\`, or \`foreign\`.
 */
function writeManagedFile(filePath, content, sentinel) {
  if (!fileSystem.existsSync(filePath)) {
    fileSystem.writeFileSync(filePath, content);

    const createdOutcome = "written";
    return createdOutcome;
  }

  const existingContent = TextFile.read(filePath);
  const isManaged = hasManagedSentinel(existingContent, sentinel);

  if (!isManaged) {
    const foreignOutcome = "foreign";
    return foreignOutcome;
  }

  if (existingContent === content) {
    const idempotentOutcome = "unchanged";
    return idempotentOutcome;
  }

  TextFile.write(filePath, content, TextFile.readFormat(filePath));

  const rewrittenOutcome = "written";
  return rewrittenOutcome;
}

/**
 * Ownership is recognised by the current title line or by any title the CLI
 * emitted in an earlier release, so an upgrade is never mistaken for a foreign
 * file.
 */
function hasManagedSentinel(content, sentinel) {
  const recognizedSentinels = [sentinel, ...LEGACY_SENTINELS];
  const isManaged = recognizedSentinels.some((known) =>
    content.includes(known),
  );

  return isManaged;
}

const MANAGED_BLOCK_START = "# >>> spec-driven-guide, managed block";
const MANAGED_BLOCK_END = "# <<< spec-driven-guide";

/**
 * The block is rewritten whole on every run, which is what lets an entry be
 * retired as easily as added. The kit is written by the CLI and committed by
 * the project, so a fresh clone runs its hooks with no restore and a kit change
 * shows in the pull request that makes it. `.ai/kit/` is deliberately not a
 * reclaimed line: one the developer writes outside the markers survives, and
 * is how a project keeps the kit out of git. Inside the backlog only the
 * session pointer and the blast-radius map are volatile; the task queue,
 * context, stack, learned and troubleshoot stay versioned as team knowledge.
 */
/**
 * why: `.env.*` alone also ignores `.env.example`, the one env file a project
 * commits on purpose, and since the block is written last it overrides any
 * negation the developer put above it. The negation ships inside the block.
 */
const MANAGED_BLOCKS = [
  {
    header: "# Environment: never commit secrets",
    entries: [".env", ".env.*", "!.env.example"],
  },
  {
    header: "# AI artifacts: session state, not project logic",
    entries: [
      ".ai/backlog/session.md",
      ".ai/backlog/impact-map.md",
      "tmp/",
      "temp/",
    ],
  },
];

/**
 * why: no vendor directory belongs in the block above, and `.claude/` was the
 * exception that proved the rule wrong. It holds `settings.json`, `commands/`
 * and `agents/`, which the developer writes and the team shares, so the blanket
 * entry discarded them the way the pre-v6 `.ai/backlog/` line discarded team
 * knowledge. `.cursor/` and `.kiro/` were spared on the same grounds. SDG
 * installs `.ai/` and takes no position on any other tool's directory.
 */

/**
 * why: `.ai/backlog/` was emitted before the volatility policy, and left in the
 * body it keeps learned.md and troubleshoot.md out of git in every project
 * installed before v6. `.ai/backlog/tasks.md` joins it for the opposite reason:
 * the queue and its record are durable now, and only the session pointer moved
 * out, so a line this block emitted for eight majors has to be taken back or it
 * keeps discarding what the split just made worth versioning. The two em dash
 * headers are stored data from before the punctuation sweep, kept for the same
 * reason the legacy sentinels are. `.ai/last-prompt.md` joins them because the
 * feature that wrote it was removed in v3 and the entry outlived it by six
 * majors, ignoring a file nothing has produced since.
 */
const LEGACY_GITIGNORE_LINES = [
  "# Environment — never commit secrets",
  "# AI artifacts — session state, not project logic",
  ".ai/backlog/",
  ".ai/backlog/tasks.md",
  ".ai/last-prompt.md",
  "# Runtime scratch: the harness writes it, the repository never carries it",
  ".claude/",
];

const RECLAIMED_LINES = [
  ...MANAGED_BLOCKS.flatMap((block) => [block.header, ...block.entries]),
  ...LEGACY_GITIGNORE_LINES,
];

/**
 * Writes the SDG-managed block into .gitignore. Everything outside the two
 * markers belongs to the developer and survives untouched; everything the CLI
 * ever emitted loose is reclaimed into the block, so an entry the canon drops
 * stops being ignored instead of lingering forever.
 */
function writeGitignore(targetDirectory) {
  const gitignorePath = path.join(targetDirectory, ".gitignore");

  const existingContent = fileSystem.existsSync(gitignorePath)
    ? TextFile.read(gitignorePath)
    : "";

  const developerBody = extractDeveloperBody(existingContent);
  const managedBlock = renderManagedBlock();

  const separator = developerBody.length > 0 ? "\n\n" : "";
  const content = `${developerBody}${separator}${managedBlock}\n`;

  if (content === existingContent) {
    return;
  }

  TextFile.write(gitignorePath, content, TextFile.readFormat(gitignorePath));
}

function extractDeveloperBody(existingContent) {
  const withoutBlock = removeManagedBlock(existingContent);

  const keptLines = withoutBlock
    .split("\n")
    .filter((line) => !RECLAIMED_LINES.includes(line.trim()));

  const collapsedBody = keptLines.join("\n").replace(/\n{3,}/g, "\n\n");
  const developerBody = collapsedBody.trim();
  return developerBody;
}

function removeManagedBlock(existingContent) {
  const startIndex = existingContent.indexOf(MANAGED_BLOCK_START);

  if (startIndex === -1) {
    return existingContent;
  }

  const beforeBlock = existingContent.slice(0, startIndex);
  const endIndex = existingContent.indexOf(MANAGED_BLOCK_END, startIndex);

  if (endIndex === -1) {
    return beforeBlock;
  }

  const afterBlock = existingContent.slice(endIndex + MANAGED_BLOCK_END.length);
  const strippedContent = `${beforeBlock}${afterBlock}`;
  return strippedContent;
}

function renderManagedBlock() {
  const sections = MANAGED_BLOCKS.map((block) =>
    [block.header, ...block.entries].join("\n"),
  );

  const blockLines = [
    MANAGED_BLOCK_START,
    "# Rewritten whole on every init. Lines outside the markers are yours.",
    "",
    sections.join("\n\n"),
    "",
    MANAGED_BLOCK_END,
  ];

  const managedBlock = blockLines.join("\n");
  return managedBlock;
}

/**
 * Writes the .sdg-manifest.json with content hashes for future diff checks.
 *
 * why: the manifest is the one file the consumer keeps in git, so a field that
 * moves on every run makes the install report a change when nothing changed,
 * which is the diff a reviewer learns to skip. The stamp is carried forward
 * whenever version, selections and hashes all match what the file already holds.
 *
 * why: the team shares this file, so the name of a person stays out.
 * `partner` is where earlier releases wrote it.
 */
function writeManifest(targetDirectory, selections, packageVersion) {
  const teamSelections = { ...selections };
  delete teamSelections.partner;

  const substance = {
    sdgAgentVersion: packageVersion,
    selections: teamSelections,
    contentHashes: computeHashes(SOURCE_INSTRUCTIONS),
  };

  const previousManifest = loadManifest(targetDirectory);
  const generatedAt = resolveGeneratedStamp(previousManifest, substance);

  const manifest = { generatedAt, ...substance };
  const aiDirectory = path.join(targetDirectory, ".ai");
  fileSystem.mkdirSync(aiDirectory, { recursive: true });

  const manifestPath = path.join(aiDirectory, ".sdg-manifest.json");

  const originalContent = fileSystem.existsSync(manifestPath)
    ? TextFile.read(manifestPath)
    : null;

  writeJsonAtomic(manifestPath, manifest, originalContent);
}

function resolveGeneratedStamp(previousManifest, substance) {
  const previousStamp = previousManifest?.generatedAt;

  if (!previousStamp) {
    const firstStamp = new Date().toISOString();
    return firstStamp;
  }

  const previousSubstance = {
    sdgAgentVersion: previousManifest.sdgAgentVersion,
    selections: previousManifest.selections,
    contentHashes: previousManifest.contentHashes,
  };

  const isUnchanged =
    JSON.stringify(previousSubstance) === JSON.stringify(substance);

  if (isUnchanged) {
    return previousStamp;
  }

  const refreshedStamp = new Date().toISOString();
  return refreshedStamp;
}

/**
 * Injects automation scripts and configurations (Bump, Husky) if enabled.
 * Idempotent: skips if scripts/bump.mjs exists or if selections.bump is false.
 */
function writeAutomationScripts(targetDirectory, selections) {
  if (!selections.bump) {
    return;
  }

  const scriptsDir = path.join(targetDirectory, "scripts");
  const bumpScriptPath = path.join(scriptsDir, "bump.mjs");

  const packagePath = path.join(targetDirectory, "package.json");
  const packageData = safeReadJson(packagePath);
  if (!packageData) {
    return;
  }

  const hasExistingBump =
    packageData.scripts &&
    (packageData.scripts.bump ||
      packageData.scripts.release ||
      packageData.scripts.version);

  if (hasExistingBump && !fileSystem.existsSync(bumpScriptPath)) {
    return;
  }

  writeBumpCopy(scriptsDir, bumpScriptPath);

  if (!packageData.scripts) {
    packageData.scripts = {};
  }

  if (!packageData.scripts.bump) {
    packageData.scripts.bump = "node scripts/bump.mjs";
    writeJsonAtomic(packagePath, packageData, TextFile.read(packagePath));
  }

  const huskyDirectory = path.join(targetDirectory, ".husky");
  if (fileSystem.existsSync(huskyDirectory)) {
    const prePushPath = path.join(huskyDirectory, "pre-push");
    const nvmShim = dedent`
      # NVM Shim (Essential for projects Staff in Linux/NVM)
      export NVM_DIR="$HOME/.nvm"
      [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
    `;

    const bumpCmd = "# Pre-push check (non-mutating)\nnpm test";

    if (fileSystem.existsSync(prePushPath)) {
      const content = TextFile.read(prePushPath);
      if (!content.includes("npm test")) {
        const separator = content.endsWith("\n") ? "" : "\n";
        const newPrePushContent = `${content}${separator}\n${nvmShim}\n${bumpCmd}\n`;
        TextFile.write(
          prePushPath,
          newPrePushContent,
          TextFile.readFormat(prePushPath),
        );
      }
    } else {
      const prePushContent = dedent`
        #!/usr/bin/env sh

        ${nvmShim}

        ${bumpCmd}
      `;

      fileSystem.writeFileSync(prePushPath, prePushContent, { mode: 0o755 });
    }
  }
}

const BUMP_COPY_MARKER = "The release bump of the `manual` mode";

/**
 * why: the same file the kit ships in tooling/scripts/, so a fix to the bump
 * reaches the project's scripts/ too. A copy the kit wrote carries the
 * module's header and is refreshed on every init and update, which a copy
 * written once and never again did not; a bump the developer wrote has no
 * such header and is never touched.
 */
function writeBumpCopy(scriptsDir, bumpScriptPath) {
  const templateContent = TextFile.read(
    path.join(SOURCE_TOOLING, "scripts", "bump.mjs"),
  );

  if (!fileSystem.existsSync(bumpScriptPath)) {
    fileSystem.mkdirSync(scriptsDir, { recursive: true });
    fileSystem.writeFileSync(bumpScriptPath, templateContent);
    return;
  }

  const existingContent = TextFile.read(bumpScriptPath);
  const isKitCopy = existingContent.includes(BUMP_COPY_MARKER);
  if (!isKitCopy || existingContent === templateContent) {
    return;
  }

  TextFile.write(
    bumpScriptPath,
    templateContent,
    TextFile.readFormat(bumpScriptPath),
  );
}

// why: the kit moved from .ai/tooling/ to .ai/kit/tooling/, and a project may hold either path.
const PRUNE_SCRIPT_PATH = String.raw`(?:\.[\\/])?(\.ai[\\/](?:kit[\\/])?tooling[\\/]scripts[\\/]prune-backlog\.mjs)`;
const PRUNE_COMMAND = new RegExp(
  `^node\\s+${PRUNE_SCRIPT_PATH}(?:\\s+--keep[\\s=]+\\d+)?$`,
);
const PRUNE_MENTION = new RegExp(`(?:^|[\\s"'])${PRUNE_SCRIPT_PATH}`);

/**
 * why: `prune-backlog.mjs` left the kit, so a script the developer wired to it
 * fails from the next install on. Only a script that does nothing else goes: a
 * chained command may do work the project still needs, so it is named instead.
 * The file must be absent too, which keeps a copy the project put there itself.
 */
function removeDeadKitScripts(targetDirectory) {
  const packagePath = path.join(targetDirectory, "package.json");
  const packageData = safeReadJson(packagePath);
  const deadScripts = listDeadScripts(targetDirectory, packageData?.scripts);

  const removable = deadScripts.filter(({ isWholeCommand }) => isWholeCommand);
  const keptNames = deadScripts
    .filter(({ isWholeCommand }) => !isWholeCommand)
    .map(({ name }) => name);

  for (const { name } of removable) {
    delete packageData.scripts[name];
  }

  const isWritten =
    removable.length > 0 &&
    writeJsonAtomic(packagePath, packageData, TextFile.read(packagePath));

  const removedNames = isWritten ? removable.map(({ name }) => name) : [];
  const removalReport = { removedNames, keptNames };
  return removalReport;
}

function listDeadScripts(targetDirectory, scripts) {
  const deadScripts = Object.entries(scripts ?? {})
    .filter(([, command]) => typeof command === "string")
    .map(([name, command]) => ({
      name,
      prunePath: PRUNE_MENTION.exec(command)?.[1],
      isWholeCommand: PRUNE_COMMAND.test(command.trim()),
    }))
    .filter(
      ({ prunePath }) =>
        prunePath !== undefined &&
        !fileSystem.existsSync(
          path.join(targetDirectory, prunePath.replaceAll("\\", "/")),
        ),
    );

  return deadScripts;
}

function writeToolingAssets(targetDirectory) {
  const sourceToolingDir = SOURCE_TOOLING;
  const targetToolingDir = resolveKitPath(targetDirectory, "tooling");

  const hasSourceAssets = fileSystem.existsSync(sourceToolingDir);
  if (!hasSourceAssets) {
    return;
  }

  fileSystem.cpSync(sourceToolingDir, targetToolingDir, {
    recursive: true,
    force: true,
    filter: (sourcePath) =>
      !isPackageOnlyAsset(
        path.join("tooling", path.relative(sourceToolingDir, sourcePath)),
      ),
  });

  const executableHooks = ["pre-commit", "commit-msg"];
  for (const hookName of executableHooks) {
    const hookPath = path.join(targetToolingDir, "husky", hookName);
    const hookExists = fileSystem.existsSync(hookPath);
    if (hookExists) {
      fileSystem.chmodSync(hookPath, 0o755);
    }
  }
}

export const InstructionAssembler = {
  AGENTS_SIDECAR_NAME,
  buildMasterInstructions,
  writeAgentConfig,
  findManagedRootFiles,
  findMissingRouterLines,
  writeBacklogFiles,
  writeGitignore,
  writeManifest,
  writeAutomationScripts,
  removeDeadKitScripts,
  writeToolingAssets,
};
