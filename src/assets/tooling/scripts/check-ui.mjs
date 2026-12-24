#!/usr/bin/env node
/**
 * check-ui: reads the UI source for what a person sees and the code hides.
 *
 *   node check-ui.mjs [<file or folder>...]   (default: the files git tracks)
 *
 * Errors, which exit 1:
 *   - a text role under 4.5:1 on its surface, in the light or the dark theme
 *   - a known color role declared in one theme while the other theme exists
 * Warnings, which exit 0:
 *   - a control boundary or focus color under 3:1
 *   - a card with the same color as the page
 *   - a project whose color roles have one theme only
 *   - a tell of a generated screen (`ui-ux.md`, Tells), by file and line
 *
 * Roles are the custom properties `ui-ux.md` names (`--background`, `--card`,
 * `--primary-foreground`), with or without Tailwind's `--color-` prefix,
 * declared on a root selector, in a `.dark` or `data-theme` block, under
 * `prefers-color-scheme`, or through `light-dark()`. Stylesheets and components
 * are read as one palette, and each `.html` page as its own. A line carrying
 * `check-ui-ignore` raises no tell.
 *
 * why: the skill once prescribed a primary color that failed the contrast the
 * same file required, and nobody saw it because nothing computed it. This
 * reads declared values only. It cannot see a rendered page, so passing it is
 * no substitute for looking (`capture-ui.mjs`).
 */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { UiFiles } from "./check-ui-files.mjs";
import { UiRoles } from "./check-ui-roles.mjs";
import { UiColors } from "./check-ui-colors.mjs";
import { UiPalette } from "./check-ui-palette.mjs";
import { UiTells } from "./check-ui-tells.mjs";

const { listUiFiles, readSource } = UiFiles;
const { collectRoles } = UiRoles;
const { parseColor, computeContrast } = UiColors;
const { judgePalette } = UiPalette;
const { findTells } = UiTells;

const PAGE_EXTENSION = ".html";
const PASSED_EXIT = 0;
const FAILED_EXIT = 1;
const SHOWN_PER_RULE = 5;

function run() {
  reportUi(process.cwd());
}

function reportUi(workingDirectory) {
  const requestedPaths = process.argv.slice(2);
  const missingPath = requestedPaths.find(
    (requestedPath) =>
      !fileSystem.existsSync(path.resolve(workingDirectory, requestedPath)),
  );

  if (missingPath !== undefined) {
    process.stderr.write(
      `check-ui: "${missingPath}" does not exist; pass a file or a folder.\n`,
    );

    process.exitCode = FAILED_EXIT;
    return;
  }

  const filePaths = listUiFiles(workingDirectory, requestedPaths);
  const sources = filePaths.map((filePath) =>
    readSource(workingDirectory, filePath),
  );

  const verdict = judgeSources(sources);

  process.stdout.write(formatVerdict(verdict));
  process.exitCode = verdict.exitCode;
}

/**
 * why: pure over the texts, so a test reads the verdict a project would meet,
 * and a run that found nothing to compute says skipped instead of passed.
 */
function judgeSources(sources) {
  const palettes = groupPalettes(sources).map(judgePalette);
  const findings = [
    ...palettes.flatMap((palette) => palette.findings),
    ...sources.flatMap(findTells),
  ];

  const hasError = findings.some((finding) => finding.level === "error");
  const verdict = {
    fileCount: sources.length,
    pairCount: palettes.reduce((total, { pairCount }) => total + pairCount, 0),
    unreadPairs: palettes.flatMap(({ unreadPairs }) => unreadPairs),
    findings,
    exitCode: hasError ? FAILED_EXIT : PASSED_EXIT,
  };

  return verdict;
}

// why: a standalone page such as offline.html declares its own `--muted`;
// merged with the app's stylesheets, it replaced the app's value and the
// contrast was computed between two pages that never meet.
function groupPalettes(sources) {
  const isPage = ({ extension }) => extension === PAGE_EXTENSION;
  const appSources = sources.filter((source) => !isPage(source));
  const pagePalettes = sources.filter(isPage).map((source) => ({
    prefix: `${source.label} `,
    sources: [source],
  }));

  const palettes = [{ prefix: "", sources: appSources }, ...pagePalettes];
  return palettes;
}

function formatVerdict(verdict) {
  if (verdict.fileCount === 0) {
    const skippedText = "check-ui: skipped, no UI file to read.\n";
    return skippedText;
  }

  const errors = verdict.findings.filter(({ level }) => level === "error");
  const warnings = verdict.findings.filter(({ level }) => level === "warning");
  const contrastText =
    verdict.pairCount === 0
      ? "contrast skipped, no color role it can compute"
      : `${verdict.pairCount} color pair(s) computed`;

  const lines = [
    `check-ui: ${verdict.fileCount} file(s), ${contrastText}, ${errors.length} error(s), ${warnings.length} warning(s).`,
    ...formatFindings(errors, errors.length),
    ...formatFindings(warnings, SHOWN_PER_RULE),
    ...verdict.unreadPairs.map((label) => `  not computed: ${label}`),
  ];

  const verdictText = `${lines.join("\n")}\n`;
  return verdictText;

  // why: a project meeting this check for the first time has dozens of one
  // tell, and a list nobody finishes reading hides the errors above it.
  function formatFindings(findings, shownPerRule) {
    const rules = [...new Set(findings.map(({ rule }) => rule))];
    const findingLines = rules.flatMap((rule) => {
      const ruleFindings = findings.filter((finding) => finding.rule === rule);
      const hiddenCount = ruleFindings.length - shownPerRule;
      const hiddenLines =
        hiddenCount > 0 ? [`  ... ${hiddenCount} more ${rule}`] : [];

      const ruleLines = [
        ...ruleFindings
          .slice(0, shownPerRule)
          .map(({ level, message }) => `  ${level} ${rule}: ${message}`),
        ...hiddenLines,
      ];

      return ruleLines;
    });

    return findingLines;
  }
}

export const CheckUi = {
  judgeSources,
  collectRoles,
  parseColor,
  computeContrast,
  findTells,
  formatVerdict,
  listUiFiles,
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
