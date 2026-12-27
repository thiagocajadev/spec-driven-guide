import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { AdapterCatalog } from "./adapters/adapter-catalog.mjs";
import { GuardrailActions } from "./guardrail-actions.mjs";
import { SessionMode } from "../scripts/session-mode.mjs";

const { listCommandActions } = GuardrailActions;

const HOOK_PATH = fileURLToPath(new URL("./guardrails.mjs", import.meta.url));
const TOOLING_PATH = fileURLToPath(new URL("..", import.meta.url));
const TEMPLATE_PATH = fileURLToPath(
  new URL(
    "../../instructions/templates/backlog/guardrails.md",
    import.meta.url,
  ),
);
const PROJECT = path.resolve("/work/app");
const TODAY = SessionMode.spellToday();
const APPROVED_TASK = "- [IN_PROGRESS] fix: a title. phase: CODE";
const WAITING_TASK = "- [IN_PROGRESS] fix: a title. phase: PLAN";

const SLOW_MS = 1000;

describe("listCommandActions", () => {
  const listActions = (command, options = {}) =>
    listCommandActions(command, { projectRoot: PROJECT, ...options });

  it("names each guarded command", () => {
    const expectedActions = {
      "git push origin main": ["push"],
      "git -C ../app push --follow-tags": ["push"],
      "npm test && git push": ["push"],
      "GIT_TRACE=1 git push": ["push"],
      "git merge feature": ["merge"],
      "gh pr merge 12 --squash": ["merge"],
      "npm publish --access public": ["publish"],
      "cargo publish": ["publish"],
      "gh release create v1.0.0": ["release"],
      "git reset --hard HEAD~1": ["discard"],
      "git clean -fd": ["discard"],
      "git checkout -- .": ["discard"],
      "git stash drop": ["discard"],
      "git branch -D old": ["discard"],
      "git rebase main": ["rewrite"],
      "git commit --amend --no-edit": ["rewrite"],
      "git commit -m 'x' --no-verify": ["skip-checks"],
      "git commit --author='R&D' -m x --no-verify": ["skip-checks"],
      "HUSKY=0 git commit -m x": ["skip-checks"],
      "rm -rf ../other": ["delete"],
      "rm -rf ~/work": ["delete"],
      "rm -rf .": ["delete"],
      "Remove-Item -Recurse -Force '../other'": ["delete"],
      "git push && npm publish": ["push", "publish"],
      "sudo git push": ["push"],
      "if npm test; then git push; fi": ["push"],
      "gh -R owner/name pr merge 1": ["merge"],
      "pnpm --filter web publish": ["publish"],
      "npx changeset publish": ["publish"],
      "poetry publish": ["publish"],
      "git branch --delete --force old": ["discard"],
      "git restore --staged --worktree .": ["discard"],
      "rm -rf *": ["delete"],
      "cd .. && rm -rf other": ["delete"],
    };

    const actualActions = Object.fromEntries(
      Object.keys(expectedActions).map((command) => [
        command,
        listActions(command),
      ]),
    );

    assert.deepEqual(actualActions, expectedActions);
  });

  it("leaves everyday commands alone", () => {
    const inputCommands = [
      "git status",
      "git log --oneline -5",
      "git commit -m 'explain git push; and npm publish'",
      'git commit -m "it\'s late" && git status',
      "git push --dry-run",
      "npm publish --dry-run",
      "git log -S push",
      "git stash list",
      "git merge --abort",
      "git merge-base main HEAD",
      "git restore src/app.js",
      "git restore --staged .",
      "git restore -S .",
      "rm -rf dist > /dev/null 2>&1",
      "rm -rf dist # clears /old",
      "cd /tmp/work && rm -rf build",
      "cd /tmp/work && rm -rf *",
      "cd $TEMP/work && rm -rf build",
      "cd packages/a && rm -rf ../dist",
      "cd packages/a && rm -rf *",
      "npm run publish-docs",
      "git clean -nd",
      "git checkout -b push-button",
      "grep -rn 'git push' docs",
      "cat <<'EOF' > note.txt\ngit push\nEOF",
      "rm -rf dist node_modules",
      "rm -rf /tmp/build",
      "rm notes.txt",
      "npm run build",
    ];

    const actualActions = inputCommands.flatMap((command) =>
      listActions(command).map((action) => `${command}: ${action}`),
    );

    const expectedActions = [];

    assert.deepEqual(actualActions, expectedActions);
  });

  it("reads a command with many options in no time", () => {
    const manyOptions = Array.from(
      { length: 60 },
      (_, position) => `--option-${position}-long-name`,
    ).join(" ");

    const startedAt = performance.now();
    const actualActions = listActions(`git ${manyOptions} log`);
    const isActuallyFast = performance.now() - startedAt < SLOW_MS;

    const expectedActions = [];

    assert.deepEqual(actualActions, expectedActions);
    assert.ok(isActuallyFast);
  });

  it("lets the closing merge of an approved run through, and no other", () => {
    const closingMerge = "git merge --ff-only ai-driven/new-page";

    const actualActions = [
      listActions(closingMerge, { isRunApproved: true }),
      listActions(closingMerge),
      listActions("git merge feature", { isRunApproved: true }),
    ];

    const expectedActions = [[], ["merge"], ["merge"]];

    assert.deepEqual(actualActions, expectedActions);
  });
});

describe("guardrails hook", () => {
  let projectRoot;

  beforeEach(() => {
    projectRoot = fileSystem.mkdtempSync(path.join(os.tmpdir(), "guardrails-"));
    fileSystem.mkdirSync(path.join(projectRoot, ".ai", "backlog"), {
      recursive: true,
    });

    writeBacklog("guardrails.md", fileSystem.readFileSync(TEMPLATE_PATH));
  });

  afterEach(() => {
    fileSystem.rmSync(projectRoot, { recursive: true, force: true });
  });

  for (const { name } of AdapterCatalog.ADAPTERS) {
    it(`always lets an action through once the developer's ok is on record (${name})`, () => {
      const guardedCommands = {
        push: "git push origin main",
        merge: "git merge feature",
        publish: "npm publish",
        release: "gh release create v1.0.0",
        discard: "git reset --hard",
        rewrite: "git rebase main",
        "skip-checks": "git commit -m x --no-verify",
        delete: "rm -rf ~/other-work",
      };

      const readStatuses = () =>
        Object.fromEntries(
          Object.entries(guardedCommands).map(([action, command]) => [
            action,
            callHook(name, shellCall(command)).status,
          ]),
        );

      writeSession({});
      const actualBefore = readStatuses();

      const allowedLines = Object.keys(guardedCommands).map(
        (action) => `- ${action}: ${TODAY}, "pode fazer, eu autorizo"`,
      );

      writeSession({ allowed: allowedLines });
      const actualAfter = readStatuses();

      const buildStatuses = (status) =>
        Object.fromEntries(
          Object.keys(guardedCommands).map((action) => [action, status]),
        );

      const actualStatuses = [actualBefore, actualAfter];
      const expectedStatuses = [buildStatuses("deny"), buildStatuses("silent")];

      assert.deepEqual(actualStatuses, expectedStatuses);
    });

    it(`lets everything through when every row is free (${name})`, () => {
      const template = fileSystem.readFileSync(TEMPLATE_PATH, "utf8");
      writeBacklog("guardrails.md", template.replaceAll("| ask ", "| free"));
      writeSession({});

      const actualStatuses = [
        callHook(name, shellCall("git push && npm publish")).status,
        callHook(name, editCall(name, "src/app.js")).status,
      ];

      const expectedStatuses = ["silent", "silent"];

      assert.deepEqual(actualStatuses, expectedStatuses);
    });

    it(`holds an edit until the plan is approved, and never the backlog (${name})`, () => {
      const readStatus = (task, file) => {
        writeSession({ active: [task] });

        const { status } = callHook(name, editCall(name, file));
        return status;
      };

      const actualStatuses = [
        readStatus(WAITING_TASK, "src/app.js"),
        readStatus(WAITING_TASK, ".ai/backlog/session.md"),
        readStatus(APPROVED_TASK, "src/app.js"),
      ];

      const expectedStatuses = ["deny", "silent", "silent"];

      assert.deepEqual(actualStatuses, expectedStatuses);
    });
  }

  it("starts from every shell an app may use, and from a subfolder (codex)", () => {
    const [{ command }] =
      AdapterCatalog.findAdapter("codex").buildEntry().hooks;

    const kitFolder = path.join(projectRoot, ".ai", "kit");
    const subfolder = path.join(projectRoot, "src");
    const shells = process.platform === "win32" ? ["cmd.exe", "pwsh"] : ["sh"];

    fileSystem.cpSync(TOOLING_PATH, path.join(kitFolder, "tooling"), {
      recursive: true,
    });

    fileSystem.mkdirSync(subfolder);
    spawnSync("git", ["init", "-q"], { cwd: projectRoot });
    writeSession({});

    const input = JSON.stringify({
      ...shellCall("git push"),
      cwd: subfolder,
    });

    const actualSilent = shells.filter((shell) => {
      const { stdout, error } = spawnSync(command, {
        cwd: subfolder,
        input,
        shell,
        encoding: "utf8",
      });

      const isSilent = error === undefined && !stdout.includes('"deny"');
      return isSilent;
    });

    const expectedSilent = [];

    assert.deepEqual(actualSilent, expectedSilent);
  });

  it("tells the agent how to record the ok, and not to hand the command back", () => {
    writeSession({});
    const { reason } = callHook("codex", shellCall("git push"));

    const expectedFragments = [
      `- push: ${TODAY}, "<their words>"`,
      "run the same call again",
      "do not hand the command to them",
    ];

    const actualMissing = expectedFragments.filter(
      (fragment) => !reason.includes(fragment),
    );

    const expectedMissing = [];

    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("reads an ok of another day, or one with no words, as a record only", () => {
    const readStatus = (allowedLine) => {
      writeSession({ allowed: [allowedLine] });

      const { status } = callHook("codex", shellCall("git push"));
      return status;
    };

    const actualStatuses = [
      readStatus('- push: 2020-01-01, "push it"'),
      readStatus(`- push: ${TODAY}`),
      readStatus(`- merge: ${TODAY}, "merge it"`),
      readStatus(`- push: ${TODAY}, "push it"`),
    ];

    const expectedStatuses = ["deny", "deny", "deny", "silent"];

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("reads an ok and a free row from either checkout of a run", () => {
    const worktree = path.join(projectRoot, "run");
    const gitDirectory = path.join(projectRoot, ".git", "worktrees", "run");
    const worktreeBacklog = path.join(worktree, ".ai", "backlog");
    const pushCall = { ...shellCall("git push"), cwd: worktree };
    const readStatus = () => callHook("codex", pushCall).status;

    fileSystem.mkdirSync(gitDirectory, { recursive: true });
    fileSystem.mkdirSync(worktreeBacklog, { recursive: true });
    fileSystem.writeFileSync(
      path.join(worktree, ".git"),
      `gitdir: ${gitDirectory}\n`,
    );

    fileSystem.writeFileSync(
      path.join(gitDirectory, "HEAD"),
      "ref: refs/heads/ai-driven/run\n",
    );

    fileSystem.writeFileSync(path.join(gitDirectory, "commondir"), "../..\n");
    writeSession({});
    const waitingStatus = readStatus();

    const okLine = `## Allowed\n\n- push: ${TODAY}, "push it"\n`;
    const worktreeSession = path.join(worktreeBacklog, "session.md");
    fileSystem.writeFileSync(worktreeSession, okLine);
    const worktreeStatus = readStatus();

    fileSystem.rmSync(worktreeSession);
    writeSession({ allowed: [`- push: ${TODAY}, "push it"`] });
    const mainStatus = readStatus();

    writeSession({});
    const freeRow = "| `push` | free | any |\n";
    writeBacklog("guardrails.md", freeRow);
    const freeStatus = readStatus();

    const actualStatuses = [
      waitingStatus,
      worktreeStatus,
      mainStatus,
      freeStatus,
    ];

    const expectedStatuses = ["deny", "silent", "silent", "silent"];

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("reads the ok of the conversation from a package with a guide of its own", () => {
    const packageRoot = path.join(projectRoot, "packages", "web");
    const packageBacklog = path.join(packageRoot, ".ai", "backlog");
    fileSystem.mkdirSync(packageBacklog, { recursive: true });
    fileSystem.copyFileSync(
      TEMPLATE_PATH,
      path.join(packageBacklog, "guardrails.md"),
    );

    const packageCall = {
      ...shellCall("git push"),
      cwd: packageRoot,
    };

    fileSystem.writeFileSync(
      path.join(packageBacklog, "session.md"),
      "## Allowed\n",
    );

    const readStatus = (appDirectory) =>
      callHook("claude-code", packageCall, appDirectory).status;

    writeSession({});
    const waitingStatus = readStatus(projectRoot);
    writeSession({ allowed: [`- push: ${TODAY}, "push it"`] });
    const packageAloneStatus = readStatus(packageRoot);
    const allowedStatus = readStatus(projectRoot);

    const actualStatuses = [waitingStatus, packageAloneStatus, allowedStatus];
    const expectedStatuses = ["deny", "deny", "silent"];

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("holds nothing where it cannot tell: no guide, no payload, no adapter", () => {
    const outerFolder = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "no-guide-"),
    );

    writeSession({});

    const actualStatuses = [
      callHook("codex", { ...shellCall("git push"), cwd: outerFolder }).status,
      callHook("codex", "not json").status,
      callHook("codex", {}).status,
      callHook("unknown-app", shellCall("git push")).status,
    ];

    fileSystem.rmSync(outerFolder, { recursive: true, force: true });

    const expectedStatuses = ["silent", "silent", "silent", "silent"];

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  function writeBacklog(fileName, content) {
    fileSystem.writeFileSync(
      path.join(projectRoot, ".ai", "backlog", fileName),
      content,
    );
  }

  function writeSession({ allowed = [], active = [] }) {
    const sessionText = [
      "# Session",
      "## Allowed",
      ...allowed,
      "## Active",
      ...active,
      "",
    ].join("\n");

    writeBacklog("session.md", sessionText);
  }

  function shellCall(command) {
    const payload = {
      cwd: projectRoot,
      tool_name: "Bash",
      tool_input: { command },
    };

    return payload;
  }

  function editCall(appName, file) {
    const toolCalls = {
      "claude-code": {
        tool_name: "Edit",
        tool_input: { file_path: path.join(projectRoot, file) },
      },
      codex: {
        tool_name: "apply_patch",
        tool_input: {
          command: `*** Begin Patch\n*** Update File: ${file}\n@@\n-a\n+b\n*** End Patch`,
        },
      },
    };

    const payload = { cwd: projectRoot, ...toolCalls[appName] };
    return payload;
  }

  function callHook(appName, payload, appDirectory) {
    // why: the suite may run inside an app that fills in the folder of its own
    // project.
    const environment = { ...process.env, CLAUDE_PROJECT_DIR: appDirectory };
    const input =
      typeof payload === "string" ? payload : JSON.stringify(payload);

    const outcome = spawnSync(process.execPath, [HOOK_PATH, appName], {
      input,
      encoding: "utf8",
      env: environment,
    });

    const answer = outcome.stdout === "" ? {} : JSON.parse(outcome.stdout);
    const { permissionDecision: decision, permissionDecisionReason: reason } =
      answer.hookSpecificOutput ?? {};

    const hookAnswer = { status: decision ?? "silent", reason };
    return hookAnswer;
  }
});
