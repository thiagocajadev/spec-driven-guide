import fileSystem from "node:fs";
import path from "node:path";

const PROJECT_ROOT = process.cwd();

/**
 * why: one list, read recursively, so a nested module such as
 * `config/heuristics/` is inspected, and the narrative hook reads the same
 * files as the audit instead of a copy that drifted from it. The tooling and
 * the repository scripts ship or gate as much as the engine does.
 */
const MAINTAINER_ROOTS = [
  path.join(PROJECT_ROOT, "src", "engine"),
  path.join(PROJECT_ROOT, "src", "assets", "tooling"),
  path.join(PROJECT_ROOT, "scripts"),
];

/**
 * why: a file whose external contract forbids a shape is exempt from that one
 * heuristic, by name and with its reason. A test holds every entry to a
 * reason and to a heuristic the file really fails, so no file is exempt from
 * a check it could pass.
 */
const MAINTAINER_SCAN_EXEMPTIONS = [
  {
    file: "src/assets/tooling/eslint-config/snippet.mjs",
    heuristic: "No framework abbreviations",
    reason:
      "ESLint's `padding-line-between-statements` takes its options as `prev` and `next` keys, so the snippet cannot spell them out.",
  },
];

function isExempt(filePath, heuristicLabel) {
  const relativeFile = path
    .relative(PROJECT_ROOT, filePath)
    .split(path.sep)
    .join("/");

  const isListed = MAINTAINER_SCAN_EXEMPTIONS.some(
    (exemption) =>
      exemption.file === relativeFile && exemption.heuristic === heuristicLabel,
  );

  return isListed;
}

function listInvalidExemptions(exemptions) {
  const invalidExemptions = exemptions.filter(
    (exemption) =>
      !exemption.file?.trim() ||
      !exemption.heuristic?.trim() ||
      !exemption.reason?.trim(),
  );

  return invalidExemptions;
}

function getMaintainerFiles() {
  const sourceFiles = MAINTAINER_ROOTS.flatMap((root) =>
    getFilesRecursive(
      root,
      (file) => file.endsWith(".mjs") && !file.endsWith(".test.mjs"),
    ),
  );

  return sourceFiles;
}

function getMaintainerTestFiles() {
  const testFiles = MAINTAINER_ROOTS.flatMap((root) =>
    getFilesRecursive(root, (file) => file.endsWith(".test.mjs")),
  );

  return testFiles;
}

function getFilesRecursive(baseDir, filterFn) {
  if (!fileSystem.existsSync(baseDir)) {
    const noRecursiveFiles = [];
    return noRecursiveFiles;
  }

  const files = [];

  function walk(dir) {
    const entries = fileSystem.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (
        entry.isDirectory() &&
        entry.name !== "node_modules" &&
        !entry.name.startsWith(".")
      ) {
        walk(fullPath);
      } else if (entry.isFile() && filterFn(entry.name)) {
        files.push(fullPath);
      }
    }
  }

  walk(baseDir);

  const collectedFiles = files;
  return collectedFiles;
}

export const AuditFileScanner = {
  MAINTAINER_ROOTS,
  MAINTAINER_SCAN_EXEMPTIONS,
  isExempt,
  listInvalidExemptions,
  getMaintainerFiles,
  getMaintainerTestFiles,
  getFilesRecursive,
};
