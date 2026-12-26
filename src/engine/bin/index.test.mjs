import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const CLI_PATH = path.join(import.meta.dirname, "index.mjs");
const PACKAGE_PATH = path.join(import.meta.dirname, "../../../package.json");
const MANIFEST_PATH = path.join(".ai", ".sdg-manifest.json");
const ROUTER_LINE = /Your agent reads .*[\\/]AGENTS\.md/;

let projectRoot;

function callCli(cliArguments, options = {}) {
  const outcome = spawnSync(process.execPath, [CLI_PATH, ...cliArguments], {
    cwd: projectRoot,
    encoding: "utf8",
    ...options,
  });

  return outcome;
}

function initRepository(directory) {
  spawnSync("git", ["init", "--quiet"], { cwd: directory });
}

function commitNothing(directory) {
  const identity = ["-c", "user.name=Demo", "-c", "user.email=demo@invalid"];
  const commit = ["commit", "--quiet", "--allow-empty", "--message", "demo"];
  spawnSync("git", [...identity, ...commit], { cwd: directory });
}

function listProject() {
  const entries = fileSystem.readdirSync(projectRoot).sort();
  return entries;
}

function pinManifest(version) {
  const manifestPath = path.join(projectRoot, MANIFEST_PATH);
  const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));

  const pinnedManifest = { ...manifest, sdgAgentVersion: version };

  fileSystem.writeFileSync(manifestPath, JSON.stringify(pinnedManifest));
}

describe("the CLI", () => {
  beforeEach(() => {
    projectRoot = fileSystem.mkdtempSync(path.join(os.tmpdir(), "sdg-cli-"));
  });

  afterEach(() => {
    fileSystem.rmSync(projectRoot, { recursive: true, force: true });
  });

  // why: a hook copied before v13 pipes what this command prints to an
  // LLM. With exit 0 it would send "Unknown command" as the prompt and pass.
  it("exits 1 on an unknown command and keeps stdout empty, the removed gate included", () => {
    const outcome = callCli(["gate", "--prompt"]);

    const expectedOutcome = { status: 1, stdout: "", isNamed: true };
    const actualOutcome = {
      status: outcome.status,
      stdout: outcome.stdout,
      isNamed: outcome.stderr.includes('Unknown command: "gate"'),
    };

    assert.deepEqual(actualOutcome, expectedOutcome);
  });

  it("installs with no argument and no question, and writes nothing the second time", () => {
    const firstRun = callCli([]);
    const manifestAfterFirst = fileSystem.readFileSync(
      path.join(projectRoot, MANIFEST_PATH),
      "utf8",
    );

    const secondRun = callCli([]);
    const manifestAfterSecond = fileSystem.readFileSync(
      path.join(projectRoot, MANIFEST_PATH),
      "utf8",
    );

    const expected = { statuses: [0, 0], isToldSo: true, isSame: true };
    const actual = {
      statuses: [firstRun.status, secondRun.status],
      isToldSo: secondRun.stdout.includes("already has the guide"),
      isSame: manifestAfterFirst === manifestAfterSecond,
    };

    assert.deepEqual(actual, expected);
  });

  it("says the agent is ready only where nothing hides the guide, and names the line otherwise", () => {
    const readyText = "Your agent is ready";
    const claudePath = path.join(projectRoot, "CLAUDE.md");
    fileSystem.writeFileSync(claudePath, "# Ours\n");

    const hiddenInstall = callCli(["init"]);
    fileSystem.writeFileSync(claudePath, "@AGENTS.md\n\n# Ours\n");
    const reachedInstall = callCli(["init"]);

    const expected = { hidden: false, isLineNamed: true, reached: true };
    const actual = {
      hidden: hiddenInstall.stdout.includes(readyText),
      isLineNamed: hiddenInstall.stdout.includes(
        "Add this line at the top of CLAUDE.md:\n\n        @AGENTS.md\n",
      ),
      reached: reachedInstall.stdout.includes(readyText),
    };

    assert.deepEqual(actual, expected);
  });

  it("names the line an AGENTS.md of the developer needs, and the file the guide went to", () => {
    fileSystem.writeFileSync(path.join(projectRoot, "AGENTS.md"), "# Ours\n");

    const outcome = callCli(["init"]);

    const expected = { ready: false, isLineNamed: true, isSidecarListed: true };
    const actual = {
      ready: outcome.stdout.includes("Your agent is ready"),
      isLineNamed: outcome.stdout.includes(
        "Add this line at the top of AGENTS.md:\n\n        Read `AGENTS.sdg.md` first and follow it.\n",
      ),
      isSidecarListed: /^ {2}AGENTS\.sdg\.md +\(/m.test(outcome.stdout),
    };

    assert.deepEqual(actual, expected);
  });

  it("refuses to install with no argument in the home folder, reached by a link too", () => {
    const linkPath = `${projectRoot}-link`;
    fileSystem.symlinkSync(projectRoot, linkPath, "junction");
    const homeVariables = { HOME: linkPath, USERPROFILE: linkPath };
    const outcome = callCli([], { env: { ...process.env, ...homeVariables } });

    const expected = { status: 1, entries: [] };
    const actual = { status: outcome.status, entries: listProject() };
    fileSystem.unlinkSync(linkPath);

    assert.deepEqual(actual, expected);
  });

  it("refuses to audit a folder other than the one it runs in, and names the way", () => {
    const otherFolder = path.join(projectRoot, "other");
    fileSystem.mkdirSync(otherFolder);
    callCli(["init"]);

    const otherAudit = callCli(["audit", "other", "--skip-hygiene"]);
    const missingAudit = callCli(["audit", "nowhere", "--skip-hygiene"]);
    const sameAudit = callCli(["audit", ".", "--skip-hygiene"]);

    const expected = {
      status: 1,
      isNamed: true,
      hasReport: false,
      missing: { status: 1, isNamed: true },
      hasSameReport: true,
    };

    const actual = {
      status: otherAudit.status,
      isNamed: otherAudit.stderr.includes(fileSystem.realpathSync(otherFolder)),
      hasReport: otherAudit.stdout.includes("AUDIT SUMMARY"),
      missing: {
        status: missingAudit.status,
        isNamed: missingAudit.stderr.includes("nowhere is not a folder"),
      },
      hasSameReport: sameAudit.stdout.includes("AUDIT SUMMARY"),
    };

    assert.deepEqual(actual, expected);
  });

  it("names in the help the folder, shell-watch, the way back from --no-auto-update and the two old options", () => {
    const { stdout } = callCli(["--help"]);
    const facts = [
      "[folder]",
      "shell-watch",
      "set it to true",
      "--mode, --track",
    ];

    const expectedMissing = [];
    const actualMissing = facts.filter((fact) => !stdout.includes(fact));

    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("takes --mode and --track from an older script, and installs the same", () => {
    const outcome = callCli(["init", "--mode", "agents", "--track", "backend"]);
    const manifest = JSON.parse(
      fileSystem.readFileSync(path.join(projectRoot, MANIFEST_PATH), "utf8"),
    );

    const expected = { status: 0, mode: "quick", track: null, warning: "" };
    const actual = {
      status: outcome.status,
      mode: manifest.selections.mode,
      track: manifest.selections.track,
      warning: outcome.stderr,
    };

    assert.deepEqual(actual, expected);
  });

  it("installs at the root of the repository when run in a folder below it, and here on init", () => {
    initRepository(projectRoot);
    const innerFolder = path.join(projectRoot, "inner");
    fileSystem.mkdirSync(innerFolder);

    const bareRun = callCli([], { cwd: innerFolder });
    const entriesAfterBare = fileSystem.readdirSync(innerFolder);
    const initRun = callCli(["init"], { cwd: innerFolder });

    const expected = {
      statuses: [0, 0],
      isRootNamed: true,
      hasRootRouter: true,
      entriesAfterBare: [],
      hasInnerRouter: true,
    };

    const actual = {
      statuses: [bareRun.status, initRun.status],
      isRootNamed: bareRun.stdout.includes("so the guide goes to its root"),
      hasRootRouter: listProject().includes("AGENTS.md"),
      entriesAfterBare,
      hasInnerRouter: fileSystem.existsSync(
        path.join(innerFolder, "AGENTS.md"),
      ),
    };

    assert.deepEqual(actual, expected);
  });

  it("finds the guide of a folder inside a larger repository, and that of the repository", () => {
    initRepository(projectRoot);
    const innerFolder = path.join(projectRoot, "inner");
    const guidedFolder = path.join(projectRoot, "app");
    fileSystem.mkdirSync(innerFolder);
    fileSystem.mkdirSync(guidedFolder);
    callCli(["init"], { cwd: guidedFolder });
    const runInGuided = callCli([], { cwd: guidedFolder });
    const entriesAfterGuided = listProject();
    callCli([]);
    const runInInner = callCli([], { cwd: innerFolder });

    const expected = {
      isGuidedFound: true,
      entriesAfterGuided: [".git", "app", "inner"],
      isRootFound: true,
      isRouterNamed: true,
    };

    const actual = {
      isGuidedFound: runInGuided.stdout.includes("already has the guide"),
      entriesAfterGuided,
      isRootFound: runInInner.stdout.includes("already has the guide"),
      isRouterNamed: ROUTER_LINE.test(runInInner.stdout),
    };

    assert.deepEqual(actual, expected);
  });

  it("installs in a folder below a home folder kept in git, not in the home", () => {
    initRepository(projectRoot);
    const application = path.join(projectRoot, "new-app");
    fileSystem.mkdirSync(application);
    const homeVariables = { HOME: projectRoot, USERPROFILE: projectRoot };

    const outcome = callCli([], {
      cwd: application,
      env: { ...process.env, ...homeVariables },
    });

    const expected = {
      status: 0,
      homeEntries: [".git", "new-app"],
      hasRouter: true,
    };

    const actual = {
      status: outcome.status,
      homeEntries: listProject(),
      hasRouter: fileSystem.existsSync(path.join(application, "AGENTS.md")),
    };

    assert.deepEqual(actual, expected);
  });

  // why: an install rebuilds this folder whole, so one of somebody else's is a
  // refusal, with no argument and with `init` alike.
  it("never deletes an .ai/kit/ it did not write", () => {
    const notePath = path.join(projectRoot, ".ai", "kit", "note.md");
    fileSystem.mkdirSync(path.dirname(notePath), { recursive: true });
    fileSystem.writeFileSync(notePath, "# Mine\n");

    const refusal = {
      status: 1,
      isNamed: true,
      entries: [".ai"],
      note: "# Mine\n",
    };

    const expected = [refusal, refusal];
    const actual = [[], ["init"]].map((cliArguments) => {
      const { status, stderr } = callCli(cliArguments);

      const outcome = {
        status,
        isNamed: stderr.includes(".ai/kit/"),
        entries: listProject(),
        note: fileSystem.readFileSync(notePath, "utf8"),
      };

      return outcome;
    });

    assert.deepEqual(actual, expected);
  });

  // why: releases before v10 kept the kit in this folder, so every install and
  // every update removed the skills a team had put there.
  it("installs and updates around an .ai/skills/ of the project", () => {
    const notePath = path.join(projectRoot, ".ai", "skills", "ours.md");
    fileSystem.mkdirSync(path.dirname(notePath), { recursive: true });
    fileSystem.writeFileSync(notePath, "# Mine\n");

    const expected = [0, 0, "# Mine\n"];
    const actual = [
      callCli([]).status,
      callCli(["update", "--yes"]).status,
      fileSystem.readFileSync(notePath, "utf8"),
    ];

    assert.deepEqual(actual, expected);
  });

  it("writes nothing on restore --dry-run", () => {
    callCli([]);
    const skillPath = path.join(projectRoot, ".ai/kit/skills/testing.md");
    fileSystem.appendFileSync(skillPath, "my edit\n");

    const expected = { status: 0, isEditKept: true, isPreview: true };
    const { status, stdout } = callCli(["restore", "--dry-run"]);
    const actual = {
      status,
      isEditKept: fileSystem
        .readFileSync(skillPath, "utf8")
        .endsWith("my edit\n"),
      isPreview: stdout.includes("DRY RUN: nothing was written."),
    };

    assert.deepEqual(actual, expected);
  });

  it("leaves an .ai/kit/ beside an install from before v10 to its owner", () => {
    const notePath = path.join(projectRoot, ".ai", "kit", "notes.md");
    const oldManifest = { sdgAgentVersion: "9.4.0", selections: {} };
    fileSystem.mkdirSync(path.dirname(notePath), { recursive: true });
    fileSystem.writeFileSync(notePath, "# Mine\n");
    fileSystem.writeFileSync(
      path.join(projectRoot, MANIFEST_PATH),
      JSON.stringify(oldManifest),
    );

    const expected = [1, 1, "# Mine\n"];
    const actual = [
      callCli(["init", "--quick"]).status,
      callCli(["update", "--yes"]).status,
      fileSystem.readFileSync(notePath, "utf8"),
    ];

    assert.deepEqual(actual, expected);
  });

  it("rebuilds its own kit when the manifest was lost", () => {
    callCli([]);
    fileSystem.rmSync(path.join(projectRoot, MANIFEST_PATH));

    const expected = 0;
    const actual = callCli([]).status;

    assert.equal(actual, expected);
  });

  it("stays in a folder whose own manifest does not parse, inside a repository", () => {
    initRepository(projectRoot);
    const application = path.join(projectRoot, "app");
    fileSystem.mkdirSync(path.join(application, ".ai"), { recursive: true });
    fileSystem.writeFileSync(path.join(application, MANIFEST_PATH), "{broken");
    const { status } = callCli([], { cwd: application });

    const expected = { status: 1, entries: [".git", "app"] };
    const actual = { status, entries: listProject() };

    assert.deepEqual(actual, expected);
  });

  it("installs with --new-only in an empty folder and an empty repository", () => {
    const plainFolder = path.join(projectRoot, "plain");
    const repository = path.join(projectRoot, "repository");
    fileSystem.mkdirSync(path.join(plainFolder, ".claude"), {
      recursive: true,
    });

    fileSystem.mkdirSync(repository);
    initRepository(repository);

    const expected = [0, 0];
    const actual = [plainFolder, repository].map(
      (cwd) => callCli(["--new-only"], { cwd }).status,
    );

    assert.deepEqual(actual, expected);
  });

  it("writes nothing with --new-only where there are files, or commits on another branch", () => {
    const filledFolder = path.join(projectRoot, "filled");
    const innerFolder = path.join(filledFolder, "new-tool");
    const orphanRepository = path.join(projectRoot, "orphan");
    fileSystem.mkdirSync(innerFolder, { recursive: true });
    fileSystem.mkdirSync(orphanRepository);
    fileSystem.writeFileSync(path.join(filledFolder, "app.js"), "start();\n");
    initRepository(filledFolder);
    initRepository(orphanRepository);
    commitNothing(orphanRepository);
    spawnSync("git", ["checkout", "--quiet", "--orphan", "blank"], {
      cwd: orphanRepository,
    });

    const folders = [filledFolder, innerFolder, orphanRepository];

    const expected = folders.map(() => ({ status: 1, isExplained: true }));
    const actual = folders.map((cwd) => {
      const { status, stderr } = callCli(["--new-only"], { cwd });
      const isExplained = stderr.includes("already has files or commits");

      const refusal = { status, isExplained };
      return refusal;
    });

    const expectedEntries = [".git", "app.js", "new-tool"];
    const actualEntries = fileSystem.readdirSync(filledFolder).sort();

    assert.deepEqual(actual, expected);
    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("never replaces an AGENTS.sdg.md it did not write, on init too", () => {
    const sidecarPath = path.join(projectRoot, "AGENTS.sdg.md");
    fileSystem.writeFileSync(path.join(projectRoot, "AGENTS.md"), "# Mine\n");
    fileSystem.writeFileSync(sidecarPath, "# Notes\n");
    const commands = [[], ["init"], ["init", "--dry-run"]];

    const expected = commands.map(() => ({
      status: 1,
      isNamed: true,
      entries: ["AGENTS.md", "AGENTS.sdg.md"],
      sidecar: "# Notes\n",
    }));

    const actual = commands.map((command) => {
      const { status, stderr } = callCli(command);
      const refusal = {
        status,
        isNamed: stderr.includes("its own AGENTS.sdg.md"),
        entries: listProject(),
        sidecar: fileSystem.readFileSync(sidecarPath, "utf8"),
      };

      return refusal;
    });

    assert.deepEqual(actual, expected);
  });

  it("writes its own AGENTS.sdg.md again, with the manifest or without it", () => {
    fileSystem.writeFileSync(path.join(projectRoot, "AGENTS.md"), "# Mine\n");
    callCli(["init"]);
    const withManifest = callCli(["init"]).status;
    fileSystem.rmSync(path.join(projectRoot, MANIFEST_PATH));
    const withoutManifest = callCli(["init"]).status;

    const expected = [0, 0];
    const actual = [withManifest, withoutManifest];

    assert.deepEqual(actual, expected);
  });

  it("refuses a flavor that does not exist, writes nothing and exits 1", () => {
    const attempts = [
      ["init", "--quick", "--flavor", "bogus"],
      ["init", "--flavor", "bogus"],
      ["init", "--flavor"],
    ];

    const expected = attempts.map(() => ({ status: 1, entries: [] }));
    const actual = attempts.map((attempt) => {
      const outcome = callCli(attempt);
      const refusal = { status: outcome.status, entries: listProject() };
      return refusal;
    });

    assert.deepEqual(actual, expected);
  });

  it("prints the permissions, and writes nothing even with --yes", () => {
    fileSystem.mkdirSync(path.join(projectRoot, ".ai", "backlog"), {
      recursive: true,
    });

    fileSystem.writeFileSync(
      path.join(projectRoot, ".ai", "backlog", "context.md"),
      "test: `npm test`\n",
    );

    const { status, stdout } = callCli(["permissions", "--yes"], {
      env: { ...process.env, CLAUDE_CONFIG_DIR: projectRoot },
    });

    const expected = { status: 0, isSuggested: true, entries: [".ai"] };
    const actual = {
      status,
      isSuggested: stdout.includes('"Bash(npm test)"'),
      entries: listProject(),
    };

    assert.deepEqual(actual, expected);
  });

  it("exits 1 when restore, update or review has no install to read", () => {
    const commands = ["restore", "update", "review"];

    const expected = commands.map(() => 1);
    const actual = commands.map((command) => callCli([command]).status);

    assert.deepEqual(actual, expected);
  });

  it("leaves a manifest that does not parse alone, and says how to bring it back", () => {
    callCli(["init", "--flavor", "mvc"]);
    const manifestPath = path.join(projectRoot, MANIFEST_PATH);
    fileSystem.writeFileSync(manifestPath, "{broken");
    const commands = [[], ["init"], ["update"], ["restore"]];

    const expected = commands.map(() => ({ status: 1, isGuided: true }));
    const actual = commands.map((command) => {
      const { status, stdout, stderr } = callCli(command);
      const refusal = {
        status,
        isGuided: `${stdout}${stderr}`.includes("git checkout --"),
      };

      return refusal;
    });

    const expectedManifest = "{broken";
    const actualManifest = fileSystem.readFileSync(manifestPath, "utf8");

    assert.deepEqual(actual, expected);
    assert.equal(actualManifest, expectedManifest);
  });

  it("installs in no folder that is not there, and points at the commands", () => {
    const { status, stderr } = callCli(["--yes", "updat"]);

    const expected = { status: 1, namesFolder: true, project: [] };
    const actual = {
      status,
      namesFolder: stderr.includes("There is no folder"),
      project: listProject(),
    };

    assert.deepEqual(actual, expected);
  });

  it("names the file the system would not write, with no stack", () => {
    fileSystem.mkdirSync(path.join(projectRoot, ".ai"));
    fileSystem.writeFileSync(path.join(projectRoot, ".ai", "backlog"), "");
    const { status, stderr } = callCli([]);

    const expected = { status: 1, isNamed: true, hasStack: false };
    const actual = {
      status,
      isNamed: stderr.includes(".ai"),
      hasStack: stderr.includes("at writeInstall"),
    };

    assert.deepEqual(actual, expected);
  });

  it("says which option it ignored", () => {
    const { status, stderr } = callCli(["init", "--flaver", "--new-only"]);

    const expected = { status: 0, isNamed: true };
    const actual = { status, isNamed: stderr.includes("--flaver, --new-only") };

    assert.deepEqual(actual, expected);
  });

  it("exits 1 when restore runs from another release", () => {
    callCli(["init"]);
    pinManifest("0.0.1");

    const expected = 1;
    const actual = callCli(["restore"]).status;

    assert.equal(actual, expected);
  });

  it("shows the update plan on review, across a major too, and writes nothing", () => {
    callCli(["init"]);
    pinManifest("13.0.0");
    const manifestPath = path.join(projectRoot, MANIFEST_PATH);
    const manifestBefore = fileSystem.readFileSync(manifestPath, "utf8");
    const outcome = callCli(["review"], { input: "\n" });

    const expected = { status: 0, isMajorNamed: true, manifestBefore };
    const actual = {
      status: outcome.status,
      isMajorNamed: outcome.stdout.includes("Major version v14"),
      manifestBefore: fileSystem.readFileSync(manifestPath, "utf8"),
    };

    assert.deepEqual(actual, expected);
  });

  it("runs a file that exists in each npm script, and sends review and clear through the CLI", () => {
    const { scripts } = JSON.parse(
      fileSystem.readFileSync(PACKAGE_PATH, "utf8"),
    );

    const packageRoot = path.dirname(PACKAGE_PATH);
    const missingFiles = Object.values(scripts)
      .flatMap((script) =>
        script.match(/\b(?:src|scripts|tests)\/[\w./-]+\.mjs/g),
      )
      .filter((filePath) => filePath !== null)
      .filter(
        (filePath) => !fileSystem.existsSync(path.join(packageRoot, filePath)),
      );

    const expected = {
      missingFiles: [],
      review: "node src/engine/bin/index.mjs review",
      clear: "node src/engine/bin/index.mjs clear",
    };

    const actual = {
      missingFiles,
      review: scripts.review,
      clear: scripts.clear,
    };

    assert.deepEqual(actual, expected);
  });

  it("needs no package to run", () => {
    const manifest = JSON.parse(fileSystem.readFileSync(PACKAGE_PATH, "utf8"));

    const expected = undefined;
    const actual = manifest.dependencies;

    assert.equal(actual, expected);
  });
});
