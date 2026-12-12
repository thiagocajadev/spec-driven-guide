import fileSystem from "node:fs";
import path from "node:path";

const PROJECT_ROOT = process.cwd();

/**
 * why: each directory is read flat, so `src/engine/bin` adds only the CLI's
 * entry point. `src/assets/tooling/` and `scripts/` follow other shapes
 * (ESLint rules, hooks run as scripts) and stay out until the backlog item
 * that measures them lands; the audit reports how many files it inspected.
 */
const MAINTAINER_DIRECTORIES = [
  path.join(PROJECT_ROOT, "src", "engine", "bin"),
  path.join(PROJECT_ROOT, "src", "engine", "lib", "core"),
  path.join(PROJECT_ROOT, "src", "engine", "lib", "domain"),
  path.join(PROJECT_ROOT, "src", "engine", "lib", "infra"),
  path.join(PROJECT_ROOT, "src", "engine", "bin", "init"),
  path.join(PROJECT_ROOT, "src", "engine", "bin", "audit"),
  path.join(PROJECT_ROOT, "src", "engine", "bin", "maintenance"),
  path.join(PROJECT_ROOT, "src", "engine", "bin", "lifecycle"),
  path.join(PROJECT_ROOT, "src", "engine", "config"),
];

function getMaintainerFiles() {
  const sourceFiles = MAINTAINER_DIRECTORIES.flatMap((directory) => {
    if (!fileSystem.existsSync(directory)) {
      const noSourceFiles = [];
      return noSourceFiles;
    }

    return fileSystem
      .readdirSync(directory)
      .filter((file) => file.endsWith(".mjs") && !file.endsWith(".test.mjs"))
      .map((file) => path.join(directory, file));
  });

  return sourceFiles;
}

function getMaintainerTestFiles() {
  const testFiles = MAINTAINER_DIRECTORIES.flatMap((directory) => {
    if (!fileSystem.existsSync(directory)) {
      const noTestFiles = [];
      return noTestFiles;
    }

    return fileSystem
      .readdirSync(directory)
      .filter((file) => file.endsWith(".test.mjs"))
      .map((file) => path.join(directory, file));
  });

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
  getMaintainerFiles,
  getMaintainerTestFiles,
  getFilesRecursive,
};
