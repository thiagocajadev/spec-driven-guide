import { describe, it } from "node:test";
import { RuleTester } from "eslint";
import { stepdown } from "./stepdown.mjs";

const ruleTester = new RuleTester({
  languageOptions: { ecmaVersion: "latest", sourceType: "module" },
});

function joinLines(...lines) {
  const source = lines.join("\n");
  return source;
}

function checkValid(code) {
  ruleTester.run("stepdown", stepdown, { valid: [{ code }], invalid: [] });
}

function checkInvalid(code, findings) {
  const errors = findings.map(([helper, caller]) => ({
    messageId: "above",
    data: { helper, caller },
  }));

  ruleTester.run("stepdown", stepdown, {
    valid: [],
    invalid: [{ code, errors }],
  });
}

describe("stepdown", () => {
  it("refuses a helper above its only caller", () => {
    const helperFirst = joinLines(
      "function sumLines(order) {}",
      "function priceOrder(order) { sumLines(order); sumLines(order); }",
      "export const Pricing = { priceOrder };",
    );

    checkInvalid(helperFirst, [["sumLines", "priceOrder"]]);
  });

  it("refuses a helper above an exported caller", () => {
    const helperFirst = joinLines(
      "function sumLines(order) {}",
      "export function priceOrder(order) { sumLines(order); }",
    );

    checkInvalid(helperFirst, [["sumLines", "priceOrder"]]);
  });

  it("refuses a recursive helper, whose own call is not a second caller", () => {
    const recursiveFirst = joinLines(
      "function walk(node) { walk(node.next); }",
      "function readTree(node) { walk(node); }",
      "export const Tree = { readTree };",
    );

    checkInvalid(recursiveFirst, [["walk", "readTree"]]);
  });

  it("refuses a helper passed by name instead of called", () => {
    const referenceFirst = joinLines(
      "function isOpen(order) {}",
      "function listOpen(orders) { orders.filter(isOpen); }",
      "export const Orders = { listOpen };",
    );

    checkInvalid(referenceFirst, [["isOpen", "listOpen"]]);
  });

  it("accepts a helper below its caller, however many functions the file has", () => {
    const helpers = Array.from({ length: 20 }, (_, index) => `step${index}`);
    const calls = helpers.map((name) => `${name}();`).join(" ");
    const declarations = helpers.map((name) => `function ${name}() {}`);

    const manyHelpers = joinLines(
      `function runSteps() { ${calls} }`,
      ...declarations,
      "export const Steps = { runSteps };",
    );

    checkValid(manyHelpers);
  });

  it("accepts a helper two functions share, above both", () => {
    const sharedHelper = joinLines(
      "function formatDate(date) {}",
      "function printOrder(order) { formatDate(order.date); }",
      "function printInvoice(invoice) { formatDate(invoice.date); }",
      "export const Printer = { printOrder, printInvoice };",
    );

    checkValid(sharedHelper);
  });

  it("accepts a function the module exports or uses at load", () => {
    const exportedHelper = joinLines(
      "export function parseLine(line) {}",
      "function parseFile(text) { parseLine(text); }",
      "parseFile('');",
    );

    const revealedHelper = joinLines(
      "function parseLine(line) {}",
      "function parseFile(text) { parseLine(text); }",
      "export const Parser = { parseFile, parseLine };",
    );

    checkValid(exportedHelper);
    checkValid(revealedHelper);
  });

  it("leaves alone functions that only call each other", () => {
    const closedCycle = joinLines(
      "function ping() { pong(); }",
      "function pong() { ping(); }",
    );

    checkValid(closedCycle);
  });
});
