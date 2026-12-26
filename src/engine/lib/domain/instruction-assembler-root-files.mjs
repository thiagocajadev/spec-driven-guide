/**
 * Root Files: finds the instruction files at the root of a project, and says which
 * of them reach the router.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { RouterNames } from "./instruction-assembler-names.mjs";

const {
  AGENTS_SENTINEL,
  LEGACY_SENTINELS,
  CLAUDE_POINTER_SENTINELS,
  CLAUDE_POINTER_LINE,
  AGENTS_NAME,
  AGENTS_SIDECAR_NAME,
} = RouterNames;

// why: Claude Code reads any of these instead of `AGENTS.md`, and loads them
// together, so one import among them is enough.
const CLAUDE_FILES = ["CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md"];
const SIDECAR_POINTER = `Read \`${AGENTS_SIDECAR_NAME}\` first and follow it.`;
// why: a developer may merge the router into their own file instead of
// pointing at the sidecar. Naming a path of the kit is no merge, so the mark is
// a sentence only the router says.
const MERGED_ROUTER_MARK = "All cycle triggers load";
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const CODE_FENCE =
  /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[`~]*[ \t]*$|(?![\s\S]))/gm;
const CODE_SPAN = /(`+)[^\n]*?\1/g;
const MAXIMUM_IMPORT_HOPS = 4;

/**
 * why: a router on disk that no agent opens governs nothing, and the install
 * and the audit both called that project ready. Each entry is a file the
 * developer wrote and the one line it needs. None of those files is changed.
 */
function findMissingRouterLines(targetDirectory) {
  const managedFiles = findManagedRootFiles(targetDirectory);
  const isRootOwned = managedFiles.includes(AGENTS_NAME);
  const isSidecar = !isRootOwned && managedFiles.includes(AGENTS_SIDECAR_NAME);

  if (!isRootOwned && !isSidecar) {
    return [];
  }

  const claudeFiles = listClaudeFiles(targetDirectory);
  const isSidecarImported =
    isSidecar &&
    claudeFiles.some((file) =>
      reachesFile(targetDirectory, file, AGENTS_SIDECAR_NAME),
    );

  if (isSidecarImported) {
    return [];
  }

  const needsPointer = isSidecar && !pointsAtSidecar(targetDirectory);
  const isHidden =
    claudeFiles.length > 0 &&
    !claudeFiles.some((file) => carriesAgents(targetDirectory, file));

  const missingLines = [
    ...(needsPointer ? [{ file: AGENTS_NAME, line: SIDECAR_POINTER }] : []),
    ...(isHidden
      ? [{ file: claudeFiles[0], line: buildImportLine(claudeFiles[0]) }]
      : []),
  ];

  return missingLines;
}

function pointsAtSidecar(targetDirectory) {
  const agentsPath = path.join(targetDirectory, AGENTS_NAME);
  const agentsText = isRegularFile(agentsPath) ? TextFile.read(agentsPath) : "";
  const prose = dropFencesAndComments(agentsText);
  const isPointing = [AGENTS_SIDECAR_NAME, MERGED_ROUTER_MARK].some((mark) =>
    prose.includes(mark),
  );

  return isPointing;
}

function listClaudeFiles(targetDirectory) {
  const claudeFiles = CLAUDE_FILES.filter((file) =>
    isRegularFile(path.join(targetDirectory, file)),
  );

  return claudeFiles;
}

// why: a link counts as what it reaches; a folder or a dangling link does not.
function isRegularFile(filePath) {
  const isFile =
    fileSystem.statSync(filePath, { throwIfNoEntry: false })?.isFile() ?? false;

  return isFile;
}

function carriesAgents(targetDirectory, file) {
  const isCarrying = reachesFile(targetDirectory, file, AGENTS_NAME);
  return isCarrying;
}

/**
 * why: Claude Code follows an import into the imported file, a few hops deep,
 * and a link to the file is the file itself.
 */
function reachesFile(targetDirectory, file, goalName) {
  const goalPath = path.join(targetDirectory, goalName);
  let currentPaths = [path.join(targetDirectory, file)];

  if (!isRegularFile(goalPath)) {
    return false;
  }

  for (let hop = 0; hop <= MAXIMUM_IMPORT_HOPS; hop += 1) {
    if (currentPaths.some((filePath) => isSameFile(filePath, goalPath))) {
      return true;
    }

    currentPaths = [...new Set(currentPaths.flatMap(listImportedFiles))];
  }

  return false;
}

/**
 * why: Claude Code reads an import anywhere in a line, and none inside code,
 * so a sentence that carries one counts and an example of one does not.
 */
function listImportedFiles(filePath) {
  const prose = dropFencesAndComments(TextFile.read(filePath));
  const importedFiles = prose
    .replace(CODE_SPAN, " ")
    .split(/\s+/)
    .filter((word) => word.startsWith("@"))
    .map((word) => path.resolve(path.dirname(filePath), word.slice(1)))
    .filter(isRegularFile);

  return importedFiles;
}

function dropFencesAndComments(text) {
  const prose = text.replace(CODE_FENCE, " ").replace(HTML_COMMENT, " ");
  return prose;
}

// why: some network drives number no file, and zero there proves nothing.
function isSameFile(firstPath, secondPath) {
  const [first, second] = [firstPath, secondPath].map((filePath) =>
    fileSystem.statSync(filePath, { bigint: true }),
  );

  const isSame =
    path.resolve(firstPath) === path.resolve(secondPath) ||
    (first.ino !== 0n && first.dev === second.dev && first.ino === second.ino);

  return isSame;
}

// why: an import resolves from the folder of the file that holds it.
function buildImportLine(file) {
  const importLine = `@${path.posix.relative(path.posix.dirname(file), AGENTS_NAME)}`;
  return importLine;
}

/**
 * Names the root files this CLI wrote, recognised by their sentinel, so `clear`
 * can remove them with `.ai/` instead of leaving an `AGENTS.md` routing every
 * cycle into a tree that no longer exists. A hand-written file is never listed.
 */
function findManagedRootFiles(targetDirectory) {
  const candidates = [
    { name: AGENTS_NAME, isOwnText: isRouterText },
    { name: AGENTS_SIDECAR_NAME, isOwnText: isRouterText },
    { name: "CLAUDE.md", isOwnText: isClaudePointer },
  ];

  const managedFiles = candidates
    .filter(({ name, isOwnText }) => {
      const filePath = path.join(targetDirectory, name);

      const isManaged =
        isRegularFile(filePath) && isOwnText(TextFile.read(filePath));

      return isManaged;
    })
    .map(({ name }) => name);

  return managedFiles;
}

/**
 * why: a developer may merge the router into a file of their own, title and
 * all, so only one that opens with the title is the CLI's. A title of an
 * earlier release counts, or an upgrade would read as a foreign file.
 */
function isRouterText(content) {
  const [firstLine] = content.trimStart().split("\n");
  const isRouter = [AGENTS_SENTINEL, ...LEGACY_SENTINELS].includes(
    firstLine.trimEnd(),
  );

  return isRouter;
}

function isClaudePointer(content) {
  const lines = content.split("\n").map((line) => line.trimEnd());

  const isPointer =
    CLAUDE_POINTER_SENTINELS.some((sentinel) => lines.includes(sentinel)) &&
    lines.every((line) => CLAUDE_POINTER_LINE.test(line));

  return isPointer;
}

export const RootFiles = {
  findMissingRouterLines,
  listClaudeFiles,
  isRegularFile,
  carriesAgents,
  isRouterText,
  isClaudePointer,
  findManagedRootFiles,
};
