import fileSystem from "node:fs";
import path from "node:path";

const PROJECT_ROOT = process.cwd();

/**
 * why: one list, read recursively, so a nested module such as
 * `config/heuristics/` is inspected, and the narrative hook reads the same
 * files as the audit instead of a copy that drifted from it.
 */
const MAINTAINER_ROOTS = [path.join(PROJECT_ROOT, "src", "engine")];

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
  getMaintainerFiles,
  getMaintainerTestFiles,
  getFilesRecursive,
};
