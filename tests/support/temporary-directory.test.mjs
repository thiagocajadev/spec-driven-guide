import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fileSystem from "node:fs";

const HELPER_URL = new URL("./temporary-directory.mjs", import.meta.url).href;

/**
 * why: the folders outlive a test file only once its process ends, so the
 * check runs the helper in a child process and looks after it exits.
 */
function runChild(bodyLines) {
  const childSource = [
    `import { TemporaryDirectory } from ${JSON.stringify(HELPER_URL)};`,
    ...bodyLines,
  ].join("\n");

  const outcome = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", childSource],
    { encoding: "utf8" },
  );

  return outcome;
}

describe("TemporaryDirectory.make", () => {
  it("removes every folder it made when the process exits", () => {
    const outcome = runChild([
      'const first = TemporaryDirectory.make("sdg-temporary-check-");',
      'const second = TemporaryDirectory.make("sdg-temporary-check-");',
      "process.stdout.write(JSON.stringify([first, second]));",
    ]);

    // why: a child that fails prints nothing, and its stderr is the reason.
    const madeDirectories = JSON.parse(outcome.stdout || "[]");

    const expectedResult = [0, "", 2, [false, false]];
    const actualResult = [
      outcome.status,
      outcome.stderr,
      madeDirectories.length,
      madeDirectories.map((directory) => fileSystem.existsSync(directory)),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("exits cleanly when a test already removed its folder", () => {
    const outcome = runChild([
      'import fileSystem from "node:fs";',
      'const directory = TemporaryDirectory.make("sdg-temporary-check-");',
      "fileSystem.rmSync(directory, { recursive: true });",
    ]);

    const expectedResult = [0, ""];
    const actualResult = [outcome.status, outcome.stderr];

    assert.deepEqual(actualResult, expectedResult);
  });
});
