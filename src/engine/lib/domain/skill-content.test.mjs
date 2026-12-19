import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.join(__dirname, "..", "..", "..", "assets");

const WORKFLOW = path.join(ASSETS, "instructions", "templates", "workflow.md");
const CODE_STYLE = path.join(ASSETS, "skills", "code-style.md");
const CHECKLIST_SOUL = path.join(ASSETS, "skills", "checklist-soul.md");
const UI_SKILL = path.join(ASSETS, "skills", "ui-ux.md");
const UI_REFERENCES_DIRECTORY = path.join(ASSETS, "skills", "ui-ux");
const LAND_COMMAND = path.join(
  ASSETS,
  "instructions",
  "commands",
  "sdg-land.md",
);
const STACK_TEMPLATE = path.join(
  ASSETS,
  "instructions",
  "templates",
  "backlog",
  "stack.md",
);
const DELIVERY_COMPETENCY = path.join(
  ASSETS,
  "instructions",
  "competencies",
  "delivery.md",
);

function readAsset(assetPath) {
  const content = fileSystem.readFileSync(assetPath, "utf8");
  return content;
}

describe("Skill Content: Governance Layer", () => {
  describe("code-style.md essentials", () => {
    it("opens with a two-line Security-First block", () => {
      const input = readAsset(CODE_STYLE);

      const expectedFragments = [
        "## Security first",
        "Default deny at every boundary",
        "Never concatenate user input",
      ];

      const actualMissing = expectedFragments.filter(
        (fragment) => !input.includes(fragment),
      );

      const expectedEmpty = [];

      assert.deepEqual(
        actualMissing,
        expectedEmpty,
        "Security-first block must be explicit and early",
      );
    });

    it("exposes a WorkChecklist rule holding a Form section", () => {
      const input = readAsset(CODE_STYLE);

      const ruleIndex = input.indexOf('<rule name="WorkChecklist">');
      const formIndex = input.indexOf("### Form");
      const actualRuleExists = ruleIndex !== -1;
      const actualOrdered = formIndex > ruleIndex;
      const actual = actualRuleExists && actualOrdered;
      const expected = true;

      assert.strictEqual(
        actual,
        expected,
        "WorkChecklist must exist with its Form section",
      );
    });

    // why: current models treat a recited checklist as noise, and the Form
    // items are verified at TEST, where a check outside the model reads them.
    it("asks for no recitation before writing", () => {
      const input = readAsset(CODE_STYLE);

      const expectedRecitations = [];
      const actualRecitations = input.match(/\brecit\w*/gi) ?? [];

      assert.deepEqual(actualRecitations, expectedRecitations);
    });

    it("leaves the writing passes in checklist-soul.md unrecited too", () => {
      const input = readAsset(CHECKLIST_SOUL);

      const expectedInstructions = [];
      const actualInstructions =
        input.match(/\brecite\b|\bmental reset\b|\britual\b/gi) ?? [];

      assert.deepEqual(actualInstructions, expectedInstructions);
    });

    it("enumerates the eight Form items, each wired to a check", () => {
      const input = readAsset(CODE_STYLE);

      const expectedFragments = [
        "Narrative Siblings",
        "Explaining Returns",
        "No framework abbreviations",
        "Vertical Density",
        "Revealing Module Pattern",
        "Boolean prefix",
        "No section banners",
        "Pure entry point",
      ];

      const actualMissing = expectedFragments.filter(
        (fragment) => !input.includes(fragment),
      );

      const expectedEmpty = [];

      assert.deepEqual(
        actualMissing,
        expectedEmpty,
        "Form section must match the labels governance.mjs wires",
      );
    });

    it("bans Engineering Laws / DNA-GATE vocabulary from code-style", () => {
      const input = readAsset(CODE_STYLE);

      const forbiddenFragments = [
        "Engineering Laws",
        "DNA-GATE",
        "staff-dna",
        "Sovereign Protocol",
      ];

      const actualLeaks = forbiddenFragments.filter((fragment) =>
        input.includes(fragment),
      );

      const expectedEmpty = [];

      assert.deepEqual(
        actualLeaks,
        expectedEmpty,
        "code-style must not reference removed governance ceremony",
      );
    });
  });

  describe("sdg-land.md: phase order and STACK shape", () => {
    it("runs its phases in the order SECURITY, STACK, ARCHITECTURE, SCOPE, BACKLOG", () => {
      const input = readAsset(LAND_COMMAND);

      const phaseOrder = [
        "## Phase: VISION",
        "## Phase: SURVEY",
        "## Phase: SECURITY",
        "## Phase: STACK",
        "## Phase: ARCHITECTURE",
        "## Phase: SCOPE",
        "## Phase: BACKLOG",
        "## Phase: STOP",
      ];

      const headingIndexes = phaseOrder.map((heading) =>
        input.indexOf(heading),
      );

      const actualIsInOrder = headingIndexes.every(
        (headingIndex, position) =>
          headingIndex !== -1 &&
          (position === 0 || headingIndex > headingIndexes[position - 1]),
      );

      const expectedIsInOrder = true;

      assert.strictEqual(
        actualIsInOrder,
        expectedIsInOrder,
        `sdg-land.md must run ${phaseOrder.join(", ")} in that order`,
      );
    });

    it("references the canonical WebFetch allow-list sources", () => {
      const input = readAsset(LAND_COMMAND);

      const expectedSources = [
        "nodejs.org/api/",
        "react.dev",
        "typescriptlang.org",
        "docs.python.org",
        "go.dev/doc",
        "doc.rust-lang.org",
      ];

      const actualMissing = expectedSources.filter(
        (fragment) => !input.includes(fragment),
      );

      const expectedEmpty = [];

      assert.deepEqual(
        actualMissing,
        expectedEmpty,
        "Phase STACK must expose the doc-source allow-list",
      );
    });

    it("directs the output to .ai/backlog/stack.md", () => {
      const input = readAsset(LAND_COMMAND);

      const actualHasStackOutputRef = input.includes(".ai/backlog/stack.md");
      const expectedHasStackOutputRef = true;

      assert.strictEqual(actualHasStackOutputRef, expectedHasStackOutputRef);
    });
  });

  describe("stack.md seed template", () => {
    it("exposes the four canonical role headers", () => {
      const input = readAsset(STACK_TEMPLATE);

      const expectedHeaders = [
        "### Backend",
        "### Frontend",
        "### Data",
        "### Scripts",
      ];

      const actualMissing = expectedHeaders.filter(
        (fragment) => !input.includes(fragment),
      );

      const expectedEmpty = [];

      assert.deepEqual(
        actualMissing,
        expectedEmpty,
        "stack.md seed must declare all four role headers",
      );
    });

    it("guides the developer to run land:", () => {
      const input = readAsset(STACK_TEMPLATE);

      const actualHasLandHint = input.includes("run `land:`");
      const expectedHasLandHint = true;

      assert.strictEqual(
        actualHasLandHint,
        expectedHasLandHint,
        "seed must tell the dev to populate via land:",
      );
    });
  });

  describe("competencies/delivery.md: fused contract", () => {
    it("contains both Backend and Frontend discriminated sections", () => {
      const input = readAsset(DELIVERY_COMPETENCY);

      const expectedFragments = [
        "## Backend (load if the task is server-side)",
        "## Frontend (load if the task is UI)",
        "Response Envelope",
        "Design System",
      ];

      const actualMissing = expectedFragments.filter(
        (fragment) => !input.includes(fragment),
      );

      const expectedEmpty = [];

      assert.deepEqual(
        actualMissing,
        expectedEmpty,
        "delivery.md must contain both discriminated sections",
      );
    });
  });

  // why: the skill once fell back to gray plus blue and to Inter when nobody
  // chose, declared a light theme whose card equals its page, and met a spacing
  // cap in delivery.md that its own section spacing exceeded. Each test below
  // fails on that text.
  describe("ui-ux.md: direction, two themes, one source for space", () => {
    it("prescribes no fallback palette, preset or font pairing", () => {
      const input = readAsset(UI_SKILL);

      const expectedFallbacks = [];
      const actualFallbacks =
        input.match(/Default Palette|Preset Catalog|default to \[1\]/g) ?? [];

      assert.deepEqual(actualFallbacks, expectedFallbacks);
    });

    it("gives each surface a different lightness in each theme", () => {
      const input = readAsset(UI_SKILL);
      const surfaceRoles = ["background", "card", "popover", "muted"];
      const surfaceRows = surfaceRoles.map((role) => readRoleRow(input, role));

      const expectedCount = surfaceRoles.length;
      const actualLightCount = new Set(surfaceRows.map((row) => row.light))
        .size;

      const actualDarkCount = new Set(surfaceRows.map((row) => row.dark)).size;

      assert.equal(actualLightCount, expectedCount);
      assert.equal(actualDarkCount, expectedCount);
    });

    it("leaves the spacing values to ui-ux.md", () => {
      const input = readAsset(DELIVERY_COMPETENCY);

      const expectedValues = [];
      const actualValues = input.match(/\bgap-\d+/g) ?? [];

      assert.deepEqual(actualValues, expectedValues);
    });

    it("names every reference file it ships, and no other", () => {
      const input = readAsset(UI_SKILL);

      const expectedFiles = fileSystem
        .readdirSync(UI_REFERENCES_DIRECTORY)
        .sort();

      const namedFiles = [
        ...input.matchAll(/\.ai\/kit\/skills\/ui-ux\/([\w-]+\.md)/g),
      ].map((match) => match[1]);

      const actualFiles = [...new Set(namedFiles)].sort();

      assert.deepEqual(actualFiles, expectedFiles);
    });

    it("asks for captures at both widths, in both themes, with a stop", () => {
      const input = readAsset(UI_SKILL);
      const loopRule = input.match(
        /<rule name="ScreenshotLoop">([\s\S]*?)<\/rule>/,
      );

      const loopText = loopRule?.[1] ?? "";
      const expectedFragments = [
        "1440x900",
        "390x844",
        "in light and in dark",
        "Stop after two rounds",
      ];

      const expectedMissing = [];
      const actualMissing = expectedFragments.filter(
        (fragment) => !loopText.includes(fragment),
      );

      assert.deepEqual(actualMissing, expectedMissing);
    });

    it("points delivery.md at rules that exist", () => {
      const skillText = readAsset(UI_SKILL);
      const deliveryText = readAsset(DELIVERY_COMPETENCY);
      const referencedRules = ["Direction", "Color", "Space", "ScreenshotLoop"];

      const expectedGaps = [];
      const actualGaps = referencedRules.filter(
        (rule) =>
          !skillText.includes(`<rule name="${rule}">`) ||
          !deliveryText.includes(`\`${rule}\``),
      );

      assert.deepEqual(actualGaps, expectedGaps);
    });
  });

  describe("workflow.md Phase CODE", () => {
    it("opens Phase CODE on the context load, with no recitation", () => {
      const input = readAsset(WORKFLOW);

      const expectedFirstStep = "1. **Context Load**";
      const expectedRecitations = [];
      const phaseCode = input.match(
        /<rule name="PhaseCODE">([\s\S]*?)<\/rule>/,
      );

      const actualFirstStep = phaseCode[1].trim().split("\n").at(0);
      const isContextLoadFirst = actualFirstStep.startsWith(expectedFirstStep);
      const actualRecitations = input.match(/\brecit\w*/gi) ?? [];

      assert.ok(isContextLoadFirst);
      assert.deepEqual(actualRecitations, expectedRecitations);
    });

    it("points the Form check at the WorkChecklist TEST verifies", () => {
      const input = readAsset(WORKFLOW);

      const expectedFragments = ["`WorkChecklist`", "**Form**"];
      const actualMissing = expectedFragments.filter(
        (fragment) => !input.includes(fragment),
      );

      const expectedEmpty = [];

      assert.deepEqual(
        actualMissing,
        expectedEmpty,
        "Phase CODE and TEST must name the Form items they verify",
      );
    });

    it("has shed all Laws / DNA-GATE vocabulary", () => {
      const input = readAsset(WORKFLOW);

      const forbiddenFragments = [
        "DNA-GATE CONFIRMED",
        "SUPREME BLOCK",
        "Engineering Laws",
        "Law 1 violation",
        "staff-dna.md",
      ];

      const actualLeaks = forbiddenFragments.filter((fragment) =>
        input.includes(fragment),
      );

      const expectedEmpty = [];

      assert.deepEqual(
        actualLeaks,
        expectedEmpty,
        "workflow.md must not retain removed governance ceremony",
      );
    });
  });
});

function readRoleRow(skillText, role) {
  const rowPattern = new RegExp(
    `^\\| \`${role}\`\\s*\\| \`([\\d.]+)%[^|]*\\| \`([\\d.]+)%`,
    "m",
  );

  const rowMatch = skillText.match(rowPattern);
  const roleRow = { light: rowMatch?.[1], dark: rowMatch?.[2] };
  return roleRow;
}
