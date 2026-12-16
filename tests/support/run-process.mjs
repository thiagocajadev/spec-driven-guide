/**
 * The tests' one way to run a child process and await it. It lives outside
 * `src/`, so npm never ships it and the kit never carries it; a test under
 * `src/assets/tooling/` imports it by a relative path, which holds because
 * test files never reach the kit.
 */

import { spawn } from "node:child_process";

/**
 * why: the async twin of spawnSync's outcome, so a test awaits its child
 * instead of blocking the file's other tests. Standard input is closed, as
 * spawnSync leaves it, so a child that reads it meets its end at once.
 */
function runProcess(command, processArguments, options = {}) {
  const outcome = new Promise((resolve, reject) => {
    const child = spawn(command, processArguments, {
      ...options,
      stdio: ["ignore", "pipe", "pipe"],
    });

    const output = { stdout: "", stderr: "" };

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => (output.stdout += chunk));
    child.stderr.on("data", (chunk) => (output.stderr += chunk));
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, ...output }));
  });

  return outcome;
}

/**
 * why: a fixture step that fails (a `git commit` with nothing staged) must
 * fail the test that built it, not a later assertion that reads its effect.
 */
async function runChecked(command, processArguments, options = {}) {
  const outcome = await runProcess(command, processArguments, options);

  if (outcome.status !== 0) {
    const commandLine = [command, ...processArguments].join(" ");
    throw new Error(
      `${commandLine} exited ${outcome.status}: ${outcome.stderr}`,
    );
  }

  return outcome;
}

export const RunProcess = {
  runProcess,
  runChecked,
};
