/**
 * Python Index: the package source that a `pyproject.toml` declares, for itself or
 * for the requirements files below it.
 */

import path from "node:path";

import { ManifestToml } from "./dependency-manifests-toml.mjs";

const { readToml } = ManifestToml;

// why: each tool's own way to name a package index in `pyproject.toml`.
const PYTHON_INDEX_PATHS = [
  "tool.poetry.source",
  "tool.uv.index",
  "tool.uv.index-url",
  "tool.uv.extra-index-url",
  "tool.uv.find-links",
  "tool.uv.pip.index-url",
  "tool.uv.pip.extra-index-url",
  "tool.uv.pip.find-links",
  "tool.pdm.source",
];

const UV_INDEX_PATHS = PYTHON_INDEX_PATHS.filter((indexPath) =>
  indexPath.startsWith("tool.uv."),
);

function findIndexDeclaration(document, indexPaths) {
  const declaration = [...document.tables, ...document.statements].find(
    ({ path: keyPath }) =>
      indexPaths.some((indexPath) =>
        `${keyPath.join(".")}.`.startsWith(`${indexPath}.`),
      ),
  );

  return declaration;
}

function readProjects(context, folders) {
  const projects = folders
    .map((folder) => path.posix.join(folder, "pyproject.toml"))
    .map((projectPath) => ({
      projectPath,
      projectText: context.readSibling(projectPath),
    }))
    .filter(({ projectText }) => projectText !== null)
    .map(({ projectPath, projectText }) => ({
      projectPath,
      document: readToml(projectText),
    }));

  return projects;
}

// why: uv takes its index from any of them; one that does not parse may name
// any source, so it routes too.
function findProjectIndex(projects) {
  for (const { projectPath, document } of projects) {
    if (document === null) {
      const unreadable = `${projectPath} does not parse, so where uv fetches from is unknown`;
      return unreadable;
    }

    const declaration = findIndexDeclaration(document, UV_INDEX_PATHS);

    if (declaration) {
      const declared = `${projectPath} declares a package index (${declaration.path.join(".")}, line ${declaration.line})`;
      return declared;
    }
  }

  const noIndex = null;
  return noIndex;
}

export const PythonIndex = {
  PYTHON_INDEX_PATHS,
  findIndexDeclaration,
  readProjects,
  findProjectIndex,
};
