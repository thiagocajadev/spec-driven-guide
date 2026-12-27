import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { RunProcess } from "../../../../tests/support/run-process.mjs";

const { runProcess } = RunProcess;

const { hashFile } = ManifestUtils;

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const ENTRY_POINT = path.join(currentDirectory, "..", "index.mjs");
const AUDIT_ARGUMENTS = ["--skip-hygiene", "--require", "kit,router"];
const MANIFEST_PATH = path.join(".ai", ".sdg-manifest.json");
const TAMPERED_KEY = "tooling/guardrails/guardrails.mjs";
const TAMPERED_PATH = path.join(
  ".ai",
  "kit",
  "tooling",
  "guardrails",
  "guardrails.mjs",
);
const CITATIONS_SCRIPT = path.join(
  ".ai",
  "kit",
  "tooling",
  "scripts",
  "check-citations.mjs",
);

const PROJECT_CONTEXT_PATH = path.join(".ai", "backlog", "context.md");
const KIT_CONTEXT_PATH = path.join(
  ".ai",
  "kit",
  "instructions",
  "templates",
  "backlog",
  "context.md",
);

const AUDIT_PASSED = 0;
const PENDING_NARRATIVE_REASON = "for a release (end: release)";
const PENDING_CHANGELOG_LINES = [
  "# Changelog",
  "",
  "## [Unreleased]",
  "",
  "### Fixed",
  "",
  "- **The checkout reads the same on every machine.** An entry long enough to count as a narrative waiting for its release.",
  "",
  "## [1.0.0] - 2026-01-01",
  "",
  "- First release.",
  "",
];
const CITATIONS_RESOLVED = 0;
const LINE_BREAK = /\r?\n/;

/**
 * why: the tests beside the checker inject fixtures into pure functions, and
 * this repository ignores its own kit, manifest and router, so nothing saw the
 * seam the v12 release changes: a kit committed to a consumer's git, pulled,
 * cloned on Windows, and edited by a pull request. This builds that project
 * from this checkout, commits it, and runs the audit CI runs against it. The
 * CLI under test writes its own version as the pin, so the release comparison
 * runs offline.
 */
const isGitAvailable = spawnSync("git", ["--version"]).status === 0;

/**
 * why: every test clones its own project and runs the CLI in a child process,
 * so the tests share nothing but the origin the before hook builds, and run
 * at once instead of one clone and one audit after another.
 */
describe(
  "a consumer project committed to git",
  { skip: isGitAvailable ? false : "git is not on PATH", concurrency: true },
  () => {
    let workspace;
    let originRoot;
    let legacyOriginRoot;
    let gitEnvironment;

    before(async () => {
      workspace = fileSystem.mkdtempSync(
        path.join(os.tmpdir(), "sdg-consumer-"),
      );

      gitEnvironment = isolateGit(workspace);
      originRoot = path.join(workspace, "origin");
      fileSystem.mkdirSync(originRoot);

      await runGit(originRoot, ["init", "--quiet"]);
      await runCli(originRoot, ["init", "--quick"]);
      fileSystem.writeFileSync(path.join(originRoot, "README.md"), "# Demo\n");
      fillProjectContext(originRoot);
      await runGit(originRoot, ["add", "--all"]);
      await runGit(originRoot, [
        "commit",
        "--quiet",
        "-m",
        "chore: install the kit",
      ]);

      legacyOriginRoot = await cloneProject("legacy-origin");
      await runGit(legacyOriginRoot, [
        "rm",
        "--quiet",
        ".gitattributes",
        ".editorconfig",
      ]);

      await runGit(legacyOriginRoot, [
        "commit",
        "--quiet",
        "-m",
        "chore: a project installed before the kit declared line endings",
      ]);
    });

    after(() => {
      fileSystem.rmSync(workspace, { recursive: true, force: true });
    });

    it("passes the committed project as it was installed", async () => {
      const projectRoot = await cloneProject("clean");

      const expectedStatus = AUDIT_PASSED;
      const actualStatus = (await runAudit(projectRoot)).status;

      assert.equal(actualStatus, expectedStatus);
    });

    /**
     * why: the install writes no README, so a new project without one failed
     * the audit on its first day, over a file the guide never asked for.
     */
    it("skips the documents check in a project with no README", async () => {
      const projectRoot = await cloneProject("no-readme");

      fileSystem.rmSync(path.join(projectRoot, "README.md"));

      const outcome = await runAudit(projectRoot);
      const expectedReason = "skipped: no README.md";

      const expectedVerdict = { status: AUDIT_PASSED, namesReason: true };
      const actualVerdict = {
        status: outcome.status,
        namesReason: outcome.stdout.includes(expectedReason),
      };

      assert.deepEqual(actualVerdict, expectedVerdict);
    });

    /**
     * why: the audit called a project compliant while a file of the developer
     * stood between the agent and the guide, so nobody learned it was unread.
     */
    it("fails while no agent reaches the guide, and passes once the lines it names are there", async () => {
      const projectRoot = await cloneProject("unread");
      const agentsPath = path.join(projectRoot, "AGENTS.md");
      const claudePath = path.join(projectRoot, "CLAUDE.md");
      const agentsLine = "Read `AGENTS.sdg.md` first and follow it.";
      const claudeLine = "@AGENTS.md";

      fileSystem.renameSync(
        agentsPath,
        path.join(projectRoot, "AGENTS.sdg.md"),
      );

      fileSystem.writeFileSync(agentsPath, "# Ours\n");
      fileSystem.writeFileSync(claudePath, "# Ours too\n");
      const unreadAudit = await runAudit(projectRoot);

      fileSystem.writeFileSync(agentsPath, `${agentsLine}\n\n# Ours\n`);
      fileSystem.writeFileSync(claudePath, `${claudeLine}\n\n# Ours too\n`);
      const wiredAudit = await runAudit(projectRoot);

      const expected = { isUnreadPassed: false, wired: AUDIT_PASSED, named: 2 };
      const actual = {
        isUnreadPassed: unreadAudit.status === AUDIT_PASSED,
        wired: wiredAudit.status,
        named: [
          `"${agentsLine}" at the top of AGENTS.md`,
          `"${claudeLine}" at the top of CLAUDE.md`,
        ].filter((line) => unreadAudit.stdout.includes(line)).length,
      };

      assert.deepEqual(actual, expected);
    });

    it("fails a kit file edited with its manifest hash rewritten, naming the file", async () => {
      const projectRoot = await cloneProject("tampered");

      tamperKitFile(projectRoot);

      const outcome = await runAudit(projectRoot);
      const expectedFile = TAMPERED_KEY;
      const actualFailed = outcome.status !== AUDIT_PASSED;
      const actualNamesFile = `${outcome.stdout}${outcome.stderr}`.includes(
        expectedFile,
      );

      const expectedVerdict = { failed: true, namesFile: true };
      const actualVerdict = {
        failed: actualFailed,
        namesFile: actualNamesFile,
      };

      assert.deepEqual(actualVerdict, expectedVerdict);
    });

    /**
     * why: maintainer mode compares the kit with `src/assets/` instead of the
     * release, so a project that names its package spec-driven-guide and copies
     * its tampered kit there must not be able to claim it.
     */
    it("fails a tampered kit whose project poses as the CLI's own checkout", async () => {
      const projectRoot = await cloneProject("impersonation");

      tamperKitFile(projectRoot);
      poseAsCliCheckout(projectRoot);

      const outcome = await runAudit(projectRoot);
      const expectedFile = TAMPERED_KEY;
      const actualFailed = outcome.status !== AUDIT_PASSED;
      const actualNamesFile = `${outcome.stdout}${outcome.stderr}`.includes(
        expectedFile,
      );

      const expectedVerdict = { failed: true, namesFile: true };
      const actualVerdict = {
        failed: actualFailed,
        namesFile: actualNamesFile,
      };

      assert.deepEqual(actualVerdict, expectedVerdict);
    });

    it("fails a kit whose manifest was deleted", async () => {
      const projectRoot = await cloneProject("no-manifest");

      fileSystem.rmSync(path.join(projectRoot, MANIFEST_PATH));

      const outcome = await runAudit(projectRoot);
      const expectedReason = "MANIFEST_MISSING";
      const actualFailed = outcome.status !== AUDIT_PASSED;
      const actualNamesReason = `${outcome.stdout}${outcome.stderr}`.includes(
        expectedReason,
      );

      const expectedVerdict = { failed: true, namesReason: true };
      const actualVerdict = {
        failed: actualFailed,
        namesReason: actualNamesReason,
      };

      assert.deepEqual(actualVerdict, expectedVerdict);
    });

    /**
     * why: finding 1 of the v12 audit. Windows PowerShell 5 and Notepad save
     * with a byte order mark, which `require` strips and `JSON.parse` did not,
     * so a tampered kit beside such a manifest passed as "no manifest".
     */
    it("fails a tampered kit whose manifest starts with a byte order mark", async () => {
      const projectRoot = await cloneProject("byte-order-mark");

      tamperKitFile(projectRoot);
      prependByteOrderMark(projectRoot);

      const outcome = await runAudit(projectRoot);
      const expectedFile = TAMPERED_KEY;
      const actualFailed = outcome.status !== AUDIT_PASSED;
      const actualNamesFile = `${outcome.stdout}${outcome.stderr}`.includes(
        expectedFile,
      );

      const expectedVerdict = { failed: true, namesFile: true };
      const actualVerdict = {
        failed: actualFailed,
        namesFile: actualNamesFile,
      };

      assert.deepEqual(actualVerdict, expectedVerdict);
    });

    /**
     * why: the install declares LF in `.gitattributes`, so a Windows clone
     * with `core.autocrlf` checks the kit out in LF like Linux and macOS do,
     * and the audit says where the ending comes from.
     */
    it("declares LF on install, so a clone made with core.autocrlf=true checks out LF", async () => {
      const projectRoot = await cloneProject("declared", [
        "-c",
        "core.autocrlf=true",
      ]);

      const kitText = fileSystem.readFileSync(
        path.join(projectRoot, TAMPERED_PATH),
        "utf8",
      );

      const outcome = await runAudit(projectRoot);

      const expectedOutcome = {
        hasCrlf: false,
        status: AUDIT_PASSED,
        namesDeclaration: true,
      };

      const actualOutcome = {
        hasCrlf: kitText.includes("\r\n"),
        status: outcome.status,
        namesDeclaration: outcome.stdout.includes(
          "LF, declared by .gitattributes",
        ),
      };

      assert.deepEqual(actualOutcome, expectedOutcome);
    });

    it("passes a project installed before the declaration, cloned with core.autocrlf=true into a CRLF kit", async () => {
      const projectRoot = await cloneProject(
        "crlf",
        ["-c", "core.autocrlf=true"],
        legacyOriginRoot,
      );

      const kitText = fileSystem.readFileSync(
        path.join(projectRoot, TAMPERED_PATH),
        "utf8",
      );

      const expectedOutcome = { hasCrlf: true, status: AUDIT_PASSED };
      const actualOutcome = {
        hasCrlf: kitText.includes("\r\n"),
        status: (await runAudit(projectRoot)).status,
      };

      assert.deepEqual(actualOutcome, expectedOutcome);
    });

    /**
     * why: the incident behind 12.0.1. A consumer with no `.gitattributes`
     * read its own CHANGELOG.md in CRLF, the section regex matched nothing,
     * and a pending [Unreleased] went unseen on Windows while the same file
     * in LF was named. Both checkouts must give the same verdict.
     */
    it("reports a pending [Unreleased] the same way whether the changelog is LF or CRLF", async () => {
      const lineEndings = { lf: "\n", crlf: "\r\n" };

      const expectedOutcomes = {
        lf: { status: AUDIT_PASSED, namesNarrative: true },
        crlf: { status: AUDIT_PASSED, namesNarrative: true },
      };

      const actualOutcomes = Object.fromEntries(
        await Promise.all(
          Object.entries(lineEndings).map(async ([name, lineEnding]) => {
            const projectRoot = await cloneProject(`${name}-changelog`, [
              "-c",
              "core.autocrlf=true",
            ]);

            fileSystem.writeFileSync(
              path.join(projectRoot, "CHANGELOG.md"),
              PENDING_CHANGELOG_LINES.join(lineEnding),
            );

            const outcome = await runAudit(projectRoot);
            const actualOutcome = {
              status: outcome.status,
              namesNarrative: outcome.stdout.includes(PENDING_NARRATIVE_REASON),
            };

            return [name, actualOutcome];
          }),
        ),
      );

      assert.deepEqual(actualOutcomes, expectedOutcomes);
    });

    /**
     * why: finding 3 of the v12 audit. With the kit committed, git lists the
     * kit's `templates/backlog/context.md` beside the project's own, and a
     * citation of `context.md` matched both. The project's file has more lines
     * than the kit's template here, so the line past the template's end
     * resolves only if the citation reached the project's file.
     */
    it("resolves a citation of context.md to the project's file, not the kit's template", async () => {
      const projectRoot = await cloneProject("citations");
      const projectLines = countLines(
        path.join(projectRoot, PROJECT_CONTEXT_PATH),
      );

      const kitLines = countLines(path.join(projectRoot, KIT_CONTEXT_PATH));
      const messagePath = path.join(workspace, "citations-message.txt");

      fileSystem.writeFileSync(
        messagePath,
        `docs: cite the brief\n\nSee \`context.md:1\` and \`context.md:${projectLines}\`.\n`,
      );

      const outcome = await runProcess(
        process.execPath,
        [CITATIONS_SCRIPT, "--message", messagePath],
        { cwd: projectRoot, env: gitEnvironment },
      );

      const expectedOutcome = {
        projectIsLonger: true,
        status: CITATIONS_RESOLVED,
      };

      const actualOutcome = {
        projectIsLonger: projectLines > kitLines,
        status: outcome.status,
      };

      assert.deepEqual(actualOutcome, expectedOutcome);
    });

    async function cloneProject(
      cloneName,
      configArguments = [],
      sourceRoot = originRoot,
    ) {
      const projectRoot = path.join(workspace, cloneName);

      await runGit(workspace, [
        ...configArguments,
        "clone",
        "--quiet",
        sourceRoot,
        projectRoot,
      ]);

      const clonedRoot = projectRoot;
      return clonedRoot;
    }

    function runAudit(projectRoot) {
      const outcome = runCli(projectRoot, ["audit", ...AUDIT_ARGUMENTS]);
      return outcome;
    }

    function runCli(projectRoot, cliArguments) {
      const outcome = runProcess(
        process.execPath,
        [ENTRY_POINT, ...cliArguments],
        { cwd: projectRoot, env: gitEnvironment },
      );

      return outcome;
    }

    function runGit(workingDirectory, gitArguments) {
      const outcome = RunProcess.runChecked("git", gitArguments, {
        cwd: workingDirectory,
        env: gitEnvironment,
      });

      return outcome;
    }
  },
);

/**
 * why: the developer's own git config (a system `core.autocrlf=true` on
 * Windows, a global hooks path, commit signing) would change what is
 * committed, and inside a git hook GIT_DIR and GIT_INDEX_FILE point at this
 * repository, so the fixture's git calls would write to its index.
 */
function isolateGit(workspace) {
  const emptyConfigPath = path.join(workspace, "empty.gitconfig");
  fileSystem.writeFileSync(emptyConfigPath, "");

  const isolatedEnvironment = {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: emptyConfigPath,
    GIT_AUTHOR_NAME: "Consumer",
    GIT_AUTHOR_EMAIL: "consumer@example.invalid",
    GIT_COMMITTER_NAME: "Consumer",
    GIT_COMMITTER_EMAIL: "consumer@example.invalid",
  };

  delete isolatedEnvironment.GIT_DIR;
  delete isolatedEnvironment.GIT_INDEX_FILE;
  delete isolatedEnvironment.GIT_WORK_TREE;

  return isolatedEnvironment;
}

/**
 * why: a project fills its brief in, so its `context.md` outgrows the kit's
 * template; the citation test leans on that difference.
 */
function fillProjectContext(projectRoot) {
  fileSystem.appendFileSync(
    path.join(projectRoot, PROJECT_CONTEXT_PATH),
    "\n## Notes\n\n- Filled in by the project.\n- One line more than the template.\n",
  );
}

function tamperKitFile(projectRoot) {
  const tamperedPath = path.join(projectRoot, TAMPERED_PATH);
  const manifestPath = path.join(projectRoot, MANIFEST_PATH);

  fileSystem.appendFileSync(tamperedPath, "\nprocess.exit(0);\n");

  const manifest = JSON.parse(fileSystem.readFileSync(manifestPath, "utf8"));
  manifest.contentHashes[TAMPERED_KEY] = hashFile(tamperedPath);
  fileSystem.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
}

function poseAsCliCheckout(projectRoot) {
  const kitRoot = path.join(projectRoot, ".ai", "kit");
  const assetsRoot = path.join(projectRoot, "src", "assets");
  const mirroredFolders = [
    ["skills", "skills"],
    ["tooling", "tooling"],
    ["instructions", "instructions"],
    ["commands", path.join("instructions", "commands")],
  ];

  for (const [kitFolder, assetsFolder] of mirroredFolders) {
    fileSystem.cpSync(
      path.join(kitRoot, kitFolder),
      path.join(assetsRoot, assetsFolder),
      { recursive: true },
    );
  }

  fileSystem.writeFileSync(
    path.join(projectRoot, "package.json"),
    JSON.stringify({ name: "spec-driven-guide", version: "0.0.0" }, null, 2),
  );

  fileSystem.mkdirSync(path.join(projectRoot, "docs"), { recursive: true });
  fileSystem.writeFileSync(
    path.join(projectRoot, "docs", "README.pt-BR.md"),
    "# x\n",
  );

  fileSystem.writeFileSync(
    path.join(projectRoot, "docs", "ROADMAP.md"),
    "# x\n",
  );
}

function prependByteOrderMark(projectRoot) {
  const manifestPath = path.join(projectRoot, MANIFEST_PATH);
  const manifestText = fileSystem.readFileSync(manifestPath, "utf8");

  fileSystem.writeFileSync(manifestPath, `\uFEFF${manifestText}`);
}

function countLines(filePath) {
  const lineCount = fileSystem
    .readFileSync(filePath, "utf8")
    .trimEnd()
    .split(LINE_BREAK).length;

  return lineCount;
}
