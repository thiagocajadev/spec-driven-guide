/**
 * Instruction Assembler: Builds and writes the final master instructions.
 * Assembles agent config files and the project manifest.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { ManifestUtils } from "./manifest-utils.mjs";
import { FsUtils } from "../core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { KitSources } from "./instruction-assembler-sources.mjs";
import { RouterNames } from "./instruction-assembler-names.mjs";
import { RouterText } from "./instruction-assembler-router.mjs";
import { BacklogFiles } from "./instruction-assembler-backlog.mjs";
import { RootFiles } from "./instruction-assembler-root-files.mjs";
import { AgentConfig } from "./instruction-assembler-agent-config.mjs";
import { GitignoreBlock } from "./instruction-assembler-gitignore.mjs";
import { ToolingAssets } from "./instruction-assembler-tooling.mjs";

const { computeHashes, loadManifest } = ManifestUtils;
const { writeJson } = FsUtils;
const { SOURCE_INSTRUCTIONS } = KitSources;
const { AGENTS_SIDECAR_NAME } = RouterNames;
const { buildMasterInstructions } = RouterText;
const { writeBacklogFiles } = BacklogFiles;
const { findMissingRouterLines, findManagedRootFiles } = RootFiles;
const { writeAgentConfig } = AgentConfig;
const { writeGitignore } = GitignoreBlock;
const { writeAutomationScripts, removeDeadKitScripts, writeToolingAssets } =
  ToolingAssets;

/**
 * Writes the .sdg-manifest.json with content hashes for future diff checks.
 *
 * why: the manifest is the one file the consumer keeps in git, so a field that
 * moves on every run makes the install report a change when nothing changed,
 * which is the diff a reviewer learns to skip. The stamp is carried forward
 * whenever version, selections and hashes all match what the file already holds.
 *
 * why: the team shares this file, so the name of a person stays out.
 * `partner` is where earlier releases wrote it.
 *
 * why: a manifest that could not be written leaves the old version on record, so
 * the error stands and the command does not say it updated.
 */
function writeManifest(targetDirectory, selections, packageVersion) {
  const teamSelections = { ...selections };
  delete teamSelections.partner;

  const substance = {
    sdgAgentVersion: packageVersion,
    selections: teamSelections,
    contentHashes: computeHashes(SOURCE_INSTRUCTIONS),
  };

  const previousManifest = loadManifest(targetDirectory);
  const generatedAt = resolveGeneratedStamp(previousManifest, substance);

  const manifest = { generatedAt, ...substance };
  const aiDirectory = path.join(targetDirectory, ".ai");
  fileSystem.mkdirSync(aiDirectory, { recursive: true });

  const manifestPath = path.join(aiDirectory, ".sdg-manifest.json");

  const originalContent = fileSystem.existsSync(manifestPath)
    ? TextFile.read(manifestPath)
    : null;

  writeJson(manifestPath, manifest, originalContent);
}

function resolveGeneratedStamp(previousManifest, substance) {
  const previousStamp = previousManifest?.generatedAt;

  if (!previousStamp) {
    const firstStamp = new Date().toISOString();
    return firstStamp;
  }

  const previousSubstance = {
    sdgAgentVersion: previousManifest.sdgAgentVersion,
    selections: previousManifest.selections,
    contentHashes: previousManifest.contentHashes,
  };

  const isUnchanged =
    JSON.stringify(previousSubstance) === JSON.stringify(substance);

  if (isUnchanged) {
    return previousStamp;
  }

  const refreshedStamp = new Date().toISOString();
  return refreshedStamp;
}

export const InstructionAssembler = {
  AGENTS_SIDECAR_NAME,
  buildMasterInstructions,
  writeAgentConfig,
  findManagedRootFiles,
  findMissingRouterLines,
  writeBacklogFiles,
  writeGitignore,
  writeManifest,
  writeAutomationScripts,
  removeDeadKitScripts,
  writeToolingAssets,
};
