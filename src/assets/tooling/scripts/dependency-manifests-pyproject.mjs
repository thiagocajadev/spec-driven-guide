/**
 * Pyproject Manifest: the dependencies of a `pyproject.toml`, in the standard, uv
 * and Poetry tables.
 */

import { ManifestEntries } from "./dependency-manifests-entries.mjs";
import { ManifestFolders } from "./dependency-manifests-folders.mjs";
import { ManifestToml } from "./dependency-manifests-toml.mjs";
import { PythonConfig } from "./dependency-manifests-python-config.mjs";
import { PythonIndex } from "./dependency-manifests-python-index.mjs";
import { RequirementsManifest } from "./dependency-manifests-requirements.mjs";

const { NO_CONTEXT, makeSkippedEntry, describeSource } = ManifestEntries;
const { listInsideFolders } = ManifestFolders;
const { collectDependencyTables, readToml } = ManifestToml;
const { findPythonConfigSource } = PythonConfig;
const {
  PYTHON_INDEX_PATHS,
  findIndexDeclaration,
  readProjects,
  findProjectIndex,
} = PythonIndex;
const { readPythonRequirement, normalizePythonName } = RequirementsManifest;

const PROJECT_NAME_KEYS = new Set(["project.name", "tool.poetry.name"]);
const POETRY_LOCAL_KEYS = ["path", "git", "url", "file", "source"];

/**
 * why: PEP 621 and PEP 735 list PEP 508 strings; Poetry keys a table by
 * name. A declared index routes the whole file, as an index line does in
 * `requirements.txt`. uv shares the sources and the indexes of a
 * `pyproject.toml` with the members below it, so each one above is read too.
 */
function readPyprojectManifest(manifestText, context = NO_CONTEXT) {
  const document = readToml(manifestText);

  if (document === null) {
    return document;
  }

  const indexDeclaration = findIndexDeclaration(document, PYTHON_INDEX_PATHS);
  const parentFolders = listInsideFolders(context.manifestPath).slice(1);
  const parents = readProjects(context, parentFolders);

  const listedEntries = document.statements
    .filter(({ path: keyPath }) => isPythonListPath(keyPath))
    .flatMap(({ node }) => (node.kind === "array" ? node.items : []))
    .filter((item) => item.kind === "string")
    .map((item) => ({
      ...readPythonRequirement(item.value),
      line: item.line,
      origin: null,
    }));

  const poetryEntries = collectDependencyTables(document, isPoetrySection)
    .filter(({ name }) => name.toLowerCase() !== "python")
    .map(readPoetryDependency);

  const entries = [...listedEntries, ...poetryEntries];
  const ownSources = new Map([
    ...poetryEntries
      .filter(({ target }) => target === null)
      .map(({ name, spec }) => [normalizePythonName(name), spec]),
    // why: the farthest first, so the nearest to the file wins.
    ...[...parents]
      .reverse()
      .flatMap(({ document: parent }) => (parent ? listUvSources(parent) : [])),
    ...listUvSources(document),
  ]);

  const projectName = readProjectName(document);

  const reading = {
    entries: entries
      .map((entry) => skipOwnSource(entry, ownSources))
      .map((entry) => skipOwnProject(entry, projectName)),
    privateSource: indexDeclaration
      ? `it declares its own package index (${indexDeclaration.path.join(".")}, line ${indexDeclaration.line})`
      : (findProjectIndex(parents) ?? findPythonConfigSource(context)),
  };

  return reading;
}

function readProjectName({ statements }) {
  const nameStatement = statements.find(({ path: keyPath, node }) => {
    const isProjectName =
      PROJECT_NAME_KEYS.has(keyPath.join(".")) && node.kind === "string";

    return isProjectName;
  });

  const projectName = nameStatement
    ? normalizePythonName(nameStatement.node.value)
    : null;

  return projectName;
}

/**
 * why: uv takes a name of `[tool.uv.sources]` from a path, a git remote, a
 * URL, the workspace or a named index, never from PyPI by default. The source
 * is kept as text, so a name moved to another one still counts as added.
 */
function listUvSources({ statements }) {
  const sourceStatements = statements.filter(
    ({ path: keyPath, node }) =>
      keyPath.slice(0, 3).join(".") === "tool.uv.sources" &&
      (keyPath.length > 4 || (keyPath.length === 4 && node.kind === "array")),
  );

  const sources = new Map();

  for (const { path: keyPath, node } of sourceStatements) {
    const name = normalizePythonName(keyPath[3]);
    const text = describeUvSource(keyPath.slice(4), node);

    sources.set(name, [sources.get(name), text].filter(Boolean).join(", "));
  }

  const sourceEntries = [...sources];
  return sourceEntries;
}

function describeUvSource(keys, node) {
  const text =
    node.kind === "array"
      ? node.items.map(describeUvTable).join(", ")
      : `${keys.join(".")} = ${node.value}`;

  return text;
}

function describeUvTable(table) {
  const text = Object.entries(table.entries ?? {})
    .map(([key, { value }]) => `${key} = ${value}`)
    .join(", ");

  return text;
}

function skipOwnSource(entry, ownSources) {
  const isOwn = entry.target !== null && ownSources.has(entry.target);
  const readEntry = isOwn
    ? {
        ...entry,
        spec: ownSources.get(entry.target),
        target: null,
        skipReason: "a dependency the project takes from a source of its own",
      }
    : entry;

  return readEntry;
}

// why: an extra groups others by naming the project itself (`all = ["app[dev]"]`).
// The installer reads it from this folder, and PyPI has no need of the name.
function skipOwnProject(entry, projectName) {
  const isOwn = entry.target !== null && entry.target === projectName;
  const readEntry = isOwn
    ? { ...entry, target: null, skipReason: "the project itself" }
    : entry;

  return readEntry;
}

// why: compared as key paths, so a quoted group name with a dot still reads.
function isPythonListPath(keyPath) {
  const [first, second, third] = keyPath;
  const isListPath =
    (keyPath.length === 2 &&
      first === "project" &&
      second === "dependencies") ||
    (keyPath.length === 3 &&
      first === "project" &&
      second === "optional-dependencies") ||
    (keyPath.length === 2 && first === "dependency-groups") ||
    (keyPath.length === 3 &&
      first === "tool" &&
      second === "uv" &&
      third === "dev-dependencies");

  return isListPath;
}

function isPoetrySection(section) {
  const [tool, poetry, third, , fifth] = section;
  const isPoetry = tool === "tool" && poetry === "poetry";
  const isSection =
    isPoetry &&
    ((section.length === 3 &&
      (third === "dependencies" || third === "dev-dependencies")) ||
      (section.length === 5 && third === "group" && fifth === "dependencies"));

  return isSection;
}

function readPoetryDependency({ name, line, fields }) {
  // why: with several constraints, one that reaches PyPI is enough to ask.
  const tables = fields.constraints
    ? fields.constraints.items
        .filter((item) => item.kind === "table")
        .map((item) => item.entries)
    : [fields];

  const localKeys = tables.map((table) =>
    POETRY_LOCAL_KEYS.find((key) => key in table),
  );

  const localKey = localKeys.every(Boolean)
    ? (localKeys.find(Boolean) ?? null)
    : null;

  const entry = localKey
    ? {
        ...makeSkippedEntry(name, `a dependency with a ${localKey} key`),
        spec: tables
          .map((table) => describeSource(table, POETRY_LOCAL_KEYS))
          .join(", "),
      }
    : {
        name,
        spec: fields.version?.value ?? "*",
        target: normalizePythonName(name),
        skipReason: null,
      };

  const located = { ...entry, line, origin: null };
  return located;
}

export const PyprojectManifest = {
  readPyprojectManifest,
};
