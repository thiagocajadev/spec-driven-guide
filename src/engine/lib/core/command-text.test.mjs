import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

import { CommandText } from "./command-text.mjs";

const { spellCommand, spellAudit } = CommandText;

describe("CommandText.spellCommand()", () => {
  it("names the folder only when it is not the one the developer is in", () => {
    const otherFolder = path.resolve("another project");
    const expectedCommands = [
      "npx spec-driven-guide hooks --yes",
      `npx spec-driven-guide@1.2.3 restore "${otherFolder}"`,
    ];

    const actualCommands = [
      spellCommand({
        command: "hooks",
        targetDirectory: process.cwd(),
        flags: ["--yes"],
      }),
      spellCommand({
        command: "restore",
        targetDirectory: otherFolder,
        version: "1.2.3",
      }),
    ];

    assert.deepEqual(actualCommands, expectedCommands);
  });

  it("sends the audit into the project, since it takes no folder", () => {
    const otherFolder = path.resolve("another project");
    const expectedCommands = [
      "npx spec-driven-guide audit",
      `cd "${otherFolder}" && npx spec-driven-guide audit`,
    ];

    const actualCommands = [process.cwd(), otherFolder].map(spellAudit);

    assert.deepEqual(actualCommands, expectedCommands);
  });
});
