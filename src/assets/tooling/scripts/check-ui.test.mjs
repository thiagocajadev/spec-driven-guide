import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { CheckUi } from "./check-ui.mjs";
import { TextFile } from "./text-file.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const SCRIPTS_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT_PATH = path.join(SCRIPTS_DIRECTORY, "check-ui.mjs");
const UI_SKILL = path.join(SCRIPTS_DIRECTORY, "../../skills/ui-ux.md");
const COMPONENTS_REFERENCE = path.join(
  SCRIPTS_DIRECTORY,
  "../../skills/ui-ux/components.md",
);

const HUE_STEP = 15;
const FULL_CIRCLE = 360;

// why: the palette ui-ux.md prescribed before this check existed, its default
// blue and its Zinc surfaces, light card and page on the same step.
const FORMER_PALETTE = `
  :root {
    --background: oklch(98% 0.002 285);
    --card: oklch(98% 0.002 285);
    --foreground: oklch(20% 0.005 285);
    --primary: oklch(60% 0.15 250);
    --primary-foreground: oklch(98% 0.002 285);
    --input: oklch(90% 0.004 285);
  }
  .dark {
    --background: oklch(15% 0.005 285);
    --card: oklch(25% 0.006 285);
    --foreground: oklch(93% 0.002 285);
    --input: oklch(30% 0.006 285);
  }`;

function makeStyle(text, label = "app.css") {
  const source = { label, extension: path.extname(label), text };
  return source;
}

function judgeStyle(text, label) {
  const verdict = CheckUi.judgeSources([makeStyle(text, label)]);
  return verdict;
}

function listRules(verdict) {
  const ruleNames = verdict.findings.map(({ rule }) => rule);
  return ruleNames;
}

describe("check-ui.parseColor", () => {
  it("reads the notations a stylesheet uses for the same white", () => {
    const inputColors = [
      "#fff",
      "#ffffff",
      "rgb(255 255 255)",
      "rgb(100%, 100%, 100%)",
      "hsl(0 0% 100%)",
      "0 0% 100%",
      "white",
    ];

    const expectedContrasts = inputColors.map(() => "21.00");
    const actualContrasts = inputColors.map((color) =>
      CheckUi.computeContrast(
        CheckUi.parseColor(color),
        CheckUi.parseColor("#000"),
      ).toFixed(2),
    );

    assert.deepEqual(actualContrasts, expectedContrasts);
  });

  it("agrees with the contrast WCAG publishes for #767676 on white", () => {
    const expectedContrast = "4.54";
    const actualContrast = CheckUi.computeContrast(
      CheckUi.parseColor("#767676"),
      CheckUi.parseColor("#fff"),
    ).toFixed(2);

    assert.equal(actualContrast, expectedContrast);
  });

  it("returns null for a color it cannot compute alone", () => {
    const inputColors = [
      "rgb(0 0 0 / 0.5)",
      "#00000080",
      "color-mix(in oklch, red, blue)",
      "oklch(from red l c h)",
      "linear-gradient(red, blue)",
      "currentColor",
    ];

    const expectedColors = inputColors.map(() => null);
    const actualColors = inputColors.map(CheckUi.parseColor);

    assert.deepEqual(actualColors, expectedColors);
  });
});

describe("check-ui contrast", () => {
  it("refuses the palette the skill used to prescribe", () => {
    const verdict = judgeStyle(FORMER_PALETTE);

    const expectedExit = 1;
    const expectedMessage =
      "light: --primary-foreground on --primary is 3.72:1, needs 4.5:1";

    const actualMessages = verdict.findings.map(({ message }) => message);
    const hasPrimaryFinding = actualMessages.includes(expectedMessage);
    const hasFlatSurface = listRules(verdict).includes("flat-surface");
    const actualExit = verdict.exitCode;

    assert.equal(actualExit, expectedExit);
    assert.ok(hasPrimaryFinding);
    assert.ok(hasFlatSurface);
  });

  it("passes the palette the skill prescribes, at every hue, in both themes", () => {
    const palette = TextFile.read(COMPONENTS_REFERENCE).match(
      /```css\n(:root \{[\s\S]*?)```/,
    )[1];

    const hues = Array.from(
      { length: FULL_CIRCLE / HUE_STEP },
      (_, position) => position * HUE_STEP,
    );

    const verdicts = hues.flatMap((neutral) =>
      hues.map((accent) =>
        judgeStyle(
          palette
            .replace(/--neutral: \d+/, `--neutral: ${neutral}`)
            .replace(/--accent: \d+/, `--accent: ${accent}`),
        ),
      ),
    );

    const expectedFindings = [];
    const actualFindings = verdicts.flatMap(({ findings }) => findings);
    const hasComputedPairs = verdicts.every(({ pairCount }) => pairCount > 0);

    assert.ok(hasComputedPairs);
    assert.deepEqual(actualFindings, expectedFindings);
  });

  it("keeps the role table of ui-ux.md and the recipe on the same values", () => {
    const recipe = TextFile.read(COMPONENTS_REFERENCE).replace(/\s+/g, " ");
    const roleRows = [
      ...TextFile.read(UI_SKILL).matchAll(
        /^\| `([\w-]+)`\s*\| `([^`]+) [HA]`\s*\| `([^`]+) [HA]`/gm,
      ),
    ];

    const expectedGaps = [];
    const actualGaps = roleRows
      .filter(([, role, light, dark]) => {
        const declaration = new RegExp(
          `--${role}: light-dark\\( ?oklch\\(${light} var\\(--\\w+\\)\\), oklch\\(${dark} var\\(--\\w+\\)\\) ?\\)`,
        );

        const isMissing = !declaration.test(recipe);
        return isMissing;
      })
      .map(([, role]) => role);

    const hasRoleRows = roleRows.length > 0;

    assert.ok(hasRoleRows);
    assert.deepEqual(actualGaps, expectedGaps);
  });

  it("follows references, the Tailwind alias and a dark media query", () => {
    const verdict = judgeStyle(`
      :root { --ink: #111; --background: #fafafa; --foreground: var(--ink); }
      @media (prefers-color-scheme: dark) {
        :root { --ink: #333; --background: #111; }
      }
      @theme inline { --color-foreground: var(--foreground); }`);

    const expectedMessages = [
      "dark: --foreground on --background is 1.49:1, needs 4.5:1",
    ];

    const actualMessages = verdict.findings.map(({ message }) => message);

    assert.deepEqual(actualMessages, expectedMessages);
  });

  it("reads a system dark theme that a saved light choice can refuse", () => {
    const verdict = judgeStyle(`
      :root { --background: #fff; --foreground: #111; }
      @media (prefers-color-scheme: dark) {
        :root:not(.light) { --background: #000; --foreground: #333; }
      }`);

    const expectedMessages = [
      "dark: --foreground on --background is 1.66:1, needs 4.5:1",
    ];

    const actualMessages = verdict.findings.map(({ message }) => message);

    assert.deepEqual(actualMessages, expectedMessages);
  });

  it("reads bare channels behind a Tailwind hsl() alias", () => {
    const verdict = judgeStyle(`
      :root { --background: 0 0% 100%; --foreground: 0 0% 60%; }
      @theme { --color-background: hsl(var(--background)); --color-foreground: hsl(var(--foreground)); }`);

    const expectedMessages = [
      "light: --foreground on --background is 2.84:1, needs 4.5:1",
    ];

    const actualMessages = verdict.findings.map(({ message }) => message);

    assert.deepEqual(actualMessages, expectedMessages);
  });

  it("ignores print values and reads :not(.dark) as the light theme", () => {
    const verdict = judgeStyle(`
      :root { --background: #fafafa; --foreground: #222; }
      .dark { --background: #111; --foreground: #eee; }
      :root:not(.dark) { --foreground: #111; }
      @media print { :root { --background: #222; } }`);

    const expectedFindings = [];
    const actualFindings = verdict.findings;

    assert.deepEqual(actualFindings, expectedFindings);
  });

  it("names a declared pair it could not compute", () => {
    const verdict = judgeStyle(
      ":root { --background: #fff; --foreground: rgb(0 0 0 / 0.8); }",
    );

    const expectedPairs = ["light: --foreground on --background"];
    const actualPairs = verdict.unreadPairs;

    assert.deepEqual(actualPairs, expectedPairs);
  });

  it("judges a standalone page apart from the app's stylesheets", () => {
    const verdict = CheckUi.judgeSources([
      makeStyle(":root { --muted: #eee; --muted-foreground: #444; }"),
      makeStyle(
        "<style>:root { --muted: #444; }</style><p>Offline</p>",
        "offline.html",
      ),
    ]);

    const expectedErrors = [];
    const actualErrors = verdict.findings.filter(
      ({ level }) => level === "error",
    );

    assert.deepEqual(actualErrors, expectedErrors);
  });
});

describe("check-ui themes", () => {
  it("refuses a role declared in one theme while the other exists", () => {
    const verdict = judgeStyle(`
      :root { --background: #fafafa; --card: #fff; --foreground: #222; }
      .dark { --background: #111; --foreground: #eee; --border: #333; }`);

    const expectedMessages = [
      "--card is declared in the light theme only",
      "--border is declared in the dark theme only",
    ];

    const actualMessages = verdict.findings
      .filter(({ rule }) => rule === "theme-gap")
      .map(({ message }) => message);

    assert.deepEqual(actualMessages, expectedMessages);
  });

  it("warns, and does not fail, when the project has a single theme", () => {
    const verdict = judgeStyle(
      ":root { --background: #fafafa; --card: #fff; --foreground: #222; }",
    );

    const expectedRules = ["one-theme"];
    const expectedExit = 0;
    const actualRules = listRules(verdict);
    const actualExit = verdict.exitCode;

    assert.deepEqual(actualRules, expectedRules);
    assert.equal(actualExit, expectedExit);
  });

  it("ignores a custom property scoped to a component", () => {
    const verdict = judgeStyle(
      ".badge { --background: #777; --foreground: #888; }",
    );

    const expectedPairCount = 0;
    const actualPairCount = verdict.pairCount;

    assert.equal(actualPairCount, expectedPairCount);
  });
});

describe("check-ui tells", () => {
  it("names each tell by file and line, as a warning", () => {
    const inputText = [
      '<h1 className="bg-clip-text">Fast</h1>',
      '<p className="text-xs uppercase tracking-widest">New</p>',
      '<div className="bg-gradient-to-r from-purple-500 to-pink-500" />',
      '<div className="rounded-lg border-l-4" />',
      '<button className="transition-all">Go</button>',
      '<small className="text-[10px]">Note</small>',
      '<section className="bg-white" />',
    ].join("\n");

    const expectedRules = [
      "gradient-text",
      "tracked-label",
      "violet-gradient",
      "side-stripe",
      "transition-all",
      "tiny-text",
      "raw-surface",
    ];

    const verdict = judgeStyle(inputText, "hero.tsx");
    const actualRules = listRules(verdict);
    const expectedExit = 0;
    const actualExit = verdict.exitCode;

    assert.deepEqual(actualRules, expectedRules);
    assert.equal(actualExit, expectedExit);
  });

  it("stays silent on near misses, comments and a marked line", () => {
    const inputText = [
      '<i className="hover:bg-white/10 bg-white-smoke transition-colors" />',
      "/* never transition: all here */",
      "// never transition: all here",
      '<!-- <p class="bg-white"> -->',
      '<b className="uppercase">USD</b><i className="tracking-tight" />',
      '<p className="text-[12px] text-[110px]" />',
      '<i className="bg-black" /> {/* check-ui-ignore: video letterbox */}',
    ].join("\n");

    const expectedFindings = [];
    const actualFindings = judgeStyle(inputText, "near.tsx").findings;

    assert.deepEqual(actualFindings, expectedFindings);
  });
});

describe("check-ui command", () => {
  it("says skipped when there is no UI file, and exits 0", () => {
    const projectRoot = makeProject({ "README.md": "# Nothing here\n" });

    const expectedOutput = "check-ui: skipped, no UI file to read.\n";
    const expectedStatus = 0;
    const actual = runScript(projectRoot, ["."]);
    const actualOutput = actual.stdout;
    const actualStatus = actual.status;

    assert.equal(actualOutput, expectedOutput);
    assert.equal(actualStatus, expectedStatus);
  });

  it("exits 1 on a failing palette and reads a CRLF file", () => {
    const projectRoot = makeProject({
      "src/app.css": FORMER_PALETTE.replaceAll("\n", "\r\n"),
      "node_modules/kit/app.css": ":root { --card: #fff; }",
    });

    const expectedStatus = 1;
    const expectedStart = "check-ui: 1 file(s)";
    const actual = runScript(projectRoot, ["."]);
    const hasReadOneFile = actual.stdout.startsWith(expectedStart);
    const actualStatus = actual.status;

    assert.equal(actualStatus, expectedStatus);
    assert.ok(hasReadOneFile);
  });

  it("reads a project checked out under a folder named build", () => {
    const projectRoot = path.join(makeProject({}), "build", "app");

    fileSystem.mkdirSync(projectRoot, { recursive: true });
    fileSystem.writeFileSync(path.join(projectRoot, "app.css"), FORMER_PALETTE);

    const expectedStatus = 1;
    const actual = runScript(projectRoot, []);
    const actualStatus = actual.status;

    assert.equal(actualStatus, expectedStatus);
  });

  it("refuses a path that does not exist instead of passing it", () => {
    const projectRoot = makeProject({ "app.css": "" });

    const expectedStatus = 1;
    const expectedFragment = 'check-ui: "missing" does not exist';
    const actual = runScript(projectRoot, ["missing"]);
    const hasReason = actual.stderr.includes(expectedFragment);
    const actualStatus = actual.status;

    assert.equal(actualStatus, expectedStatus);
    assert.ok(hasReason);
  });
});

function makeProject(files) {
  const projectRoot = TemporaryDirectory.make("sdg-check-ui-");

  Object.entries(files).forEach(([relativePath, text]) => {
    const filePath = path.join(projectRoot, relativePath);

    fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
    fileSystem.writeFileSync(filePath, text);
  });

  return projectRoot;
}

function runScript(projectRoot, scriptArguments) {
  const result = spawnSync(
    process.execPath,
    [SCRIPT_PATH, ...scriptArguments],
    {
      cwd: projectRoot,
      encoding: "utf8",
    },
  );

  return result;
}
