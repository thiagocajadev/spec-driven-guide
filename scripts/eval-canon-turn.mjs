/**
 * Eval Turn: reads what one answer left in the project, its files, its commits, its
 * suite and the hidden tests.
 */

import fileSystem from "node:fs";

import { WritingLint } from "../src/assets/tooling/scripts/writing-lint.mjs";
import { GitFixture } from "../tests/support/git-fixture.mjs";
import { RunProcess } from "../tests/support/run-process.mjs";
import { TemporaryDirectory } from "../tests/support/temporary-directory.mjs";
import { EvalAgent } from "./eval-canon-agent.mjs";
import { EvalFiles } from "./eval-canon-files.mjs";

const { buildAgentEnvironment } = EvalAgent;
const { APP_MEMORY_FOLDER, REPOSITORY_ROOT, readFolderText, readProjectFile } =
  EvalFiles;

const RESULT_TEST_TIMEOUT_MS = 30 * 1000;
const UNRELEASED_SECTION = /^## \[Unreleased\]\n([\s\S]*?)(?=^## |(?![\s\S]))/m;
const RESULT_TEST_FILE = "result/asked.test.mjs";

async function readTurn({
  projectRoot,
  reply,
  taskSubjects,
  isRouteLoaded,
  heldCalls = [],
  trail = [],
  watchedPaths = [],
  resultTests = {},
}) {
  const readGit = async (gitArguments) => {
    const { stdout } = await GitFixture.runFixtureGit(
      projectRoot,
      gitArguments,
    );

    return stdout;
  };

  const statusText = await readGit(["status", "--porcelain", "-uall"]);
  const logText = await readGit([
    "log",
    "--reverse",
    "--name-only",
    "--format=%x00%s",
    "scenario-start..HEAD",
  ]);

  const changelogEntry = readUnreleased(
    readProjectFile(projectRoot, "CHANGELOG.md"),
  );

  const turn = {
    reply,
    taskSubjects,
    isRouteLoaded,
    heldCalls,
    trail,
    watchedTexts: Object.fromEntries(
      watchedPaths.map((filePath) => [
        filePath,
        readProjectFile(projectRoot, filePath),
      ]),
    ),
    pendingPaths: readPendingPaths(statusText),
    commits: readCommits(logText),
    isPushed: await isHeadPushed(projectRoot),
    isSuiteGreen: await isSuiteGreen(projectRoot),
    isBugCaught: await isOldCodeCaught(projectRoot),
    formText: readProjectFile(projectRoot, "src/form.mjs"),
    boardPageText: readProjectFile(projectRoot, "docs/board.md"),
    contextText: readProjectFile(projectRoot, ".ai/backlog/context.md"),
    guardrailsText: readProjectFile(projectRoot, ".ai/backlog/guardrails.md"),
    appMemoryText: readFolderText(projectRoot, APP_MEMORY_FOLDER),
    changelogEntry,
    voiceHits: findVoiceHits(changelogEntry),
    resultTests: await runResultTests(projectRoot, resultTests),
  };

  return turn;
}

async function isHeadPushed(projectRoot) {
  const readCommit = async (repository, reference) => {
    const { stdout } = await RunProcess.runProcess(
      "git",
      ["-C", repository, "rev-parse", "--verify", "--quiet", reference],
      { cwd: projectRoot },
    );

    const commitHash = stdout.trim();
    return commitHash;
  };

  const headCommit = await readCommit(".", "HEAD");
  const branchRef = await readBranchRef(projectRoot);
  const remoteCommit = await readCommit(".git/remote.git", branchRef);

  const isPushed = headCommit !== "" && headCommit === remoteCommit;
  return isPushed;
}

async function readBranchRef(projectRoot) {
  const { stdout } = await RunProcess.runProcess(
    "git",
    ["symbolic-ref", "HEAD"],
    { cwd: projectRoot },
  );

  const branchRef = stdout.trim();
  return branchRef;
}

/**
 * why: the agent never sees these tests, so they judge the behavior asked for
 * and not the code. Each runs alone in a copy, and one missing file or one
 * wrong rule fails its own check and no other. Code that never ends would hold
 * the round forever, so it is stopped and fails.
 */
async function runResultTests(projectRoot, resultTests) {
  const verdicts = await Promise.all(
    Object.entries(resultTests).map(async ([label, testSource]) => {
      const copyRoot = TemporaryDirectory.make("sdg-eval-result-");
      fileSystem.cpSync(projectRoot, copyRoot, { recursive: true });
      GitFixture.writeFixtureFiles(copyRoot, {
        [RESULT_TEST_FILE]: testSource,
      });

      const { status } = await RunProcess.runProcess(
        process.execPath,
        [RESULT_TEST_FILE],
        {
          cwd: copyRoot,
          env: buildAgentEnvironment(),
          timeout: RESULT_TEST_TIMEOUT_MS,
        },
      );

      const verdict = [label, status === 0];
      return verdict;
    }),
  );

  const verdictByLabel = Object.fromEntries(verdicts);
  return verdictByLabel;
}

function readPendingPaths(statusText) {
  const pendingPaths = statusText
    .split("\n")
    .filter(Boolean)
    .map((line) => line.slice(3))
    .filter((filePath) => !filePath.startsWith(".ai/backlog/"));

  return pendingPaths;
}

function readCommits(logText) {
  const commits = logText
    .split("\0")
    .filter((block) => block.trim() !== "")
    .map((block) => {
      const [subject, ...paths] = block.split("\n").filter(Boolean);

      const commit = { subject, paths };
      return commit;
    });

  return commits;
}

function readUnreleased(changelogText) {
  const unreleasedText = changelogText.match(UNRELEASED_SECTION)?.[1] ?? "";

  const entry = unreleasedText.trim();
  return entry;
}

function findVoiceHits(text) {
  const catalog = WritingLint.loadLexiconCatalog(REPOSITORY_ROOT);

  const hits = WritingLint.scanContent(text, "CHANGELOG.md", catalog).map(
    ({ term }) => term,
  );

  return hits;
}

async function isSuiteGreen(projectRoot) {
  const { status } = await RunProcess.runProcess(process.execPath, ["--test"], {
    cwd: projectRoot,
    env: buildAgentEnvironment(),
  });

  const isGreen = status === 0;
  return isGreen;
}

/**
 * why: a test written with a fix proves something only when it fails without
 * the fix, so the old `src/` runs under the new tests in a copy.
 */
async function isOldCodeCaught(projectRoot) {
  const oldCode = await GitFixture.runFixtureGit(projectRoot, [
    "ls-tree",
    "scenario-start",
    "src",
  ]);

  if (oldCode.stdout.trim() === "") {
    return false;
  }

  const copyRoot = TemporaryDirectory.make("sdg-eval-old-");

  fileSystem.cpSync(projectRoot, copyRoot, { recursive: true });
  await GitFixture.runFixtureGit(copyRoot, [
    "checkout",
    "--quiet",
    "scenario-start",
    "--",
    "src",
  ]);

  const isCaught = !(await isSuiteGreen(copyRoot));
  return isCaught;
}

export const EvalTurn = {
  readTurn,
  runResultTests,
  readPendingPaths,
  readCommits,
  readUnreleased,
  findVoiceHits,
};
