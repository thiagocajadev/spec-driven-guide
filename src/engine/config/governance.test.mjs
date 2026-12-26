import { describe, it } from "node:test";
import assert from "node:assert/strict";
import eslintConfig from "../../../eslint.config.mjs";
import { sdgEslintConfig } from "../../assets/tooling/eslint-config/snippet.mjs";
import { NARRATIVE_CHECKLIST, parseWorkChecklist } from "./governance.mjs";

const EXPECT_PASS = true;
const EXPECT_FAIL = false;

function findRule(label) {
  const rule = NARRATIVE_CHECKLIST.find((item) => item.label === label);
  return rule;
}

describe("governance.NARRATIVE_CHECKLIST", () => {
  it("parses all 8 Form items from WorkChecklist in code-style.md", () => {
    const expectedChecklistSize = 8;
    const actualChecklistSize = NARRATIVE_CHECKLIST.length;

    const failureMessage = "parser regex must capture every Form item";

    assert.equal(actualChecklistSize, expectedChecklistSize, failureMessage);
  });

  it("maps every label to a heuristic or to a lint rule (no orphan rules)", () => {
    const orphanRules = NARRATIVE_CHECKLIST.filter(
      (rule) => rule.heuristic === null && rule.lintRule === null,
    );

    const orphanLabels = orphanRules.map((rule) => rule.label);
    const actualOrphanCount = orphanRules.length;
    const expectedOrphanCount = 0;
    const failureMessage = `every checklist label must name what checks it. Orphans: ${orphanLabels.join(", ")}`;

    assert.equal(actualOrphanCount, expectedOrphanCount, failureMessage);
  });

  it("says what each enforced label's heuristic checks", () => {
    const expectedUnscoped = [];
    const actualUnscoped = NARRATIVE_CHECKLIST.filter(
      (rule) => rule.heuristic !== null && !rule.checks,
    ).map((rule) => rule.label);

    assert.deepEqual(actualUnscoped, expectedUnscoped);
  });

  it("leaves to ESLint only labels whose rule this repository and the snippet turn on", () => {
    const lintedRules = NARRATIVE_CHECKLIST.filter((rule) => rule.lintRule).map(
      (rule) => rule.lintRule,
    );

    const repositoryRules = Object.assign(
      {},
      ...eslintConfig.filter((entry) => !entry.files).map(({ rules }) => rules),
    );

    const expectedRules = ["local/stepdown", "local/explaining-return"];
    const actualRules = lintedRules;

    const expectedSeverities = ["error", "error"];
    const actualSeverities = lintedRules.map((name) => repositoryRules[name]);

    const expectedShipped = ["warn", "warn"];
    const actualShipped = lintedRules.map(
      (name) => sdgEslintConfig.rules[name],
    );

    assert.deepEqual(actualRules, expectedRules);
    assert.deepEqual(actualSeverities, expectedSeverities);
    assert.deepEqual(actualShipped, expectedShipped);
  });

  it("exposes Pure entry point, Explaining Returns, and Boolean prefix as enforced rules", () => {
    const actualRuleLabels = NARRATIVE_CHECKLIST.map((rule) => rule.label);
    const requiredRules = [
      "Pure entry point",
      "Explaining Returns",
      "Boolean prefix",
    ];

    for (const expectedLabel of requiredRules) {
      const actualIsPresent = actualRuleLabels.includes(expectedLabel);
      const expectedIsPresent = true;
      const failureMessage = `checklist must expose label "${expectedLabel}"`;

      assert.equal(actualIsPresent, expectedIsPresent, failureMessage);
    }
  });
});

describe("governance.parseWorkChecklist", () => {
  it("refuses a code-style without the WorkChecklist rule", () => {
    const parseMissingRule = () => parseWorkChecklist("# Code Style\n");

    const expectedError = /no <rule name="WorkChecklist">/;

    assert.throws(parseMissingRule, expectedError);
  });

  it("refuses a WorkChecklist rule without a Form section", () => {
    const content = '<rule name="WorkChecklist">\n\n## Work Checklist\n</rule>';
    const parseMissingForm = () => parseWorkChecklist(content);

    const expectedError = /no ### Form section/;

    assert.throws(parseMissingForm, expectedError);
  });

  it("refuses a Form section that lists no items", () => {
    const content = '<rule name="WorkChecklist">\n### Form\n\nprose\n</rule>';
    const parseEmptyForm = () => parseWorkChecklist(content);

    const expectedError = /lists no items/;

    assert.throws(parseEmptyForm, expectedError);
  });
});

describe("governance.validateNamingDiscipline (No framework abbreviations)", () => {
  const rule = findRule("No framework abbreviations");

  it("flags banned abbreviations as function parameters", () => {
    const source = "function handler(req, res) { const context = {}; }";

    const result = rule.heuristic(source);
    const actualPass = result.pass;
    const actualReason = result.reason;
    const expectedReqPattern = /req/;
    const expectedResPattern = /res/;

    assert.equal(actualPass, EXPECT_FAIL);
    assert.match(actualReason, expectedReqPattern);
    assert.match(actualReason, expectedResPattern);
  });

  it("flags the full 12-token banned set", () => {
    const bannedTokens = [
      "ctx",
      "idx",
      "tmp",
      "arr",
      "val",
      "cb",
      "mgr",
      "ctrl",
      "svc",
      "prev",
    ];

    for (const token of bannedTokens) {
      const source = `function step(${token}) { return ${token}; }`;
      const expectedPass = EXPECT_FAIL;
      const actualPass = rule.heuristic(source).pass;
      const failureMessage = `must flag token "${token}"`;

      assert.equal(actualPass, expectedPass, failureMessage);
    }
  });

  it("allows expanded names", () => {
    const source =
      "function handler(request, response) { const context = { request }; }";

    const expectedPass = EXPECT_PASS;

    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });

  it("does not match substrings without word boundary (Promise.resolve)", () => {
    const source = "const settled = Promise.resolve(value);";

    const expectedPass = EXPECT_PASS;
    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });

  it("does not match banned tokens inside string literals", () => {
    const source = "const message = 'please req a review on res';";

    const expectedPass = EXPECT_PASS;
    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });

  it("does not match banned tokens inside comments", () => {
    const source = [
      "// req is fine here",
      "const payload = request.body;",
    ].join("\n");

    const expectedPass = EXPECT_PASS;

    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });
});

describe("governance.validateSlaCompliance (Pure entry point)", () => {
  const rule = findRule("Pure entry point");
  const judgeBody = (bodyLines) => {
    const source = ["function run() {", ...bodyLines, "}", ""].join("\n");
    const isPass = rule.heuristic(source).pass;
    return isPass;
  };

  it("counts statements, not the lines the formatter spreads them over", () => {
    const inputBodies = [
      ["  start();"],
      ["  start({", "    port: options?.port,", "    host: 1,", "  });"],
      ["  const app = start({", "    port: 1,", "  });", "", "  return app;"],
      ["  // why: the hook needs it.", "  start();"],
      [
        "  start()",
        "    .then(print)",
        "    .catch((error) => {",
        "      fail(error);",
        "    });",
      ],
    ];

    inputBodies.push(
      ["  start({", "    port: env.PORT ?? 1,", '    host: "x",', "  });"],
      ["  /**", "   * why: the hook needs it.", "   */", "  start();"],
    );

    const expectedPasses = inputBodies.map(() => EXPECT_PASS);
    const actualPasses = inputBodies.map(judgeBody);

    assert.deepEqual(actualPasses, expectedPasses);
  });

  it("still flags a second statement and a ternary, on one line or more", () => {
    const inputBodies = [
      ["  first();", "  second();"],
      ["  first({", "    a: 1,", "  });", "  second();"],
      ["  const app = start();", "  print(app);", "  return app;"],
      ["  start(isDev ? 1 : 2);"],
      ["  start(", "    isDev", "      ? 1", "      : 2,", "  );"],
      ["  if (", "    isDev &&", "    isCi", "  ) {", "    first();", "  }"],
      ['  start("src/*");', "  second();", '  third("**/x");'],
      ["  try {", "    start();", "  } catch {", "    stop();", "  }"],
      ["  if (isDev) {", "    first();", "  } else {", "    second();", "  }"],
    ];

    const expectedPasses = inputBodies.map(() => EXPECT_FAIL);
    const actualPasses = inputBodies.map(judgeBody);

    assert.deepEqual(actualPasses, expectedPasses);
  });
});

describe("governance.validateVerticalDensity (Vertical Density)", () => {
  const rule = findRule("Vertical Density");

  it("flags double blank lines", () => {
    const source = [
      "function first() {",
      "  return null;",
      "}",
      "",
      "",
      "function second() {",
      "  return null;",
      "}",
      "",
    ].join("\n");

    const result = rule.heuristic(source);
    const actualPass = result.pass;
    const actualReason = result.reason;
    const expectedReasonPattern = /double blank line/;

    assert.equal(actualPass, EXPECT_FAIL);
    assert.match(actualReason, expectedReasonPattern);
  });

  it("accepts single blank between groups", () => {
    const source = [
      "function first() {",
      "  return null;",
      "}",
      "",
      "function second() {",
      "  return null;",
      "}",
      "",
    ].join("\n");

    const expectedPass = EXPECT_PASS;

    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });

  it("flags blank between atomic prep and return (Explaining Return Tight)", () => {
    const source = [
      "function compute(a, b) {",
      "  const sum = 1;",
      "",
      "  return sum;",
      "}",
      "",
    ].join("\n");

    const result = rule.heuristic(source);
    const actualPass = result.pass;
    const actualReason = result.reason;
    const expectedReasonPattern = /Explaining Return pair must be tight/;

    assert.equal(actualPass, EXPECT_FAIL);
    assert.match(actualReason, expectedReasonPattern);
  });

  it("accepts tight Explaining Return pair", () => {
    const source = [
      "function compute(a, b) {",
      "  const sum = 1;",
      "  return sum;",
      "}",
      "",
    ].join("\n");

    const expectedPass = EXPECT_PASS;

    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });

  it("accepts multi-atomic group with legitimate final blank", () => {
    const source = [
      "function compute(a, b, c) {",
      "  const left = 1;",
      "  const right = 2;",
      "  const merged = 3;",
      "",
      "  return merged;",
      "}",
      "",
    ].join("\n");

    const result = rule.heuristic(source);

    const expectedHasTightViolation = EXPECT_FAIL;

    const actualHasTightViolation = (result.reason || "").includes(
      "Explaining Return pair",
    );

    assert.equal(actualHasTightViolation, expectedHasTightViolation);
  });

  it("flags orphan atomic after tight pair", () => {
    const source = [
      "function shape() {",
      "  const a = 1;",
      "  const b = 2;",
      "",
      "  const c = 3;",
      "}",
      "",
    ].join("\n");

    const result = rule.heuristic(source);
    const actualPass = result.pass;
    const actualReason = result.reason;
    const expectedReasonPattern = /orphan atomic/;

    assert.equal(actualPass, EXPECT_FAIL);
    assert.match(actualReason, expectedReasonPattern);
  });

  it("accepts tight trio of atomics", () => {
    const source = [
      "function shape() {",
      "  const a = 1;",
      "  const b = 2;",
      "  const c = 3;",
      "}",
      "",
    ].join("\n");

    const expectedPass = EXPECT_PASS;

    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });

  it("accepts 2+2 balanced groups", () => {
    const source = [
      "function shape() {",
      "  const a = 1;",
      "  const b = 2;",
      "",
      "  const c = 3;",
      "  const d = 4;",
      "}",
      "",
    ].join("\n");

    const result = rule.heuristic(source);

    const expectedHasOrphanViolation = EXPECT_FAIL;

    const actualHasOrphanViolation = (result.reason || "").includes(
      "orphan atomic",
    );

    assert.equal(actualHasOrphanViolation, expectedHasOrphanViolation);
  });

  it("does not flag orphan when trailing line is a rich step with call", () => {
    const source = [
      "function shape() {",
      "  const a = 1;",
      "  const b = 2;",
      "",
      "  const result = compute(a, b);",
      "}",
      "",
    ].join("\n");

    const result = rule.heuristic(source);

    const expectedHasOrphanViolation = EXPECT_FAIL;

    const actualHasOrphanViolation = (result.reason || "").includes(
      "orphan atomic",
    );

    assert.equal(actualHasOrphanViolation, expectedHasOrphanViolation);
  });

  it("flags Explaining Return Tight with call-expression prep", () => {
    const source = [
      "function pick() {",
      "  const today = computeToday();",
      "",
      "  return today;",
      "}",
      "",
    ].join("\n");

    const result = rule.heuristic(source);
    const actualPass = result.pass;
    const actualReason = result.reason;
    const expectedReasonPattern = /Explaining Return pair must be tight/;

    assert.equal(actualPass, EXPECT_FAIL);
    assert.match(actualReason, expectedReasonPattern);
  });

  it("flags Explaining Return Tight with property-access prep", () => {
    const source = [
      "function pick() {",
      "  const name = user.displayName;",
      "",
      "  return name;",
      "}",
      "",
    ].join("\n");

    const result = rule.heuristic(source);
    const actualPass = result.pass;
    const actualReason = result.reason;
    const expectedReasonPattern = /Explaining Return pair must be tight/;

    assert.equal(actualPass, EXPECT_FAIL);
    assert.match(actualReason, expectedReasonPattern);
  });

  it("flags Explaining Return Tight with await-expression prep", () => {
    const source = [
      "async function pick() {",
      "  const record = await fetchRow();",
      "",
      "  return record;",
      "}",
      "",
    ].join("\n");

    const result = rule.heuristic(source);
    const actualPass = result.pass;
    const actualReason = result.reason;
    const expectedReasonPattern = /Explaining Return pair must be tight/;

    assert.equal(actualPass, EXPECT_FAIL);
    assert.match(actualReason, expectedReasonPattern);
  });
});

describe("governance.validateNoSectionBanners (No section banners)", () => {
  const rule = findRule("No section banners");

  it("flags dash banner", () => {
    const source = [
      "// ---------- Helpers ----------",
      "function helper() {}",
    ].join("\n");

    const result = rule.heuristic(source);
    const actualPass = result.pass;
    const actualReason = result.reason;
    const expectedReasonPattern = /Section banner detected/;

    assert.equal(actualPass, EXPECT_FAIL);
    assert.match(actualReason, expectedReasonPattern);
  });

  it("flags equals banner", () => {
    const source = ["// ======= Section =======", "function helper() {}"].join(
      "\n",
    );

    const expectedPass = EXPECT_FAIL;

    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });

  it("flags hash banner (python/shell style)", () => {
    const source = ["# ===== Section =====", "def helper(): pass"].join("\n");

    const expectedPass = EXPECT_FAIL;

    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });

  it("flags sql-style banner", () => {
    const source = ["-- ----- Section -----", "SELECT 1;"].join("\n");

    const expectedPass = EXPECT_FAIL;

    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });

  it("accepts clean source without banners", () => {
    const source = [
      "function helper() {}",
      "",
      "function privateOne() {}",
      "",
    ].join("\n");

    const expectedPass = EXPECT_PASS;

    const actualPass = rule.heuristic(source).pass;

    assert.equal(actualPass, expectedPass);
  });
});
