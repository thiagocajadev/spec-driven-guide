import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { Linter } from "eslint";

import { explainingReturn } from "../../../assets/tooling/eslint-rules/explaining-return.mjs";
import { noBooleanComparison } from "../../../assets/tooling/eslint-rules/no-boolean-comparison.mjs";

const SKILLS = path.join(import.meta.dirname, "../../../assets/skills");
const GOOD_EXAMPLE =
  /<summary>✅([^<]*)<\/summary>\s*(?:<!--[^>]*-->\s*)?```js\n([\s\S]*?)```/g;
const ANY_EXAMPLE = /```js\n([\s\S]*?)```/;
const COLOR_ROW =
  /^\| `([\w-]+)`\s*\| `([\d.]+)% ([\d.]+) \w`\s*\| `([\d.]+)% ([\d.]+) \w`/gm;
const COLOR_TOKEN =
  /--([\w-]+): light-dark\(\s*oklch\(([\d.]+)% ([\d.]+) [^)]*\)\),\s*oklch\(([\d.]+)% ([\d.]+) /g;
const SURFACES = ["background", "card", "popover", "muted"];
const HUES = Array.from({ length: 72 }, (unused, index) => index * 5);

const LINT_CONFIG = [
  {
    plugins: {
      local: {
        rules: {
          "explaining-return": explainingReturn,
          "no-boolean-comparison": noBooleanComparison,
        },
      },
    },
    rules: {
      curly: ["error", "all"],
      eqeqeq: "error",
      "local/explaining-return": "error",
      "local/no-boolean-comparison": "error",
    },
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
  },
];

function readSkill(fileName) {
  const text = fileSystem.readFileSync(path.join(SKILLS, fileName), "utf8");
  return text;
}

function lintExample([, title, code]) {
  const linter = new Linter();
  const plainMessages = linter.verify(code, LINT_CONFIG);
  const isFragment = plainMessages.some(({ fatal }) => fatal);

  // why: an example that shows the inside of a function starts with no function.
  const messages = isFragment
    ? linter.verify(`async function example() {\n${code}\n}`, LINT_CONFIG)
    : plainMessages;

  const problems = messages.map(
    ({ ruleId, message }) => `${title.trim()}: ${ruleId ?? message}`,
  );

  return problems;
}

function readColors(text, pattern) {
  const colors = [...text.matchAll(pattern)].map(
    ([, role, lightness, chroma, darkLightness, darkChroma]) => [
      role,
      {
        light: [Number(lightness) / 100, Number(chroma)],
        dark: [Number(darkLightness) / 100, Number(darkChroma)],
      },
    ],
  );

  const colorsByRole = Object.fromEntries(colors);
  return colorsByRole;
}

function listWeakBorders(colors) {
  const pairs = ["light", "dark"].flatMap((theme) =>
    SURFACES.map((surface) => ({ theme, surface })),
  );

  const weakBorders = pairs
    .filter(({ theme, surface }) =>
      HUES.some(
        (hue) =>
          measureContrast(
            [...colors.input[theme], hue],
            [...colors[surface][theme], hue],
          ) < 3,
      ),
    )
    .map(({ theme, surface }) => `${theme} ${surface}`);

  return weakBorders;
}

function measureContrast(first, second) {
  const [lighter, darker] = [first, second]
    .map(measureLuminance)
    .sort((left, right) => right - left);

  const contrast = (lighter + 0.05) / (darker + 0.05);
  return contrast;
}

/**
 * why: OKLCH to the linear light WCAG measures, by the matrices of Björn
 * Ottosson. No color package is in the project.
 */
function measureLuminance([lightness, chroma, hue]) {
  const angle = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(angle);
  const b = chroma * Math.sin(angle);

  const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

  const red =
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short;

  const green =
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short;

  const blue =
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short;

  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance;
}

describe("the examples of the skills", () => {
  it("passes the lint of the guide in every example marked as good", () => {
    const skillFiles = fileSystem
      .readdirSync(SKILLS)
      .filter((fileName) => fileName.endsWith(".md"));

    const examples = skillFiles.flatMap((fileName) => [
      ...readSkill(fileName).matchAll(GOOD_EXAMPLE),
    ]);

    const hasExamples = examples.length > 0;
    const expectedProblems = [];
    const actualProblems = examples.flatMap(lintExample);

    assert.ok(hasExamples);
    assert.deepEqual(actualProblems, expectedProblems);
  });

  it("shows a bad alignment that differs from the good one", () => {
    const [, alignmentSection] = readSkill("visual-density.md").split(
      "## No column alignment",
    );

    const [badPart, goodPart] = alignmentSection.split("<summary>✅");
    const [, actualBad] = badPart.match(ANY_EXAMPLE);
    const [, expectedOther] = goodPart.match(ANY_EXAMPLE);

    assert.notEqual(actualBad, expectedOther);
  });

  it("keeps the border of a control at 3:1 on every surface, at any hue", () => {
    const expectedWeakBorders = [[], []];
    const actualWeakBorders = [
      readColors(readSkill("ui-ux.md"), COLOR_ROW),
      readColors(readSkill("ui-ux/components.md"), COLOR_TOKEN),
    ].map(listWeakBorders);

    assert.deepEqual(actualWeakBorders, expectedWeakBorders);
  });
});
