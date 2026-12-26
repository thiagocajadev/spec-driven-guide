/**
 * Agent Config: writes `AGENTS.md`, or its sidecar beside one the developer wrote,
 * and takes out what earlier releases left.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { RouterNames } from "./instruction-assembler-names.mjs";
import { RootFiles } from "./instruction-assembler-root-files.mjs";

const { AGENTS_SIDECAR_NAME } = RouterNames;
const {
  findMissingRouterLines,
  listClaudeFiles,
  isRegularFile,
  carriesAgents,
  isRouterText,
  isClaudePointer,
} = RootFiles;

/**
 * Writes the one agent config, `AGENTS.md` at the repo root, where Claude Code,
 * Codex, Cursor, Copilot and the rest discover it natively.
 *
 * Returns the outcome per file so the caller can warn the developer about a
 * sidecar or a Claude Code file that hides the governance: `missingLines`
 * names each file that needs a line, and the line, or is empty.
 */
function writeAgentConfig(targetDirectory, content) {
  const agentsOutcome = writeRouterFile(
    path.join(targetDirectory, "AGENTS.md"),
    content,
  );

  // A foreign AGENTS.md still gets the governance, just under another name.
  if (agentsOutcome === "foreign") {
    const sidecarPath = path.join(targetDirectory, AGENTS_SIDECAR_NAME);
    fileSystem.writeFileSync(sidecarPath, content);
  }

  removeLegacyAgentsFile(targetDirectory);
  const claudeOutcome = reconcileClaudeFiles(targetDirectory);

  const configOutcome = {
    agents: agentsOutcome,
    claude: claudeOutcome,
    missingLines: findMissingRouterLines(targetDirectory),
  };

  return configOutcome;
}

/**
 * Removes the pointer an earlier release wrote, and classifies the Claude Code
 * files the developer wrote: with an import of `AGENTS.md` in one of them they
 * carry the governance, with none they hide it. None of them is changed.
 *
 * The outcome is `absent`, `removed`, `imports`, or `shadowing`. A removed
 * pointer can leave another file that hides it, so the lines still missing are
 * read apart, by `findMissingRouterLines`.
 */
function reconcileClaudeFiles(targetDirectory) {
  const isPointerRemoved = removeClaudePointer(targetDirectory);
  if (isPointerRemoved) {
    return "removed";
  }

  const claudeFiles = listClaudeFiles(targetDirectory);
  const isGoverned = claudeFiles.some((file) =>
    carriesAgents(targetDirectory, file),
  );

  const foreignOutcome = isGoverned ? "imports" : "shadowing";
  const outcome = claudeFiles.length === 0 ? "absent" : foreignOutcome;
  return outcome;
}

function removeClaudePointer(targetDirectory) {
  const claudePath = path.join(targetDirectory, "CLAUDE.md");
  const isPointer =
    isRegularFile(claudePath) && isClaudePointer(TextFile.read(claudePath));

  if (isPointer) {
    fileSystem.rmSync(claudePath);
  }

  return isPointer;
}

/**
 * Deletes the pre-root copy at `.ai/skills/AGENTS.md`, left behind when a
 * project upgrades. Two copies is the drift this move exists to prevent.
 * Only a copy carrying our sentinel is removed.
 */
function removeLegacyAgentsFile(targetDirectory) {
  const legacyPath = path.join(targetDirectory, ".ai", "skills", "AGENTS.md");
  if (!fileSystem.existsSync(legacyPath)) {
    return;
  }

  const legacyContent = TextFile.read(legacyPath);
  if (!isRouterText(legacyContent)) {
    return;
  }

  fileSystem.rmSync(legacyPath);
}

/**
 * Writes the router over a file the CLI owns, which is one that opens with its
 * title. Any other belongs to the developer and is never touched.
 *
 * Returns \`written\`, \`unchanged\`, or \`foreign\`.
 */
function writeRouterFile(filePath, content) {
  if (!fileSystem.existsSync(filePath)) {
    fileSystem.writeFileSync(filePath, content);

    const createdOutcome = "written";
    return createdOutcome;
  }

  const existingContent = TextFile.read(filePath);

  if (!isRouterText(existingContent)) {
    const foreignOutcome = "foreign";
    return foreignOutcome;
  }

  if (existingContent === content) {
    const idempotentOutcome = "unchanged";
    return idempotentOutcome;
  }

  TextFile.write(filePath, content, TextFile.readFormat(filePath));

  const rewrittenOutcome = "written";
  return rewrittenOutcome;
}

export const AgentConfig = {
  writeAgentConfig,
};
