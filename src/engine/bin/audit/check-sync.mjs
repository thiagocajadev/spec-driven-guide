import fileSystem from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { SyncManifest } from "./check-sync-manifest.mjs";
import { SyncReferences } from "./check-sync-references.mjs";
import { SyncRouter } from "./check-sync-router.mjs";
import { SyncReport } from "./check-sync-report.mjs";

const { bootstrapIfDirect, isMaintainerMode } = FsUtils;
const { computeHashes, inspectManifest, isPackageOnlyAsset } = ManifestUtils;
const { success, fail } = ResultUtils;
const { listStrayFiles, resolveKitDirectory, verifyAgainstManifest } =
  KitEmission;
const {
  INCOMPLETE_MANIFEST_STATE,
  MANIFEST_REPAIR,
  describeManifestProblem,
  isCompleteManifest,
} = SyncManifest;
const { collectLegacyReferences } = SyncReferences;
const { checkRouterDrift, checkRouterReach, judgeRouter } = SyncRouter;
const { reportMissingKit, reportResult } = SyncReport;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");
const PROJECT_ROOT = process.cwd();

const ASSETS_ROOT = path.join(PROJECT_ROOT, "src", "assets");
const KIT_ROOT = resolveKitDirectory(PROJECT_ROOT);

// Live and source layouts diverge: init flattens commands to .ai/kit/. Pairing
// the trees by name silently skipped it.
const MIRRORED_TREES = [
  { live: "instructions/templates", source: "instructions/templates" },
  { live: "instructions/competencies", source: "instructions/competencies" },
  { live: "instructions/flavors", source: "instructions/flavors" },
  { live: "commands", source: "instructions/commands" },
  { live: "skills", source: "skills" },
  { live: "tooling", source: "tooling" },
];

function checkDrift() {
  const syncCheckOutcome = orchestrateSyncCheck();
  return syncCheckOutcome;
}

function orchestrateSyncCheck() {
  if (!isMaintainerMode()) {
    const installedCheck = checkInstalledKit();
    return installedCheck;
  }

  if (!fileSystem.existsSync(KIT_ROOT)) {
    const missingKit = reportMissingKit("npm run dev -- init --quick");
    return missingKit;
  }

  const driftedFiles = [];

  for (const tree of MIRRORED_TREES) {
    const liveDirectory = path.join(KIT_ROOT, tree.live);
    const sourceDirectory = path.join(ASSETS_ROOT, tree.source);

    const treeDrifts = collectDriftedFiles(
      liveDirectory,
      sourceDirectory,
      tree.live,
    );

    const treeGaps = collectMissingFiles(
      sourceDirectory,
      liveDirectory,
      tree.live,
    );

    driftedFiles.push(...treeDrifts, ...treeGaps);
  }

  const legacyReferences = collectLegacyReferences();

  const driftReport = reportResult(driftedFiles, legacyReferences);
  return driftReport;
}

/**
 * why: an install outside this repository has no `src/assets/` to mirror. The
 * kit is committed, so a pull request can edit a kit file and its hash in the
 * manifest together, and a kit compared with its manifest alone would pass.
 * The CLI at the pinned version carries the release itself, so it compares
 * the kit and the manifest with that release. Another version describes
 * another release: it still compares the kit with the manifest, and reports
 * the release comparison as skipped with the command that runs it.
 */
function checkInstalledKit(
  projectRoot = PROJECT_ROOT,
  packageVersion = packageJson.version,
) {
  const { manifest, state } = inspectManifest(projectRoot);

  if (!manifest) {
    const manifestVerdict = judgeKitWithoutManifest(projectRoot, state);
    return manifestVerdict;
  }

  const pinnedVersion = manifest.sdgAgentVersion;
  const repairCommand = `npx spec-driven-guide@${pinnedVersion} restore`;

  if (!fileSystem.existsSync(resolveKitDirectory(projectRoot))) {
    const missingKit = reportMissingKit(repairCommand);
    return missingKit;
  }

  if (!isCompleteManifest(manifest)) {
    const incompleteVerdict = judgeKitWithoutManifest(
      projectRoot,
      INCOMPLETE_MANIFEST_STATE,
    );

    return incompleteVerdict;
  }

  if (pinnedVersion !== packageVersion) {
    const manifestVerdict = compareWithManifestOnly({
      projectRoot,
      manifest,
      packageVersion,
      repairCommand,
    });

    return manifestVerdict;
  }

  const releaseDrifts = collectReleaseDrifts(projectRoot, manifest);

  const noLegacyReferences = [];
  const releaseVerdict = reportResult(
    releaseDrifts,
    noLegacyReferences,
    repairCommand,
  );

  return releaseVerdict;
}

/**
 * why: a pull request that deleted the manifest, left a merge conflict in it
 * or saved it with a byte order mark turned the release comparison into a
 * green skip while the kit it guards sat on disk, so the change it guards
 * could switch it off. Only a project with neither kit nor manifest skips.
 */
function judgeKitWithoutManifest(projectRoot, manifestState) {
  if (!fileSystem.existsSync(resolveKitDirectory(projectRoot))) {
    const notInstalled = success({
      skipped: true,
      reason: "skipped: no manifest",
    });

    return notInstalled;
  }

  const { code, problem } = describeManifestProblem(manifestState);

  console.error(
    `\n  ❌ .ai/kit/ is on disk, but ${problem}, so nothing names the release it must match.`,
  );

  console.error(`      Fix: ${MANIFEST_REPAIR}.\n`);

  const manifestFailure = fail({ message: code });
  return manifestFailure;
}

function compareWithManifestOnly({
  projectRoot,
  manifest,
  packageVersion,
  repairCommand,
}) {
  const manifestDrifts = verifyAgainstManifest(
    projectRoot,
    manifest.contentHashes,
  ).map((manifestKey) => ({
    relativePath: manifestKey,
    reason: "differs from the manifest",
  }));

  if (manifestDrifts.length > 0) {
    const noLegacyReferences = [];
    const manifestFailure = reportResult(
      manifestDrifts,
      noLegacyReferences,
      repairCommand,
    );

    return manifestFailure;
  }

  const pinnedVersion = manifest.sdgAgentVersion;
  const reason = `release not compared: this CLI is v${packageVersion}, the manifest pins v${pinnedVersion}. Run: npx spec-driven-guide@${pinnedVersion} audit`;

  console.log(`\n  ⏭️  .ai/kit/ matches its manifest; ${reason}\n`);

  const releaseSkipped = success({ skipped: true, reason });
  return releaseSkipped;
}

/**
 * Three equalities, each named in the report when it breaks: every kit file
 * matches the release, every manifest hash matches the release, and the kit
 * holds no file the release does not carry. A test file left in the kit counts
 * as extra, since a project's own test runner would pick it up.
 */
function collectReleaseDrifts(projectRoot, manifest) {
  const releaseHashes = computeHashes();
  const releaseLabel = `release v${manifest.sdgAgentVersion}`;

  const kitDrifts = verifyAgainstManifest(projectRoot, releaseHashes).map(
    (releaseKey) => ({
      relativePath: releaseKey,
      reason: `differs from ${releaseLabel}`,
    }),
  );

  const manifestDrifts = listManifestDrifts(
    manifest.contentHashes,
    releaseHashes,
  ).map((manifestKey) => ({
    relativePath: `.ai/.sdg-manifest.json: ${manifestKey}`,
    reason: `hash differs from ${releaseLabel}`,
  }));

  const extraFiles = listStrayFiles(projectRoot, releaseHashes).map(
    (relativePath) => ({
      relativePath: path.posix.join(
        ".ai/kit",
        relativePath.replaceAll("\\", "/"),
      ),
      reason: `not in ${releaseLabel}`,
    }),
  );

  const releaseDrifts = [...kitDrifts, ...manifestDrifts, ...extraFiles];
  return releaseDrifts;
}

function listManifestDrifts(contentHashes, releaseHashes) {
  const normalizedHashes = Object.fromEntries(
    Object.entries(contentHashes ?? {}).map(([manifestKey, hash]) => [
      manifestKey.replaceAll("\\", "/"),
      hash,
    ]),
  );

  const allKeys = new Set([
    ...Object.keys(normalizedHashes),
    ...Object.keys(releaseHashes),
  ]);

  const driftedKeys = [...allKeys].filter(
    (manifestKey) =>
      normalizedHashes[manifestKey] !== releaseHashes[manifestKey],
  );

  return driftedKeys;
}

/**
 * why: walking only the live tree reports what changed and never what is
 * absent, so a file the canon carries and the kit lost passed as in sync.
 */
function collectMissingFiles(sourceDirectory, liveDirectory, relativePrefix) {
  if (!fileSystem.existsSync(sourceDirectory)) {
    const emptyResult = [];
    return emptyResult;
  }

  const entries = fileSystem.readdirSync(sourceDirectory, {
    withFileTypes: true,
  });

  const gaps = [];

  for (const entry of entries) {
    const sourcePath = path.join(sourceDirectory, entry.name);
    const livePath = path.join(liveDirectory, entry.name);
    const relativePath = path.join(relativePrefix, entry.name);

    if (isPackageOnlyAsset(relativePath)) {
      continue;
    }

    if (entry.isDirectory()) {
      gaps.push(...collectMissingFiles(sourcePath, livePath, relativePath));
    } else if (entry.isFile() && !fileSystem.existsSync(livePath)) {
      gaps.push({ relativePath, reason: "missing in .ai/kit/" });
    }
  }

  return gaps;
}

function collectDriftedFiles(liveDirectory, sourceDirectory, relativePrefix) {
  if (!fileSystem.existsSync(liveDirectory)) {
    const emptyResult = [];
    return emptyResult;
  }

  const entries = fileSystem.readdirSync(liveDirectory, {
    withFileTypes: true,
  });

  const localDrifts = [];

  for (const entry of entries) {
    const relativePath = path.join(relativePrefix, entry.name);
    const livePath = path.join(liveDirectory, entry.name);
    const sourcePath = path.join(sourceDirectory, entry.name);

    if (isPackageOnlyAsset(relativePath)) {
      localDrifts.push({
        relativePath,
        reason: "belongs to the package, not the kit",
      });

      continue;
    }

    if (entry.isDirectory()) {
      const nestedDrifts = collectDriftedFiles(
        livePath,
        sourcePath,
        relativePath,
      );

      localDrifts.push(...nestedDrifts);
    } else if (entry.isFile()) {
      const fileDrift = checkFileDrift(livePath, sourcePath, relativePath);
      if (fileDrift !== null) {
        localDrifts.push(fileDrift);
      }
    }
  }

  return localDrifts;
}

function checkFileDrift(livePath, sourcePath, relativePath) {
  if (!fileSystem.existsSync(sourcePath)) {
    const missingDrift = { relativePath, reason: "missing in src/assets/" };
    return missingDrift;
  }

  const liveHash = hashFile(livePath);
  const sourceHash = hashFile(sourcePath);

  if (liveHash !== sourceHash) {
    const contentDrift = { relativePath, reason: "content differs" };
    return contentDrift;
  }

  return null;
}

function hashFile(filePath) {
  const content = fileSystem.readFileSync(filePath);
  const fileHash = crypto.createHash("sha256").update(content).digest("hex");
  return fileHash;
}

export const SyncChecker = {
  check: checkDrift,
  checkInstalled: checkInstalledKit,
  checkRouter: checkRouterDrift,
  checkRouterReach,
  judgeRouter,
};

bootstrapIfDirect(import.meta.url, async () => {
  const result = checkDrift();
  if (result.isFailure) {
    process.exit(1);
  }
});
