/**
 * Sync Manifest: what a missing, unreadable or incomplete manifest means for the
 * kit, and how to repair it.
 */

import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";

const { MANIFEST_STATE } = ManifestUtils;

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

export const SyncManifest = {
  INCOMPLETE_MANIFEST_STATE,
  MANIFEST_REPAIR,
  describeManifestProblem,
  isCompleteManifest,
};
