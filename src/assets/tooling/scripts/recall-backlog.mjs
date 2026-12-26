#!/usr/bin/env node
/**
 * recall-backlog: prints the `learned.md`, `troubleshoot.md` and `tasks.md`
 * entries that mention the files a request touches. Of the queue in `tasks.md`
 * it also prints the titles of the other items, so nobody opens the file to see
 * whether the request already waits there.
 *
 * Usage: node .ai/kit/tooling/scripts/recall-backlog.mjs <path> [<path>...]
 *
 * An entry matches a path when it names the same path, a directory that holds
 * it (`src/engine/` or a bare `hooks/`), a file inside it (when the path is a
 * directory), or its bare file name. A bare name such as `index.mjs` or
 * `package.json` matches every path that ends in it, which costs precision
 * and never a missed entry. An absolute path is read relative to the project.
 *
 * With no match and an empty queue the script prints one line that says so and
 * exits 0: an empty recall is an answer, not a failure. The output is capped at 2 KB, so a recall can never
 * flood the context: whole entries first, in file order, then the first line
 * of each entry that did not fit, then the count of any still left out.
 */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { TextFile } from "./text-file.mjs";

const BACKLOG_DIRECTORY = path.join(".ai", "backlog");
const QUEUE_FILE = "tasks.md";
const BACKLOG_FILES = ["learned.md", "troubleshoot.md", QUEUE_FILE];
const QUEUE_SECTION = /^## Backlog\s*$([\s\S]*?)(?=^#{1,3} |(?![\s\S]))/m;
const QUEUE_TITLE_LIMIT = 5;
const OUTPUT_BUDGET_BYTES = 2048;
const TITLE_RESERVE_BYTES = 500;
const FOOTER_RESERVE_BYTES = 100;
const TITLE_MAX_CHARACTERS = 100;
const ENTRY_START = /^- /;
const SECTION_START = /^#/;
const PATH_CHARACTERS = /[^\p{L}\p{M}\p{N}_@./*-]+/u;
const FILE_EXTENSION = /\.[A-Za-z]\w*$/;
// why: `Dockerfile` and `Makefile` have no extension; the capital keeps a word
// of the prose, such as "build", from reading as the file `scripts/build`.
const BARE_FILE_NAME = /^\p{Lu}[\p{L}\p{N}_-]*$/u;
const TITLES_HEADING =
  "\nAlso matching, first line only (recall one path at a time for the whole entry):\n";
const USAGE =
  "Usage: node .ai/kit/tooling/scripts/recall-backlog.mjs <path> [<path>...]\n";

function run() {
  printRecallFromCommandLine();
}

function printRecallFromCommandLine() {
  printRecall(process.argv.slice(2), process.cwd());
}

function printRecall(queries, rootDirectory) {
  const usableQueries = queries.map(normalizePath).filter(Boolean);

  if (usableQueries.length === 0) {
    process.stderr.write(USAGE);
    process.exitCode = 1;
    return;
  }

  const backlogTexts = readBacklogTexts(rootDirectory);
  const output = recallEntries({ backlogTexts, queries, rootDirectory });

  process.stdout.write(output);
}

function readBacklogTexts(rootDirectory) {
  const backlogTexts = Object.fromEntries(
    BACKLOG_FILES.map((fileName) => {
      const filePath = path.join(rootDirectory, BACKLOG_DIRECTORY, fileName);
      const text = fileSystem.existsSync(filePath)
        ? TextFile.read(filePath)
        : "";

      const backlogText = [fileName, text];
      return backlogText;
    }),
  );

  return backlogTexts;
}

/**
 * why: pure over the texts, so the test feeds a fixture backlog and reads the
 * exact output the agent would read.
 */
function recallEntries({ backlogTexts, queries, rootDirectory = "." }) {
  const normalizedQueries = queries
    .map((query) => relativeToRoot(query, rootDirectory))
    .map(normalizePath)
    .filter(Boolean);

  const matches = Object.entries(backlogTexts).flatMap(([fileName, text]) =>
    splitEntries(text)
      .filter((entry) => mentionsAnyQuery(entry, normalizedQueries))
      .map((entry) => ({ fileName, entry })),
  );

  const queueNote = describeQueue({ backlogTexts, matches });
  const recallBudget = OUTPUT_BUDGET_BYTES - byteLength(queueNote);

  const output = formatWithinBudget(matches, recallBudget) + queueNote;
  return output;
}

/**
 * why: an agent told to leave the queue closed opened it in half of the runs. A
 * line that says the queue was read, with what is in it, leaves no reason to.
 */
function describeQueue({ backlogTexts, matches }) {
  const queueText = backlogTexts[QUEUE_FILE];

  if (!queueText) {
    return "";
  }

  const matchedEntries = matches.map(({ entry }) => entry);
  const otherItems = splitEntries(
    queueText.match(QUEUE_SECTION)?.[1] ?? "",
  ).filter((item) => !matchedEntries.includes(item));

  if (otherItems.length === 0) {
    const emptyNote = `\n${QUEUE_FILE} was read: no other item waits in the queue.\n`;
    return emptyNote;
  }

  const titles = otherItems.slice(0, QUEUE_TITLE_LIMIT).map(readTitle);
  const hiddenCount = otherItems.length - titles.length;
  const hiddenLine = hiddenCount === 0 ? [] : [`and ${hiddenCount} more`];
  const heading = `\n${QUEUE_FILE} was read. Other items in the queue, titles only:`;

  const note = `${[heading, ...titles, ...hiddenLine].join("\n")}\n`;
  return note;
}

function relativeToRoot(query, rootDirectory) {
  const relativeQuery = path.isAbsolute(query)
    ? path.relative(path.resolve(rootDirectory), query)
    : query;

  return relativeQuery;
}

function splitEntries(text) {
  const entries = [];
  let currentLines = null;

  for (const line of text.split("\n")) {
    if (ENTRY_START.test(line)) {
      currentLines = [line];
      entries.push(currentLines);
    } else if (SECTION_START.test(line)) {
      currentLines = null;
    } else if (currentLines !== null) {
      currentLines.push(line);
    }
  }

  const entryTexts = entries.map((lines) => lines.join("\n").trimEnd());
  return entryTexts;
}

function mentionsAnyQuery(entry, queries) {
  const places = entry
    .replaceAll("\\", "/")
    .split(PATH_CHARACTERS)
    .map(readPlace)
    .filter(
      (place) =>
        place.path.includes("/") ||
        place.isDirectory ||
        FILE_EXTENSION.test(place.path) ||
        BARE_FILE_NAME.test(place.path),
    );

  const isMentioned = places.some((place) =>
    queries.some((query) => isSamePlace(place, query)),
  );

  return isMentioned;
}

function readPlace(token) {
  const place = {
    path: normalizePath(token),
    isDirectory: /[\p{L}\p{M}\p{N}_@-]\/$/u.test(token),
  };

  return place;
}

function isSamePlace(place, query) {
  const token = place.path;
  const isNested = token.includes("/");
  const queryDirectories = query.split("/").slice(0, -1);

  const isSamePath = token === query;
  const isHoldingDirectory = isNested && query.startsWith(`${token}/`);
  const isBareDirectory =
    !isNested && place.isDirectory && queryDirectories.includes(token);

  const isQueryDirectory = token.startsWith(`${query}/`);
  const isBareTokenName =
    !isNested && !place.isDirectory && token === baseName(query);

  const isBareQueryName = !query.includes("/") && baseName(token) === query;

  const isSame =
    isSamePath ||
    isHoldingDirectory ||
    isBareDirectory ||
    isQueryDirectory ||
    isBareTokenName ||
    isBareQueryName;

  return isSame;
}

function normalizePath(rawPath) {
  const normalized = rawPath
    .normalize("NFC")
    .replaceAll("\\", "/")
    .replace(/^\.\//, "")
    .replace(/[./]+$/, "");

  return normalized;
}

function baseName(normalizedPath) {
  const name = normalizedPath.split("/").at(-1);
  return name;
}

/**
 * why: the cap protects the context the recall exists to save, and a real
 * troubleshooting entry runs past a kilobyte. So whole entries fill the room
 * left after a reserve, in file order, and every entry after the first that
 * does not fit is listed by its first line, so the agent knows it exists and
 * can recall it alone. Only when even the titles overflow is a count left.
 */
function formatWithinBudget(matches, budgetBytes = OUTPUT_BUDGET_BYTES) {
  const entryBudget = budgetBytes - TITLE_RESERVE_BYTES - FOOTER_RESERVE_BYTES;
  const titleBudget = budgetBytes - FOOTER_RESERVE_BYTES;

  const wholeCount = countWholeEntries(matches, entryBudget);
  const wholeText = formatWholeEntries(matches.slice(0, wholeCount));
  const rest = matches.slice(wholeCount);

  const titleLines = [];
  let usedBytes = byteLength(wholeText) + byteLength(TITLES_HEADING);

  for (const { entry } of rest) {
    const titleLine = `${readTitle(entry)}\n`;

    if (usedBytes + byteLength(titleLine) > titleBudget) {
      break;
    }

    titleLines.push(titleLine);
    usedBytes += byteLength(titleLine);
  }

  const hiddenCount = rest.length - titleLines.length;
  const titlesText =
    titleLines.length === 0 ? "" : TITLES_HEADING + titleLines.join("");

  const footer =
    hiddenCount === 0
      ? ""
      : `\n${hiddenCount} more matching entries left out by the 2 KB cap; recall one path at a time.\n`;

  const output = wholeText + titlesText + footer;
  return output;
}

function countWholeEntries(matches, entryBudget) {
  let usedBytes = 0;
  let wholeCount = 0;

  for (const match of matches) {
    const pieceBytes = byteLength(formatWholeEntries([match]));

    if (usedBytes + pieceBytes > entryBudget) {
      break;
    }

    usedBytes += pieceBytes;
    wholeCount += 1;
  }

  return wholeCount;
}

function formatWholeEntries(matches) {
  let currentFile = null;
  const pieces = [];

  for (const { fileName, entry } of matches) {
    const heading = fileName === currentFile ? "" : `\n${fileName}\n`;
    pieces.push(`${heading}${entry}\n`);
    currentFile = fileName;
  }

  const wholeText = pieces.join("").replace(/^\n/, "");
  return wholeText;
}

function readTitle(entry) {
  const firstLine = entry.split("\n")[0];

  const title =
    firstLine.length > TITLE_MAX_CHARACTERS
      ? `${firstLine.slice(0, TITLE_MAX_CHARACTERS)} …`
      : firstLine;

  return title;
}

function byteLength(text) {
  const bytes = Buffer.byteLength(text, "utf8");
  return bytes;
}

export const RecallBacklog = {
  OUTPUT_BUDGET_BYTES,
  recallEntries,
  splitEntries,
  normalizePath,
  mentionsAnyQuery,
  isSamePlace,
  formatWithinBudget,
  readTitle,
  run,
};

function isDirectInvocation() {
  if (!process.argv[1]) {
    const noEntry = false;
    return noEntry;
  }

  const currentFile = fileURLToPath(import.meta.url);
  const entryFile = fileSystem.realpathSync(path.resolve(process.argv[1]));

  const isEntry = currentFile === entryFile;
  return isEntry;
}

if (isDirectInvocation()) {
  run();
}
