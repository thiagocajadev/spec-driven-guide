#!/usr/bin/env node

/**
 * spec-driven-guide: the CLI entry point. No command asks a question: the ones
 * that remove or replace files print a plan, and `--yes` applies it.
 */

import { createRequire } from "node:module";
import fileSystem from "node:fs";
import path from "node:path";

import { FsUtils } from "../lib/core/fs-utils.mjs";
import { CliParser } from "../lib/infra/cli-parser.mjs";
import { BundleUI } from "../lib/core/ui-utils.mjs";
import { InstallTarget } from "../lib/domain/install-target.mjs";
import { ManifestUtils } from "../lib/domain/manifest-utils.mjs";

const { bootstrapIfDirect, isSamePath } = FsUtils;
const { parseCliArgs } = CliParser;
const {
  findProjectRoot,
  isSharedFolder,
  isNewProject,
  findRouterPath,
  hasForeignKit,
} = InstallTarget;

const require = createRequire(import.meta.url);
const packageJson = require("../../../package.json");

async function run() {
  const lifecycleResult = await orchestrateCommandLineLifecycle();
  return lifecycleResult;
}

async function orchestrateCommandLineLifecycle() {
  const cliArgs = parseCommandLineArguments();
  const appVersion = packageJson.version;

  const isHelpRequested = cliArgs.help;
  if (isHelpRequested) {
    const helpResult = displayHelp(appVersion);
    return helpResult;
  }

  const isVersionRequested = cliArgs.version;
  if (isVersionRequested) {
    const versionResult = displayVersion(appVersion);
    return versionResult;
  }

  if (cliArgs.unknownFlags.length > 0) {
    warnUnknownFlags(cliArgs.unknownFlags);
  }

  const executionContext = prepareExecutionContext(cliArgs);

  if (executionContext.subcommand) {
    const subcommandResult = await dispatchSubcommand(executionContext);
    return subcommandResult;
  }

  await installOnce(executionContext);
}

function parseCommandLineArguments() {
  const rawArgs = process.argv.slice(2);
  const parsedArgs = parseCliArgs(rawArgs);
  return parsedArgs;
}

function displayHelp(version) {
  BundleUI.printHelp(version);
}

function displayVersion(version) {
  console.log(version);
}

// why: a mistyped option used to vanish, and the command ran without it. It
// still runs, since a script may carry an option an older release took.
function warnUnknownFlags(unknownFlags) {
  console.error(
    `\n  ⚠️  Not an option, so it was ignored: ${unknownFlags.join(", ")}. See --help.`,
  );
}

function prepareExecutionContext(args) {
  const targetPath = path.resolve(args.targetDirectory || process.cwd());
  const context = {
    ...args,
    targetDirectory: targetPath,
    isTargetStated: args.targetDirectory !== null,
  };

  return context;
}

/**
 * why: the first run is one command, so it installs. A second one writes
 * nothing, and neither does a run in a home folder or a drive root, where
 * someone only looking would find an `AGENTS.md` over every project below.
 * A folder with a guide of its own answers for itself, inside a larger
 * repository too.
 */
async function installOnce(args) {
  // why: behind an option, a mistyped command reads as a folder to install in.
  if (args.isTargetStated && !fileSystem.existsSync(args.targetDirectory)) {
    BundleUI.printMissingFolderRefusal(args.targetDirectory);
    process.exitCode = 1;
    return;
  }

  const { manifest, projectRoot } = locateInstall(args);

  if (manifest) {
    BundleUI.printInstalledStatus({
      installedVersion: manifest.sdgAgentVersion,
      currentVersion: packageJson.version,
      flavor: manifest.selections?.flavor ?? "lite",
      routerPath: findRouterPath(projectRoot),
      projectRoot,
    });

    return;
  }

  if (isSharedFolder(projectRoot)) {
    BundleUI.printSharedFolderRefusal(projectRoot);
    process.exitCode = 1;
    return;
  }

  if (hasForeignKit(projectRoot)) {
    BundleUI.printForeignKitRefusal();
    process.exitCode = 1;
    return;
  }

  // why: an agent may run this on its own, so one that misjudged the folder
  // must not bring the guide to a project nobody named.
  if (args.isNewOnly && !isNewProject(projectRoot)) {
    BundleUI.printExistingProjectRefusal(projectRoot);
    process.exitCode = 1;
    return;
  }

  if (projectRoot !== args.targetDirectory) {
    BundleUI.printRootNotice(projectRoot);
  }

  await installGuide({ ...args, targetDirectory: projectRoot });
}

function locateInstall({ targetDirectory, isTargetStated }) {
  const ownInstall = ManifestUtils.inspectManifest(targetDirectory);
  const hasOwnInstall =
    ownInstall.state !== ManifestUtils.MANIFEST_STATE.absent;

  if (hasOwnInstall || isTargetStated) {
    const statedInstall = {
      manifest: ownInstall.manifest,
      projectRoot: targetDirectory,
    };

    return statedInstall;
  }

  const projectRoot = findProjectRoot(targetDirectory);
  const manifest = ManifestUtils.loadManifest(projectRoot);

  const locatedInstall = { manifest, projectRoot };
  return locatedInstall;
}

async function installGuide(args) {
  const { SDG: SpecDrivenGuide } = await import("./init/build-bundle.mjs");
  const selections = {
    flavor: args.flavor,
    bump: args.bump,
    autoUpdate: args.autoUpdate,
  };

  await SpecDrivenGuide.run(args.targetDirectory, {
    isDryRun: args.isDryRun,
    selections,
  });
}

async function dispatchSubcommand(args) {
  switch (args.subcommand) {
    case "init": {
      const initResult = await installGuide(args);
      return initResult;
    }
    // why: `review` listed the changed files and then reinstalled on Enter, a
    // major included. The plan says more and writes nothing.
    case "review": {
      const { Updater } = await import("./lifecycle/update-bundle.mjs");
      const reviewResult = await Updater.update(args.targetDirectory);
      return reviewResult;
    }
    case "restore": {
      const { Restorer } = await import("./lifecycle/restore-bundle.mjs");
      const restoreResult = await Restorer.restore(args.targetDirectory, {
        isDryRun: args.isDryRun,
      });

      return restoreResult;
    }
    case "clear": {
      const { Cleaner } = await import("./maintenance/clear-bundle.mjs");
      const clearResult = await Cleaner.clear(args.targetDirectory, {
        // why: a deletion waits when an option beside it was not understood,
        // since that one may have been a mistyped `--dry-run`.
        isApproved: args.isApproved && args.unknownFlags.length === 0,
        isBacklogIncluded: args.isBacklogIncluded,
      });

      return clearResult;
    }
    case "update": {
      if (args.parentDirectory !== null) {
        const eachResult = await updateEachProject(args);
        return eachResult;
      }

      const { Updater } = await import("./lifecycle/update-bundle.mjs");
      const updateResult = await Updater.update(args.targetDirectory, {
        isApproved: args.isApproved,
        isAuto: args.isAuto,
      });

      return updateResult;
    }
    case "hooks": {
      if (args.appName !== null) {
        const { GuardrailSwitch } =
          await import("./lifecycle/guardrail-switch.mjs");

        const switchResult = GuardrailSwitch.flip(args.targetDirectory, args);
        return switchResult;
      }

      if (args.isOff) {
        console.error(
          "\n  ❌ hooks: --off needs the app, such as hooks --for <app> --off. Nothing was written.\n",
        );

        process.exitCode = 1;
        return;
      }

      const { HooksRunner } = await import("./lifecycle/hooks-bundle.mjs");
      const hooksResult = HooksRunner.wire(args.targetDirectory, {
        isApproved: args.isApproved,
      });

      return hooksResult;
    }
    case "audit": {
      if (!isSamePath(args.targetDirectory, process.cwd())) {
        BundleUI.printAuditFolderRefusal(args.targetDirectory);
        process.exitCode = 1;
        return;
      }

      const { AuditRunner } = await import("./audit/audit-bundle.mjs");
      const auditResult = await AuditRunner.audit({
        isHygieneSkipped: args.isHygieneSkipped,
        isStrict: args.isStrict,
        requiredChecks: args.requiredChecks,
      });

      return auditResult;
    }
    case "narrative": {
      const { NarrativeChecker } = await import("./audit/check-narrative.mjs");
      const narrativeResult = await NarrativeChecker.check();
      return narrativeResult;
    }
    default: {
      const unknownMsg = `\n  Unknown command: "${args.subcommand}". Run with --help for usage.\n`;
      console.error(unknownMsg);
      process.exitCode = 1;
      return;
    }
  }
}

async function updateEachProject({ parentDirectory, isApproved, isAuto }) {
  const { EachUpdater } = await import("./lifecycle/update-each.mjs");

  // why: `--auto` is the update an agent applies with no word from the
  // developer, one project at a time, so beside it nothing is approved here.
  const eachResult = EachUpdater.updateEach(
    parentDirectory === "" ? "" : path.resolve(parentDirectory),
    { isApproved: isApproved && !isAuto },
  );

  return eachResult;
}

export const CLI = { run };

bootstrapIfDirect(import.meta.url, run);
