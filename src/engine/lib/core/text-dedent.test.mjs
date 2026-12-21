import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { TextDedent } from "./text-dedent.mjs";

const { dedent } = TextDedent;

describe("TextDedent", () => {
  it("strips the shared indentation and keeps the deeper one", () => {
    const actual = dedent`
      # Title

        nested
      last \`code\``;

    const expected = "# Title\n\n  nested\nlast `code`";

    assert.equal(actual, expected);
  });

  it("keeps an interpolated line that starts at the margin", () => {
    const block = "first\nsecond";

    const actual = dedent`
      ${block}
      end
    `;

    const expected = "first\nsecond\nend";

    assert.equal(actual, expected);
  });

  it("returns text with no indentation as it came", () => {
    const actual = dedent`one line`;
    const expected = "one line";

    assert.equal(actual, expected);
  });
});
