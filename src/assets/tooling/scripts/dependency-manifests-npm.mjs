/**
 * npm Manifest: the dependencies of a `package.json`, and the name each one has in
 * the registry.
 */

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

function readPackageName(manifestText) {
  const name = parseJson(manifestText)?.name;
  const packageName = typeof name === "string" ? name : null;
  return packageName;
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

/**
 * why: npm links a package of this repository in place of fetching it, even
 * when the dependency is written as a version range; asking the registry
 * would disclose its name and refuse it unfound. An alias names the
 * registry's copy on purpose, so it is still asked.
 */
function skipOwnPackages(entries, ownNames) {
  const readEntries = entries.map((entry) => {
    const isOwn =
      entry.target !== null &&
      !NPM_ALIAS.test(entry.spec) &&
      ownNames.has(entry.name);

    const readEntry = isOwn
      ? { ...entry, target: null, skipReason: "a package of this repository" }
      : entry;

    return readEntry;
  });

  return readEntries;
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

function parseJson(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed;
  } catch {
    const unreadable = null;
    return unreadable;
  }
}

export const NpmManifest = {
  readPackageManifest,
  readPackageName,
  readPackageEntries,
  skipOwnPackages,
  readRegistryName,
};
