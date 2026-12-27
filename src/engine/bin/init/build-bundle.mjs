/**
 * Build Bundle: installs the kit in a project, with no question asked.
 */

import { createRequire } from "node:module";
import path from "node:path";

import { InstallSelections } from "../../lib/domain/install-selections.mjs";
import { InstallPreview } from "../../lib/domain/install-preview.mjs";
import { InstallTarget } from "../../lib/domain/install-target.mjs";
import { RulesetInjector } from "../../lib/domain/ruleset-injector.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { InstructionAssembler } from "../../lib/domain/instruction-assembler.mjs";
import { LineEndings } from "../../lib/domain/line-endings.mjs";
import { HookWiring } from "../../lib/domain/hook-wiring.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { BundleUI } from "../../lib/core/ui-utils.mjs";

const { resolveSelections } = InstallSelections;
const { previewInstall } = InstallPreview;
const { hasForeignSidecar, hasForeignKit } = InstallTarget;
const { prepareProjectStructure, injectRulesets } = RulesetInjector;
const { clearKit, migrateLegacyTree } = KitEmission;
const { loadManifest, findManifestProblem } = ManifestUtils;
const { writeLineEndings } = LineEndings;
const { planRetiredRemoval, applyUnwiring, waitForReload } = HookWiring;
const {
  buildMasterInstructions,
  writeAgentConfig,
  writeBacklogFiles,
  writeGitignore,
  writeManifest,
  writeAutomationScripts,
  removeDeadKitScripts,
  writeToolingAssets,
} = InstructionAssembler;
const { bootstrapIfDirect } = FsUtils;
const {
  printWelcome,
  printOffCanonRemovals,
  printLegacyMigration,
  printVersionNotice,
  printInstallSuccess,
  printInstallPreview,
  printAgentConfigWarnings,
  printDeadKitScripts,
  printForeignKitRefusal,
  printRetiredHooks,
} = BundleUI;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

async function run(targetDirectory = process.cwd(), options = {}) {
  await orchestrateBuild(targetDirectory, options);
}

async function orchestrateBuild(
  targetDirectory,
  { selections: statedSelections = {}, isDryRun = false, isUpdate = false },
) {
  const manifestProblem = findManifestProblem(targetDirectory);

  if (manifestProblem?.code === "MANIFEST_UNREADABLE") {
    refuseInstall(
      `${manifestProblem.message}\n      ${manifestProblem.advice}`,
    );
  }

  const manifest = loadManifest(targetDirectory);

  if (!manifest && hasForeignSidecar(targetDirectory)) {
    refuseInstall(
      "This project has its own AGENTS.sdg.md, which the guide did not write and installing would replace. No file was written.\n      Rename it and run this again.",
    );
  }

  if (hasForeignKit(targetDirectory)) {
    printForeignKitRefusal();
    process.exit(1);
  }

  const resolution = resolveSelections(statedSelections, manifest?.selections);

  if (resolution.isFailure) {
    refuseInstall(resolution.error.message);
  }

  const selections = resolution.value;
  const lockedSettings = planRetiredRemoval(targetDirectory).find(
    ({ blockedBy }) => blockedBy,
  );

  if (lockedSettings) {
    refuseInstall(
      `${lockedSettings.file} ${lockedSettings.blockedBy}, and it calls hooks this release no longer has. No file was written.\n      Take its .ai/kit/tooling/hooks/ entries out by hand and run this again.`,
    );
  }

  if (isDryRun) {
    const changes = previewInstall(targetDirectory, (scratchDirectory) =>
      writeInstall(scratchDirectory, selections, { isPreview: true }),
    );

    printInstallPreview(targetDirectory, changes);
    return;
  }

  // why: an update moves the release on purpose, so naming the command that
  // brings the old one back would argue with the plan the developer approved.
  if (!isUpdate) {
    printWelcome();
    printVersionDivergence(manifest?.sdgAgentVersion, targetDirectory);
  }

  const report = writeInstall(targetDirectory, selections);
  reportInstall({ targetDirectory, report, isUpdate });
}

// why: `restore` and `update` go on to read what the install wrote, so a
// refusal ends the process instead of returning to them.
function refuseInstall(reason) {
  console.error(`\n  ❌ ${reason}\n`);
  process.exit(1);
}

/**
 * why: the manifest records which release produced the tree, and a newer CLI
 * rebuilding it writes a different one under the same commit. Naming the pinned
 * command turns a silent upgrade into a choice.
 */
function printVersionDivergence(pinnedVersion, targetDirectory) {
  const isSameVersion = pinnedVersion === packageJson.version;

  if (!pinnedVersion || isSameVersion) {
    return;
  }

  printVersionNotice({
    pinnedVersion,
    currentVersion: packageJson.version,
    targetDirectory,
  });
}

/**
 * why: an app told to refuse a call whose hook cannot run would refuse every
 * call once the script is gone, so the entries leave before the kit does.
 */
function writeInstall(targetDirectory, selections, { isPreview = false } = {}) {
  const retiredHooks = planRetiredRemoval(targetDirectory);
  retiredHooks.forEach((plan) => applyUnwiring(targetDirectory, plan));

  // why: a preview writes in a copy, which no app has open.
  if (!isPreview) {
    waitForReload(retiredHooks);
  }

  const migrationReport = migrateLegacyTree(targetDirectory);
  const removedFiles = clearKit(targetDirectory);

  prepareProjectStructure(targetDirectory);
  injectRulesets(targetDirectory);

  const content = buildMasterInstructions(selections);
  const configOutcome = writeAgentConfig(targetDirectory, content);

  writeBacklogFiles(targetDirectory);
  writeGitignore(targetDirectory);
  writeLineEndings(targetDirectory);
  writeAutomationScripts(targetDirectory, selections);
  writeToolingAssets(targetDirectory);

  const deadKitScripts = removeDeadKitScripts(targetDirectory);
  writeManifest(targetDirectory, selections, packageJson.version);

  const report = {
    migrationReport,
    removedFiles,
    configOutcome,
    deadKitScripts,
    retiredHooks,
  };

  return report;
}

function reportInstall({ targetDirectory, report, isUpdate }) {
  printOffCanonRemovals(report.removedFiles);

  if (report.migrationReport) {
    printLegacyMigration(report.migrationReport);
  }

  printDeadKitScripts(report.deadKitScripts);
  printRetiredHooks(report.retiredHooks);

  // why: the update says itself how it went, to a project that knows the kit.
  if (!isUpdate) {
    printInstallSuccess(targetDirectory, report.configOutcome);
  }

  printAgentConfigWarnings(report.configOutcome, targetDirectory);
}

export const SDG = {
  run,
};

bootstrapIfDirect(import.meta.url, launchFromCli);

function launchFromCli() {
  const targetDirectory = process.argv[2] ?? process.cwd();
  const isDryRun = process.argv.includes("--dry-run");

  const buildResult = run(path.resolve(targetDirectory), { isDryRun });
  return buildResult;
}
