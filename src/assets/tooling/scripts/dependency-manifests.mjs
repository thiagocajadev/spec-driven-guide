/**
 * dependency-manifests: reads the dependencies a manifest declares.
 *
 * Each manifest kind has a reader that takes the file's text and returns a
 * reading, `{ entries, privateSource }`, or null when the text does not parse.
 * An entry is `{ name, spec, target, line, skipReason }`:
 * - `target` is the name the registry is asked about, or null when the entry
 *   is not a registry version (a path, a URL, a git remote), and then
 *   `skipReason` says why it is left alone;
 * - `line` is the 1-based line of the declaration, or null where the format
 *   does not keep one (JSON);
 * - `origin` is the file that declares it when that is not the manifest
 *   itself (a `requirements.txt` include), or null.
 * `privateSource` names why the whole manifest routes its names to a source
 * other than the public registry; no name of such a manifest leaves the
 * machine.
 *
 * A reader also takes a context, `{ manifestPath, readSibling, listFiles,
 * environment, rootDirectory, readLocalFile }`: the manifest's path from the
 * repository root, a reader of another file on the same side of the change
 * (`readSibling(path) → text | null`), the files on that side, the
 * environment variables, the repository's folder, a reader of a file outside
 * it (`readLocalFile(absolutePath) → text | null`), for the settings a tool
 * keeps there, and the platform (`process.platform`), which says where.
 *
 * This module knows which files are manifests and hands each one to its reader,
 * a `dependency-manifests-<format>.mjs` beside it.
 *
 * why: `check-dependencies.mjs` judges; these modules only read, so each
 * format is tested on its own and the orchestrator stays small.
 */

import path from "node:path";

import { ManifestToml } from "./dependency-manifests-toml.mjs";
import { NpmManifest } from "./dependency-manifests-npm.mjs";
import { RequirementsManifest } from "./dependency-manifests-requirements.mjs";
import { PyprojectManifest } from "./dependency-manifests-pyproject.mjs";
import { CargoManifest } from "./dependency-manifests-cargo.mjs";
import { GoManifest } from "./dependency-manifests-go.mjs";
import { MavenManifest } from "./dependency-manifests-maven.mjs";
import { NugetManifest } from "./dependency-manifests-nuget.mjs";

const { collectDependencyTables, readToml } = ManifestToml;
const {
  readPackageManifest,
  readPackageName,
  readPackageEntries,
  skipOwnPackages,
  readRegistryName,
} = NpmManifest;
const {
  REQUIREMENTS_PATH,
  readRequirementsManifest,
  readPythonRequirement,
  normalizePythonName,
} = RequirementsManifest;
const { readPyprojectManifest } = PyprojectManifest;
const { readCargoManifest } = CargoManifest;
const { readGoManifest } = GoManifest;
const { readPomManifest } = MavenManifest;
const { readProjectManifest } = NugetManifest;

const NPM = "npm";
const PYPI = "pypi";
const CRATES = "crates";
const GO = "go";
const MAVEN = "maven";
const NUGET = "nuget";

// why: the pathspec and the file test name the same files, so git lists
// only what a reader knows.
const MANIFEST_KINDS = [
  {
    ecosystem: NPM,
    pathspecs: [":(glob)**/package.json"],
    isManifest: (filePath) => path.posix.basename(filePath) === "package.json",
    read: readPackageManifest,
  },
  {
    ecosystem: PYPI,
    pathspecs: [":(glob)**/requirements*.txt", ":(glob)**/requirements/*.txt"],
    isManifest: (filePath) => REQUIREMENTS_PATH.test(filePath),
    read: readRequirementsManifest,
  },
  {
    ecosystem: PYPI,
    pathspecs: [":(glob)**/pyproject.toml"],
    isManifest: (filePath) =>
      path.posix.basename(filePath) === "pyproject.toml",
    read: readPyprojectManifest,
  },
  {
    ecosystem: CRATES,
    pathspecs: [":(glob)**/Cargo.toml"],
    isManifest: (filePath) => path.posix.basename(filePath) === "Cargo.toml",
    read: readCargoManifest,
  },
  {
    ecosystem: GO,
    pathspecs: [":(glob)**/go.mod"],
    isManifest: (filePath) => path.posix.basename(filePath) === "go.mod",
    read: readGoManifest,
  },
  {
    ecosystem: MAVEN,
    pathspecs: [":(glob)**/pom.xml"],
    isManifest: (filePath) => path.posix.basename(filePath) === "pom.xml",
    read: readPomManifest,
  },
  {
    ecosystem: NUGET,
    pathspecs: [":(glob)**/*.csproj"],
    isManifest: (filePath) => path.posix.basename(filePath).endsWith(".csproj"),
    read: readProjectManifest,
  },
];

function findManifestKind(filePath) {
  const posixPath = filePath.replaceAll("\\", "/");
  const kind =
    MANIFEST_KINDS.find((candidate) => candidate.isManifest(posixPath)) ?? null;

  return kind;
}

// why: an installed package's own manifest is not the project's declaration.
const INSTALLED_PACKAGES = ":(exclude,glob)**/node_modules/**";

const OWN_PACKAGE_PATHSPECS = [":(glob)**/package.json", INSTALLED_PACKAGES];

function listManifestPathspecs() {
  const pathspecs = [
    ...MANIFEST_KINDS.flatMap((kind) => kind.pathspecs),
    INSTALLED_PACKAGES,
  ];

  return pathspecs;
}

/**
 * why: a name kept with a new target (`foo` moved from `^1.0.0` to
 * `npm:other@1` or to a git URL) installs other code under a known name, so
 * an entry counts as added when its name or what it resolves to is new.
 */
function listAddedEntries(beforeEntries, afterEntries) {
  const readIdentity = (entry) => entry.target ?? entry.spec;
  const knownIdentities = new Map(
    beforeEntries.map((entry) => [entry.name, readIdentity(entry)]),
  );

  const addedEntries = afterEntries.filter(
    (entry) => knownIdentities.get(entry.name) !== readIdentity(entry),
  );

  return addedEntries;
}

export const DependencyManifests = {
  findManifestKind,
  listManifestPathspecs,
  readPackageManifest,
  readPackageEntries,
  OWN_PACKAGE_PATHSPECS,
  readPackageName,
  skipOwnPackages,
  readRegistryName,
  readRequirementsManifest,
  readPyprojectManifest,
  readCargoManifest,
  readGoManifest,
  readPomManifest,
  readProjectManifest,
  readPythonRequirement,
  normalizePythonName,
  collectDependencyTables,
  readToml,
  listAddedEntries,
  NPM,
  PYPI,
  CRATES,
  GO,
  MAVEN,
  NUGET,
};
