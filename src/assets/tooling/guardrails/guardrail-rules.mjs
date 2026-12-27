/**
 * Guardrail Rules: reads the table of `.ai/backlog/guardrails.md`, where the
 * developer says which action waits for their ok.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { TextFile } from "../scripts/text-file.mjs";

const BACKLOG_FOLDER = path.join(".ai", "backlog");
const RULES_FILE = path.join(BACKLOG_FOLDER, "guardrails.md");
const RULE_ROW = /^\|\s*`([\w-]+)`\s*\|\s*`?(\w+)`?\s*\|/;
const FREE = "free";

/**
 * why: a missing file or row, and a word nobody knows, read as `ask`. A typing
 * slip then costs a question, and never a push.
 */
function isFree(projectRoot, action) {
  const rule = readRules(projectRoot).get(action);

  const isReleased = rule === FREE;
  return isReleased;
}

function readRules(projectRoot) {
  const rulesPath = path.join(projectRoot, RULES_FILE);

  if (!fileSystem.existsSync(rulesPath)) {
    const noRules = new Map();
    return noRules;
  }

  const rows = TextFile.read(rulesPath)
    .split(/\r?\n/)
    .map((line) => line.match(RULE_ROW))
    .filter((row) => row !== null)
    .map(([, action, rule]) => [action, rule.toLowerCase()]);

  const rules = new Map(rows);
  return rules;
}

/** The nearest folder upward that holds a backlog, or null with no guide. */
function findProjectRoot(directory) {
  if (fileSystem.existsSync(path.join(directory, BACKLOG_FOLDER))) {
    return directory;
  }

  const parentDirectory = path.dirname(directory);

  if (parentDirectory === directory) {
    const notFound = null;
    return notFound;
  }

  const projectRoot = findProjectRoot(parentDirectory);
  return projectRoot;
}

export const GuardrailRules = {
  BACKLOG_FOLDER,
  RULES_FILE,
  isFree,
  readRules,
  findProjectRoot,
};
