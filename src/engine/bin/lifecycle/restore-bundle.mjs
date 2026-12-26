/**
 * Restore Bundle: repairs the committed `.ai/kit/` to the release the
 * manifest pins.
 */

import { createRequire } from "node:module";

import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { CommandText } from "../../lib/core/command-text.mjs";

const { spellCommand } = CommandText;
const { loadManifest, findManifestProblem } = ManifestUtils;
const { verifyAgainstManifest } = KitEmission;
const { success, fail } = ResultUtils;
const { bootstrapIfDirect } = FsUtils;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

async function restore(targetDirectory = process.cwd(), options = {}) {
  const restoreOutcome = await orchestrateRestore(targetDirectory, options);

  // why: a CI step reads only the status, and with 0 a refusal passes as a
  // kit that was repaired.
  if (restoreOutcome.isFailure) {
    process.exitCode = 1;
  }

  return restoreOutcome;
}

/**
 * The kit is a pure function of the pinned version and the recorded selections,
 * both of which the manifest carries and git keeps. A project commits its kit,
 * so this is the repair for a kit the audit flagged: it rebuilds the exact tree
 * the pin describes, and the hash check afterwards makes that a verdict rather
 * than a formality. The developer reviews the result as a diff.
 */
async function orchestrateRestore(targetDirectory, { isDryRun = false }) {
  const manifest = loadManifest(targetDirectory);

  if (!manifest) {
    const missingManifest = refuseWithoutManifest(targetDirectory);
    return missingManifest;
  }

  const versionMismatch = rejectDivergentVersion(manifest, targetDirectory);
  if (versionMismatch) {
    return versionMismatch;
  }

  const { SDG: SpecDrivenGuide } = await import("../init/build-bundle.mjs");
  await SpecDrivenGuide.run(targetDirectory, {
    isDryRun,
    selections: manifest.selections,
  });

  if (isDryRun) {
    const previewedOnly = success(manifest);
    return previewedOnly;
  }

  // why: the manifest read above may carry an edited hash, the very drift
  // this repair undoes; the check reads the one the install wrote.
  const rewrittenManifest = loadManifest(targetDirectory);

  const verificationResult = reportVerification(
    targetDirectory,
    rewrittenManifest,
  );

  return verificationResult;
}

function refuseWithoutManifest(targetDirectory) {
  const { message, advice, code } = findManifestProblem(targetDirectory);

  console.log(`\n  ❌ ${message}`);
  console.log(`      ${advice}\n`);

  const refusal = fail(message, code);
  return refusal;
}

/**
 * why: restoring with a different release rebuilds a different tree under the
 * same commit, which is the one outcome this command exists to prevent. It
 * refuses and names the command that reproduces the pin, rather than
 * approximating it.
 */
function rejectDivergentVersion(manifest, targetDirectory) {
  const pinnedVersion = manifest.sdgAgentVersion;
  const isSameVersion = pinnedVersion === packageJson.version;

  if (isSameVersion) {
    const matchedVersion = null;
    return matchedVersion;
  }

  console.log(
    `\n  ⚠️  This CLI is v${packageJson.version}, the manifest pins v${pinnedVersion}.`,
  );

  const restoreCommand = spellCommand({
    command: "restore",
    targetDirectory,
    version: pinnedVersion,
  });

  console.log(`      Run: ${restoreCommand}\n`);

  const mismatchResult = fail(
    `Manifest pins v${pinnedVersion}.`,
    "MANIFEST_VERSION_MISMATCH",
  );

  return mismatchResult;
}

function reportVerification(targetDirectory, manifest) {
  const driftedKeys = verifyAgainstManifest(
    targetDirectory,
    manifest.contentHashes,
  );

  if (driftedKeys.length > 0) {
    const driftReport = reportDrift(driftedKeys);
    return driftReport;
  }

  const restoredCount = Object.keys(manifest.contentHashes).length;
  console.log(
    `\n  ✅ .ai/kit/ restored: ${restoredCount} files match the manifest.`,
  );

  console.log(
    "      It put back every file the guide writes, AGENTS.md and its hooks among them. Review them all with `git status` and `git diff`.\n",
  );

  const verifiedResult = success();
  return verifiedResult;
}

function reportDrift(driftedKeys) {
  console.log(
    `\n  ❌ ${driftedKeys.length} file(s) do not match the manifest after restore:\n`,
  );

  for (const manifestKey of driftedKeys) {
    console.log(`      ${manifestKey}`);
  }

  console.log("");

  const driftResult = fail(
    `${driftedKeys.length} files diverge from the manifest.`,
    "RESTORE_DRIFT",
  );

  return driftResult;
}

export const Restorer = {
  restore,
};

bootstrapIfDirect(import.meta.url, restore);
