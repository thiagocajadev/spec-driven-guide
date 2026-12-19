import { describe, it } from "node:test";
import { RuleTester } from "eslint";
import { explainingReturn } from "./explaining-return.mjs";

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: "latest",
    sourceType: "module",
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

function wrapInFunction(body) {
  const functionSource = `async function sample(order, id) {\n${body}\n}`;
  return functionSource;
}

function checkValid(bodies) {
  ruleTester.run("explaining-return", explainingReturn, {
    valid: bodies.map((body) => ({ code: wrapInFunction(body) })),
    invalid: [],
  });
}

function checkInvalid(samples) {
  ruleTester.run("explaining-return", explainingReturn, {
    valid: [],
    invalid: samples.map(({ body, error, fixedBody }) => ({
      code: wrapInFunction(body),
      errors: [error],
      output: fixedBody ? wrapInFunction(fixedBody) : null,
    })),
  });
}

describe("explaining-return, logic in a return", () => {
  it("refuses each kind of logic and names its shape", () => {
    const shapesByBody = {
      "  return findOrder(id);": "call",
      "  return order?.read();": "call",
      "  return await order;": "awaited value",
      "  return id ? order : null;": "ternary",
      "  return id + 1;": "operation",
      "  return !id;": "operation",
      "  return !0;": "operation",
      "  return order ?? id;": "logical expression",
      "  return `order ${id}`;": "template literal",
      "  return { order };": "object",
      "  return [order];": "array",
      "  return new Map();": "constructor",
    };

    const samples = Object.entries(shapesByBody).map(([body, shape]) => ({
      body,
      error: { messageId: "unnamed", data: { shape } },
    }));

    checkInvalid(samples);
  });

  it("refuses a property path that hides a call or an operation", () => {
    checkInvalid([
      {
        body: "  return findOrder(id).total;",
        error: { messageId: "unnamed", data: { shape: "call" } },
      },
      {
        body: "  return order[id + 1];",
        error: { messageId: "unnamed", data: { shape: "operation" } },
      },
    ]);
  });

  it("reads a return that spans lines as one return", () => {
    const spreadCall = "  return findOrder(\n    id,\n  );";

    checkInvalid([
      {
        body: spreadCall,
        error: { messageId: "unnamed", data: { shape: "call" } },
      },
    ]);
  });
});

describe("explaining-return, values that need no const", () => {
  it("accepts a name, a property path, a literal and an empty value", () => {
    checkValid([
      "  return order;",
      "  return order.total;",
      "  return order?.lines[0];",
      "  return this.order;",
      "  return null;",
      '  return "pending";',
      "  return -1;",
      "  return [];",
      "  return {};",
      "  return `fixed`;",
      "  return;",
    ]);
  });

  it("accepts a function and JSX, which the function's name explains", () => {
    checkValid([
      "  return () => order;",
      "  return <OrderCard order={order} />;",
    ]);
  });

  it("accepts a const that names a computed value", () => {
    checkValid([
      "  const total = order.price * 2;\n  return total;",
      "  const notFound = null;\n  return notFound;",
      "  const firstLine = order.lines[0];\n  return firstLine;",
      "  const unset = undefined;\n  return unset;",
    ]);
  });

  it("ignores the word return inside a template literal", () => {
    checkValid(["  const source = `\n  return a + b;\n`;\n  return source;"]);
  });
});

describe("explaining-return, a const that only renames", () => {
  it("removes the const and returns the variable", () => {
    checkInvalid([
      {
        body: "  const parsedOrder = order;\n  return parsedOrder;",
        error: {
          messageId: "rename",
          data: { alias: "parsedOrder", source: "order" },
        },
        fixedBody: "  return order;",
      },
    ]);
  });

  it("reports inside a switch case too", () => {
    const renameInCase =
      "  switch (id) {\n    case 1:\n      const found = order;\n      return found;\n  }";

    const directInCase =
      "  switch (id) {\n    case 1:\n      return order;\n  }";

    checkInvalid([
      {
        body: renameInCase,
        error: { messageId: "rename" },
        fixedBody: directInCase,
      },
    ]);
  });

  it("keeps a comment between the two lines and leaves the fix to the author", () => {
    checkInvalid([
      {
        body: "  const found = order;\n  // the caller owns it\n  return found;",
        error: { messageId: "rename" },
      },
    ]);
  });

  it("accepts a const a callback reads too, since removing it would break the callback", () => {
    checkValid([
      "  const timer = schedule(() => cancel(handle));\n  const handle = timer;\n  return handle;",
    ]);
  });

  it("accepts a rename used before the return", () => {
    checkValid(["  const found = order;\n  save(found);\n  return found;"]);
  });
});
