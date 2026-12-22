import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InstallSelections } from "./install-selections.mjs";

const { resolveSelections } = InstallSelections;

const RECORDED_SELECTIONS = {
  mode: "agents",
  flavor: "mvc",
  autoUpdate: false,
  bump: false,
};

describe("InstallSelections.resolveSelections()", () => {
  it("fills a first install with the defaults", () => {
    const expected = {
      mode: "quick",
      flavor: "lite",
      track: null,
      bump: true,
      autoUpdate: true,
    };

    const actual = resolveSelections({ flavor: null, bump: null }).value;

    assert.deepEqual(actual, expected);
  });

  it("accepts each flavor the kit ships", () => {
    const flavors = ["lite", "vertical-slice", "mvc", "hexagonal", "legacy"];

    const expected = flavors;
    const actual = flavors.map(
      (flavor) => resolveSelections({ flavor }).value.flavor,
    );

    assert.deepEqual(actual, expected);
  });

  it("refuses an unknown flavor and an empty one in every mode, naming the valid ones", () => {
    const inputs = [
      { flavor: "bogus" },
      { flavor: "" },
      { mode: "quick", flavor: "bogus" },
    ];

    const expected = inputs.map(() => ({
      code: "INVALID_FLAVOR",
      isNamed: true,
    }));

    const actual = inputs.map((input) => {
      const { error } = resolveSelections(input);
      const refusal = {
        code: error.code,
        isNamed: error.message.includes("vertical-slice"),
      };

      return refusal;
    });

    assert.deepEqual(actual, expected);
  });

  it("keeps what the last install recorded, and lets a stated answer win", () => {
    const expected = { ...RECORDED_SELECTIONS, flavor: "lite" };
    const actual = resolveSelections(
      { flavor: "lite", bump: null, autoUpdate: null },
      RECORDED_SELECTIONS,
    ).value;

    assert.deepEqual(actual, expected);
  });

  it("gives the recorded selections back as they were, so a repair leaves no diff", () => {
    const expected = JSON.stringify(RECORDED_SELECTIONS);
    const { value: selections } = resolveSelections(
      RECORDED_SELECTIONS,
      RECORDED_SELECTIONS,
    );

    const actual = JSON.stringify(selections);

    assert.equal(actual, expected);
  });
});
