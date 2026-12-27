/**
 * Clear Bundle: takes the guide out of a project. The plan comes first and
 * removes nothing; `--yes` applies it, and `--with-backlog` adds what the team
 * wrote. The hooks that call the kit leave before it, so none is left to fail.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { HookWiring } from "../../lib/domain/hook-wiring.mjs";
import { InstallTarget } from "../../lib/domain/install-target.mjs";
import { InstructionAssembler } from "../../lib/domain/instruction-assembler.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { CommandText } from "../../lib/core/command-text.mjs";

const { spellCommand } = CommandText;
const { success, fail } = ResultUtils;
const { bootstrapIfDirect, getDirectories } = FsUtils;
const { findManagedRootFiles } = InstructionAssembler;
const { hasForeignKit } = InstallTarget;
const { planLegacyMove } = KitEmission;
const { planUnwiring, applyUnwiring, waitForReload, findKitBoundHooks } =
  HookWiring;

const GUIDE_DIRECTORY = ".ai";
const BACKLOG_PATH = `${GUIDE_DIRECTORY}/backlog`;
const KIT_PATH = `${GUIDE_DIRECTORY}/kit`;
const MANIFEST_PATH = `${GUIDE_DIRECTORY}/.sdg-manifest.json`;

async function clear(targetDirectory = process.cwd(), options = {}) {
  const clearOutcome = orchestrateCleanup(targetDirectory, options);
  return clearOutcome;
}

function orchestrateCleanup(
  targetDirectory,
  { isApproved = false, isBacklogIncluded = false },
) {
  const plan = planCleanup(targetDirectory, isBacklogIncluded);

  const blockedSettings = plan.unwirings.filter(({ blockedBy }) => blockedBy);

  if (blockedSettings.length > 0) {
    const refusal = refuseCleanup(blockedSettings);
    return refusal;
  }

  if (plan.removals.length === 0 && plan.unwirings.length === 0) {
    console.log("\n  ✅ Nothing to clear.");
    warnBoundHooks(plan.boundHooks);
    printKeptPaths(plan);

    const nothingToClear = success(plan);
    return nothingToClear;
  }

  if (!isApproved) {
    printPlan(plan, buildApplyCommand(targetDirectory, isBacklogIncluded));

    const plannedOnly = success(plan);
    return plannedOnly;
  }

  if (plan.boundHooks.length > 0) {
    const refusal = refuseBoundHooks(plan.boundHooks);
    return refusal;
  }

  const unwrittenSettings = unwireAll(targetDirectory, plan.unwirings);
  if (unwrittenSettings.length > 0) {
    const refusal = refuseCleanup(unwrittenSettings);
    return refusal;
  }

  waitForReload(plan.unwirings);

  const failures = removeAll(targetDirectory, plan);
  const cleanupOutcome = reportCleanup(plan, failures);
  return cleanupOutcome;
}

/**
 * why: with the kit gone, a hook left in a file this command cannot edit makes
 * an app refuse every command, so nothing is removed until it is out.
 */
function refuseCleanup(blockedSettings) {
  for (const { file, blockedBy } of blockedSettings) {
    console.error(`\n  ❌ ${file} calls the kit and ${blockedBy}.`);
    console.error(
      "      Take its .ai/kit/ hooks out by hand and run this again.",
    );
  }

  console.error("\n  The kit was not removed.\n");
  process.exitCode = 1;

  const refusal = fail("A hook would outlive the kit.", "CLEAR_BLOCKED");
  return refusal;
}

/**
 * why: a monorepo holds a kit per package. The root files are recognised by
 * their title, since an `AGENTS.md` left behind would route every cycle into a
 * tree that is gone. Only what the guide proves it wrote is listed to leave.
 */
function planCleanup(targetDirectory, isBacklogIncluded) {
  const packageRoots = getDirectories(
    path.join(targetDirectory, "packages"),
  ).map((packageName) => `packages/${packageName}/`);

  const rootPrefixes = ["", ...packageRoots];
  const rootPlans = rootPrefixes.map((rootPrefix) =>
    planRoot({ targetDirectory, rootPrefix, isBacklogIncluded }),
  );

  const plan = {
    removals: rootPlans.flatMap(({ removals }) => removals),
    unwirings: planUnwiring(targetDirectory, rootPrefixes),
    boundHooks: findKitBoundHooks(targetDirectory),
    keptBacklogs: rootPlans.flatMap(({ keptBacklogs }) => keptBacklogs),
    keptFiles: rootPlans.flatMap(({ keptFiles }) => keptFiles),
  };

  return plan;
}

function planRoot({ targetDirectory, rootPrefix, isBacklogIncluded }) {
  const rootDirectory = path.join(targetDirectory, rootPrefix);
  const guidePaths = listGuidePaths(rootDirectory);
  const legacyMove = planLegacyMove(rootDirectory);
  const legacyFiles = (legacyMove?.removedFiles ?? []).map(toGuidePath);
  const hasBacklog = isPopulatedFolder(path.join(rootDirectory, BACKLOG_PATH));

  const removals = [
    ...guidePaths,
    ...legacyFiles,
    ...(hasBacklog && isBacklogIncluded ? [BACKLOG_PATH] : []),
    ...findManagedRootFiles(rootDirectory),
  ];

  const rootPlan = {
    removals: addPrefix(rootPrefix, removals),
    keptBacklogs: addPrefix(
      rootPrefix,
      hasBacklog && !isBacklogIncluded ? [BACKLOG_PATH] : [],
    ),
    keptFiles: addPrefix(
      rootPrefix,
      listForeignEntries({ rootDirectory, guidePaths, legacyMove }),
    ),
  };

  return rootPlan;
}

function listGuidePaths(rootDirectory) {
  const ownPaths = hasForeignKit(rootDirectory)
    ? [MANIFEST_PATH]
    : [KIT_PATH, MANIFEST_PATH];

  const presentPaths = ownPaths.filter((relativePath) =>
    fileSystem.existsSync(path.join(rootDirectory, relativePath)),
  );

  return presentPaths;
}

/**
 * why: `.ai/` is a common name, and other tools and teams keep files there. What
 * the guide did not write stays, and the plan says so.
 */
function listForeignEntries({ rootDirectory, guidePaths, legacyMove }) {
  const guideDirectory = path.join(rootDirectory, GUIDE_DIRECTORY);

  if (!fileSystem.existsSync(guideDirectory)) {
    const noEntries = [];
    return noEntries;
  }

  const legacyFiles = [
    ...(legacyMove?.removedFiles ?? []),
    ...(legacyMove?.keptFiles ?? []),
  ].map(toGuidePath);

  const foreignEntries = fileSystem
    .readdirSync(guideDirectory)
    .map(toGuidePath)
    .filter(
      (entry) =>
        entry !== BACKLOG_PATH &&
        !guidePaths.includes(entry) &&
        !legacyFiles.some((file) => file.startsWith(`${entry}/`)),
    );

  const keptEntries = [
    ...foreignEntries,
    ...(legacyMove?.keptFiles ?? []).map(toGuidePath),
  ];

  return keptEntries;
}

function isPopulatedFolder(directory) {
  const isPopulated =
    fileSystem.existsSync(directory) &&
    fileSystem.readdirSync(directory).length > 0;

  return isPopulated;
}

function toGuidePath(relativePath) {
  const guidePath = `${GUIDE_DIRECTORY}/${relativePath.replaceAll("\\", "/")}`;
  return guidePath;
}

function addPrefix(rootPrefix, relativePaths) {
  const prefixedPaths = relativePaths.map(
    (relativePath) => `${rootPrefix}${relativePath}`,
  );

  return prefixedPaths;
}

function buildApplyCommand(targetDirectory, isBacklogIncluded) {
  const flags = isBacklogIncluded ? ["--yes", "--with-backlog"] : ["--yes"];
  const commandText = spellCommand({
    command: "clear",
    targetDirectory,
    flags,
  });

  return commandText;
}

function printPlan(plan, applyCommand) {
  const { removals, unwirings, boundHooks } = plan;

  console.log("\n  This would be removed, and nothing was yet:\n");

  for (const relativePath of removals) {
    console.log(`    ${relativePath}`);
  }

  for (const { file, commands, isFileRemoved } of unwirings) {
    const fileNote = isFileRemoved
      ? ", and the file, which holds only them"
      : "";

    console.log(`\n    From ${file}, the hooks that call the kit${fileNote}:`);

    for (const command of commands) {
      console.log(`      ${command}`);
    }
  }

  warnBoundHooks(boundHooks);

  printKeptPaths(plan);

  if (applyCommand.includes("--with-backlog")) {
    console.log(
      "\n  ⚠️  The backlog goes too. session.md and impact-map.md are not in git, so they cannot come back.",
    );
  }

  console.log(`\n  Apply it with: ${applyCommand}\n`);
}

function warnBoundHooks(boundHooks) {
  if (boundHooks.length > 0) {
    console.log(`\n${describeBoundHooks(boundHooks)}`);
  }
}

function describeBoundHooks(boundHooks) {
  const hookLines = boundHooks.flatMap(({ file, lines }) => [
    `  ⚠️  ${file} calls the kit with no check that it exists, so every commit or push would fail without it:`,
    ...lines.map((line) => `      ${line}`),
    `      Put \`if [ -d "${findNamedKit(lines)}" ]; then\` before what it runs and \`fi\` after, or take the line out.`,
  ]);

  const description = [...hookLines, "      The kit stays until then."].join(
    "\n",
  );

  return description;
}

// why: a hook at the root may call the kit of a package, so the advice names
// the folder the line does.
function findNamedKit(lines) {
  const namedKits = lines.flatMap(
    (line) => line.match(/(?<![^\s"'=])[^\s"';|&()=]*\.ai\/kit/g) ?? [],
  );

  const kitFolder = namedKits[0] ?? ".ai/kit";
  return kitFolder;
}

// why: the hook file is the project's, so it is named and never edited, and
// the kit stays until the developer fixes it.
function refuseBoundHooks(boundHooks) {
  console.error(`\n${describeBoundHooks(boundHooks)}`);
  console.error("\n  Nothing was removed.\n");
  process.exitCode = 1;

  const refusal = fail("A git hook would outlive the kit.", "CLEAR_BLOCKED");
  return refusal;
}

function printKeptPaths({ keptBacklogs, keptFiles }) {
  if (keptFiles.length > 0) {
    console.log(
      `\n  Kept, because the guide did not write it: ${keptFiles.join(", ")}`,
    );
  }

  if (keptBacklogs.length === 0) {
    console.log("");
    return;
  }

  console.log(
    `\n  Kept, because your team wrote it: ${keptBacklogs.join(", ")}`,
  );

  console.log("  To remove it too, add --with-backlog.\n");
}

// why: a write that fails is found here, before the kit leaves, so no hook is
// left calling a kit that is gone.
function unwireAll(targetDirectory, unwirings) {
  const unwrittenSettings = [];

  for (const unwiring of unwirings) {
    try {
      applyUnwiring(targetDirectory, unwiring);
      console.log(`  Removed the kit's hooks from ${unwiring.file}`);
    } catch (error) {
      const blockedBy = `could not be written: ${error.message}`;
      unwrittenSettings.push({ file: unwiring.file, blockedBy });
    }
  }

  return unwrittenSettings;
}

function removeAll(targetDirectory, { removals }) {
  const failures = [];

  for (const relativePath of removals) {
    try {
      fileSystem.rmSync(path.join(targetDirectory, relativePath), {
        recursive: true,
        force: true,
      });

      console.log(`  Removed ${relativePath}`);
    } catch (error) {
      failures.push(relativePath);
      console.error(`  ❌ Could not remove ${relativePath}: ${error.message}`);
    }
  }

  for (const relativePath of removals) {
    removeEmptyParents(targetDirectory, path.posix.dirname(relativePath));
  }

  return failures;
}

// why: a folder the removal left empty goes with it, up to `.ai`. One that was
// empty before is the team's, and it was listed as kept.
function removeEmptyParents(targetDirectory, relativeFolder) {
  const isInGuide = relativeFolder.split("/").includes(GUIDE_DIRECTORY);
  const folderPath = path.join(targetDirectory, relativeFolder);

  const isEmpty =
    isInGuide &&
    fileSystem.existsSync(folderPath) &&
    fileSystem.readdirSync(folderPath).length === 0;

  if (isEmpty) {
    fileSystem.rmdirSync(folderPath);
    removeEmptyParents(targetDirectory, path.posix.dirname(relativeFolder));
  }
}

function reportCleanup(plan, failures) {
  if (failures.length > 0) {
    process.exitCode = 1;

    const partialCleanup = fail(
      `${failures.length} path(s) could not be removed.`,
      "CLEAR_INCOMPLETE",
    );

    return partialCleanup;
  }

  console.log("\n  ✅ The guide was removed.");
  printKeptPaths(plan);

  const cleanupOutcome = success(plan);
  return cleanupOutcome;
}

export const Cleaner = {
  clear,
};

bootstrapIfDirect(import.meta.url, clear);
