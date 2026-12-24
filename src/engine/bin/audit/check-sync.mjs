import fileSystem from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

import { FsUtils } from "../../lib/core/fs-utils.mjs";
import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { InstructionAssembler } from "../../lib/domain/instruction-assembler.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const { bootstrapIfDirect, isMaintainerMode } = FsUtils;
const { computeHashes, inspectManifest, isPackageOnlyAsset, MANIFEST_STATE } =
  ManifestUtils;
const { success, fail } = ResultUtils;
const { listStrayFiles, resolveKitDirectory, verifyAgainstManifest } =
  KitEmission;
const {
  buildMasterInstructions,
  findManagedRootFiles,
  findMissingRouterLines,
} = InstructionAssembler;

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

const ROUTER_FILES = ["AGENTS.md", "AGENTS.sdg.md"];

const MISSING_MANIFEST = {
  code: "MANIFEST_MISSING",
  problem: ".ai/.sdg-manifest.json is missing",
};

const UNREADABLE_MANIFEST = {
  code: "MANIFEST_UNREADABLE",
  problem: ".ai/.sdg-manifest.json does not parse as JSON",
};

/**
 * why: a manifest that parses but names no pin or no selections is as
 * unreadable to both checks as one that does not parse: there is no release
 * to compare the kit with and no router to rebuild.
 */
const INCOMPLETE_MANIFEST = {
  code: "MANIFEST_UNREADABLE",
  problem: ".ai/.sdg-manifest.json lacks sdgAgentVersion or selections",
};

const INCOMPLETE_MANIFEST_STATE = "incomplete";

const MANIFEST_REPAIR =
  "bring it back from the base branch (`git checkout <base-branch> -- .ai/.sdg-manifest.json`), then audit again";

const LEGACY_PATH_PATTERN = /\.ai\/(skills|instructions|commands|tooling)\//;

const REFERENCE_SCAN_ROOTS = ["src/assets", "docs", "README.md"];

/**
 * why: these documents have to name the old layout. Three describe what earlier
 * versions did, and rewriting a record to match the present is how a record
 * stops being one; the v10 guide has to print the paths a reader is about to
 * untrack. They are named here so the scan stays a guard instead of a reason to
 * falsify history or to break the instructions that depend on the old names.
 */
const RECORD_FILES = new Set([
  path.join("docs", "CHANGELOG-archive.md"),
  path.join("docs", "guides", "MIGRATION-v8.md"),
  path.join("docs", "guides", "MIGRATION-v10.md"),
  path.join("docs", "ROADMAP.md"),
]);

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

function describeManifestProblem(manifestState) {
  const problemsByState = {
    [MANIFEST_STATE.absent]: MISSING_MANIFEST,
    [INCOMPLETE_MANIFEST_STATE]: INCOMPLETE_MANIFEST,
  };

  const manifestProblem = problemsByState[manifestState] ?? UNREADABLE_MANIFEST;
  return manifestProblem;
}

function isCompleteManifest(manifest) {
  const hasPin =
    typeof manifest?.sdgAgentVersion === "string" &&
    manifest.sdgAgentVersion !== "";

  const hasSelections =
    typeof manifest?.selections === "object" &&
    manifest.selections !== null &&
    !Array.isArray(manifest.selections);

  const isComplete = hasPin && hasSelections;
  return isComplete;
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

function reportMissingKit(rebuildCommand) {
  console.error("\n  ❌ .ai/kit/ is missing, so there is nothing to compare.");
  console.error(`      Rebuild it with: ${rebuildCommand}\n`);

  const missingKit = fail({ message: "KIT_MISSING" });
  return missingKit;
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

/**
 * why: the files that describe the tree are text an agent reads and follows, so
 * a path the move under `.ai/kit/` left behind resolves to nothing with no error
 * raised anywhere. Only a scan catches that, and only here: `src/assets` and
 * `docs` ship with this repository and never with an install.
 */
function collectLegacyReferences() {
  const offenders = [];

  for (const scanRoot of REFERENCE_SCAN_ROOTS) {
    const absoluteRoot = path.join(PROJECT_ROOT, scanRoot);
    scanForLegacyReferences(absoluteRoot, scanRoot, offenders);
  }

  return offenders;
}

function scanForLegacyReferences(absolutePath, relativePath, offenders) {
  if (!fileSystem.existsSync(absolutePath)) {
    return;
  }

  if (RECORD_FILES.has(relativePath)) {
    return;
  }

  const stats = fileSystem.statSync(absolutePath);

  if (stats.isDirectory()) {
    scanDirectoryForLegacyReferences(absolutePath, relativePath, offenders);
    return;
  }

  const isScannableFile = /\.(md|mjs|json)$/.test(relativePath);
  if (!isScannableFile) {
    return;
  }

  const lines = TextFile.read(absolutePath).split("\n");

  for (const [lineIndex, line] of lines.entries()) {
    if (LEGACY_PATH_PATTERN.test(line)) {
      offenders.push(`${relativePath}:${lineIndex + 1}`);
    }
  }
}

function scanDirectoryForLegacyReferences(
  absolutePath,
  relativePath,
  offenders,
) {
  const entries = fileSystem.readdirSync(absolutePath);

  for (const entryName of entries) {
    scanForLegacyReferences(
      path.join(absolutePath, entryName),
      path.join(relativePath, entryName),
      offenders,
    );
  }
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

function reportResult(drifts, legacyReferences, repairCommand = null) {
  if (legacyReferences.length > 0) {
    const legacyFailure = reportLegacyReferences(legacyReferences);
    return legacyFailure;
  }

  if (drifts.length === 0) {
    console.log("\n  ✅ .ai/kit/ is in sync with its source\n");

    const syncOk = success();
    return syncOk;
  }

  console.error("\n  ❌ Drift detected: .ai/kit/ differs from its source:\n");

  for (const drift of drifts) {
    console.error(`     ${drift.relativePath} (${drift.reason})`);
  }

  const repairLine = repairCommand
    ? `Repair it with \`${repairCommand}\`, then review \`git diff -- .ai/kit\``
    : "Re-run `npx spec-driven-guide init` to regenerate it";

  console.error(
    `\n  Fix: .ai/kit/ is never edited by hand. ${repairLine}; a change it needs belongs in its source, \`src/assets/\` of spec-driven-guide.\n`,
  );

  const driftFailure = fail({ message: "SYNC_DRIFT", count: drifts.length });
  return driftFailure;
}

function reportLegacyReferences(legacyReferences) {
  console.error(
    `\n  ❌ ${legacyReferences.length} reference(s) still point outside .ai/kit/:\n`,
  );

  for (const offender of legacyReferences) {
    console.error(`     ${offender}`);
  }

  console.error(
    "\n  Fix: rewrite them under `.ai/kit/`. An agent follows a stale path into nothing, silently.\n",
  );

  const legacyFailure = fail({
    message: "LEGACY_PATH_REFERENCE",
    count: legacyReferences.length,
  });

  return legacyFailure;
}

/**
 * why: the router is the one file every agent loads on every turn, and the kit
 * comparison never reads it, so a pull request that dropped an `→ STOP` or
 * the Persistence Policy from `AGENTS.md` left the audit green. The router is
 * a pure function of the manifest's selections, so the check rebuilds it and
 * compares. A manifest written by another version describes another router:
 * that comparison would blame the project for the upgrade, so it is skipped
 * and says why.
 */
function checkRouterDrift(projectRoot = PROJECT_ROOT) {
  const { manifest, state } = inspectManifest(projectRoot);
  const isKitPresent = fileSystem.existsSync(resolveKitDirectory(projectRoot));
  const managedFiles = findManagedRootFiles(projectRoot);

  const routerName =
    ROUTER_FILES.find((name) => managedFiles.includes(name)) ?? null;

  const routerContent = routerName
    ? TextFile.read(path.join(projectRoot, routerName))
    : null;

  const routerVerdict = judgeRouter({
    manifest,
    manifestState: state,
    isKitPresent,
    packageVersion: packageJson.version,
    routerName,
    routerContent,
    buildRouter: buildMasterInstructions,
  });

  return routerVerdict;
}

/**
 * why: a router that matches its canon still governs nothing when a file the
 * developer wrote stands in front of it, and the audit called that compliant.
 */
function checkRouterReach(projectRoot = PROJECT_ROOT) {
  const managedFiles = findManagedRootFiles(projectRoot);
  const hasRouter = ROUTER_FILES.some((name) => managedFiles.includes(name));

  if (!hasRouter) {
    const noRouter = skipRouter("skipped: no router of the guide to reach");
    return noRouter;
  }

  const missingLines = findMissingRouterLines(projectRoot);
  const isReached = missingLines.length === 0;
  const lineList = missingLines
    .map(({ file, line }) => `add "${line}" at the top of ${file}`)
    .join(", and ");

  const reachVerdict = {
    isFailure: !isReached,
    reason: isReached
      ? "no file of the project hides the guide"
      : `an agent does not read the guide: ${lineList}`,
  };

  return reachVerdict;
}

/**
 * why: without a manifest, or with one that names no pin or no selections, the
 * router has no canon to be compared with, so a pull request that removed or
 * broke the manifest skipped this check too. With
 * the kit on disk that is a failure, named apart from a router that drifted.
 */
function judgeRouter({
  manifest,
  manifestState = MANIFEST_STATE.absent,
  isKitPresent = false,
  packageVersion,
  routerName,
  routerContent,
  buildRouter,
}) {
  if (isKitPresent && !isCompleteManifest(manifest)) {
    const { problem } = describeManifestProblem(
      manifest ? INCOMPLETE_MANIFEST_STATE : manifestState,
    );

    const manifestFailure = {
      isFailure: true,
      reason: `.ai/kit/ is on disk, but ${problem}; ${MANIFEST_REPAIR}`,
    };

    return manifestFailure;
  }

  if (!manifest?.selections) {
    const noManifest = skipRouter("skipped: no manifest");
    return noManifest;
  }

  if (manifest.sdgAgentVersion !== packageVersion) {
    const otherVersion = skipRouter(
      `skipped: installed by v${manifest.sdgAgentVersion}, audited by v${packageVersion}; run init to compare`,
    );

    return otherVersion;
  }

  if (routerName === null) {
    const noRouter = {
      isFailure: true,
      reason: "no AGENTS.md carries the governance; run init",
    };

    return noRouter;
  }

  const expectedLines = buildRouter(manifest.selections).split("\n");
  // why: a consumer checkout with `core.autocrlf` turns every line into a
  // false drift; the router's text is what is compared, not its line endings.
  const actualLines = TextFile.normalize(routerContent).split("\n");
  const lineCount = Math.max(expectedLines.length, actualLines.length);

  const differingIndex = Array.from(
    { length: lineCount },
    (_, index) => index,
  ).find((index) => expectedLines[index] !== actualLines[index]);

  const routerVerdict =
    differingIndex === undefined
      ? { isFailure: false, reason: `${routerName} matches its canon` }
      : {
          isFailure: true,
          reason: `${routerName}:${differingIndex + 1} differs from its canon; run init to regenerate it`,
        };

  return routerVerdict;
}

function skipRouter(reason) {
  const skippedVerdict = { isFailure: false, isSkipped: true, reason };
  return skippedVerdict;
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
