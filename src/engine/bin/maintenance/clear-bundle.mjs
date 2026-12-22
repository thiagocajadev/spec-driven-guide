/**
 * Clear Bundle: takes the guide out of a project. The plan comes first and
 * removes nothing; `--yes` applies it, and `--with-backlog` adds what the team
 * wrote.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { InstructionAssembler } from "../../lib/domain/instruction-assembler.mjs";

const { success, fail } = ResultUtils;
const { bootstrapIfDirect, getDirectories, isSamePath } = FsUtils;
const { findManagedRootFiles } = InstructionAssembler;

const GUIDE_DIRECTORY = ".ai";
const BACKLOG_DIRECTORY = "backlog";
const GENERATED_DIRECTORIES = [".ia", GUIDE_DIRECTORY, ".sdg-prompts"];

async function clear(targetDirectory = process.cwd(), options = {}) {
  const clearOutcome = orchestrateCleanup(targetDirectory, options);
  return clearOutcome;
}

function orchestrateCleanup(
  targetDirectory,
  { isApproved = false, isBacklogIncluded = false },
) {
  const plan = planCleanup(targetDirectory, isBacklogIncluded);

  if (plan.removals.length === 0) {
    console.log("\n  ✅ Nothing to clear.");
    printKeptBacklogs(plan.keptBacklogs);

    const nothingToClear = success(plan);
    return nothingToClear;
  }

  if (!isApproved) {
    printPlan(plan, buildApplyCommand(targetDirectory, isBacklogIncluded));

    const plannedOnly = success(plan);
    return plannedOnly;
  }

  const failures = removeAll(targetDirectory, plan.removals);
  const cleanupOutcome = reportCleanup(plan, failures);
  return cleanupOutcome;
}

/**
 * why: a monorepo of an earlier release holds a kit per package. The root files
 * are recognised by their sentinel, since an `AGENTS.md` left behind would
 * route every cycle into a tree that is gone.
 */
function planCleanup(targetDirectory, isBacklogIncluded) {
  const packageRoots = getDirectories(
    path.join(targetDirectory, "packages"),
  ).map((packageName) => `packages/${packageName}/`);

  const generatedPaths = ["", ...packageRoots].flatMap((rootPrefix) =>
    GENERATED_DIRECTORIES.map((name) => `${rootPrefix}${name}`),
  );

  const presentPaths = generatedPaths.filter((relativePath) =>
    fileSystem.existsSync(path.join(targetDirectory, relativePath)),
  );

  const keptBacklogs = isBacklogIncluded
    ? []
    : findBacklogs(targetDirectory, presentPaths);

  const removals = presentPaths.flatMap((relativePath) =>
    keptBacklogs.includes(`${relativePath}/${BACKLOG_DIRECTORY}`)
      ? listAroundBacklog(targetDirectory, relativePath)
      : [relativePath],
  );

  const plan = {
    removals: [...removals, ...findManagedRootFiles(targetDirectory)],
    keptBacklogs,
  };

  return plan;
}

function findBacklogs(targetDirectory, presentPaths) {
  const backlogs = presentPaths
    .filter((relativePath) => path.basename(relativePath) === GUIDE_DIRECTORY)
    .map((relativePath) => `${relativePath}/${BACKLOG_DIRECTORY}`)
    .filter((backlogPath) => {
      const fullPath = path.join(targetDirectory, backlogPath);
      const isPopulated =
        fileSystem.existsSync(fullPath) &&
        fileSystem.readdirSync(fullPath).length > 0;

      return isPopulated;
    });

  return backlogs;
}

function listAroundBacklog(targetDirectory, relativePath) {
  const siblings = fileSystem
    .readdirSync(path.join(targetDirectory, relativePath))
    .filter((name) => name !== BACKLOG_DIRECTORY)
    .map((name) => `${relativePath}/${name}`);

  return siblings;
}

// why: without the folder it was given, the printed command would clear the
// project the developer is standing in.
function buildApplyCommand(targetDirectory, isBacklogIncluded) {
  const folder = isSamePath(targetDirectory, process.cwd())
    ? []
    : [`"${targetDirectory}"`];

  const flags = isBacklogIncluded ? ["--yes", "--with-backlog"] : ["--yes"];
  const commandText = ["npx spec-driven-guide clear", ...folder, ...flags].join(
    " ",
  );

  return commandText;
}

function printPlan({ removals, keptBacklogs }, applyCommand) {
  console.log("\n  This would be removed, and nothing was yet:\n");

  for (const relativePath of removals) {
    console.log(`    ${relativePath}`);
  }

  printKeptBacklogs(keptBacklogs);

  if (applyCommand.includes("--with-backlog")) {
    console.log(
      "\n  ⚠️  The backlog goes too. session.md and impact-map.md are not in git, so they cannot come back.",
    );
  }

  console.log(`\n  Apply it with: ${applyCommand}\n`);
}

function printKeptBacklogs(keptBacklogs) {
  if (keptBacklogs.length === 0) {
    console.log("");
    return;
  }

  console.log(
    `\n  Kept, because your team wrote it: ${keptBacklogs.join(", ")}`,
  );

  console.log("  To remove it too, add --with-backlog.\n");
}

function removeAll(targetDirectory, removals) {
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

  return failures;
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
  printKeptBacklogs(plan.keptBacklogs);

  const cleanupOutcome = success(plan);
  return cleanupOutcome;
}

export const Cleaner = {
  clear,
};

bootstrapIfDirect(import.meta.url, clear);
