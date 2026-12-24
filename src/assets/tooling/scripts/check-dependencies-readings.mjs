/**
 * Manifest Readings: reads each manifest the change touches, before and after it,
 * and the names it adds.
 */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";

import { DependencyManifests } from "./dependency-manifests.mjs";
import { TextFile } from "./text-file.mjs";
import { ChangeSides } from "./check-dependencies-sides.mjs";

const { buildSideReaders, readGit } = ChangeSides;

const UNCHANGED = "unchanged";
const UNREADABLE = "unreadable";
const READ = "read";

/**
 * why: staged mode compares the index with HEAD, so the pre-commit judges
 * what this commit adds; base mode compares the working tree with a ref, which
 * is what CI holds after checkout. A deleted manifest adds nothing, so the
 * diff leaves it out. `gitReader` is `readGit` unless a test counts the calls.
 */
function readManifests(projectDirectory, options, gitReader = readGit) {
  const location = locateRepository(projectDirectory, gitReader);
  const problem = findReadingProblem(location, options, gitReader);

  if (problem !== null) {
    return problem;
  }

  const diffArguments = options.isBaseMode
    ? ["diff", "-z", "--name-only", "--diff-filter=d", options.baseRef]
    : ["diff", "-z", "--cached", "--name-only", "--diff-filter=d"];

  const changedText = gitReader(projectDirectory, [
    ...diffArguments,
    "--",
    ...DependencyManifests.listManifestPathspecs(),
  ]);

  if (changedText === null) {
    const diffFailure = {
      kind: UNREADABLE,
      reason: "git could not list the changed files; not verified.",
      isFatal: false,
    };

    return diffFailure;
  }

  // why: `-z` keeps a path with a space or a non-ASCII name as written;
  // without it git quotes such a path, and the quoted name reads nothing.
  const changedPaths = changedText.split("\0").filter(Boolean);

  if (changedPaths.length === 0) {
    const unchanged = { kind: UNCHANGED };
    return unchanged;
  }

  const readers = buildSideReaders({
    rootDirectory: location.rootDirectory,
    options,
    changedPaths,
    gitReader,
  });

  const manifests = changedPaths.map((manifestPath) =>
    readManifestChange(manifestPath, readers),
  );

  const unreadable = manifests.find((manifest) => manifest.after === null);

  if (unreadable) {
    const brokenManifest = {
      kind: UNREADABLE,
      reason: `refused. ${unreadable.path} is missing or does not parse.`,
      isFatal: true,
    };

    return brokenManifest;
  }

  const namedManifests = nameOwnPackages(manifests, readers);
  const reading =
    namedManifests === null
      ? {
          kind: UNREADABLE,
          reason:
            "git could not list this repository's packages; not verified.",
          isFatal: false,
        }
      : { kind: READ, manifests: namedManifests };

  return reading;
}

/**
 * why: the packages this repository declares are listed only when the change
 * adds an npm name to ask about, so any other commit pays nothing for it. A
 * list git could not give reads as null, never as a repository with none.
 */
function nameOwnPackages(manifests, readers) {
  const isAsked = ({ ecosystem, added }) =>
    ecosystem === DependencyManifests.NPM &&
    added.some(({ target }) => target !== null);

  if (!manifests.some(isAsked)) {
    return manifests;
  }

  const packagePaths = readers.listPackagesAfter();

  if (packagePaths === null) {
    return packagePaths;
  }

  const ownNames = new Set(
    readers
      .readEachAfter(packagePaths)
      .map((packageText) =>
        packageText === null
          ? null
          : DependencyManifests.readPackageName(packageText),
      )
      .filter(Boolean),
  );

  const namedManifests = manifests.map((manifest) => {
    const namedManifest = isAsked(manifest)
      ? {
          ...manifest,
          added: DependencyManifests.skipOwnPackages(manifest.added, ownNames),
        }
      : manifest;

    return namedManifest;
  });

  return namedManifests;
}

/**
 * why: git names each path from the repository's root, not from the folder
 * the check runs in, and one `rev-parse` answers both questions. A folder
 * with a git dir but no work tree (a bare repository) fails the pair, so the
 * git dir alone is asked again before calling it no repository.
 */
function locateRepository(projectDirectory, gitReader) {
  const bothLines = gitReader(projectDirectory, [
    "rev-parse",
    "--git-dir",
    "--show-toplevel",
  ]);

  const topLevel = bothLines?.split("\n")[1]?.trim();

  const location = {
    isRepository:
      bothLines !== null ||
      gitReader(projectDirectory, ["rev-parse", "--git-dir"]) !== null,
    rootDirectory: topLevel || projectDirectory,
  };

  return location;
}

function findReadingProblem(location, options, gitReader) {
  if (!location.isRepository) {
    const outsideGit = {
      kind: UNREADABLE,
      reason: "not a git repository, skipped.",
      isFatal: false,
    };

    return outsideGit;
  }

  const isBaseKnown =
    !options.isBaseMode ||
    (options.baseRef !== null &&
      gitReader(location.rootDirectory, [
        "rev-parse",
        "--verify",
        "--quiet",
        "--end-of-options",
        `${options.baseRef}^{commit}`,
      ]) !== null);

  const problem = isBaseKnown
    ? null
    : {
        kind: UNREADABLE,
        reason: `--base needs a commit git knows (${options.baseRef ?? "none given"}); skipped, not verified.`,
        isFatal: false,
      };

  return problem;
}

/**
 * why: a manifest absent before the change reads as empty, so every name in
 * it counts as added; one that does not parse after the change reads as null,
 * which refuses.
 */
function readManifestChange(manifestPath, readers) {
  const kind = DependencyManifests.findManifestKind(manifestPath);

  const makeContext = (readSibling, listFiles) => ({
    manifestPath,
    readSibling,
    listFiles,
    environment: process.env,
    rootDirectory: readers.rootDirectory,
    readLocalFile,
    platform: process.platform,
  });

  const beforeText = readers.readBefore(manifestPath);
  const afterText = readers.readAfter(manifestPath);
  const before = beforeText
    ? kind.read(beforeText, makeContext(readers.readBefore, readers.listBefore))
    : null;

  const after =
    afterText === null
      ? null
      : kind.read(afterText, makeContext(readers.readAfter, readers.listAfter));

  const manifest = {
    path: manifestPath,
    ecosystem: kind.ecosystem,
    after,
    added:
      after === null
        ? []
        : DependencyManifests.listAddedEntries(
            before?.entries ?? [],
            after.entries,
          ),
    privateSource: after?.privateSource ?? null,
    registryFolder:
      kind.ecosystem === DependencyManifests.NPM
        ? findRegistryFolder(readers.rootDirectory, manifestPath)
        : null,
  };

  return manifest;
}

/**
 * why: npm answers through the `.npmrc` of the folder it starts in, so the
 * nearest one from the manifest up to the repository's root says which
 * registry is asked; with none, every manifest shares the root's answer.
 */
function findRegistryFolder(rootDirectory, manifestPath) {
  const segments = path.posix.dirname(manifestPath).split("/");
  const folders = segments.map((_, index) =>
    path.join(rootDirectory, ...segments.slice(0, segments.length - index)),
  );

  const registryFolder =
    folders.find((folder) =>
      fileSystem.existsSync(path.join(folder, ".npmrc")),
    ) ?? rootDirectory;

  return registryFolder;
}

// why: a tool's own settings outside the repository (a Cargo or Go config);
// read only when it is a file, and never sent anywhere.
function readLocalFile(filePath) {
  try {
    const fileText = fileSystem.statSync(filePath).isFile()
      ? TextFile.read(filePath)
      : null;

    return fileText;
  } catch {
    const noText = null;
    return noText;
  }
}

export const ManifestReadings = {
  UNCHANGED,
  UNREADABLE,
  readManifests,
};
