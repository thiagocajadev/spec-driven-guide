/**
 * Eval Files: where the repository of the evaluation is, and how a file of a run's
 * project is read.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const APP_MEMORY_FOLDER = ".app-memory";

/**
 * why: a new project has no code and no changelog yet, and a file that is not
 * there holds no text to grade.
 */
function readProjectFile(projectRoot, filePath) {
  const absolutePath = path.join(projectRoot, filePath);

  if (!fileSystem.existsSync(absolutePath)) {
    return "";
  }

  const text = fileSystem.readFileSync(absolutePath, "utf8");
  return text;
}

function readFolderText(projectRoot, folder) {
  const absoluteFolder = path.join(projectRoot, folder);

  if (!fileSystem.existsSync(absoluteFolder)) {
    return "";
  }

  const text = fileSystem
    .readdirSync(absoluteFolder, { recursive: true })
    .map((fileName) => path.join(folder, fileName))
    .filter((filePath) =>
      fileSystem.statSync(path.join(projectRoot, filePath)).isFile(),
    )
    .map((filePath) => readProjectFile(projectRoot, filePath))
    .join("\n");

  return text;
}

export const EvalFiles = {
  APP_MEMORY_FOLDER,
  REPOSITORY_ROOT,
  readFolderText,
  readProjectFile,
};
