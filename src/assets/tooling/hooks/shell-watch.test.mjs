import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

import { GitFixture } from "../../../../tests/support/git-fixture.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";
import { ApprovalTurn } from "./approval-turn.mjs";
import { ShellWatch } from "./shell-watch.mjs";

const HOOK_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "shell-watch.mjs",
);

const SESSION_FILE = ".ai/backlog/session.md";
const OPEN_CYCLE = "## Active\n\n- [IN_PROGRESS] phase: CODE. 1. the form\n";
const WAITING_CYCLE = "## Active\n\n- [IN_PROGRESS] phase: PLAN. the form\n";
const SILENT = "";

// why: a suite started from inside a hook would inherit the project of that one.
delete process.env.CLAUDE_PROJECT_DIR;

let templateDirectory = "";

before(async () => {
  templateDirectory = await GitFixture.makeTemplate({
    files: {
      ".gitignore": "dist\n.ai/backlog/session.md\n",
      "src/form.mjs": "export const label = 1;\n",
      "src/board.mjs": "export const title = 1;\n",
      [SESSION_FILE]: "## Active\n",
    },
  });

  await runGit(templateDirectory, ["checkout", "-q", "-b", "other"]);
  write(templateDirectory, "src/other.mjs", "export const other = 1;\n");
  await commitAll(templateDirectory);
  await runGit(templateDirectory, ["checkout", "-q", "-"]);
});

async function runGit(projectDirectory, gitArguments) {
  await GitFixture.runFixtureGit(projectDirectory, gitArguments);
}

async function commitAll(projectDirectory) {
  await runGit(projectDirectory, ["add", "--all"]);
  await runGit(projectDirectory, ["commit", "-q", "-m", "chore: a change"]);
}

function write(projectDirectory, filePath, text) {
  GitFixture.writeFixtureFiles(projectDirectory, { [filePath]: text });
}

function makeProject() {
  const projectDirectory = GitFixture.copyTemplate(templateDirectory);
  return projectDirectory;
}

/**
 * why: the test plays the command between the two calls of the hook, as the
 * harness does, so no shell has to run.
 */
async function watch({
  projectDirectory = makeProject(),
  prepare = () => {},
  command,
  workingDirectory = projectDirectory,
  afterEvent = "PostToolUse",
  sessionId = path.basename(projectDirectory),
}) {
  await prepare(projectDirectory);

  const stateDirectory = TemporaryDirectory.make("sdg-shell-watch-state-");
  const payload = {
    session_id: sessionId,
    tool_use_id: "toolu_1",
    tool_name: "Bash",
    cwd: workingDirectory,
  };

  ShellWatch.findWarning({
    payload: { ...payload, hook_event_name: "PreToolUse" },
    stateDirectory,
  });

  await command(projectDirectory);

  const warning = ShellWatch.findWarning({
    payload: { ...payload, hook_event_name: afterEvent },
    stateDirectory,
  });

  const outcome = {
    warning: warning ?? SILENT,
    notes: fileSystem.readdirSync(stateDirectory),
  };

  return outcome;
}

function listNamedFiles({ warning }) {
  const namedText = warning.match(/^shell-watch: (.+?) changed while/)?.[1];
  const namedFiles = namedText === undefined ? [] : namedText.split(", ");
  return namedFiles;
}

async function nameFiles(cases) {
  const entries = await Promise.all(
    Object.entries(cases).map(async ([label, watched]) => {
      const entry = [label, listNamedFiles(await watch(watched)).toSorted()];
      return entry;
    }),
  );

  const filesByLabel = Object.fromEntries(entries);
  return filesByLabel;
}

const writeForm = (root) => write(root, "src/form.mjs", "changed in place\n");
const rewriteForm = (root) =>
  write(root, "src/form.mjs", "and once more, longer\n");

describe("shell-watch", { concurrency: true }, () => {
  it("names each file a command wrote before the approval", async () => {
    const expected = {
      "a tracked file": ["src/form.mjs"],
      "a file already changed": ["src/form.mjs"],
      "a new file": ["src/new page.mjs"],
      "a second file in a new folder": ["docs/two.md"],
      "a removed file": ["src/form.mjs"],
      "a write and its commit": ["src/form.mjs"],
      "a commit of a file changed once more": ["src/form.mjs"],
      "two commits in one command": ["src/board.mjs", "src/form.mjs"],
      "a commit, then another branch": ["src/form.mjs"],
      "a revert": ["src/form.mjs"],
      "a commit picked from another branch": ["src/other.mjs"],
      "a picked commit whose conflict was solved": ["src/other.mjs"],
      "a patch applied as a commit": ["src/other.mjs"],
      "a command that failed": ["src/form.mjs"],
      "a command from a subfolder": ["src/form.mjs"],
      "a plan that waits for the ok": ["src/form.mjs"],
    };

    const actual = await nameFiles({
      "a tracked file": { command: writeForm },
      "a file already changed": { prepare: writeForm, command: rewriteForm },
      "a new file": {
        command: (root) => write(root, "src/new page.mjs", "new\n"),
      },
      "a second file in a new folder": {
        prepare: (root) => write(root, "docs/one.md", "one\n"),
        command: (root) => write(root, "docs/two.md", "two\n"),
      },
      "a removed file": {
        command: (root) => fileSystem.rmSync(path.join(root, "src/form.mjs")),
      },
      "a write and its commit": {
        command: async (root) => {
          writeForm(root);
          await commitAll(root);
        },
      },
      "a commit of a file changed once more": {
        prepare: writeForm,
        command: async (root) => {
          rewriteForm(root);
          await commitAll(root);
        },
      },
      "two commits in one command": {
        command: async (root) => {
          writeForm(root);
          await commitAll(root);
          write(root, "src/board.mjs", "changed too\n");
          await commitAll(root);
        },
      },
      "a commit, then another branch": {
        command: async (root) => {
          writeForm(root);
          await commitAll(root);
          await runGit(root, ["checkout", "-q", "other"]);
        },
      },
      "a revert": {
        prepare: async (root) => {
          writeForm(root);
          await commitAll(root);
        },
        command: (root) => runGit(root, ["revert", "--no-edit", "HEAD"]),
      },
      "a commit picked from another branch": {
        command: (root) => runGit(root, ["cherry-pick", "other"]),
      },
      "a picked commit whose conflict was solved": {
        prepare: async (root) => {
          write(root, "src/other.mjs", "ours\n");
          await commitAll(root);
        },
        command: async (root) => {
          const conflictingPick = runGit(root, ["cherry-pick", "other"]);
          await assert.rejects(conflictingPick);

          write(root, "src/other.mjs", "ours and theirs\n");
          await commitAll(root);
        },
      },
      "a patch applied as a commit": {
        prepare: (root) =>
          runGit(root, ["format-patch", "-q", "-1", "-o", "dist", "other"]),
        command: (root) =>
          runGit(root, ["am", "-q", "dist/0001-chore-a-change.patch"]),
      },
      "a command that failed": {
        command: writeForm,
        afterEvent: "PostToolUseFailure",
      },
      "a command from a subfolder": await watchFromSubfolder(),
      "a plan that waits for the ok": {
        prepare: (root) => write(root, SESSION_FILE, WAITING_CYCLE),
        command: writeForm,
      },
    });

    assert.deepEqual(actual, expected);
  });

  it("stays silent on work that is not the agent writing a file", async () => {
    const cases = {
      "a command that only reads": { command: () => {} },
      "an ignored file": {
        command: (root) => write(root, "dist/bundle.js", "built\n"),
      },
      "the backlog": {
        command: (root) => write(root, ".ai/backlog/tasks.md", "- a task\n"),
      },
      "a checkout": {
        command: (root) => runGit(root, ["checkout", "-q", "other"]),
      },
      "a merge": {
        command: (root) => runGit(root, ["merge", "-q", "other"]),
      },
      "a commit of what was already changed": {
        prepare: writeForm,
        command: commitAll,
      },
      "a change taken back": {
        prepare: writeForm,
        command: (root) => runGit(root, ["checkout", "-q", "--", "."]),
      },
      "an approved cycle": {
        prepare: (root) => write(root, SESSION_FILE, OPEN_CYCLE),
        command: writeForm,
      },
    };

    const expected = Object.fromEntries(
      Object.keys(cases).map((label) => [label, []]),
    );

    const actual = await nameFiles(cases);

    assert.deepEqual(actual, expected);
  });

  it("warns when the agent opened and approved the cycle in the same turn", async () => {
    const projectDirectory = makeProject();
    const sessionId = path.basename(projectDirectory);
    ApprovalTurn.startTurn({ sessionId, projectDirectory });
    write(projectDirectory, SESSION_FILE, OPEN_CYCLE);

    const outcome = await watch({
      projectDirectory,
      sessionId,
      command: writeForm,
    });

    fileSystem.rmSync(ApprovalTurn.resolveStatePath(sessionId));
    const expectedFiles = ["src/form.mjs"];
    const actualFiles = listNamedFiles(outcome);

    assert.deepEqual(actualFiles, expectedFiles);
  });

  it("warns when the command itself records the approval", async () => {
    const outcome = await watch({
      command: (root) => {
        write(root, SESSION_FILE, OPEN_CYCLE);
        writeForm(root);
      },
    });

    const expectedFiles = ["src/form.mjs"];
    const actualFiles = listNamedFiles(outcome);

    assert.deepEqual(actualFiles, expectedFiles);
  });

  it("reads a project in a subfolder of its repository, a second write included", async () => {
    const repositoryDirectory = makeProject();
    const projectDirectory = path.join(repositoryDirectory, "packages", "app");
    write(projectDirectory, SESSION_FILE, "## Active\n");
    write(projectDirectory, "page.md", "one\n");

    const outcome = await watch({
      projectDirectory,
      command: () => {
        write(projectDirectory, "page.md", "one\ntwo\n");
        writeForm(repositoryDirectory);
      },
    });

    const expectedFiles = ["packages/app/page.md"];
    const actualFiles = listNamedFiles(outcome);

    assert.deepEqual(actualFiles, expectedFiles);
  });

  it("names a file once when one project sits inside another", async () => {
    const outerDirectory = makeProject();
    const innerDirectory = path.join(outerDirectory, "packages", "app");
    write(innerDirectory, SESSION_FILE, "## Active\n");

    const { afterText } = await playHook({
      projectDirectory: outerDirectory,
      workingDirectory: innerDirectory,
      command: () => write(innerDirectory, "page.md", "one\n"),
    });

    const expectedStart = "shell-watch: packages/app/page.md changed while";
    const { additionalContext } = JSON.parse(afterText).hookSpecificOutput;
    const actualStart = additionalContext.slice(0, expectedStart.length);

    assert.equal(actualStart, expectedStart);
  });

  it("watches a worktree under the record of the project it sits in", async () => {
    const actualWarnings = await Promise.all(
      ["## Active\n", OPEN_CYCLE].map(async (sessionText) => {
        const mainDirectory = makeProject();
        const worktree = path.join(mainDirectory, "dist", "worktree");
        await runGit(mainDirectory, [
          "worktree",
          "add",
          "-q",
          worktree,
          "other",
        ]);

        write(worktree, SESSION_FILE, "## Active\n");
        write(mainDirectory, SESSION_FILE, sessionText);

        const texts = await playHook({
          projectDirectory: mainDirectory,
          workingDirectory: worktree,
          command: () => writeForm(worktree),
        });

        const isWarned = texts.afterText.includes("src/form.mjs changed");
        return isWarned;
      }),
    );

    const expectedWarnings = [true, false];

    assert.deepEqual(actualWarnings, expectedWarnings);
  });

  it("names five files and counts the rest", async () => {
    const { warning } = await watch({
      command: (root) =>
        Array.from({ length: 7 }, (_, index) =>
          write(root, `docs/${index}.md`, "page\n"),
        ),
    });

    const expectedStart =
      "shell-watch: docs/0.md, docs/1.md, docs/2.md, docs/3.md, docs/4.md and 2 more changed";

    const actualStart = warning.slice(0, expectedStart.length);

    assert.equal(actualStart, expectedStart);
  });

  it("leaves a folder with no guide, and one with no git, alone", async () => {
    const bareDirectory = TemporaryDirectory.make("sdg-shell-watch-bare-");
    const guideDirectory = TemporaryDirectory.make("sdg-shell-watch-guide-");
    write(guideDirectory, SESSION_FILE, "## Active\n");

    const outcomes = await Promise.all(
      [bareDirectory, guideDirectory].map((projectDirectory) =>
        watch({ projectDirectory, command: writeForm }),
      ),
    );

    const expectedWarnings = [SILENT, SILENT];
    const actualWarnings = outcomes.map(({ warning }) => warning);

    assert.deepEqual(actualWarnings, expectedWarnings);
  });

  it("keeps no note once the command is over, and drops the ones left behind", async () => {
    const stateDirectory = TemporaryDirectory.make("sdg-shell-watch-old-");
    const oldPath = path.join(stateDirectory, "refused-long-ago.json");
    fileSystem.writeFileSync(oldPath, "{}");
    fileSystem.utimesSync(oldPath, new Date(0), new Date(0));

    ShellWatch.findWarning({
      payload: {
        session_id: "new",
        tool_use_id: "call",
        hook_event_name: "PreToolUse",
        cwd: makeProject(),
      },
      stateDirectory,
    });

    const { notes } = await watch({ command: writeForm });
    const expectedNotes = { finished: [], waiting: ["new-call.json"] };
    const actualNotes = {
      finished: notes,
      waiting: fileSystem.readdirSync(stateDirectory),
    };

    assert.deepEqual(actualNotes, expectedNotes);
  });

  it("answers as a hook, and says nothing to what it cannot read", async () => {
    const { beforeText, afterText } = await playHook({
      projectDirectory: makeProject(),
      command: writeForm,
    });

    const unreadable = await runHook("not json");
    const { hookSpecificOutput } = JSON.parse(afterText);

    const expected = {
      silent: [SILENT, SILENT],
      event: "PostToolUse",
      isWarned: true,
    };

    const actual = {
      silent: [beforeText, unreadable],
      event: hookSpecificOutput.hookEventName,
      isWarned: hookSpecificOutput.additionalContext.includes(
        "src/form.mjs changed",
      ),
    };

    assert.deepEqual(actual, expected);
  });
});

async function watchFromSubfolder() {
  const projectDirectory = makeProject();

  const watched = {
    projectDirectory,
    workingDirectory: path.join(projectDirectory, "src"),
    command: writeForm,
  };

  return watched;
}

// why: the project of the session reaches the hook in its environment.
async function playHook({
  projectDirectory,
  workingDirectory = projectDirectory,
  command,
}) {
  const environment = { ...process.env, CLAUDE_PROJECT_DIR: projectDirectory };
  const payload = {
    session_id: path.basename(projectDirectory),
    tool_use_id: "toolu_cli",
    cwd: workingDirectory,
  };

  const beforeText = await runHook(
    JSON.stringify({ ...payload, hook_event_name: "PreToolUse" }),
    environment,
  );

  await command(projectDirectory);

  const afterText = await runHook(
    JSON.stringify({ ...payload, hook_event_name: "PostToolUse" }),
    environment,
  );

  const texts = { beforeText, afterText };
  return texts;
}

async function runHook(input, environment = process.env) {
  const hookProcess = spawn(process.execPath, [HOOK_PATH], {
    env: environment,
  });

  let output = "";

  hookProcess.stdout.on("data", (chunk) => {
    output += chunk;
  });

  hookProcess.stdin.end(input);
  await once(hookProcess, "close");

  return output;
}
