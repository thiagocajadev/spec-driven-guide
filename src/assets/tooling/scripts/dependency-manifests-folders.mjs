/**
 * Manifest Folders: which folders a package manager reads its configuration from,
 * and how a path written in a manifest resolves inside the repository.
 */

import path from "node:path";

// why: a scheme or a drive letter, a root, or a home folder: never a path
// inside the repository.
const OUTSIDE_INCLUDE = /^(?:[a-z][a-z0-9+.-]*:|[\\/]|~)/i;

function resolveIncludePath(filePath, includePath) {
  const joinedPath = path.posix.normalize(
    path.posix.join(
      path.posix.dirname(filePath),
      includePath.replaceAll("\\", "/"),
    ),
  );

  const isOutside =
    OUTSIDE_INCLUDE.test(includePath) ||
    joinedPath === ".." ||
    joinedPath.startsWith("../");

  const includedPath = isOutside ? null : joinedPath;
  return includedPath;
}

// why: the manifest's folder and each one above it, up to the root (".").
function listInsideFolders(manifestPath) {
  const insideFolders = [path.posix.dirname(manifestPath)];

  while (insideFolders.at(-1) !== ".") {
    insideFolders.push(path.posix.dirname(insideFolders.at(-1)));
  }

  return insideFolders;
}

/**
 * why: the same folders on disk, then every folder above the repository: a
 * tool reads its config from the working tree, untracked or ignored files
 * included, and from the folders above the project.
 */
function listWorkingFolders(context, insideFolders) {
  const workingFolders = context.rootDirectory
    ? [
        ...insideFolders.map((folder) =>
          path.join(context.rootDirectory, folder),
        ),
        ...listParentFolders(context.rootDirectory),
      ]
    : [];

  return workingFolders;
}

// why: a config read from the working tree is named by its path in the
// repository; one above it is not named, so no local path is printed.
function labelLocalConfig(context, filePath, outsideLabel) {
  const relativePath = context.rootDirectory
    ? path.relative(context.rootDirectory, filePath)
    : "..";

  const isOutside =
    relativePath.startsWith("..") || path.isAbsolute(relativePath);

  const label = isOutside
    ? outsideLabel
    : relativePath.split(path.sep).join("/");

  return label;
}

function listParentFolders(folder) {
  const parent = path.dirname(folder);
  const parents =
    parent === folder ? [] : [parent, ...listParentFolders(parent)];

  return parents;
}

export const ManifestFolders = {
  resolveIncludePath,
  listInsideFolders,
  listWorkingFolders,
  labelLocalConfig,
};
