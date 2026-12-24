/**
 * Cargo Manifest: the dependencies of a `Cargo.toml`, and the configuration that
 * replaces crates.io.
 */

import path from "node:path";

import { ManifestEntries } from "./dependency-manifests-entries.mjs";
import { ManifestFolders } from "./dependency-manifests-folders.mjs";
import { ManifestToml } from "./dependency-manifests-toml.mjs";

const { NO_CONTEXT, makeSkippedEntry, describeSource } = ManifestEntries;
const { listInsideFolders, listWorkingFolders, labelLocalConfig } =
  ManifestFolders;
const { collectDependencyTables, readToml } = ManifestToml;

const CARGO_SECTIONS = new Set([
  "dependencies",
  "dev-dependencies",
  "build-dependencies",
  "dev_dependencies",
  "build_dependencies",
]);

// why: each key that takes a dependency off crates.io; `registry` names a
// registry of the project's own, so its name never reaches crates.io.
const CARGO_LOCAL_KEYS = {
  workspace: () => "a dependency the workspace declares",
  path: () => "a path dependency",
  git: () => "a git dependency",
  registry: (node) => `a dependency on the registry ${node.value ?? "named"}`,
  // why: an address can carry a credential, so it is not printed.
  "registry-index": () => "a dependency on a registry named by its address",
};

/**
 * why: Cargo's dependency tables, per target and for the workspace. A crate
 * renamed with `package` is fetched by its real name, so that is the one
 * asked; `workspace = true` is read where the workspace declares it.
 */
function readCargoManifest(manifestText, context = NO_CONTEXT) {
  const document = readToml(manifestText);

  const reading =
    document === null
      ? null
      : {
          entries: collectDependencyTables(document, isCargoSection).map(
            readCargoDependency,
          ),
          privateSource: findCargoReplacement(context),
        };

  return reading;
}

const CARGO_CONFIG_NAMES = ["config.toml", "config"];
const CARGO_REPLACEMENT_PATH = ["source", "crates-io", "replace-with"];

/**
 * why: Cargo reads `.cargo/config.toml` (or the older `.cargo/config`) in
 * the manifest's folder and in every folder above it, then in CARGO_HOME. A
 * source that replaces crates.io there (a company mirror) can serve the
 * project's own crates under crates.io's names, so none of them is asked. A
 * config inside the repository is read on the manifest's side of the change,
 * and also from the working tree, where one git ignores still applies.
 */
function findCargoReplacement(context) {
  const insideFolders = listInsideFolders(context.manifestPath);

  const home = context.environment.HOME ?? context.environment.USERPROFILE;
  const outsideFolders = [
    ...listWorkingFolders(context, insideFolders).map((folder) =>
      path.join(folder, ".cargo"),
    ),
    context.environment.CARGO_HOME ?? (home && path.join(home, ".cargo")),
  ].filter(Boolean);

  const configs = [
    ...insideFolders.flatMap((folder) =>
      CARGO_CONFIG_NAMES.map((name) => {
        const configPath = path.posix.join(folder, ".cargo", name);
        const config = {
          label: configPath,
          read: () => context.readSibling(configPath),
        };

        return config;
      }),
    ),
    ...outsideFolders.flatMap((folder) =>
      CARGO_CONFIG_NAMES.map((name) => ({
        label: labelLocalConfig(
          context,
          path.join(folder, name),
          "a Cargo config outside the repository",
        ),
        read: () => context.readLocalFile(path.join(folder, name)),
      })),
    ),
  ];

  for (const config of configs) {
    const configText = config.read();
    const document = configText === null ? null : readToml(configText);
    const replacement = document?.statements.find(({ path: keyPath }) =>
      CARGO_REPLACEMENT_PATH.every((key, index) => keyPath[index] === key),
    );

    if (configText !== null && document === null) {
      const unreadable = `${config.label} does not parse, so where Cargo fetches from is unknown`;
      return unreadable;
    }

    if (replacement) {
      const replaced = `${config.label} replaces crates.io with the source ${replacement.node.value ?? "named"}`;
      return replaced;
    }
  }

  const noReplacement = null;
  return noReplacement;
}

function isCargoSection(section) {
  const [first, second, third] = section;
  const isSection =
    (section.length === 1 && CARGO_SECTIONS.has(first)) ||
    (section.length === 2 &&
      first === "workspace" &&
      second === "dependencies") ||
    (section.length === 3 && first === "target" && CARGO_SECTIONS.has(third));

  return isSection;
}

function readCargoDependency({ name, line, fields }) {
  const localKey = Object.keys(CARGO_LOCAL_KEYS).find((key) => key in fields);

  const entry = localKey
    ? {
        ...makeSkippedEntry(name, CARGO_LOCAL_KEYS[localKey](fields[localKey])),
        spec: describeSource(fields, Object.keys(CARGO_LOCAL_KEYS)),
      }
    : {
        name,
        spec: fields.version?.value ?? "*",
        // why: a `package` that is not a string reads as no name, refused.
        target: fields.package ? (fields.package.value ?? "") : name,
        skipReason: null,
      };

  const located = { ...entry, line, origin: null };
  return located;
}

export const CargoManifest = {
  readCargoManifest,
};
