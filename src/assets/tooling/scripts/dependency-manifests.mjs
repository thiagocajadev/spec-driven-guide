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
 *   does not keep one (JSON).
 * `privateSource` names why the whole manifest routes its names to a source
 * other than the public registry; no name of such a manifest leaves the
 * machine.
 *
 * why: `check-dependencies.mjs` judges; this module only reads, so each
 * format is tested on its own and the orchestrator stays small.
 */

import path from "node:path";

const NPM = "npm";

const DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];

const NPM_ALIAS = /^npm:((?:@[^/@]+\/)?[^@]+)(?:@.*)?$/;
// why: a path, a URL, a git remote, a workspace and the `owner/repo` GitHub
// shorthand are not registry versions; looking them up would read as found.
const NON_REGISTRY_SPEC =
  /^(?:file:|link:|workspace:|git\+|git:|git@|ssh:|github:|gitlab:|bitbucket:|https?:|\.{0,2}\/|[\w.-]+\/[\w.-]+(?:#.*)?$)/;

const MANIFEST_KINDS = [
  {
    ecosystem: NPM,
    fileName: "package.json",
    pathspec: ":(glob)**/package.json",
    read: readPackageManifest,
  },
];

function findManifestKind(filePath) {
  const fileName = path.posix.basename(filePath.replaceAll("\\", "/"));
  const kind =
    MANIFEST_KINDS.find((candidate) => candidate.fileName === fileName) ?? null;

  return kind;
}

// why: an installed package's own manifest is not the project's declaration.
const INSTALLED_PACKAGES = ":(exclude,glob)**/node_modules/**";

function listManifestPathspecs() {
  const pathspecs = [
    ...MANIFEST_KINDS.map((kind) => kind.pathspec),
    INSTALLED_PACKAGES,
  ];

  return pathspecs;
}

function readPackageManifest(manifestText) {
  const manifest = parseJson(manifestText);
  const isObject =
    manifest !== null &&
    typeof manifest === "object" &&
    !Array.isArray(manifest);

  const reading = isObject
    ? { entries: readPackageEntries(manifest), privateSource: null }
    : null;

  return reading;
}

function readPackageEntries(manifest) {
  const entries = DEPENDENCY_SECTIONS.flatMap((section) =>
    Object.entries(manifest[section] ?? {}).map(([name, spec]) => {
      const dependency = { name, spec: String(spec) };
      const target = readRegistryName(dependency);

      const entry = {
        ...dependency,
        target,
        line: null,
        skipReason:
          target === null
            ? `${dependency.spec} is not a registry version`
            : null,
      };

      return entry;
    }),
  );

  return entries;
}

function readRegistryName({ name, spec }) {
  const aliasMatch = spec.match(NPM_ALIAS);

  if (aliasMatch) {
    const aliasTarget = aliasMatch[1];
    return aliasTarget;
  }

  const registryName = NON_REGISTRY_SPEC.test(spec) ? null : name;
  return registryName;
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

function parseJson(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed;
  } catch {
    const unreadable = null;
    return unreadable;
  }
}

export const DependencyManifests = {
  findManifestKind,
  listManifestPathspecs,
  readPackageManifest,
  readPackageEntries,
  readRegistryName,
  listAddedEntries,
  NPM,
};
