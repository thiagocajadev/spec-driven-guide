import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { InstructionAssembler } from "./instruction-assembler.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const ASSETS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../assets",
);

const FLAVORS_DIRECTORY = path.join(ASSETS, "instructions", "flavors");
const COMMANDS_DIRECTORY = path.join(ASSETS, "instructions", "commands");
const FAST_LANE_FILE = path.join(
  ASSETS,
  "instructions",
  "templates",
  "fast-lane.md",
);

const SHARED_PHASE_CODE_FILES = [
  path.join(ASSETS, "instructions", "templates", "workflow.md"),
  path.join(ASSETS, "skills", "code-style.md"),
];

const LOAD_NOW_LINE = /^> \*\*Load now\*\*:(.*)$/m;
const KIT_MARKDOWN_PATH = /`\.ai\/kit\/([^`\s]+\.md)`/g;
// why: the kit installs `instructions/commands/` as `commands/`, so a routed
// path names the installed tree; the source keeps the longer one.
const KIT_TO_SOURCE = [["commands/", "instructions/commands/"]];

/**
 * why: every routed cycle starts with the router plus the files its command
 * names on its "Load now" line, before a line of the project is read. Phase
 * CODE adds `code-style.md` and the flavor's principles. Both are measured on
 * the largest flavor, so the budgets hold for every install.
 */
function measurePhaseCodeLoad(flavor) {
  const routerBytes = measureRouter(flavor);

  const loadedFiles = [
    ...SHARED_PHASE_CODE_FILES,
    path.join(FLAVORS_DIRECTORY, flavor, "principles.md"),
  ];

  const loadBytes = routerBytes + sumFileBytes(loadedFiles);
  return loadBytes;
}

function measureRoutedLoad(prefix) {
  const routerBytes = Math.max(...listFlavors().map(measureRouter));

  const loadBytes = routerBytes + sumFileBytes(readRoutedFiles(prefix));
  return loadBytes;
}

/**
 * why: the lane replaces `workflow.md`, the command file and the END skills,
 * so what it loads is what a routine change costs before a line of code.
 */
function measureFastLaneLoad() {
  const routerBytes = Math.max(...listFlavors().map(measureRouter));

  const loadBytes = routerBytes + sumFileBytes([FAST_LANE_FILE]);
  return loadBytes;
}

function readRoutedFiles(prefix) {
  const commandPath = path.join(COMMANDS_DIRECTORY, `sdg-${prefix}.md`);
  const loadNowFiles = readLoadNowFiles(TextFile.read(commandPath));

  const routedFiles = [commandPath, ...loadNowFiles];
  return routedFiles;
}

function listFlavors() {
  const flavors = fileSystem
    .readdirSync(FLAVORS_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  return flavors;
}

function measureRouter(flavor) {
  const routerText = InstructionAssembler.buildMasterInstructions({ flavor });

  const routerBytes = Buffer.byteLength(routerText, "utf8");
  return routerBytes;
}

function sumFileBytes(filePaths) {
  const totalBytes = filePaths.reduce(
    (total, filePath) => total + fileSystem.statSync(filePath).size,
    0,
  );

  return totalBytes;
}

/**
 * why: a script the line runs (`recall-backlog.mjs`) is not loaded, and its
 * output has its own cap, so only the markdown files count.
 */
function readLoadNowFiles(commandText) {
  const loadNowText = commandText.match(LOAD_NOW_LINE)?.[1] ?? "";

  const sourcePaths = [...loadNowText.matchAll(KIT_MARKDOWN_PATH)].map(
    (match) => path.join(ASSETS, mapKitToSource(match[1])),
  );

  return sourcePaths;
}

function mapKitToSource(kitRelativePath) {
  const mapping = KIT_TO_SOURCE.find(([kitPrefix]) =>
    kitRelativePath.startsWith(kitPrefix),
  );

  const sourcePath = mapping
    ? `${mapping[1]}${kitRelativePath.slice(mapping[0].length)}`
    : kitRelativePath;

  return sourcePath;
}

export const LoadMeasure = {
  measurePhaseCodeLoad,
  measureRoutedLoad,
  measureFastLaneLoad,
  readRoutedFiles,
  listFlavors,
  readLoadNowFiles,
};
