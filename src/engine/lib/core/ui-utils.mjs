/**
 * Bundle UI: all console output of the install. Presentation only, no file I/O.
 */

import fileSystem from "node:fs";
import { CommandText } from "./command-text.mjs";
import { DisplayUtils } from "./display-utils.mjs";
import { InstallPreview } from "../domain/install-preview.mjs";

const { spellCommand, spellAudit } = CommandText;
const { displayName } = DisplayUtils;
const { groupKitFiles } = InstallPreview;

function printWelcome() {
  console.log("\n  Installing instruction set...");
  console.log(`  ${"─".repeat(55)}`);
}

function printInstallSuccess(targetDir, { agents, missingLines }) {
  const routerName = agents === "foreign" ? "AGENTS.sdg.md" : "AGENTS.md";

  console.log("\n  ✅ Done.");
  console.log(`  ${"─".repeat(55)}`);
  console.log(`  Project: ${targetDir}\n`);
  console.log(
    `  ${routerName.padEnd(24)} (canonical governance at the repo root)`,
  );

  console.log(
    "  .ai/kit/                 (skills, commands and templates, committed)",
  );

  console.log(
    "  .ai/backlog/             (team knowledge, versioned; session state gitignored)",
  );

  // why: a project whose agent does not reach the router is told the line it
  // needs, by printAgentConfigWarnings, and never that it is ready.
  if (missingLines.length === 0) {
    printActivationGuide();
  }
}

function printActivationGuide() {
  console.log(
    "\n  Your agent is ready. Tell it what you want, in your own words.",
  );

  console.log("  If it does not auto-load the rules, paste this once:");
  console.log("\n    Read AGENTS.md\n");
  console.log(
    "  New here? Say what you want to build, and it starts by getting to know the project.\n",
  );
}

/**
 * Warns when a pre-existing file blocked a write or hides the governance, and
 * names the retired `CLAUDE.md` pointer when it is removed. Silence means
 * an agent that opens the project reaches the governance.
 */
function printAgentConfigWarnings(configOutcome, targetDirectory) {
  if (configOutcome?.agents === "foreign") {
    printForeignAgentsWarning();
  }

  if (configOutcome?.claude === "removed") {
    printRemovedClaudePointer();
  }

  if (configOutcome?.missingLines.length > 0) {
    printMissingLines(configOutcome.missingLines, targetDirectory);
  }
}

function printForeignAgentsWarning() {
  console.log("\n  Your own AGENTS.md stays as you wrote it.");
  console.log("  The guide was written to AGENTS.sdg.md instead.\n");
}

function printMissingLines(missingLines, targetDirectory) {
  console.log("  ⚠️  One step left: your agent does not read the guide yet.\n");

  for (const { file, line } of missingLines) {
    console.log(`      Add this line at the top of ${file}:\n`);
    console.log(`        ${line}\n`);
  }

  console.log(`      Then check it with: ${spellAudit(targetDirectory)}\n`);
}

function printRemovedClaudePointer() {
  console.log("  🧹 Removed the CLAUDE.md pointer an earlier release wrote.");
  console.log("      Claude Code reads AGENTS.md natively.\n");
}

/**
 * Names what the cleared kit held and the incoming canon does not carry. The
 * clearing is by design, so the developer is told what left rather than finding
 * out later that an edit inside `.ai/kit/` was never going to survive.
 */
function printOffCanonRemovals(removedFiles) {
  if (removedFiles.length === 0) {
    return;
  }

  console.log(
    `  🧹 ${removedFiles.length} file(s) outside the canon removed from .ai/kit/:`,
  );

  for (const relativePath of removedFiles) {
    console.log(`      .ai/kit/${relativePath}`);
  }
}

/**
 * Names the package.json scripts that called the retired `prune-backlog.mjs`:
 * the ones removed, and the ones left because they also do something else.
 */
function printDeadKitScripts({ removedNames, keptNames }) {
  for (const scriptName of removedNames) {
    console.log(
      `  🧹 Removed the "${scriptName}" script from package.json: it ran prune-backlog.mjs, which left the kit.`,
    );
  }

  for (const scriptName of keptNames) {
    console.log(
      `  ⚠️  The "${scriptName}" script in package.json still calls prune-backlog.mjs, which left the kit. Take that call out.`,
    );
  }
}

/**
 * Says that the agent now stops for the developer's approval, or why the hooks
 * that hold it could not be turned on. Silence means they were on already.
 */
function printGuardrails({ isTurnedOn, problem }, targetDirectory) {
  if (isTurnedOn) {
    console.log(
      "  🛡️  Guardrails on in Claude Code, in .claude/settings.json: the agent waits for your ok before it edits a file, and is warned when a command writes a file or a browser acts before it.",
    );

    console.log(
      "      What the app remembers of the project moves into .ai/backlog/. To keep it where it is: memory-cleanup: off, under ## Developer in session.md.",
    );
  }

  if (problem) {
    console.log(`  ⚠️  Guardrails not all on in Claude Code: ${problem}.`);
    console.log(
      `      See the entries to add with: ${spellCommand({ command: "hooks", targetDirectory })}`,
    );
  }
}

/**
 * Names the release that produced the installed tree when this CLI is a
 * different one, with the command that reproduces it exactly.
 */
function printVersionNotice({
  pinnedVersion,
  currentVersion,
  targetDirectory,
}) {
  console.log(
    `  ⚠️  This CLI is v${currentVersion}, the manifest pins v${pinnedVersion}.`,
  );

  console.log(
    `      Reproduce that tree with: ${spellCommand({ command: "init", targetDirectory, version: pinnedVersion })}`,
  );
}

/**
 * Reports the one-time move of a pre-split install, and names the files the
 * guide did not write, which stay where they are.
 */
function printLegacyMigration(migrationReport) {
  console.log(
    `  📦 Moved a pre-v10 install: ${migrationReport.removedFiles.length} file(s) removed from .ai/, rebuilt under .ai/kit/.`,
  );

  console.log("      Commit the removal with the rest of the install.");
  printLegacyKeptFiles(migrationReport.keptFiles);
}

function printLegacyKeptFiles(keptFiles) {
  if (keptFiles.length === 0) {
    return;
  }

  console.log(
    `      ${keptFiles.length} file(s) beside them are not the guide's, and stay:`,
  );

  for (const relativePath of keptFiles) {
    console.log(`        .ai/${relativePath.replaceAll("\\", "/")}`);
  }
}

function printInstallPreview(targetDirectory, { created, changed, removed }) {
  console.log("\n  📋 DRY RUN: nothing was written.");
  console.log(`  ${"─".repeat(55)}`);
  console.log(`  Project: ${targetDirectory}`);

  printPreviewGroup("Would create", groupKitFiles(created));
  // why: an edit or a file of the developer inside the kit is lost here, so
  // these are named one by one instead of counted.
  printPreviewGroup("Would change", changed);
  printPreviewGroup("Would remove", removed);

  console.log("\n  Run without --dry-run to apply.\n");
}

function printPreviewGroup(title, filePaths) {
  if (filePaths.length === 0) {
    return;
  }

  console.log(`\n  ${title}:`);

  for (const filePath of filePaths) {
    console.log(`    ${filePath}`);
  }
}

/**
 * why: the command with no argument installs once. In a project that has the
 * guide it writes nothing, since moving to a release is a plan to approve.
 */
function printInstalledStatus({
  installedVersion,
  currentVersion,
  flavor,
  routerPath,
  projectRoot,
}) {
  const updateCommand = spellCommand({
    command: "update",
    targetDirectory: projectRoot,
    version: "latest",
  });

  console.log(
    `\n  This project already has the guide: v${installedVersion}, ${displayName(flavor)} flavor. Nothing was written.`,
  );

  console.log(`  Your agent reads ${routerPath}`);
  console.log("  Tell your agent what you want, in your own words.\n");
  console.log(`  ${updateCommand}   See the plan to move to a new release`);

  console.log(
    `  ${spellAudit(projectRoot).padEnd(updateCommand.length)}   Check the installed files`,
  );

  console.log(
    `  ${"npx spec-driven-guide --help".padEnd(updateCommand.length)}   Every command of v${currentVersion}\n`,
  );
}

function printMissingFolderRefusal(targetDirectory) {
  console.error(
    `\n  ❌ There is no folder ${targetDirectory}, so nothing was written.`,
  );

  console.error(
    "      A command comes first, as in `npx spec-driven-guide update --yes`. See --help.\n",
  );
}

function printSharedFolderRefusal(targetDirectory) {
  console.error(
    `\n  ❌ ${targetDirectory} is not a project folder, so nothing was written.`,
  );

  console.error("      Run this inside your project.\n");
}

function printForeignKitRefusal() {
  console.error(
    "\n  ❌ This project has its own .ai/kit/, which installing would delete. No file was written.",
  );

  console.error("      Rename it and run this again.\n");
}

function printExistingProjectRefusal(projectRoot) {
  console.error(
    `\n  ❌ ${projectRoot} already has files or commits, so nothing was written.`,
  );

  console.error(
    "      To install the guide in it, run this without --new-only.\n",
  );
}

function printRootNotice(projectRoot) {
  console.log(
    `\n  This folder is inside a repository, so the guide goes to its root: ${projectRoot}`,
  );

  console.log(
    "  To install in this folder instead, run `npx spec-driven-guide init` here.",
  );
}

/**
 * why: the checks read the current folder, so `audit <folder>` used to report on
 * the wrong project and say nothing.
 */
function printAuditFolderRefusal(targetDirectory) {
  const reason = isFolder(targetDirectory)
    ? `The audit reads the folder it runs in. Go to ${targetDirectory} and run it there`
    : `${targetDirectory} is not a folder`;

  console.error(`\n  ❌ ${reason}. Nothing was checked.\n`);
}

function isFolder(folderPath) {
  const entry = fileSystem.statSync(folderPath, { throwIfNoEntry: false });
  const isDirectory = entry?.isDirectory() ?? false;
  return isDirectory;
}

function printHelp(version) {
  console.log(`
  spec-driven-guide v${version}
  Your spec guide for developers and agents: one cycle for every project.

  Usage:
    npx spec-driven-guide                       Install in a project that has no guide yet
    npx spec-driven-guide [command] [folder] [options]

  With no folder, a command works on the current one. audit and narrative read only the current one.

  Commands:
    init         Install the guide with the defaults, or with the options below; asks nothing
    restore      Put back every file of the guide, at the release the manifest pins
    update       Plan the move to this release; --yes applies it
    hooks        Plan the wiring of the guards, shell-watch, browser-watch, the greeting, guide-first, the plan reminder and the commit hooks not on yet; --yes applies it
    permissions  List the permission rules of Claude Code in force and the ones your commands miss; writes nothing
    clear        List what the guide wrote; --yes removes it and keeps your backlog
    audit        Detect drift and governance gaps
    review       Same as update: print the plan and write nothing
    narrative    Check the code style of this package's own .mjs files

  Global Options:
    -h, --help       Show this help
    -v, --version    Show version

  Options with no command:
    --new-only           Install only where there are no files and no commits yet

  Init Options:
    --quick              The default since the menu left; kept so older scripts still work
    --flavor <name>      Architecture (lite by default, vertical-slice, mvc, hexagonal, legacy)
    --dry-run            Name every file it would create, change or remove, and write nothing
    --no-bump            Skip adding scripts/bump.mjs and the bump script to package.json
    --no-auto-update     Record that the kit only reports new releases, never applies them. In an installed project, it is
                         "autoUpdate": false under "selections" in .ai/.sdg-manifest.json; set it to true to turn it back on
    --mode, --track      No effect since the menu left; kept so older scripts still work

  Update Options:
    --yes                Apply the plan with the saved selections, then audit (without it, nothing is written)
    --each <folder>      One plan for every project right under the folder; with --yes, updates the ones with
                         no uncommitted install file and no task in progress, and commits none
    --auto               Apply a patch or minor release on its own: refuses a major, a release under 7 days old,
                         CI, SDG_AUTO_UPDATE=off, a task in progress or uncommitted install files; audits
                         before and after, and puts the old kit back if a check starts failing

  Hooks Options:
    --yes                Write the plan (without it, nothing is written); what the project already has stays

  Clear Options:
    --yes                Remove the listed files (without it, nothing is removed)
    --with-backlog       With --yes, remove .ai/backlog/ too

  Audit Options:
    --skip-hygiene       Skip lint and tests (when the caller already ran them)
    --strict             Fail every check that skipped (the hygiene --skip-hygiene asked to skip aside)
    --require <names>    Fail when a named check skips; comma-separated: kit (Kit Sync), router (Router Sync)

  Examples:
    npx spec-driven-guide
    npx spec-driven-guide init --dry-run
    npx spec-driven-guide@latest update
    npx spec-driven-guide init --flavor mvc
    npx spec-driven-guide clear

  After install, tell your agent what you want to build, in your own words. \`land:\` is the shortcut to its first step, the project discovery.
`);
}

export const BundleUI = {
  printWelcome,
  printInstallSuccess,
  printAgentConfigWarnings,
  printOffCanonRemovals,
  printDeadKitScripts,
  printGuardrails,
  printVersionNotice,
  printLegacyMigration,
  printInstallPreview,
  printInstalledStatus,
  printMissingFolderRefusal,
  printSharedFolderRefusal,
  printForeignKitRefusal,
  printExistingProjectRefusal,
  printRootNotice,
  printAuditFolderRefusal,
  printHelp,
};
