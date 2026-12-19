import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";

const CLI_PATH = path.join(import.meta.dirname, "index.mjs");

function callCli(cliArguments) {
  const outcome = spawnSync(process.execPath, [CLI_PATH, ...cliArguments], {
    encoding: "utf8",
  });

  return outcome;
}

describe("a command the CLI does not know", () => {
  // why: a hook copied before v13 pipes what this command prints to an
  // LLM. With exit 0 it would send "Unknown command" as the prompt and pass.
  it("exits 1 and keeps stdout empty, the removed gate included", () => {
    const outcome = callCli(["gate", "--prompt"]);

    const expectedOutcome = { status: 1, stdout: "", isNamed: true };
    const actualOutcome = {
      status: outcome.status,
      stdout: outcome.stdout,
      isNamed: outcome.stderr.includes('Unknown command: "gate"'),
    };

    assert.deepEqual(actualOutcome, expectedOutcome);
  });
});
