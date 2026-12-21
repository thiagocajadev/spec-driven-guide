import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { PromptUtils } from "./prompt-utils.mjs";

const { sanitizeInput } = PromptUtils;

describe("PromptUtils", () => {
  describe("sanitizeInput()", () => {
    it("keeps the accents and the hyphen of a name, however the keyboard sent them", () => {
      const typedNames = ["João", "Joa\u0303o", "Ana-Lúcia", "D'Ávila"];

      const expected = ["João", "João", "Ana-Lúcia", "D'Ávila"];
      const actual = typedNames.map((name) => sanitizeInput(name));

      assert.deepEqual(actual, expected);
    });

    it("takes out tags, line breaks and spaces around, and cuts at the limit", () => {
      const actual = [
        sanitizeInput("  <b>Ana</b>\nLúcia "),
        sanitizeInput("Ana Lúcia", 3),
        sanitizeInput("   "),
        sanitizeInput(undefined),
      ];

      const expected = ["Ana Lúcia", "Ana", "", ""];

      assert.deepEqual(actual, expected);
    });
  });
});
