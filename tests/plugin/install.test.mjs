import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { BuildPlugin } from "../../scripts/build-plugin.mjs";
import { GitFixture } from "../support/git-fixture.mjs";
import { RunProcess } from "../support/run-process.mjs";
import { TemporaryDirectory } from "../support/temporary-directory.mjs";

const { REPOSITORY_ROOT, PLUGIN_ROOT, buildPlugin } = BuildPlugin;
const CLI_PATH = path.join(REPOSITORY_ROOT, "src/engine/bin/index.mjs");
const GENERATED_DATE = /"generatedAt": "[^"]*"/;
const OUTCOMES = [
  "Installed: AGENTS.md",
  "Installed: AGENTS.sdg.md",
  "already has the guide",
  "already has files or commits",
  "its own .ai,",
  "its own AGENTS.sdg.md,",
  "The install stopped midway",
  "home folder or the root of a drive",
  "needs Node.js 999 or newer",
];

const HAS_WORK = "already has files or commits";

const INSTALLED = {
  status: 0,
  outcome: "Installed: AGENTS.md",
  hasRouter: true,
};

describe("Plugin installer", () => {
  let pluginRoot;

  before(() => {
    pluginRoot = copyPluginWithFreshKit();
  });

  it("writes, with no node_modules, the files the CLI writes", async () => {
    const pluginProject = makeNamedProject("sdg-plugin-new-");
    const cliProject = makeNamedProject("sdg-plugin-cli-");

    await runInstaller(pluginRoot, pluginProject);
    await RunProcess.runChecked(
      "node",
      [CLI_PATH, "init", "--quick"],
      buildRunOptions(cliProject),
    );

    const actual = readTree(pluginProject);
    const expected = readTree(cliProject);

    assert.deepEqual(actual, expected);
  });

  it("installs in a repository that has no commits", async () => {
    const project = await makeRepository();

    const actual = await runInstaller(pluginRoot, project);
    const expected = INSTALLED;

    assert.deepEqual(actual, expected);
  });

  it("leaves a repository with commits alone until it is asked", async () => {
    const project = await makeRepository();
    await commitReadme(project);

    const actualUnasked = await runInstaller(pluginRoot, project);
    const actualAsked = await runInstaller(pluginRoot, project, ["--existing"]);
    const expectedUnasked = refuse(HAS_WORK);
    const expectedAsked = INSTALLED;

    assert.deepEqual(actualUnasked, expectedUnasked);
    assert.deepEqual(actualAsked, expectedAsked);
  });

  it("reads a folder inside a repository as that repository", async () => {
    const project = await makeRepository();
    await commitReadme(project);
    const innerFolder = path.join(project, "inner");
    fileSystem.mkdirSync(innerFolder);

    const actual = await runInstaller(pluginRoot, innerFolder);
    const expected = refuse(HAS_WORK);

    assert.deepEqual(actual, expected);
  });

  it("leaves a folder with files and no repository alone", async () => {
    const project = TemporaryDirectory.make("sdg-plugin-files-");
    fileSystem.writeFileSync(path.join(project, "notes.txt"), "notes\n");

    const actual = await runInstaller(pluginRoot, project);
    const expected = refuse(HAS_WORK);

    assert.deepEqual(actual, expected);
  });

  it("leaves files nobody committed alone until it is asked", async () => {
    const project = await makeRepository();
    fileSystem.writeFileSync(path.join(project, "app.js"), "start();\n");

    const actual = await runInstaller(pluginRoot, project);
    const expected = refuse(HAS_WORK);

    assert.deepEqual(actual, expected);
  });

  it("never replaces an AGENTS.sdg.md it did not write", async () => {
    const project = await makeRepository();
    const sidecarPath = path.join(project, "AGENTS.sdg.md");
    const expectedSidecar = "# Notes\n";
    fileSystem.writeFileSync(sidecarPath, expectedSidecar);

    const actual = await runInstaller(pluginRoot, project, ["--existing"]);
    const expected = refuse("its own AGENTS.sdg.md,");
    const actualSidecar = fileSystem.readFileSync(sidecarPath, "utf8");

    assert.deepEqual(actual, expected);
    assert.equal(actualSidecar, expectedSidecar);
  });

  it("finds the guide of a folder inside a larger repository", async () => {
    const repository = await makeRepository();
    const application = path.join(repository, "app");
    fileSystem.mkdirSync(path.join(application, ".ai"), { recursive: true });
    fileSystem.writeFileSync(
      path.join(application, ".ai", ".sdg-manifest.json"),
      "{}\n",
    );

    const actual = await runInstaller(pluginRoot, application, ["--existing"]);
    const expected = {
      status: 0,
      outcome: "already has the guide",
      hasRouter: false,
    };

    assert.deepEqual(actual, expected);
  });

  it("says so when the install stops midway", async () => {
    const project = TemporaryDirectory.make("sdg-plugin-midway-");
    fileSystem.writeFileSync(path.join(project, "package.json"), "{}\n");
    fileSystem.writeFileSync(path.join(project, "scripts"), "a file\n");

    const actual = await runInstaller(pluginRoot, project, ["--existing"]);
    const expected = {
      status: 1,
      outcome: "The install stopped midway",
      hasRouter: true,
    };

    assert.deepEqual(actual, expected);
  });

  it("installs in an empty folder below a home folder kept in git", async () => {
    const home = await makeRepository();
    await commitReadme(home);
    const project = path.join(home, "new-app");
    fileSystem.mkdirSync(project);
    const homeVariables = { HOME: home, USERPROFILE: home };

    const actual = await runInstaller(pluginRoot, project, [], homeVariables);
    const expected = INSTALLED;

    assert.deepEqual(actual, expected);
  });

  it("finds the commits of another branch from an orphan one", async () => {
    const project = await makeRepository();
    await commitReadme(project);
    await GitFixture.runFixtureGit(project, ["checkout", "--orphan", "blank"]);

    const actual = await runInstaller(pluginRoot, project);
    const expected = refuse(HAS_WORK);

    assert.deepEqual(actual, expected);
  });

  it("never touches an .ai/ folder it did not write, even when asked", async () => {
    const project = await makeRepository();
    const commandPath = path.join(project, ".ai", "commands", "deploy.md");
    const expectedCommand = "# Deploy\n";
    fileSystem.mkdirSync(path.dirname(commandPath), { recursive: true });
    fileSystem.writeFileSync(commandPath, expectedCommand);

    const actual = await runInstaller(pluginRoot, project, ["--existing"]);
    const expected = refuse("its own .ai,");
    const actualCommand = fileSystem.readFileSync(commandPath, "utf8");

    assert.deepEqual(actual, expected);
    assert.equal(actualCommand, expectedCommand);
  });

  it("keeps the developer's AGENTS.md and names the file beside it", async () => {
    const project = await makeRepository();
    const routerPath = path.join(project, "AGENTS.md");
    const expectedRouter = "# My own rules\n";
    fileSystem.writeFileSync(routerPath, expectedRouter);

    const actualUnasked = await runInstaller(pluginRoot, project);
    const actualAsked = await runInstaller(pluginRoot, project, ["--existing"]);
    const expectedUnasked = { ...refuse(HAS_WORK), hasRouter: true };
    const expectedAsked = { ...INSTALLED, outcome: "Installed: AGENTS.sdg.md" };
    const actualRouter = fileSystem.readFileSync(routerPath, "utf8");

    assert.deepEqual(actualUnasked, expectedUnasked);
    assert.deepEqual(actualAsked, expectedAsked);
    assert.equal(actualRouter, expectedRouter);
  });

  it("changes nothing where the guide already is", async () => {
    const project = TemporaryDirectory.make("sdg-plugin-again-");
    await runInstaller(pluginRoot, project);
    const routerPath = path.join(project, "AGENTS.md");
    const expectedRouter = "# Edited by the developer\n";
    fileSystem.writeFileSync(routerPath, expectedRouter);

    const actual = await runInstaller(pluginRoot, project, ["--existing"]);
    const expected = { ...INSTALLED, outcome: "already has the guide" };
    const actualRouter = fileSystem.readFileSync(routerPath, "utf8");

    assert.deepEqual(actual, expected);
    assert.equal(actualRouter, expectedRouter);
  });

  it("refuses the home folder, even when asked", async () => {
    const home = TemporaryDirectory.make("sdg-plugin-home-");
    const homeVariables = { HOME: home, USERPROFILE: home };

    const actual = await runInstaller(
      pluginRoot,
      home,
      ["--existing"],
      homeVariables,
    );

    const expected = refuse("home folder or the root of a drive");

    assert.deepEqual(actual, expected);
  });

  it("refuses the root of a drive, even when asked", async () => {
    const driveRoot = path.parse(REPOSITORY_ROOT).root;
    // why: with no kit to copy, a broken refusal cannot write to the real drive.
    const emptyPlugin = copyPluginWithFreshKit();
    fileSystem.rmSync(path.join(emptyPlugin, "kit", "src"), {
      recursive: true,
    });

    const actual = await runInstaller(emptyPlugin, driveRoot, ["--existing"]);
    const expected = refuse("home folder or the root of a drive");

    assert.deepEqual(actual, expected);
  });

  it("refuses an older Node.js and names the one it needs", async () => {
    const strictPlugin = copyPluginWithFreshKit();
    const manifestPath = path.join(strictPlugin, "kit", "package.json");
    const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));
    const futureManifest = { ...manifest, engines: { node: ">=999.0.0" } };
    fileSystem.writeFileSync(manifestPath, JSON.stringify(futureManifest));
    const project = TemporaryDirectory.make("sdg-plugin-node-");

    const actual = await runInstaller(strictPlugin, project);
    const expected = refuse("needs Node.js 999 or newer");

    assert.deepEqual(actual, expected);
  });
});

/**
 * why: the kit on disk is the last release's, so the tests build one from the
 * sources of this checkout, away from any node_modules.
 */
function copyPluginWithFreshKit() {
  const pluginRoot = TemporaryDirectory.make("sdg-plugin-");
  const committedKit = path.join(PLUGIN_ROOT, "kit");

  fileSystem.cpSync(PLUGIN_ROOT, pluginRoot, {
    recursive: true,
    filter: (sourcePath) => sourcePath !== committedKit,
  });

  buildPlugin(pluginRoot);
  return pluginRoot;
}

async function runInstaller(
  pluginRoot,
  directory,
  installerArguments = [],
  variables = {},
) {
  const installerPath = path.join(pluginRoot, "scripts", "install.mjs");

  const { status, stdout, stderr } = await RunProcess.runProcess(
    "node",
    [installerPath, ...installerArguments],
    buildRunOptions(directory, variables),
  );

  const printedText = status === 0 ? stdout : stderr;
  const report = {
    status,
    outcome: OUTCOMES.find((outcome) => printedText.includes(outcome)),
    hasRouter: fileSystem.existsSync(path.join(directory, "AGENTS.md")),
  };

  return report;
}

function refuse(outcome) {
  const refusal = { status: 1, outcome, hasRouter: false };
  return refusal;
}

/**
 * why: `context.md` opens with the name of the project's folder, so two
 * installs match only in folders of the same name.
 */
function makeNamedProject(prefix) {
  const project = path.join(TemporaryDirectory.make(prefix), "demo");
  fileSystem.mkdirSync(project);
  return project;
}

function buildRunOptions(directory, variables = {}) {
  const environment = { ...GitFixture.FIXTURE_GIT_ENVIRONMENT, ...variables };
  const options = { cwd: directory, env: environment };
  return options;
}

async function makeRepository() {
  const project = TemporaryDirectory.make("sdg-plugin-repository-");
  await GitFixture.runFixtureGit(project, ["init", "--quiet"]);
  return project;
}

async function commitReadme(project) {
  fileSystem.writeFileSync(path.join(project, "README.md"), "# Demo\n");
  await GitFixture.runFixtureGit(project, ["add", "--all"]);
  await GitFixture.runFixtureGit(project, ["commit", "--quiet", "-m", "demo"]);
}

function readTree(root) {
  const filePaths = fileSystem
    .readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));

  const tree = Object.fromEntries(
    filePaths.map((filePath) => [
      path.relative(root, filePath),
      fileSystem.readFileSync(filePath, "utf8").replace(GENERATED_DATE, ""),
    ]),
  );

  return tree;
}
