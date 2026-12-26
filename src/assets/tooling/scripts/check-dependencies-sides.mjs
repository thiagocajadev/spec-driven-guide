/**
 * Change Sides: reads git, and the files of the repository on each side of the
 * change.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { DependencyManifests } from "./dependency-manifests.mjs";
import { TextFile } from "./text-file.mjs";

// why: one output holds every changed manifest, or every file of a large
// repository, past the 1 MB execFileSync allows by default.
const GIT_OUTPUT_BYTES = 64 * 1024 * 1024;
const LEADING_BYTE_ORDER_MARK = /^\uFEFF/;

/**
 * why: every changed manifest is read on each side in one `cat-file --batch`,
 * where one `cat-file blob` each cost a process per manifest per side. A file
 * the manifest names (an include) is read on the same side of the change, so
 * what it adds counts as added; it was not in the batch, so it is read alone,
 * and so is everything when the batch fails. `cat-file` reads a file and
 * refuses a folder, which `show` would list.
 */
function buildSideReaders({ rootDirectory, options, changedPaths, gitReader }) {
  const beforeRef = options.isBaseMode ? options.baseRef : "HEAD";
  const readGitHere = (gitArguments, batchInput) =>
    gitReader(rootDirectory, gitArguments, batchInput);

  const beforeBlobs = readBlobBatch(
    readGitHere,
    changedPaths.map((filePath) => `${beforeRef}:${filePath}`),
  );

  const afterBlobs = options.isBaseMode
    ? new Map()
    : readBlobBatch(
        readGitHere,
        changedPaths.map((filePath) => `:${filePath}`),
      );

  const readBlob = (blobs, objectName) =>
    dropByteOrderMark(
      blobs.has(objectName)
        ? blobs.get(objectName)
        : readGitHere(["cat-file", "blob", objectName]),
    );

  const readAfter = (filePath) =>
    options.isBaseMode
      ? readTreeFile(rootDirectory, filePath)
      : readBlob(afterBlobs, `:${filePath}`);

  const readers = {
    rootDirectory,
    readBefore: (filePath) => readBlob(beforeBlobs, `${beforeRef}:${filePath}`),
    readAfter,
    // why: the files outside the first batch, in one more.
    readEachAfter: (filePaths) => {
      const isRead = (filePath) => afterBlobs.has(`:${filePath}`);
      const laterBlobs =
        options.isBaseMode || filePaths.every(isRead)
          ? new Map()
          : readBlobBatch(
              readGitHere,
              filePaths
                .filter((filePath) => !isRead(filePath))
                .map((filePath) => `:${filePath}`),
            );

      const texts = filePaths.map((filePath) => {
        const objectName = `:${filePath}`;
        const text = laterBlobs.has(objectName)
          ? dropByteOrderMark(laterBlobs.get(objectName))
          : readAfter(filePath);

        return text;
      });

      return texts;
    },
    // why: the files on each side, listed only when a reader asks (a parent
    // that includes the manifest).
    listBefore: () =>
      splitPaths(
        readGitHere(["ls-tree", "-r", "-z", "--name-only", beforeRef]),
      ),
    listAfter: () => splitPaths(readGitHere(["ls-files", "-z"])),
    listPackagesAfter: () => {
      const listedText = readGitHere([
        "ls-files",
        "-z",
        "--",
        ...DependencyManifests.OWN_PACKAGE_PATHSPECS,
      ]);

      const packagePaths = listedText === null ? null : splitPaths(listedText);
      return packagePaths;
    },
  };

  return readers;
}

// why: some editors on Windows open a file with this mark, which no parser takes.
// A blob keeps its bytes, and `TextFile` drops the mark of a file on disk.
function dropByteOrderMark(blobText) {
  const manifestText = blobText?.replace(LEADING_BYTE_ORDER_MARK, "") ?? null;
  return manifestText;
}

/**
 * why: `-Z` ends each name and each answer with NUL, so a path holding a
 * space or a newline travels whole. A git without `-Z` fails the batch, and
 * the empty map sends every read back to `cat-file blob`.
 */
function readBlobBatch(readGitHere, objectNames) {
  const batchInput = Buffer.from(
    objectNames.map((objectName) => `${objectName}\0`).join(""),
    "utf8",
  );

  const batchOutput = readGitHere(["cat-file", "--batch", "-Z"], batchInput);

  const blobs =
    batchOutput === null ? new Map() : parseBlobBatch(batchOutput, objectNames);

  return blobs;
}

/**
 * why: git answers in the order it was asked: `<oid> <type> <size>`, NUL, the
 * content, NUL; or `<name> missing`, NUL. The size counts bytes, so the output
 * arrives one byte per character and each content is decoded as UTF-8 on its
 * own, the header too, since a path may hold any character. An answer that
 * parses as neither ends the reading, and the names left are read alone.
 */
function parseBlobBatch(batchOutput, objectNames) {
  const blobs = new Map();
  let offset = 0;

  for (const objectName of objectNames) {
    const headerEnd = batchOutput.indexOf("\0", offset);

    if (headerEnd === -1) {
      break;
    }

    const header = decodeBytes(batchOutput.slice(offset, headerEnd));
    const [, type, sizeText] = header.split(" ");
    const size = Number(sizeText);

    if (header === `${objectName} missing`) {
      blobs.set(objectName, null);
      offset = headerEnd + 1;
      continue;
    }

    if (!Number.isInteger(size)) {
      break;
    }

    const contentStart = headerEnd + 1;
    const content = batchOutput.slice(contentStart, contentStart + size);

    blobs.set(objectName, type === "blob" ? decodeBytes(content) : null);

    offset = contentStart + size + 1;
  }

  return blobs;
}

function decodeBytes(byteText) {
  const decodedText = Buffer.from(byteText, "latin1").toString("utf8");
  return decodedText;
}

/**
 * why: `batchInput` goes to git's standard input, and its answer is read one
 * byte per character, since the batch counts its sizes in bytes; every other
 * call reads UTF-8 with standard input closed.
 */
function readGit(projectDirectory, gitArguments, batchInput = null) {
  const hasInput = batchInput !== null;

  try {
    const gitOutput = execFileSync("git", gitArguments, {
      cwd: projectDirectory,
      encoding: hasInput ? "latin1" : "utf8",
      input: batchInput ?? undefined,
      maxBuffer: GIT_OUTPUT_BYTES,
      stdio: [hasInput ? "pipe" : "ignore", "pipe", "ignore"],
    });

    return gitOutput;
  } catch {
    const noOutput = null;
    return noOutput;
  }
}

function splitPaths(gitOutput) {
  const paths = (gitOutput ?? "").split("\0").filter(Boolean);
  return paths;
}

/**
 * why: base mode reads the working tree, where a link can lead outside the
 * repository; such a file, or anything but a file, is not read, so no line
 * of it is sent to a registry.
 */
function readTreeFile(rootDirectory, filePath) {
  try {
    const realRoot = fileSystem.realpathSync(rootDirectory);
    const realPath = fileSystem.realpathSync(
      path.join(rootDirectory, filePath),
    );

    const relativePath = path.relative(realRoot, realPath);
    const isInside =
      relativePath !== "" &&
      relativePath.split(path.sep)[0] !== ".." &&
      !path.isAbsolute(relativePath);

    const fileText =
      isInside && fileSystem.statSync(realPath).isFile()
        ? TextFile.read(realPath)
        : null;

    return fileText;
  } catch {
    const noText = null;
    return noText;
  }
}

export const ChangeSides = {
  buildSideReaders,
  readGit,
};
