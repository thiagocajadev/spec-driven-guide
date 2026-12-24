/**
 * Sync References: finds the files that still name a path of the kit's old layout.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const PROJECT_ROOT = process.cwd();

const LEGACY_PATH_PATTERN = /\.ai\/(skills|instructions|commands|tooling)\//;

const REFERENCE_SCAN_ROOTS = ["src/assets", "docs", "README.md"];

/**
 * why: these documents have to name the old layout. Three describe what earlier
 * versions did, and rewriting a record to match the present is how a record
 * stops being one; the v10 guide has to print the paths a reader is about to
 * untrack. They are named here so the scan stays a guard instead of a reason to
 * falsify history or to break the instructions that depend on the old names.
 */
const RECORD_FILES = new Set([
  path.join("docs", "CHANGELOG-archive.md"),
  path.join("docs", "guides", "MIGRATION-v8.md"),
  path.join("docs", "guides", "MIGRATION-v10.md"),
  path.join("docs", "ROADMAP.md"),
]);

/**
 * why: the files that describe the tree are text an agent reads and follows, so
 * a path the move under `.ai/kit/` left behind resolves to nothing with no error
 * raised anywhere. Only a scan catches that, and only here: `src/assets` and
 * `docs` ship with this repository and never with an install.
 */
function collectLegacyReferences() {
  const offenders = [];

  for (const scanRoot of REFERENCE_SCAN_ROOTS) {
    const absoluteRoot = path.join(PROJECT_ROOT, scanRoot);
    scanForLegacyReferences(absoluteRoot, scanRoot, offenders);
  }

  return offenders;
}

function scanForLegacyReferences(absolutePath, relativePath, offenders) {
  if (!fileSystem.existsSync(absolutePath)) {
    return;
  }

  if (RECORD_FILES.has(relativePath)) {
    return;
  }

  const stats = fileSystem.statSync(absolutePath);

  if (stats.isDirectory()) {
    scanDirectoryForLegacyReferences(absolutePath, relativePath, offenders);
    return;
  }

  const isScannableFile = /\.(md|mjs|json)$/.test(relativePath);
  if (!isScannableFile) {
    return;
  }

  const lines = TextFile.read(absolutePath).split("\n");

  for (const [lineIndex, line] of lines.entries()) {
    if (LEGACY_PATH_PATTERN.test(line)) {
      offenders.push(`${relativePath}:${lineIndex + 1}`);
    }
  }
}

function scanDirectoryForLegacyReferences(
  absolutePath,
  relativePath,
  offenders,
) {
  const entries = fileSystem.readdirSync(absolutePath);

  for (const entryName of entries) {
    scanForLegacyReferences(
      path.join(absolutePath, entryName),
      path.join(relativePath, entryName),
      offenders,
    );
  }
}

export const SyncReferences = {
  collectLegacyReferences,
};
