/**
 * Install Selections: what an install runs with, from what the caller stated,
 * what the last install recorded and the defaults, in that order.
 */

import path from "node:path";

import { FsUtils } from "../core/fs-utils.mjs";
import { ResultUtils } from "../core/result-utils.mjs";

const { getDirectories, getDirname } = FsUtils;
const { success, fail } = ResultUtils;

const FLAVORS_DIRECTORY = path.join(
  getDirname(import.meta.url),
  "../../..",
  "assets",
  "instructions",
  "flavors",
);

// why: the plugin and every earlier `init --quick` record this mode, so the
// manifest comes out the same whichever door installed the kit.
const DEFAULT_SELECTIONS = Object.freeze({
  mode: "quick",
  flavor: "lite",
  track: null,
  bump: true,
  autoUpdate: true,
});

/**
 * why: the kit is committed, so a re-install that falls back to a default
 * changes the project with nothing to show why. Whatever the caller left
 * unstated is taken from the manifest, which is what lets a clone rebuild the
 * tree its commit pinned. A stated answer always wins: the developer is
 * changing it on purpose.
 */
function resolveSelections(statedSelections, recordedSelections) {
  const baseSelections = recordedSelections
    ? fillRecorded(recordedSelections)
    : DEFAULT_SELECTIONS;

  const selections = { ...baseSelections, ...keepStated(statedSelections) };

  const availableFlavors = getDirectories(FLAVORS_DIRECTORY);

  if (!availableFlavors.includes(selections.flavor)) {
    const unknownFlavor = fail(
      `Unknown flavor: "${selections.flavor}". Available: ${availableFlavors.join(", ")}. No file was written.`,
      "INVALID_FLAVOR",
    );

    return unknownFlavor;
  }

  const resolution = success(selections);
  return resolution;
}

// why: the recorded keys keep their order and no other key joins them, so a
// `restore` writes back the manifest it read. The three filled here are the
// ones an install cannot run without.
function fillRecorded(recordedSelections) {
  const selections = {
    ...recordedSelections,
    flavor: recordedSelections.flavor ?? DEFAULT_SELECTIONS.flavor,
    bump: recordedSelections.bump ?? DEFAULT_SELECTIONS.bump,
    autoUpdate: recordedSelections.autoUpdate ?? DEFAULT_SELECTIONS.autoUpdate,
  };

  return selections;
}

function keepStated(selections) {
  const statedEntries = Object.entries(selections).filter(
    ([, value]) => value !== null && value !== undefined,
  );

  const statedSelections = Object.fromEntries(statedEntries);
  return statedSelections;
}

export const InstallSelections = {
  resolveSelections,
};
