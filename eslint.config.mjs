import js from "@eslint/js";
import globals from "globals";
import prettierRecommended from "eslint-plugin-prettier/recommended";
import { semanticSpacing } from "./src/assets/tooling/eslint-rules/semantic-spacing.mjs";
import { noBooleanComparison } from "./src/assets/tooling/eslint-rules/no-boolean-comparison.mjs";
import { noInlineAssert } from "./src/assets/tooling/eslint-rules/no-inline-assert.mjs";
import { blankBeforeAssertion } from "./src/assets/tooling/eslint-rules/blank-before-assertion.mjs";
import { duplicateConsecutiveStatement } from "./src/assets/tooling/eslint-rules/duplicate-consecutive-statement.mjs";
import { explainingReturn } from "./src/assets/tooling/eslint-rules/explaining-return.mjs";
import { stepdown } from "./src/assets/tooling/eslint-rules/stepdown.mjs";

export default [
  js.configs.recommended,
  prettierRecommended,
  {
    plugins: {
      local: {
        rules: {
          "semantic-spacing": semanticSpacing,
          "no-boolean-comparison": noBooleanComparison,
          "no-inline-assert": noInlineAssert,
          "blank-before-assertion": blankBeforeAssertion,
          "duplicate-consecutive-statement": duplicateConsecutiveStatement,
          "explaining-return": explainingReturn,
          stepdown,
        },
      },
    },
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.node,
      },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-console": "off",
      "no-multi-spaces": "error",
      "prettier/prettier": "error",
      curly: ["error", "all"],
      "no-nested-ternary": "error",
      "operator-linebreak": [
        "error",
        "after",
        { overrides: { "?": "before", ":": "before" } },
      ],
      "multiline-ternary": ["error", "always-multiline"],
      "local/semantic-spacing": ["error", { minBodySize: 2 }],
      "local/no-boolean-comparison": "error",
      "local/no-inline-assert": "error",
      "local/duplicate-consecutive-statement": "error",
      "local/explaining-return": "error",
      "local/stepdown": "error",
      "padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "function", next: "*" },
        { blankLine: "always", prev: "*", next: "function" },
      ],
    },
  },
  {
    files: ["**/*.test.mjs", "**/*.spec.mjs"],
    rules: {
      "local/blank-before-assertion": "error",
    },
  },
  {
    // why: a test file keeps its fixtures above the tests that read them.
    files: ["**/*.test.mjs", "**/*.spec.mjs", "tests/**"],
    rules: {
      "local/explaining-return": "off",
      "local/stepdown": "off",
    },
  },
  {
    // why: git ignores .ai/kit/ (byte copies of src/assets, held by check-sync)
    // and tmp/ (scratch files), so CI never has either.
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/docs/**",
      ".ai/kit/**",
      "tmp/**",
    ],
  },
];
