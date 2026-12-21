/**
 * Build Bundle: Orchestrates wizard, injection, and assembly.
 */

import { createRequire } from "node:module";
import path from "node:path";

import { WizardUtils } from "../../lib/domain/wizard.mjs";
import { RulesetInjector } from "../../lib/domain/ruleset-injector.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { InstructionAssembler } from "../../lib/domain/instruction-assembler.mjs";
import { LineEndings } from "../../lib/domain/line-endings.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { BundleUI } from "../../lib/core/ui-utils.mjs";

const { gatherUserSelections, validateSelections } = WizardUtils;
const { prepareProjectStructure, injectRulesets } = RulesetInjector;
const { clearKit, migrateLegacyTree } = KitEmission;
const { loadManifest } = ManifestUtils;
const { writeLineEndings } = LineEndings;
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
const { success } = ResultUtils;
const { bootstrapIfDirect } = FsUtils;
const {
  printWelcome,
  printStep,
  printAborted,
  printOffCanonRemovals,
  printLegacyMigration,
  printVersionNotice,
  printQuickSetupStart,
  printProjectRoot,
  printSuccessAgents,
  printQuickSuccess,
  printQuickDryRun,
  printDryRunPreview,
  printBuildSummary,
  printAgentConfigWarnings,
  printDeadKitScripts,
} = BundleUI;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

/**
 * Entry point for both interactive (wizard) and non-interactive (flags) modes.
 */
async function run(targetDirectory = process.cwd(), options = {}) {
  await orchestrateBuild(targetDirectory, options);
}

async function orchestrateBuild(targetDirectory, options) {
  printWelcome();

  if (options.selections) {
    const nonInteractiveResult = await buildNonInteractive(
      targetDirectory,
      options,
    );

    return nonInteractiveResult;
  }

  const interactiveResult = await buildInteractive(targetDirectory, options);
  return interactiveResult;
}

async function buildNonInteractive(targetDirectory, options) {
  const { isDryRun = false, isUpdate = false } = options;

  // why: an update moves the release on purpose, so naming the command that
  // brings the old one back would argue with the plan the developer approved.
  if (!isUpdate) {
    printVersionDivergence(targetDirectory);
  }

  const selections = applyRecordedSelections(
    targetDirectory,
    options.selections,
  );

  const validationResult = validateSelections(selections);
  if (validationResult.isFailure) {
    const validationWarning = `\n  ⚠️  ${validationResult.error.message}`;
    console.log(validationWarning);
    process.exit(1);
  }

  if (selections.bump === undefined) {
    selections.bump = true;
  }

  const state = { step: "execute", userSelections: selections, isUpdate };
  const result = await finalizeExecutionPhase(state, targetDirectory, {
    isDryRun,
    skipConfirm: true,
  });

  if (result.isFailure) {
    const failureWarning = `\n  ⚠️  ${result.error.message}`;
    console.log(failureWarning);
    process.exit(1);
  }
}

async function buildInteractive(targetDirectory, options) {
  const state = { step: "selections", userSelections: null };

  while (state.step !== "done") {
    const result = await processExecutionStep(state, targetDirectory, options);
    if (result.isFailure) {
      if (result.error.code !== "USER_BACK") {
        const errorNotice = `\n  ⚠️  ${result.error.message}\n`;
        process.stdout.write(errorNotice);
      }

      return result;
    }
  }
}

async function processExecutionStep(state, targetDirectory, options) {
  switch (state.step) {
    case "selections": {
      const selectionStepResult = await processSelectionPhase(
        state,
        targetDirectory,
      );

      return selectionStepResult;
    }
    case "execute": {
      const executionStepResult = await finalizeExecutionPhase(
        state,
        targetDirectory,
        options,
      );

      return executionStepResult;
    }
    default: {
      const defaultResult = success();
      return defaultResult;
    }
  }
}

async function processSelectionPhase(state, targetDirectory) {
  const selectionResult = await gatherUserSelections(targetDirectory);
  if (selectionResult.isFailure) {
    return selectionResult;
  }

  state.userSelections = selectionResult.value;
  state.step = "execute";

  const phaseSuccess = success();
  return phaseSuccess;
}

async function finalizeExecutionPhase(state, targetDirectory, options = {}) {
  const { isDryRun = false, skipConfirm = false } = options;
  const selections = state.userSelections;

  if (selections.mode === "quick") {
    const quickModeResult = await buildQuickMode(state, targetDirectory, {
      isDryRun,
    });

    return quickModeResult;
  }

  if (isDryRun) {
    printDryRunPreview(selections, targetDirectory);
    state.step = "done";

    const dryRunSuccess = success();
    return dryRunSuccess;
  }

  const agentsModeResult = await buildAgentsMode(
    state,
    targetDirectory,
    selections,
    {
      skipConfirm,
    },
  );

  return agentsModeResult;
}

/**
 * why: the kit is committed, so a re-install that asks again is a
 * re-install that can answer differently with nothing in the diff to show it.
 * Whatever the caller left unstated is taken from the manifest the last install
 * wrote, which is what lets a clone rebuild the tree its commit pinned instead
 * of a fresh default. A stated answer always wins: the developer is changing it
 * on purpose.
 */
function applyRecordedSelections(targetDirectory, selections) {
  const recordedSelections = loadManifest(targetDirectory)?.selections;

  if (!recordedSelections) {
    return selections;
  }

  const mergedSelections = { ...selections };

  if (!mergedSelections.flavor) {
    mergedSelections.flavor = recordedSelections.flavor;
  }

  if (!mergedSelections.track) {
    mergedSelections.track = recordedSelections.track;
  }

  mergedSelections.autoUpdate =
    mergedSelections.autoUpdate ?? recordedSelections.autoUpdate;

  return mergedSelections;
}

/**
 * why: the manifest records which release produced the tree, and a newer CLI
 * rebuilding it writes a different one under the same commit. Naming the pinned
 * command turns a silent upgrade into a choice.
 */
function printVersionDivergence(targetDirectory) {
  const pinnedVersion = loadManifest(targetDirectory)?.sdgAgentVersion;
  const isSameVersion = pinnedVersion === packageJson.version;

  if (!pinnedVersion || isSameVersion) {
    return;
  }

  printVersionNotice(pinnedVersion, packageJson.version);
}

async function buildQuickMode(state, targetDirectory, { isDryRun }) {
  if (isDryRun) {
    const dryRunResult = abortForDryRun(
      state,
      targetDirectory,
      printQuickDryRun,
    );

    return dryRunResult;
  }

  if (!state.isUpdate) {
    printQuickSetupStart();
  }

  const configOutcome = applyQuickPipeline(
    targetDirectory,
    state.userSelections,
  );

  // why: the update says itself how it went, to a project that knows the kit.
  if (!state.isUpdate) {
    printQuickSuccess(targetDirectory);
  }

  printAgentConfigWarnings(configOutcome);
  state.step = "done";

  const quickSuccessResult = success();
  return quickSuccessResult;
}

async function buildAgentsMode(
  state,
  targetDirectory,
  selections,
  { skipConfirm = false } = {},
) {
  const confirmed = skipConfirm || (await printBuildSummary(selections));
  if (!confirmed) {
    const abortResult = abortExecution(state);
    return abortResult;
  }

  printProjectRoot(targetDirectory);
  const configOutcome = applyAgentsPipeline(targetDirectory, selections);

  if (!state.isUpdate) {
    printSuccessAgents(targetDirectory);
  }

  printAgentConfigWarnings(configOutcome);
  state.step = "done";

  const buildResult = success();
  return buildResult;
}

function abortForDryRun(state, targetDirectory, printer) {
  printer(targetDirectory);
  state.step = "done";

  const dryRunAbortResult = success();
  return dryRunAbortResult;
}

function abortExecution(state) {
  printAborted();
  state.step = "done";

  const userAbortResult = success();
  return userAbortResult;
}

function applyQuickPipeline(targetDirectory, selections) {
  printStep(1, 5, "Preparing .ai/ structure...");
  const migrationReport = migrateLegacyTree(targetDirectory);
  const removedFiles = clearKit(targetDirectory);
  prepareProjectStructure(targetDirectory);
  printOffCanonRemovals(removedFiles);

  if (migrationReport) {
    printLegacyMigration(migrationReport);
  }

  printStep(2, 5, "Injecting rules...");
  injectRulesets(targetDirectory);

  printStep(3, 5, "Assembling AGENTS.md...");
  const content = buildMasterInstructions(selections);

  printStep(4, 5, "Writing agent config and backlog...");
  const configOutcome = writeAgentConfig(targetDirectory, content);
  writeBacklogFiles(targetDirectory, selections);
  writeGitignore(targetDirectory);
  writeLineEndings(targetDirectory);

  printStep(5, 5, "Finalizing manifest...");
  writeAutomationScripts(targetDirectory, selections);
  writeToolingAssets(targetDirectory);
  printDeadKitScripts(removeDeadKitScripts(targetDirectory));
  writeManifest(targetDirectory, selections, packageJson.version);

  return configOutcome;
}

function applyAgentsPipeline(targetDirectory, selections) {
  printStep(1, 5, "Preparing .ai/ structure...");
  const migrationReport = migrateLegacyTree(targetDirectory);
  const removedFiles = clearKit(targetDirectory);
  prepareProjectStructure(targetDirectory);
  printOffCanonRemovals(removedFiles);

  if (migrationReport) {
    printLegacyMigration(migrationReport);
  }

  printStep(2, 5, "Injecting rules...");
  injectRulesets(targetDirectory);

  printStep(3, 5, "Assembling AGENTS.md...");
  const content = buildMasterInstructions(selections);

  printStep(4, 5, "Writing agent config and backlog...");
  const configOutcome = writeAgentConfig(targetDirectory, content);
  writeBacklogFiles(targetDirectory, selections);
  writeGitignore(targetDirectory);
  writeLineEndings(targetDirectory);

  printStep(5, 5, "Finalizing manifest...");
  writeAutomationScripts(targetDirectory, selections);
  writeToolingAssets(targetDirectory);
  printDeadKitScripts(removeDeadKitScripts(targetDirectory));
  writeManifest(targetDirectory, selections, packageJson.version);

  return configOutcome;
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
