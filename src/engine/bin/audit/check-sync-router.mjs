/**
 * Sync Router: checks that the router is the one the kit would write, and that every
 * instruction file of the project reaches it.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { InstructionAssembler } from "../../lib/domain/instruction-assembler.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { SyncManifest } from "./check-sync-manifest.mjs";

const { inspectManifest, MANIFEST_STATE } = ManifestUtils;
const { resolveKitDirectory } = KitEmission;
const {
  buildMasterInstructions,
  findManagedRootFiles,
  findMissingRouterLines,
} = InstructionAssembler;
const {
  INCOMPLETE_MANIFEST_STATE,
  MANIFEST_REPAIR,
  describeManifestProblem,
  isCompleteManifest,
} = SyncManifest;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");
const PROJECT_ROOT = process.cwd();

const ROUTER_FILES = ["AGENTS.md", "AGENTS.sdg.md"];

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

export const SyncRouter = {
  checkRouterDrift,
  checkRouterReach,
  judgeRouter,
};
