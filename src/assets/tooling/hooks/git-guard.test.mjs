import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { GitGuard } from "./git-guard.mjs";

const { findBlockedCommand } = GitGuard;

const HOOK_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "git-guard.mjs",
);

function runHook(stdinText) {
  const outcome = spawnSync(process.execPath, [HOOK_PATH], {
    input: stdinText,
    encoding: "utf8",
  });

  return outcome;
}

function buildPayload(command, toolName = "Bash") {
  const payload = JSON.stringify({
    tool_name: toolName,
    tool_input: { command },
  });

  return payload;
}

describe("git-guard.findBlockedCommand", () => {
  it("refuses git push in every form the harness may send", () => {
    const inputCommands = [
      "git push",
      "git push --force origin main",
      "git -C ../other push",
      "npm test && git push",
      "GIT_TRACE=1 git push",
    ];

    const expectedRefusals = [true, true, true, true, true];
    const actualRefusals = inputCommands.map(
      (command) => findBlockedCommand(command) !== null,
    );

    assert.deepEqual(actualRefusals, expectedRefusals);
  });

  it("refuses git reset --hard, wherever the flag sits", () => {
    const inputCommands = ["git reset --hard", "git reset HEAD~1 --hard"];

    const expectedRefusals = [true, true];
    const actualRefusals = inputCommands.map(
      (command) => findBlockedCommand(command) !== null,
    );

    assert.deepEqual(actualRefusals, expectedRefusals);
  });

  it("allows the git commands that keep work local and recoverable", () => {
    const inputCommands = [
      "git status",
      "git commit -m 'feat: x'",
      "git reset --soft HEAD~1",
      "git log --oneline -5 | head",
      "npm run push-docs",
    ];

    const expectedRefusals = [false, false, false, false, false];
    const actualRefusals = inputCommands.map(
      (command) => findBlockedCommand(command) !== null,
    );

    assert.deepEqual(actualRefusals, expectedRefusals);
  });

  it("refuses the PowerShell forms of git push", () => {
    const inputCommands = [
      "& git push",
      String.raw`& 'C:\Program Files\Git\cmd\git.exe' push origin main`,
      "git.exe push",
      "Set-Location ..; git push",
      "npm test; if ($?) { git push }",
      "$env:GIT_TRACE='1'; git push",
      "Start-Process git -ArgumentList 'push'",
      "Invoke-Expression 'git push'",
      'iex "git reset --hard"',
      "& {git push}",
      "$g='git'; & $g push",
      "& (Get-Command git) push",
    ];

    const expectedRefusals = inputCommands.map(() => true);
    const actualRefusals = inputCommands.map(
      (command) => findBlockedCommand(command) !== null,
    );

    assert.deepEqual(actualRefusals, expectedRefusals);
  });

  it("refuses the forms it cannot parse that still name git push", () => {
    const inputCommands = [
      "bash -c 'git push'",
      'cmd /c "git push"',
      "sleep 1 & git push",
      "time git push",
      "echo $(git push)",
      "echo git push | sh",
      "grep -h 'git push' notes.txt | bash",
      "git -c alias.p=push p",
      "git --git-dir .git push",
      "git --work-tree ../tree push",
      "grep x $(git push)",
      "rg x `git push`",
      "git log $(git push)",
    ];

    const expectedRefusals = inputCommands.map(() => true);
    const actualRefusals = inputCommands.map(
      (command) => findBlockedCommand(command) !== null,
    );

    assert.deepEqual(actualRefusals, expectedRefusals);
  });

  it("lets a search tool and a git message mention git push", () => {
    const inputCommands = [
      "grep -rn 'git push' README.md",
      "rg 'git reset --hard' docs",
      "Select-String -Pattern 'git push' -Path README.md",
      "git commit -m 'docs: explain git push'",
      "git log --grep=push",
      "ls .git/refs/push",
      "node git-guard.mjs push",
      "git -C tools/push-helper status",
      "npm test 2>&1 | tail -5",
      "cat .gitignore push.txt",
    ];

    const expectedRefusals = inputCommands.map(() => false);
    const actualRefusals = inputCommands.map(
      (command) => findBlockedCommand(command) !== null,
    );

    assert.deepEqual(actualRefusals, expectedRefusals);
  });

  it("refuses a quoted message that chains git push, the cost of not parsing quotes", () => {
    const actualRefusal = findBlockedCommand('git commit -m "a; git push"');

    const expectedFragment = /git push publishes/;

    assert.match(actualRefusal, expectedFragment);
  });

  it("names the reason, so the agent can relay it", () => {
    const actualReason = findBlockedCommand("git push");

    const expectedFragment = /developer pushes after approving/;

    assert.match(actualReason, expectedFragment);
  });
});

describe("git-guard as a hook", () => {
  it("exits 2 with the reason on stderr for a blocked command", () => {
    const outcome = runHook(buildPayload("git push origin main"));

    const expectedStatus = 2;
    const expectedStderr = /git-guard: blocked\./;
    const actualStatus = outcome.status;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStderr, expectedStderr);
  });

  it("exits 0 for an allowed command", () => {
    const outcome = runHook(buildPayload("git status"));

    const expectedStatus = 0;
    const actualStatus = outcome.status;

    assert.equal(actualStatus, expectedStatus);
  });

  it("exits 2 for git push through the PowerShell tool", () => {
    const outcome = runHook(
      buildPayload("& git push origin main", "PowerShell"),
    );

    const expectedStatus = 2;
    const expectedStderr = /git-guard: blocked\./;
    const actualStatus = outcome.status;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStderr, expectedStderr);
  });

  it("exits 2 for git push through any tool that carries a command", () => {
    const outcome = runHook(
      buildPayload("git push", "mcp__terminal__run_in_terminal"),
    );

    const expectedStatus = 2;
    const actualStatus = outcome.status;

    assert.equal(actualStatus, expectedStatus);
  });

  it("exits 0 for a tool that carries no command", () => {
    const payload = JSON.stringify({
      tool_name: "Write",
      tool_input: { file_path: "a.md", content: "git push" },
    });

    const outcome = runHook(payload);

    const expectedStatus = 0;
    const actualStatus = outcome.status;

    assert.equal(actualStatus, expectedStatus);
  });

  it("allows a malformed payload and says so on stderr", () => {
    const outcome = runHook("{not json");

    const expectedStatus = 0;
    const expectedStderr = /unreadable hook payload, allowed/;
    const actualStatus = outcome.status;
    const actualStderr = outcome.stderr;

    assert.equal(actualStatus, expectedStatus);
    assert.match(actualStderr, expectedStderr);
  });
});
