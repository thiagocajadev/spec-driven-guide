/**
 * Git repositories for tests: built once per test file as a template, then
 * copied per test. A copy is one `cpSync`; a fresh repository is `git init`,
 * `git add` and `git commit`, three processes, and the suite is bound by how
 * many processes it starts.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";

import { RunProcess } from "./run-process.mjs";

/**
 * why: the developer's own git config (a system `core.autocrlf=true` on
 * Windows, a global hooks path, commit signing) would change what a fixture
 * commits, and inside a git hook GIT_DIR and GIT_INDEX_FILE point at this
 * repository, so a fixture's git calls would write to its index. The identity
 * travels in the environment, which git reads on every call, instead of a
 * `git config` process per repository. `/dev/null` is what git documents for
 * no global file, and Git for Windows maps it; `os.devNull` it does not read.
 */
const FIXTURE_GIT_ENVIRONMENT = buildFixtureEnvironment();

function buildFixtureEnvironment() {
  const environment = {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "fixture@example.invalid",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "fixture@example.invalid",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "commit.gpgsign",
    GIT_CONFIG_VALUE_0: "false",
  };

  delete environment.GIT_DIR;
  delete environment.GIT_INDEX_FILE;
  delete environment.GIT_WORK_TREE;

  return environment;
}

function runFixtureGit(
  directory,
  gitArguments,
  environment = FIXTURE_GIT_ENVIRONMENT,
) {
  const outcome = RunProcess.runChecked("git", gitArguments, {
    cwd: directory,
    env: environment,
  });

  return outcome;
}

/**
 * why: a template with no files keeps no commit, so a test that needs an
 * unborn branch copies it as is.
 */
async function makeTemplate({
  files = {},
  environment = FIXTURE_GIT_ENVIRONMENT,
} = {}) {
  const templateDirectory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-git-template-"),
  );

  const runTemplateGit = (gitArguments) =>
    runFixtureGit(templateDirectory, gitArguments, environment);

  await runTemplateGit(["init", "--quiet"]);

  const hasFiles = Object.keys(files).length > 0;

  if (hasFiles) {
    writeFixtureFiles(templateDirectory, files);
    await runTemplateGit(["add", "--all"]);
    await runTemplateGit(["commit", "--quiet", "-m", "x"]);
  }

  return templateDirectory;
}

function copyTemplate(templateDirectory) {
  const copyDirectory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-git-copy-"),
  );

  fileSystem.cpSync(templateDirectory, copyDirectory, { recursive: true });

  return copyDirectory;
}

function writeFixtureFiles(directory, files) {
  for (const [filePath, text] of Object.entries(files)) {
    const absolutePath = path.join(directory, filePath);

    fileSystem.mkdirSync(path.dirname(absolutePath), { recursive: true });
    fileSystem.writeFileSync(absolutePath, text);
  }
}

export const GitFixture = {
  FIXTURE_GIT_ENVIRONMENT,
  runFixtureGit,
  makeTemplate,
  copyTemplate,
  writeFixtureFiles,
};
