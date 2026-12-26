import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { InstructionAssembler } from "./instruction-assembler.mjs";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

const ASSETS = path.join(REPOSITORY_ROOT, "src", "assets");
const WORKFLOW_PATH = path.join(
  ASSETS,
  "instructions",
  "templates",
  "workflow.md",
);
const AI_DRIVEN_PATH = path.join(
  ASSETS,
  "instructions",
  "templates",
  "ai-driven.md",
);
const FAST_LANE_PATH = path.join(
  ASSETS,
  "instructions",
  "templates",
  "fast-lane.md",
);
const AGENT_ROLES_PATH = path.join(
  ASSETS,
  "instructions",
  "templates",
  "agent-roles.md",
);
const SUBAGENT_LIMITS = [
  "As few as the independent parts",
  "The smallest model that does the job",
  "Only the tools it needs",
  "at most 400 words",
  "Said before it starts",
];
const AI_DRIVEN_ROUTED_PATH = ".ai/kit/instructions/templates/ai-driven.md";
const SESSION_TEMPLATE_PATH = path.join(
  ASSETS,
  "instructions",
  "templates",
  "backlog",
  "session.md",
);
const AI_DRIVEN_BANNER = "`CODE · fix · ai-driven`";
const CODE_OR_COMMENT = /```[\s\S]*?```|`[^`]*`|<!--[\s\S]*?-->/g;
const LOWERCASE_MODE_NAME = /(?<![\w/#.-])ai-driven(?![\w/-]|\.(?:md|gif))/;
const COMMANDS_DIRECTORY = path.join(ASSETS, "instructions", "commands");
const VERSIONING_PATH = path.join(ASSETS, "skills", "versioning.md");
const COMMIT_MSG_PATH = path.join(ASSETS, "tooling", "husky", "commit-msg");
const RELEASE_CONFIG_PATH = path.join(
  ASSETS,
  "tooling",
  "github-actions",
  "release-please-config.json",
);
const README_PATH = path.join(REPOSITORY_ROOT, "README.md");
const CONCEPT_GUIDE_PATH = path.join(
  REPOSITORY_ROOT,
  "docs",
  "concepts",
  "SPEC-DRIVEN-GUIDE.md",
);

// why: the README points to the table instead of carrying it, so its copy
// moved to the concept guide and is held there.
const GUARDRAIL_COPIES = [
  CONCEPT_GUIDE_PATH,
  path.join(REPOSITORY_ROOT, "docs", "reference", "CHEATSHEET.md"),
];
const TRANSLATED_CONCEPT_GUIDE_PATH = path.join(
  REPOSITORY_ROOT,
  "docs",
  "concepts",
  "SPEC-DRIVEN-GUIDE.pt-BR.md",
);
const TRANSLATED_README_PATH = path.join(
  REPOSITORY_ROOT,
  "docs",
  "README.pt-BR.md",
);

// why: `writing-soul.md` limits a block to three lines, about 300 characters,
// and `writing-readme.md` puts the main feature on screen within 60 words. The
// first rule existed with no check, and the README grew to 2011 words around it.
const README_BLOCK_LIMIT = 300;
const README_OPENING_WORD_LIMIT = 60;
// why: a short README gets read (Thiago, 2026-12-24), so the detail goes inside
// `<details>` and the reference to a linked document. The first limit counts the
// whole file, the tags of an image included, and the second what shows on opening
// the page. Both are the measured size, rounded to the next ten.
const README_WORD_LIMIT = 1030;
const README_VISIBLE_WORD_LIMIT = 450;
const COLLAPSED_BLOCK = /<details>[\s\S]*?<\/details>/g;
const HIDDEN_MARKUP = /<!--[\s\S]*?-->|<[^>]+>|(?<=\])\([^)]*\)/g;
// why: npm shows no space below a table, so the next line reads as glued to it.
const TEXT_UNDER_TABLE = /^\|.*\|\n\n(?!#)(?=\S)/m;

/**
 * why: each rule below is written once in its canon file and restated in
 * another, because a different reader needs it there. The bump table drifted
 * from `bump.mjs` that way and turned the gate red, and the Guardrails table
 * kept a renamed row in two copies until a hand sweep found it. Each test
 * reads both sides, so the copy cannot outlive the rule.
 */
describe("canon agreement", () => {
  it("maps each cycle to the changelog section release-please uses", () => {
    const workflowText = readText(WORKFLOW_PATH);
    const mappingLine = workflowText
      .split("\n")
      .find((line) => line.includes("Section mapping"));

    const workflowSections = Object.fromEntries(
      [...mappingLine.matchAll(/`(\w+):` → `### (\w+)`/g)].map((match) => [
        match[1],
        match[2],
      ]),
    );

    const configSections = Object.fromEntries(
      readJson(RELEASE_CONFIG_PATH).packages["."]["changelog-sections"].map(
        (section) => [section.type, section.section],
      ),
    );

    const mappedTypes = Object.keys(workflowSections);
    const expectedSections = mappedTypes.map((type) => configSections[type]);
    const actualSections = mappedTypes.map((type) => workflowSections[type]);
    const hasMappedTypes = mappedTypes.length > 0;

    assert.ok(hasMappedTypes, "workflow.md maps no cycle to a section");
    assert.deepEqual(actualSections, expectedSections);
  });

  it("lists the commit types the commit-msg hook accepts", () => {
    const versioningText = readText(VERSIONING_PATH);
    const typesLine = versioningText
      .split("\n")
      .find((line) => line.includes("Types are"));

    const expectedTypes = readAcceptedTypes().sort();
    const actualTypes = [...typesLine.matchAll(/`(\w+)`/g)]
      .map((match) => match[1])
      .sort();

    assert.deepEqual(actualTypes, expectedTypes);
  });

  /**
   * why: `update` has a command file and no prefix, because it is the
   * developer's request about the package, not a cycle. Every command file is
   * routed once, and every prefixed route names its own file.
   */
  it("routes exactly the commands that have a command file, each prefix to its own", () => {
    const routerText = InstructionAssembler.buildMasterInstructions({
      flavor: "lite",
    });

    const expectedCommands = fileSystem
      .readdirSync(COMMANDS_DIRECTORY)
      .map((fileName) => fileName.match(/^sdg-(\w+)\.md$/)?.[1])
      .filter(Boolean)
      .sort();

    const actualCommands = [
      ...routerText.matchAll(/`\.ai\/kit\/commands\/sdg-(\w+)\.md`/g),
    ]
      .map((match) => match[1])
      .sort();

    const expectedMismatches = [];
    const actualMismatches = [
      ...routerText.matchAll(
        /`(\w+):` → `\.ai\/kit\/commands\/sdg-(\w+)\.md`/g,
      ),
    ]
      .filter((match) => match[1] !== match[2])
      .map((match) => match[0]);

    assert.deepEqual(actualCommands, expectedCommands);
    assert.deepEqual(actualMismatches, expectedMismatches);
  });

  it("names the five phases in the same order in workflow.md and the router", () => {
    const workflowText = readText(WORKFLOW_PATH);
    const routerText = InstructionAssembler.buildMasterInstructions({
      flavor: "lite",
    });

    const phasesSection = workflowText.match(/## 5 Phases\n([\s\S]*?)\n## /);

    const expectedPhases = [...phasesSection[1].matchAll(/^- \*\*(\w+)\*\*/gm)]
      .map((match) => match[1])
      .join(" → ");

    const actualPhases = routerText.match(/\((\w+(?: → \w+)+)\)/)?.[1];

    assert.equal(actualPhases, expectedPhases);
  });

  it("keeps every copy of the Guardrails table on the canon's rows", () => {
    const canonNames = readGuardrailNames(readText(WORKFLOW_PATH));

    const expectedCopies = GUARDRAIL_COPIES.map(() => canonNames);
    const actualCopies = GUARDRAIL_COPIES.map((copyPath) =>
      readGuardrailNames(readText(copyPath)),
    );

    const hasCanonRows = canonNames.length > 0;

    assert.ok(hasCanonRows, "workflow.md has no Guardrails table");
    assert.deepEqual(actualCopies, expectedCopies);
  });

  /**
   * why: a copy pinned by its row names alone let a changed "3", a dropped
   * hook name or a renamed command pass. The concept guide restates the rows
   * in full, so each carries the same numbers and backticked names as the
   * canon's row.
   */
  it("keeps the numbers and names of every Guardrails row in the concept guide", () => {
    const canonTokens = readGuardrailTokens(readText(WORKFLOW_PATH));
    const copyPaths = [CONCEPT_GUIDE_PATH];

    const hasCanonTokens = canonTokens.flat().length > 0;
    const expectedCopies = copyPaths.map(() => canonTokens);
    const actualCopies = copyPaths.map((copyPath) =>
      readGuardrailTokens(readText(copyPath)),
    );

    assert.ok(hasCanonTokens, "the Guardrails table carries no token");
    assert.deepEqual(actualCopies, expectedCopies);
  });

  /**
   * why: the translation had no guard, so a
   * section, a command or a number could drift in one language. Words are
   * translated; heading levels, code fences, commands, paths and numbers
   * are not, so each section of the two READMEs carries the same ones.
   */
  it("keeps the two READMEs alike in structure, commands and numbers", () => {
    const expectedSections = readParitySections(readText(README_PATH));
    const actualSections = readParitySections(readText(TRANSLATED_README_PATH));

    const hasSections = expectedSections.length > 0;

    assert.ok(hasSections, "README.md has no sections");
    assert.deepEqual(actualSections, expectedSections);
  });

  /**
   * why: npm shows on the package page the first root file that matches
   * `README.*`, and `README.pt-BR.md` comes before `README.md`. `files` in
   * `package.json` cannot leave a root README out of the package.
   */
  it("keeps the two concept guides alike in structure, names and numbers", () => {
    const expectedSections = readParitySections(readText(CONCEPT_GUIDE_PATH));
    const actualSections = readParitySections(
      readText(TRANSLATED_CONCEPT_GUIDE_PATH),
    );

    const hasSections = expectedSections.length > 1;

    assert.ok(hasSections, "the concept guide has no sections");
    assert.deepEqual(actualSections, expectedSections);
  });

  it("keeps README.md as the only README at the root, the one npm shows", () => {
    const rootFiles = fileSystem.readdirSync(REPOSITORY_ROOT);

    const expectedReadmes = ["README.md"];
    const actualReadmes = rootFiles.filter((name) => /^readme/i.test(name));

    assert.deepEqual(actualReadmes, expectedReadmes);
  });

  for (const readmePath of [README_PATH, TRANSLATED_README_PATH]) {
    const readmeName = path.basename(readmePath);

    it(`keeps ${readmeName} lean, with the first animation near the top`, () => {
      const readmeText = readText(readmePath);

      const expectedGaps = [];
      const actualGaps = findLeanGaps(readmeText);

      assert.deepEqual(actualGaps, expectedGaps);
    });
  }

  it("reports a long block of any kind, a late animation and a long README", () => {
    const readmeText = readText(README_PATH);
    const longText = "word ".repeat(README_BLOCK_LIMIT / 5 + 1).trim();
    const shortBlocks = "word\n\n".repeat(README_OPENING_WORD_LIMIT);
    const paragraph = "For routine changes,";

    const plants = [
      [
        "a long paragraph",
        paragraph,
        `${longText}\n\n${paragraph}`,
        /characters:/,
      ],
      [
        "a long bullet",
        paragraph,
        `- ${longText}\n\n${paragraph}`,
        /characters:/,
      ],
      [
        "a long alert",
        paragraph,
        `> ${longText}\n\n${paragraph}`,
        /characters:/,
      ],
      [
        "a long table cell",
        paragraph,
        `| ${longText} | x |\n\n${paragraph}`,
        /characters:/,
      ],
      [
        "a late animation",
        "## Spec Lane",
        `${shortBlocks}## Spec Lane`,
        /before the first/,
      ],
      ["no animation", /\.gif/g, ".png", /no animation/],
      [
        "a long README",
        paragraph,
        `${"word\n\n".repeat(README_WORD_LIMIT)}${paragraph}`,
        /^\d+ words$/,
      ],
      [
        "a detail left on the page",
        paragraph,
        `${"word\n\n".repeat(README_VISIBLE_WORD_LIMIT)}${paragraph}`,
        /outside <details>$/,
      ],
      [
        "text right under a table",
        paragraph,
        `| a | b |\n| - | - |\n| c | d |\n\n${paragraph}`,
        /text under a table/,
      ],
    ];

    const expectedSilentPlants = [];
    const actualSilentPlants = plants
      .filter(([, original, planted, expectedGap]) => {
        const plantedGaps = findLeanGaps(readmeText.replace(original, planted));
        const isSilent = !plantedGaps.some((gap) => expectedGap.test(gap));
        return isSilent;
      })
      .map(([name]) => name);

    assert.deepEqual(actualSilentPlants, expectedSilentPlants);
  });

  it("reports a command renamed in one README only", () => {
    const translatedText = readText(TRANSLATED_README_PATH);
    const plantedText = translatedText.replace(
      "`.ai/backlog/context.md`",
      "`.ai/backlog/outro.md`",
    );

    const actualHasPlant = plantedText !== translatedText;
    const expectedSections = readParitySections(readText(README_PATH));
    const plantedSections = readParitySections(plantedText);

    const actualDidReport =
      JSON.stringify(plantedSections) !== JSON.stringify(expectedSections);

    const expectedTrue = true;

    assert.equal(
      actualHasPlant,
      expectedTrue,
      "the plant text is gone from docs/README.pt-BR.md",
    );

    assert.equal(
      actualDidReport,
      expectedTrue,
      "a renamed command went unnoticed",
    );
  });

  it("reports a span repeated, a command added to a fence, and keeps a translated placeholder", () => {
    const translatedText = readText(TRANSLATED_README_PATH);
    const expectedSections = JSON.stringify(
      readParitySections(readText(README_PATH)),
    );

    const plants = [
      [
        "`.ai/backlog/context.md`",
        "`.ai/backlog/context.md` (`.ai/backlog/context.md`)",
      ],
      [
        "```bash\nnpx spec-driven-guide\n",
        "```bash\nnpx spec-driven-guide --all\n",
      ],
    ];

    const actualSilentPlants = plants
      .filter(([original, planted]) => {
        const plantedText = translatedText.replace(original, planted);
        const isSilent =
          plantedText === translatedText ||
          JSON.stringify(readParitySections(plantedText)) === expectedSections;

        return isSilent;
      })
      .map(([original]) => original);

    const englishPlaceholder = `${readText(README_PATH)}\n\`land: <your vision>\`\n`;
    const placeholderText = `${translatedText}\n\`land: <sua visão>\`\n`;

    const actualPlaceholderPasses =
      JSON.stringify(readParitySections(placeholderText)) ===
      JSON.stringify(readParitySections(englishPlaceholder));

    const expectedSilentPlants = [];
    const expectedTrue = true;

    assert.deepEqual(actualSilentPlants, expectedSilentPlants);
    assert.equal(actualPlaceholderPasses, expectedTrue);
  });

  /**
   * why: the Fast Lane loads the router and not `workflow.md`, so a rule every
   * lane follows has to stand in both.
   */
  it("lists the types of change in the banner, where a placeholder reads as a title", () => {
    const expected = {
      workflow: true,
      brief: true,
      make: true,
      hasPlaceholder: false,
    };

    const workflowText = fileSystem.readFileSync(WORKFLOW_PATH, "utf8");
    const laneText = fileSystem.readFileSync(FAST_LANE_PATH, "utf8");
    const actual = {
      workflow: workflowText.includes(
        "`<PHASE> · <feat|fix|docs|audit|land> · task <N/total>`",
      ),
      brief: laneText.includes("`BRIEF · <feat|fix|docs>`"),
      make: laneText.includes("`MAKE · <feat|fix|docs>`"),
      hasPlaceholder: `${workflowText}${laneText}`.includes("<intent>"),
    };

    assert.deepEqual(actual, expected);
  });

  it("states Resolve First in the router and in workflow.md", () => {
    const routerText = InstructionAssembler.buildMasterInstructions({
      flavor: "lite",
    });

    const workflowText = readText(WORKFLOW_PATH);

    const expectedStated = { router: true, workflow: true };
    const actualStated = {
      router: /^\*\*Resolve first\.\*\*.*Resolve First\.$/m.test(routerText),
      workflow: /^## Rule: Resolve First$/m.test(workflowText),
    };

    assert.deepEqual(actualStated, expectedStated);
  });

  it("takes land: to its proposal with no technical question on the way", () => {
    const landText = readText(
      path.join(ASSETS, "instructions", "commands", "sdg-land.md"),
    );

    const versioningText = readText(
      path.join(ASSETS, "skills", "versioning.md"),
    );

    const questionBeforeProposal =
      /\b(?:Ask the developer|Ask once|The developer confirms\.|let the developer decide)/g;

    const expected = {
      hasRule: true,
      keepsDeclared: true,
      offersWait: true,
      showsBanner: true,
      showsChoices: true,
      questions: [],
      isAskedElsewhere: false,
    };

    const actual = {
      hasRule: /^\*\*One reply takes it to the proposal\.\*\*/m.test(landText),
      keepsDeclared: landText.includes("What the developer declared stands"),
      offersWait: /Every offer a phase makes .* waits for Phase STOP/.test(
        landText,
      ),
      showsBanner: /^## Phase: STOP.*\n\n.*`STOP · land`/m.test(landText),
      showsChoices:
        /^Present: .*each choice you made.*each offer that waited/m.test(
          landText,
        ),
      questions: landText.match(questionBeforeProposal) ?? [],
      isAskedElsewhere: /`land:` asks/.test(versioningText),
    };

    assert.deepEqual(actual, expected);
  });

  it("delivers a tool for one person whole, in the first task of land:", () => {
    const landText = readText(
      path.join(ASSETS, "instructions", "commands", "sdg-land.md"),
    );

    const [, section = ""] =
      landText.match(/^### A tool for one person\n([\s\S]*?)(?=^## )/m) ?? [];

    const expected = {
      isWholeFirstTask: true,
      replacesTheOrder: true,
      needsNoInstall: true,
      keepsNamesApart: true,
      queuesExtras: true,
      keepsLargerProducts: true,
      startsOnOk: true,
    };

    const actual = {
      isWholeFirstTask: section.includes(
        "**The first task is the whole tool**",
      ),
      replacesTheOrder: section.includes(
        "these replace Phase SCOPE's limit and diagnosis, and Phase BACKLOG's ordering",
      ),
      needsNoInstall: section.includes("**Nothing to install**"),
      keepsNamesApart: section.includes(
        "wrap each file in a function of its own",
      ),
      queuesExtras: /What nobody asked for .* waits in the queue/.test(section),
      keepsLargerProducts: /makes it a product like any other/.test(section),
      startsOnOk:
        /^## Phase: STOP[\s\S]*An `ok` to that question starts it/m.test(
          landText,
        ),
    };

    assert.deepEqual(actual, expected);
  });

  it("bounds what a subagent costs, in the page every delegation loads", () => {
    const agentRoles = readText(AGENT_ROLES_PATH);
    const costSection = agentRoles.slice(
      agentRoles.indexOf("**What keeps it cheap.**"),
      agentRoles.indexOf("**Handoff payload.**"),
    );

    const actualMissing = SUBAGENT_LIMITS.filter(
      (limit) => !costSection.includes(limit),
    );

    const expectedMissing = [];

    assert.deepStrictEqual(actualMissing, expectedMissing);
  });

  it("proposes one next step at the close of every lane", () => {
    const texts = {
      workflow: readText(WORKFLOW_PATH),
      lane: readText(FAST_LANE_PATH),
      run: readText(AI_DRIVEN_PATH),
    };

    const expected = {
      rule: true,
      sessionGate: true,
      lane: true,
      run: true,
    };

    const actual = {
      rule: /^\*\*Every close proposes one next step\*\*.*waits on nobody/m.test(
        texts.workflow,
      ),
      sessionGate:
        /^7\. \*\*Session Gate\*\*: .*next step of Resolve First/m.test(
          texts.workflow,
        ),
      lane: /^2\. \*\*Close\*\*: .*one next step.*its cause.*fix.*waits on nobody.*Nothing left: say so/m.test(
        texts.lane,
      ),
      run: /^6\. One next step.*Resolve First/m.test(texts.run),
    };

    assert.deepEqual(actual, expected);
  });

  /**
   * why: `check-scope` reads the task and the map while the commit is made, and
   * `shell-watch` takes a cycle with no task for one nobody approved. A reset
   * before the commit turned the first off and set the second off for nothing.
   */
  it("commits before it clears the session and the map, in the Spec Lane too", () => {
    const steps = ["Commit", "Session Reset", "Map Reset", "Session Gate"];
    const endPhase = readText(WORKFLOW_PATH).split('<rule name="PhaseEND">')[1];

    const expectedOrder = steps;
    const actualOrder = [...endPhase.matchAll(/^\d\. \*\*([^*]+)\*\*/gm)]
      .map((match) => match[1])
      .filter((step) => steps.includes(step));

    assert.deepEqual(actualOrder, expectedOrder);
  });

  it("names, for docs: and land:, a phase that opens the edits after the ok", () => {
    const phaseByCommand = {
      "sdg-docs.md": "`phase: CODE`",
      "sdg-land.md": "`phase: END`",
    };

    const expectedMissing = [];
    const actualMissing = Object.entries(phaseByCommand)
      .filter(([fileName, phase]) => {
        const commandText = readText(path.join(COMMANDS_DIRECTORY, fileName));
        return !commandText.includes(phase);
      })
      .map(([fileName]) => fileName);

    assert.deepEqual(actualMissing, expectedMissing);
  });

  /**
   * why: the `.gitignore` the guide writes lets `.env.example` in on purpose,
   * while the security skill told the agent never to commit it.
   */
  it("lets the env template be committed, in the skills as in the gitignore", () => {
    const readAsset = (...segments) => readText(path.join(ASSETS, ...segments));
    const gitignore = readAsset("tooling", "gitignore", "sdg.gitignore");
    const securityRule = readAsset("skills", "security.md")
      .split("\n")
      .find((line) => line.startsWith("- **Env Template**"));

    const expected = {
      ignored: false,
      allowed: true,
      valueless: true,
      othersRefused: true,
      cited: true,
    };

    const actual = {
      ignored: !gitignore.split(/\r?\n/).includes("!.env.example"),
      allowed: /`\.env\.example` may be committed/.test(securityRule ?? ""),
      valueless: /no value, not even a test one/.test(securityRule ?? ""),
      othersRefused: /Never commit any other `\.env` file/.test(
        securityRule ?? "",
      ),
      cited: readAsset("skills", "cloud.md").includes("**Env Template**"),
    };

    assert.deepEqual(actual, expected);
  });

  it("maps a commit type to the same changelog section as the release config", () => {
    const mappingLine = readText(WORKFLOW_PATH)
      .split("\n")
      .find((line) => line.includes("Section mapping"));

    const mappedSections = Object.fromEntries(
      mappingLine.split(" | ").flatMap((group) => {
        const [, section] = group.match(/→ `### (\w+)`/);
        const types = [...group.matchAll(/`(\w+):`/g)];
        return types.map(([, type]) => [type, section]);
      }),
    );

    const releaseConfig = JSON.parse(readText(RELEASE_CONFIG_PATH));
    const configuredSections = Object.values(releaseConfig.packages)
      .flatMap((entry) => entry["changelog-sections"] ?? [])
      .filter(({ hidden }) => !hidden);

    const expected = { hasPerf: true, drift: [] };
    const actual = {
      hasPerf: configuredSections.some(({ type }) => type === "perf"),
      drift: configuredSections
        .filter(({ type, section }) => mappedSections[type] !== section)
        .map(({ type }) => type),
    };

    assert.deepEqual(actual, expected);
  });

  it("routes the AI-Driven mode to a template that exists", () => {
    const routerText = InstructionAssembler.buildMasterInstructions({
      flavor: "lite",
    });

    const workflowText = readText(WORKFLOW_PATH);
    const routingTexts = [routerText, workflowText];

    const expectedRouted = routingTexts.map(() => true);
    const actualRouted = routingTexts.map((text) =>
      text.includes(AI_DRIVEN_ROUTED_PATH),
    );

    const hasTemplate = fileSystem.existsSync(AI_DRIVEN_PATH);

    assert.ok(hasTemplate, "templates/ai-driven.md is missing");
    assert.deepEqual(actualRouted, expectedRouted);
  });

  /**
   * why: the mode widens what the agent does without a stop, so only the
   * developer's own message may turn it on. A file that claimed it would let
   * whoever writes that file widen the agent, against the Persistence Policy.
   */
  it("activates the AI-Driven mode only from the developer's message", () => {
    const routerText = InstructionAssembler.buildMasterInstructions({
      flavor: "lite",
    });

    const routerLine = routerText
      .split("\n")
      .find((line) => line.includes(AI_DRIVEN_ROUTED_PATH));

    const actualHasFileRule = readText(AI_DRIVEN_PATH).includes(
      "A versioned file never activates the mode.",
    );

    const actualHasMessageCondition =
      routerLine?.includes("the developer's own message") ?? false;

    const expectedTrue = true;

    assert.equal(
      actualHasFileRule,
      expectedTrue,
      "ai-driven.md lost its file-never-activates rule",
    );

    assert.equal(
      actualHasMessageCondition,
      expectedTrue,
      "the router line lost its activation source",
    );
  });

  /**
   * why: the persistent mode outlives the cycle that turned it on, so it sits
   * in a section of `session.md` that END's Session Reset does not clear, and
   * the banner names it on every turn, which is what makes a line nobody asked
   * for visible at once.
   */
  it("keeps the AI-Driven mode outside the reset and in the banner", () => {
    const sessionLines = readText(SESSION_TEMPLATE_PATH).split("\n");

    const expectedOrder = ["## Now", "## Mode", "## Active"];
    const actualOrder = sessionLines.filter((line) =>
      expectedOrder.includes(line),
    );

    const hasBannerMode = readText(WORKFLOW_PATH).includes(AI_DRIVEN_BANNER);

    assert.deepEqual(actualOrder, expectedOrder);
    assert.ok(hasBannerMode, "the Phase Banner no longer names the mode");
  });

  /**
   * why: lowercase beside "Spec Lane" and "Fast Lane" reads as a typo. The
   * mode is AI-Driven; lowercase is what the developer types or the session
   * file stores, so in prose it only appears as code, in a path or in a link.
   */
  it("writes the name of the AI-Driven mode capitalized in prose", () => {
    const documentPaths = [
      ...listMarkdown(path.join(ASSETS, "instructions")),
      ...listMarkdown(path.join(ASSETS, "skills")),
      ...listMarkdown(path.join(ASSETS, "tooling")),
      ...listMarkdown(path.join(REPOSITORY_ROOT, "docs", "concepts")),
      ...listMarkdown(path.join(REPOSITORY_ROOT, "docs", "reference")),
      README_PATH,
      TRANSLATED_README_PATH,
    ];

    const expectedLowercase = [];
    const actualLowercase = documentPaths.filter((documentPath) =>
      LOWERCASE_MODE_NAME.test(
        readText(documentPath).replace(CODE_OR_COMMENT, ""),
      ),
    );

    assert.deepEqual(actualLowercase, expectedLowercase);
  });
});

function findLeanGaps(markdown) {
  const longBlocks = readProseBlocks(markdown)
    .filter((block) => block.length > README_BLOCK_LIMIT)
    .map((block) => `${block.length} characters: ${block.slice(0, 60)}`);

  const [opening, ...afterAnimation] = markdown.split(/<img[^>]*\.gif"/);
  const openingWords = countWords(readProseBlocks(opening).join(" "));
  const totalWords = countWords(markdown);

  const gaps = [...longBlocks];

  if (afterAnimation.length === 0) {
    gaps.push("no animation");
  }

  if (openingWords > README_OPENING_WORD_LIMIT) {
    gaps.push(`${openingWords} words before the first animation`);
  }

  if (totalWords > README_WORD_LIMIT) {
    gaps.push(`${totalWords} words`);
  }

  const visibleWords = countWords(
    markdown.replace(COLLAPSED_BLOCK, "").replace(HIDDEN_MARKUP, ""),
  );

  if (visibleWords > README_VISIBLE_WORD_LIMIT) {
    gaps.push(`${visibleWords} words outside <details>`);
  }

  if (TEXT_UNDER_TABLE.test(markdown)) {
    gaps.push("text under a table");
  }

  return gaps;
}

/**
 * why: the limit is on what a reader sees, so tags, link targets and fenced
 * examples do not count. A bullet and a table cell are blocks of their own.
 */
function readProseBlocks(markdown) {
  const visibleText = markdown
    .replace(/^```.*\n[\s\S]*?^```/gm, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^> ?/gm, "");

  const blocks = visibleText
    .split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.) )|\n(?=\|)|\|/)
    .map((block) => block.replace(/\s+/g, " ").trim())
    .filter((block) => block !== "");

  return blocks;
}

function countWords(text) {
  const words = text.split(/\s+/).filter((word) => word !== "");

  const wordCount = words.length;
  return wordCount;
}

function listMarkdown(directory) {
  const markdownPaths = fileSystem
    .readdirSync(directory, { recursive: true })
    .filter((entry) => entry.endsWith(".md"))
    .map((entry) => path.join(directory, entry));

  return markdownPaths;
}

function readText(targetPath) {
  const content = fileSystem.readFileSync(targetPath, "utf8");
  return content;
}

function readJson(targetPath) {
  const parsedContent = JSON.parse(readText(targetPath));
  return parsedContent;
}

// why: the hook is the only place the accepted type list exists.
function readAcceptedTypes() {
  const hookContent = readText(COMMIT_MSG_PATH);
  const patternMatch = hookContent.match(/\^\(([a-z|]+)\)/);

  const acceptedTypes = patternMatch[1].split("|");
  return acceptedTypes;
}

function readGuardrailNames(markdown) {
  const lines = markdown.split("\n");
  const headerIndex = lines.findIndex((line) =>
    /^\| Guardrail\s+\|/.test(line),
  );

  if (headerIndex === -1) {
    const noTable = [];
    return noTable;
  }

  const rowLines = lines.slice(headerIndex + 2);
  const tableEnd = rowLines.findIndex((line) => !line.startsWith("|"));
  const tableRows = tableEnd === -1 ? rowLines : rowLines.slice(0, tableEnd);

  const guardrailNames = tableRows.map((row) =>
    row.split("|")[1].replace(/\*\*/g, "").trim(),
  );

  return guardrailNames;
}

function readGuardrailTokens(markdown) {
  const lines = markdown.split("\n");
  const headerIndex = lines.findIndex((line) =>
    /^\| Guardrail\s+\|/.test(line),
  );

  const rowLines = lines.slice(headerIndex + 2);
  const tableEnd = rowLines.findIndex((line) => !line.startsWith("|"));
  const tableRows = tableEnd === -1 ? rowLines : rowLines.slice(0, tableEnd);

  const rowTokens = tableRows.map(
    (row) =>
      row
        .split("|")
        .slice(2)
        .join("|")
        .match(/`[^`]+`|\d+/g)
        ?.sort() ?? [],
  );

  return rowTokens;
}

/**
 * why: a set of spans without spaces let `ai-driven on` turn into
 * `ai-driven ligado` unseen, and a span written twice in one language and
 * once in the other. Every inline span counts, spaces included, as a sorted
 * list with its repeats; a `<...>` placeholder is translated text, so it
 * reads as `<>`. Fenced blocks are translated diagrams, except the
 * commands of a `bash` fence, which count up to their `#` comment.
 */
function readParitySections(markdown) {
  const sections = markdown.split(/\n(?=## )/).map((section) => {
    const headingLevels = (section.match(/^#{2,6} /gm) ?? []).map((heading) =>
      heading.trim(),
    );

    const fenceCount = (section.match(/^```/gm) ?? []).length;
    const fences = section.match(/^```.*\n[\s\S]*?^```/gm) ?? [];
    const prose = fences.reduce(
      (text, fence) => text.replace(fence, ""),
      section,
    );

    const commands = fences
      .filter((fence) => fence.startsWith("```bash"))
      .flatMap((fence) => fence.split("\n").slice(1, -1))
      .map((line) => line.split(" #")[0].trim())
      .filter((line) => line !== "" && !line.startsWith("#"));

    const spans = (prose.match(/`[^`\n]+`|\b\d+\b/g) ?? []).map((span) =>
      span.replace(/<[^>]*>/g, "<>"),
    );

    const tokens = [...spans, ...commands].sort();

    const paritySection = { headingLevels, fenceCount, tokens };
    return paritySection;
  });

  return sections;
}
