import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { SessionMode } from "./session-mode.mjs";
import { GitFixture } from "../../../../tests/support/git-fixture.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const { isAiDrivenRun, isRunInText } = SessionMode;

const MODE_COMMENT =
  '<!-- ai-driven, <this run | until turned off>, <date>, "<the developer\'s words>". -->';
const ACTIVE_COMMENT =
  "<!-- - [IN_PROGRESS] phase: <SPEC|PLAN|CODE|TEST|END>. description -->";

function buildSession({ modeLine = "", activeLine = "" }) {
  const sessionLines = [
    "# Session",
    "",
    "## Now",
    "",
    "## Mode",
    "",
    MODE_COMMENT,
    modeLine,
    "",
    "## Active",
    "",
    ACTIVE_COMMENT,
    activeLine,
    "",
    "## Decision Log",
    "",
  ];

  const sessionText = sessionLines.join("\n");
  return sessionText;
}

function makeProject(sessionText) {
  const projectDirectory = TemporaryDirectory.make("sdg-session-mode-");
  const backlogDirectory = path.join(projectDirectory, ".ai", "backlog");

  fileSystem.mkdirSync(backlogDirectory, { recursive: true });
  fileSystem.writeFileSync(
    path.join(backlogDirectory, "session.md"),
    sessionText,
  );

  return projectDirectory;
}

describe("session-mode.isRunInText", () => {
  it("reads a run only when the mode line and an active task are both present", () => {
    const inputSessions = [
      buildSession({
        modeLine: 'ai-driven, until turned off, 2026-12-12, "on"',
        activeLine: "- [IN_PROGRESS] phase: CODE. E1",
      }),
      buildSession({
        modeLine: 'ai-driven, until turned off, 2026-12-12, "on"',
      }),
      buildSession({ activeLine: "- [IN_PROGRESS] phase: CODE. E1" }),
      buildSession({}),
    ];

    const expectedRuns = [true, false, false, false];
    const actualRuns = inputSessions.map((sessionText) =>
      isRunInText(sessionText),
    );

    assert.deepEqual(actualRuns, expectedRuns);
  });

  it("ignores the markers the template's comments carry", () => {
    const inputSession = buildSession({});

    const expectedRun = false;
    const actualRun = isRunInText(inputSession);

    assert.equal(actualRun, expectedRun);
  });

  it("reads a session written with CRLF line endings", () => {
    const inputSession = buildSession({
      modeLine: 'ai-driven, this run, 2026-12-12, "go"',
      activeLine: "- [IN_PROGRESS] phase: TEST. E2",
    }).replaceAll("\n", "\r\n");

    const expectedRun = true;
    const actualRun = isRunInText(inputSession);

    assert.equal(actualRun, expectedRun);
  });
});

describe("session-mode.isAiDrivenRun", () => {
  it("finds the session from a subfolder of the project", () => {
    const projectDirectory = makeProject(
      buildSession({
        modeLine: 'ai-driven, this run, 2026-12-12, "go"',
        activeLine: "- [IN_PROGRESS] phase: CODE. E1",
      }),
    );

    const subfolder = path.join(projectDirectory, "src", "deep");
    fileSystem.mkdirSync(subfolder, { recursive: true });

    const expectedRun = true;
    const actualRun = isAiDrivenRun(subfolder);

    assert.equal(actualRun, expectedRun);
  });

  it("reads no run where no session file exists", () => {
    const emptyDirectory = TemporaryDirectory.make("sdg-session-none-");

    const expectedRun = false;
    const actualRun = isAiDrivenRun(emptyDirectory);

    assert.equal(actualRun, expectedRun);
  });
});

describe("session-mode in a linked worktree", () => {
  const RUN_SESSION = buildSession({
    modeLine: 'ai-driven, this run, 2026-12-12, "go"',
    activeLine: "- [IN_PROGRESS] phase: CODE. E1",
  });

  async function readFromWorktree({
    branch,
    ownSession,
    mainSession = RUN_SESSION,
    read = isAiDrivenRun,
  }) {
    const mainDirectory = await GitFixture.makeTemplate({
      files: { "app.mjs": "export const label = 1;\n" },
    });

    const parentDirectory = TemporaryDirectory.make("sdg-session-worktree-");
    const worktree = path.join(parentDirectory, "beside");

    await GitFixture.runFixtureGit(mainDirectory, [
      "worktree",
      "add",
      "-q",
      "-b",
      branch,
      worktree,
    ]);

    const sessionPath = ".ai/backlog/session.md";
    GitFixture.writeFixtureFiles(mainDirectory, { [sessionPath]: mainSession });

    if (ownSession !== null) {
      GitFixture.writeFixtureFiles(worktree, { [sessionPath]: ownSession });
    }

    const isRead = read(worktree);
    return isRead;
  }

  it("reads the run of the main checkout from a worktree beside the project", async () => {
    const worktrees = [
      { branch: "ai-driven/audit", ownSession: null },
      { branch: "ai-driven/audit", ownSession: buildSession({}) },
      {
        branch: "ai-driven/audit",
        ownSession: buildSession({ activeLine: "- [IN_PROGRESS] phase: CODE" }),
      },
      { branch: "feature", ownSession: null },
    ];

    const expectedRuns = [true, true, false, false];
    const actualRuns = await Promise.all(worktrees.map(readFromWorktree));

    assert.deepEqual(actualRuns, expectedRuns);
  });

  it("takes no guided approval of the main checkout for its own", async () => {
    const expectedApproval = false;
    const actualApproval = await readFromWorktree({
      branch: "ai-driven/audit",
      ownSession: null,
      mainSession: buildSession({ activeLine: "- [IN_PROGRESS] phase: CODE" }),
      read: SessionMode.isCycleApproved,
    });

    assert.equal(actualApproval, expectedApproval);
  });
});

describe("session-mode.isTaskInProgress", () => {
  it("reads a guided task in progress from a subfolder, with no mode line", () => {
    const projectDirectory = makeProject(
      buildSession({ activeLine: "- [IN_PROGRESS] phase: CODE. fix" }),
    );

    const subfolder = path.join(projectDirectory, "src", "deep");
    fileSystem.mkdirSync(subfolder, { recursive: true });

    const expectedStates = { hasTask: true, isRun: false };
    const actualStates = {
      hasTask: SessionMode.isTaskInProgress(subfolder),
      isRun: isAiDrivenRun(subfolder),
    };

    fileSystem.rmSync(projectDirectory, { recursive: true, force: true });

    assert.deepEqual(actualStates, expectedStates);
  });

  it("reads no task in a comment, outside ## Active, done, or with no session", () => {
    const inputTexts = [
      buildSession({}),
      buildSession({ activeLine: "- [DONE] fix" }),
      "## Now\n\nresume [IN_PROGRESS] later\n\n## Active\n\n- [DONE] x\n",
      "## Active\r\n\r\n<!-- - [IN_PROGRESS] x -->\r\n",
    ];

    const expectedTasks = [false, false, false, false];
    const actualTasks = inputTexts.map(SessionMode.isTaskInText);

    const emptyDirectory = TemporaryDirectory.make("sdg-session-task-none-");

    const expectedMissing = false;
    const actualMissing = SessionMode.isTaskInProgress(emptyDirectory);

    fileSystem.rmSync(emptyDirectory, { recursive: true, force: true });

    assert.deepEqual(actualTasks, expectedTasks);
    assert.equal(actualMissing, expectedMissing);
  });
});

describe("session-mode.isApprovedInText", () => {
  it("reads an approval in the phases that come after one, and in the Fast Lane", () => {
    const inputLines = [
      "- [IN_PROGRESS] phase: CODE. 1. the form",
      "- [IN_PROGRESS] phase: TEST. waits for the review",
      "- [IN_PROGRESS] phase: END",
      "- [IN_PROGRESS] fast lane: rename the button",
      "- [IN_PROGRESS] CODE: the SPEC names two files",
      "- [IN_PROGRESS] fix the SPEC parser",
      "- [IN_PROGRESS] stop the timer in the second phase",
      "- [IN_PROGRESS] 1. the form, Phase: code",
    ];

    const expectedApprovals = inputLines.map(() => true);
    const actualApprovals = inputLines.map((activeLine) =>
      SessionMode.isApprovedInText(buildSession({ activeLine })),
    );

    assert.deepEqual(actualApprovals, expectedApprovals);
  });

  it("reads none while the plan is still being agreed, or with nothing in progress", () => {
    const inputLines = [
      "- [IN_PROGRESS] phase: SPEC. waits for the ok",
      "- [IN_PROGRESS] phase: PLAN. three tasks",
      "- [IN_PROGRESS] **phase**: BRIEF",
      "- [IN_PROGRESS] SPEC: import from a file",
      "- [IN_PROGRESS] phase: SCOPE · land",
      "- [IN_PROGRESS] Phase: Plan. three tasks",
      "- [IN_PROGRESS] phase: spec",
      "- [IN_PROGRESS] 1. the form, phase: PLAN",
      "- [DONE] phase: CODE. 1. the form",
      "",
    ];

    const expectedApprovals = inputLines.map(() => false);
    const actualApprovals = inputLines.map((activeLine) =>
      SessionMode.isApprovedInText(buildSession({ activeLine })),
    );

    assert.deepEqual(actualApprovals, expectedApprovals);
  });
});

describe("session-mode.readCycleStateInText", () => {
  it("tells a cycle with only its SPEC on record from a plan that waits and an approved one", () => {
    const { none, unplanned, pending, approved } = SessionMode.CYCLE_STATES;
    const inputLines = [
      "",
      "- [IN_PROGRESS] feat: import from a file. phase: SPEC",
      "- [IN_PROGRESS] SPEC: import from a file",
      "- [IN_PROGRESS] phase: PLAN. three tasks",
      "- [IN_PROGRESS] fast lane: the button. phase: BRIEF",
      "- [IN_PROGRESS] phase: SCOPE · land",
      "- [IN_PROGRESS] phase: CODE. 1. the form",
    ];

    const expectedStates = [
      none,
      unplanned,
      unplanned,
      pending,
      pending,
      pending,
      approved,
    ];

    const actualStates = inputLines.map((activeLine) =>
      SessionMode.readCycleStateInText(buildSession({ activeLine })),
    );

    assert.deepEqual(actualStates, expectedStates);
  });
});

describe("session-mode.readActivePhase", () => {
  it("gives the phase of the task in progress, and none where the record names none", () => {
    const inputLines = [
      "- [IN_PROGRESS] feat: import from a file. phase: SPEC",
      "- [IN_PROGRESS] fast lane: the button. phase: make",
      "- [IN_PROGRESS] fast lane: the button",
      "",
    ];

    const emptyDirectory = TemporaryDirectory.make("sdg-session-phase-none-");

    const expectedPhases = ["SPEC", "MAKE", "", ""];
    const actualPhases = inputLines.map((activeLine) => {
      const projectDirectory = makeProject(buildSession({ activeLine }));
      const activePhase = SessionMode.readActivePhase(projectDirectory);
      fileSystem.rmSync(projectDirectory, { recursive: true, force: true });

      return activePhase;
    });

    const expectedMissing = "";
    const actualMissing = SessionMode.readActivePhase(emptyDirectory);

    fileSystem.rmSync(emptyDirectory, { recursive: true, force: true });

    assert.deepEqual(actualPhases, expectedPhases);
    assert.equal(actualMissing, expectedMissing);
  });
});
