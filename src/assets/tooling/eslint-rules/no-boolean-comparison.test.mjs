import { describe, it } from "node:test";
import { RuleTester } from "eslint";
import { noBooleanComparison } from "./no-boolean-comparison.mjs";

const ruleTester = new RuleTester({
  languageOptions: { ecmaVersion: "latest", sourceType: "module" },
});

const ERROR_MESSAGE =
  "Avoid comparing to boolean literals. Use the value directly.";

function suggest(output) {
  const expectedError = {
    message: ERROR_MESSAGE,
    suggestions: [{ messageId: "useValue", output }],
  };

  return expectedError;
}

describe("no-boolean-comparison", () => {
  it("passes for truthy/falsy checks without literal comparison", () => {
    ruleTester.run("no-boolean-comparison", noBooleanComparison, {
      valid: [
        { code: "if (value) {}" },
        { code: "const isActive = value;" },
        { code: 'const isMatch = value === "string";' },
        { code: "const isEqual = a === b;" },
      ],
      invalid: [],
    });
  });

  it("flags, and suggests a value for, value === true", () => {
    ruleTester.run("no-boolean-comparison", noBooleanComparison, {
      valid: [],
      invalid: [
        {
          code: "const isValid = value === true;",
          errors: [suggest("const isValid = value;")],
          output: null,
        },
      ],
    });
  });

  it("flags, and suggests a value for, value === false", () => {
    ruleTester.run("no-boolean-comparison", noBooleanComparison, {
      valid: [],
      invalid: [
        {
          code: "const isInvalid = value === false;",
          errors: [suggest("const isInvalid = !value;")],
          output: null,
        },
      ],
    });
  });

  it("flags, and suggests a value for, value !== true", () => {
    ruleTester.run("no-boolean-comparison", noBooleanComparison, {
      valid: [],
      invalid: [
        {
          code: "const isInvalid = value !== true;",
          errors: [suggest("const isInvalid = !value;")],
          output: null,
        },
      ],
    });
  });

  it("flags, and suggests a value for, value !== false", () => {
    ruleTester.run("no-boolean-comparison", noBooleanComparison, {
      valid: [],
      invalid: [
        {
          code: "const isValid = value !== false;",
          errors: [suggest("const isValid = value;")],
          output: null,
        },
      ],
    });
  });

  it("flags, and suggests a value for, literal on left: true === value", () => {
    ruleTester.run("no-boolean-comparison", noBooleanComparison, {
      valid: [],
      invalid: [
        {
          code: "const isValid = true === value;",
          errors: [suggest("const isValid = value;")],
          output: null,
        },
      ],
    });
  });

  it("flags, and suggests a value for, literal on left: false === value", () => {
    ruleTester.run("no-boolean-comparison", noBooleanComparison, {
      valid: [],
      invalid: [
        {
          code: "const isInvalid = false === value;",
          errors: [suggest("const isInvalid = !value;")],
          output: null,
        },
      ],
    });
  });

  it("keeps the meaning of a subject that binds loosely", () => {
    ruleTester.run("no-boolean-comparison", noBooleanComparison, {
      valid: [],
      invalid: [
        {
          code: "const isEmpty = (list = read()) === false;",
          errors: [suggest("const isEmpty = !(list = read());")],
          output: null,
        },
      ],
    });
  });

  it("flags, and suggests a value for, complex subject with parens: (a && b) === false", () => {
    ruleTester.run("no-boolean-comparison", noBooleanComparison, {
      valid: [],
      invalid: [
        {
          code: "const shouldSkip = (a && b) === false;",
          errors: [suggest("const shouldSkip = !(a && b);")],
          output: null,
        },
      ],
    });
  });
});
