/**
 * Guard Paths: resolves a path written in a command, and says whether a delete of
 * it stays inside the project.
 */

import process from "node:process";
import path from "node:path";

const BRACES = /[{}]/g;
// why: a variable, a substitution, a cmd `%VAR%` or `!VAR!`, a PowerShell
// splat or a `~user` is read only by the shell that runs the line.
const UNRESOLVABLE_PATH = /[$`]|%[^%\s]+%|![^!\s]+!|^@|^~[^\\/]/;
// why: a parenthesis runs a command, unless quotes make it part of the name, as
// in `"app/(auth)"`.
const PARENTHESIS = /[()]/;
const HOME_PREFIX = /^~(?=$|[\\/])/;
const WINDOWS_DRIVE = /^[A-Za-z]:/;
const MSYS_DRIVE = /^\/([A-Za-z])(?=\/|$)/;
const GLOB = /[*?[]/;
// why: `.*` and `..*` match `..`, so the glob reaches the parent folder.
const PARENT_GLOB = /^\.(?:\.|[*?[])/;
// why: the project's `.git` holds every commit, so deleting it, or a folder
// in it, has no undo. Windows drops trailing dots and spaces and answers to
// the 8.3 name `GIT~1`. A `.git` of a nested repository is its own project's.
const GIT_FOLDER = /^(?:\.git[. ]*|git~\d+)(?:[\\/]|$)/i;
const GIT_FOLDER_NAME = ".git";
// why: PowerShell's wildcards match a leading dot (`?git`, `*git`, `[.]git`),
// so a glob at the root is read as a pattern and tried against `.git`; a lone
// `*`, which bash never lets match a dot, keeps passing unless the delete is
// PowerShell's own: Remove-Item, its alias `ri`, or any alias carrying
// `-Force`, which bash's `rm` never takes.
const LONE_STAR = "*";
const PARENT_COMPONENT = /(?:^|[\\/])\.\.(?:[\\/]|$)/;
const IS_WINDOWS = process.platform === "win32";

/**
 * why: a recursive delete with no target the guard can read gets them from
 * input it never sees (a pipe, `xargs`) or from a form it did not parse
 * (`-Path:` bound differently), so none reads as outside.
 */
function areTargetsInside(deletion, directory, guard) {
  const targetGuard = {
    ...guard,
    isStarDotted: deletion.isStarDotted,
    areParenthesesQuoted: deletion.areParenthesesQuoted,
  };

  const isEveryTargetInside =
    deletion.targets.length > 0 &&
    deletion.targets.every((target) =>
      isTargetInside(target, directory, targetGuard),
    );

  return isEveryTargetInside;
}

/**
 * why: a glob deletes what it matches inside the folder before it, so
 * `rm -rf *` at the project root passes while `/*`, `~/*` and a glob that
 * can match `..` (`.*`, or a `..` after the glob) do not. `guard.isStarDotted`,
 * set by `areTargetsInside` from the deletion, says a lone `*` matches `.git`.
 */
function isTargetInside(braceTarget, directory, guard) {
  const target = braceTarget.replace(BRACES, "");
  const globIndex = target.search(GLOB);
  const isGlob = globIndex !== -1;
  const staticPart = isGlob ? target.slice(0, globIndex) : target;
  const separatorIndex = Math.max(
    staticPart.lastIndexOf("/"),
    staticPart.lastIndexOf("\\"),
  );

  const globTail = isGlob ? target.slice(separatorIndex + 1) : "";
  const isParentGlob =
    PARENT_GLOB.test(globTail) || PARENT_COMPONENT.test(globTail);

  const folderPart = isGlob
    ? staticPart.slice(0, separatorIndex + 1) || "."
    : target;

  const resolvedPath = isParentGlob
    ? null
    : resolveLiteralPath(folderPart, directory, guard);

  if (resolvedPath === null) {
    const isUnresolvedInside = false;
    return isUnresolvedInside;
  }

  const isRootOrHome =
    path.parse(resolvedPath).root === resolvedPath ||
    path.relative(guard.homeDirectory, resolvedPath) === "";

  const relativePath = path.relative(guard.readProjectRoot(), resolvedPath);
  const isBelowProject =
    relativePath !== "" &&
    !path.isAbsolute(relativePath) &&
    relativePath !== ".." &&
    !relativePath.startsWith(`..${path.sep}`);

  const isProjectGlob = isGlob && relativePath === "";
  const globHead = globTail.split(/[\\/]/)[0];
  const isGitFolder =
    GIT_FOLDER.test(relativePath) ||
    (isProjectGlob &&
      (globHead !== LONE_STAR || guard.isStarDotted) &&
      compileGlob(globHead).test(GIT_FOLDER_NAME));

  const isInside =
    !isRootOrHome && !isGitFolder && (isBelowProject || isProjectGlob);

  return isInside;
}

function compileGlob(globText) {
  const source = globText
    .replace(/[.+^${}()|\\]/g, (character) => `\\${character}`)
    .replaceAll("[!", "[^")
    .replaceAll("*", ".*")
    .replaceAll("?", ".");

  // why: a bracket left open is no pattern the guard can read, so it reads
  // as one that may match; a hook that throws lets the command through.
  try {
    const matcher = new RegExp(`^${source}$`, "i");
    return matcher;
  } catch {
    const anyName = /^/;
    return anyName;
  }
}

/**
 * why: an empty path (what is left of `find -exec rm -rf {}`, whose targets
 * the guard never sees), a Windows drive path read on another system, and a
 * relative path in a folder the guard does not know have no answer; Git Bash
 * writes `C:\` as `/c/`, and PowerShell on Linux or macOS reads `\` as a
 * separator.
 */
function resolveLiteralPath(literal, directory, guard) {
  const isUnresolvable =
    literal === "" ||
    UNRESOLVABLE_PATH.test(literal) ||
    (!guard.areParenthesesQuoted && PARENTHESIS.test(literal)) ||
    (!IS_WINDOWS && WINDOWS_DRIVE.test(literal));

  if (isUnresolvable) {
    const unresolvedPath = null;
    return unresolvedPath;
  }

  const nativePath = IS_WINDOWS
    ? literal.replace(MSYS_DRIVE, "$1:/")
    : literal.replaceAll("\\", "/");

  const expandedPath = HOME_PREFIX.test(nativePath)
    ? path.join(guard.homeDirectory, nativePath.slice(1))
    : nativePath;

  const isRelativeToUnknown =
    !path.isAbsolute(expandedPath) && directory === null;

  if (isRelativeToUnknown) {
    const unknownPath = null;
    return unknownPath;
  }

  const resolvedPath = resolveRawPath(
    readRawPath(expandedPath, directory),
    guard,
  );

  return resolvedPath;
}

/**
 * why: the path goes to the resolver as written, `..` included, since
 * `link/..` is lexically the project and physically the link target's parent.
 * A Windows path with a root but no folder (`\\x`, `C:foo`) is resolved as
 * Windows does, against the folder's drive or the drive named, never joined
 * to the folder as text.
 */
function readRawPath(expandedPath, directory) {
  if (path.isAbsolute(expandedPath)) {
    return expandedPath;
  }

  const isRootRelative = path.parse(expandedPath).root !== "";
  const rawPath = isRootRelative
    ? path.resolve(directory, expandedPath)
    : `${directory}${path.sep}${expandedPath}`;

  return rawPath;
}

// why: a resolver that throws would throw out of the hook, and the harness
// reads that as a non-blocking error, letting the command through.
function resolveRawPath(rawPath, guard) {
  try {
    const resolvedPath = (guard.resolvePath ?? path.resolve)(rawPath);
    return resolvedPath;
  } catch {
    const unresolvedPath = null;
    return unresolvedPath;
  }
}

export const GuardPaths = {
  areTargetsInside,
  resolveLiteralPath,
};
