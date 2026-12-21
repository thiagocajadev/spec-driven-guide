#!/usr/bin/env node
/**
 * check-dependencies: refuses a dependency the registry does not know.
 *
 *   node check-dependencies.mjs            # staged manifests against HEAD
 *   node check-dependencies.mjs --base <ref> [--strict]
 *
 * Reads every dependency manifest the change stages, at any depth (the kinds
 * `dependency-manifests.mjs` knows), lists the names each adds, and asks the
 * ecosystem's registry about each (`dependency-registries.mjs`):
 * - a name the registry answers with 404 is refused: an agent can write a
 *   package that does not exist, and an attacker can register it later; the
 *   Go proxy's 404 warns instead, since a private module looks the same there;
 * - a package first published less than 30 days ago warns;
 * - a private registry that refuses the question (401, 403) warns that it
 *   could not verify;
 * - a manifest that routes its names to a private source is skipped with
 *   its reason, so none of its names leaves the machine;
 * - an unreachable registry reports skipped and exits 0, or exits 1 under
 *   `--strict`, which CI runs: a check that could not run never reads as passed.
 *
 * A spec that is not a registry version (a path, a git URL, a workspace) is
 * named and left alone. Each finding names its manifest. No package manager
 * installs anything, and lock files are not read.
 *
 * why: OWASP LLM05 and LLM09 both describe a hallucinated package name an
 * attacker registers (docs/research/ANTI-SLOP-SURVEY.md). A new dependency in
 * an AI-Driven run stays an impediment whatever this says; it informs.
 */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { DependencyManifests } from "./dependency-manifests.mjs";
import { DependencyRegistries } from "./dependency-registries.mjs";
import { TextFile } from "./text-file.mjs";

const { FOUND, MISSING, UNVERIFIABLE, UNREACHABLE } = DependencyRegistries;

const STRICT_FLAG = "--strict";
const BASE_FLAG = "--base";
const YOUNG_PACKAGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const SKIPPED = "skipped";
const UNCHANGED = "unchanged";
const UNREADABLE = "unreadable";
const READ = "read";
// why: a missing answer from a registry that cannot tell a private name from
// an unknown one (the Go proxy) warns instead of refusing.
const UNKNOWN = "unknown";
// why: one output holds every changed manifest, or every file of a large
// repository, past the 1 MB execFileSync allows by default.
const GIT_OUTPUT_BYTES = 64 * 1024 * 1024;

async function run() {
  await orchestrateCheck();
}

// why: a failure nobody caught still refuses, with one line instead of a trace.
async function orchestrateCheck() {
  try {
    await reportDependencies(process.cwd());
  } catch (error) {
    process.stderr.write(`check-dependencies: refused. ${error.message}\n`);
    process.exitCode = 1;
  }
}

function readOptions(argumentsList) {
  const baseIndex = argumentsList.indexOf(BASE_FLAG);
  const baseValue = baseIndex === -1 ? null : argumentsList[baseIndex + 1];
  const options = {
    isStrict: argumentsList.includes(STRICT_FLAG),
    isBaseMode: baseIndex !== -1,
    baseRef: baseValue && !baseValue.startsWith("-") ? baseValue : null,
  };

  return options;
}

/**
 * why: a check that could not read what it judges says so. A broken manifest
 * refuses; a missing or unknown `--base` ref, or a folder outside git, skips
 * with its reason, and under `--strict` fails, so CI never passes on a typo.
 */
async function reportDependencies(projectDirectory) {
  const options = readOptions(process.argv.slice(2));
  const reading = readManifests(projectDirectory, options);

  if (reading.kind === UNCHANGED) {
    process.stdout.write(
      "check-dependencies: no dependency manifest changed (package.json unchanged, skipped).\n",
    );

    return;
  }

  if (reading.kind === UNREADABLE) {
    const isFailure = reading.isFatal || options.isStrict;
    const outputStream = isFailure ? process.stderr : process.stdout;

    outputStream.write(`check-dependencies: ${reading.reason}\n`);
    process.exitCode = isFailure ? 1 : 0;
    return;
  }

  const verdict = await judgeManifests({
    manifests: reading.manifests,
    now: Date.now(),
    isStrict: options.isStrict,
  });

  const outputStream = verdict.exitCode === 0 ? process.stdout : process.stderr;

  outputStream.write(verdict.message);
  process.exitCode = verdict.exitCode;
}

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
    blobs.has(objectName)
      ? blobs.get(objectName)
      : readGitHere(["cat-file", "blob", objectName]);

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
          ? laterBlobs.get(objectName)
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

/**
 * why: the npm path as before: pure over two parsed `package.json` objects
 * and an injected registry reader.
 */
async function judgeDependencies({
  before,
  after,
  readRegistry,
  now,
  isStrict,
}) {
  const verdict = await judgeManifests({
    manifests: [
      {
        path: "package.json",
        ecosystem: DependencyManifests.NPM,
        added: listAddedDependencies(before, after),
        privateSource: null,
      },
    ],
    lookUps: { [DependencyManifests.NPM]: readRegistry },
    now,
    isStrict,
  });

  return verdict;
}

function listAddedDependencies(before, after) {
  const addedDependencies = DependencyManifests.listAddedEntries(
    DependencyManifests.readPackageEntries(before),
    DependencyManifests.readPackageEntries(after),
  );

  return addedDependencies;
}

/**
 * why: pure over the manifests' added entries and injected lookups, so the
 * suite judges every outcome without the network. Once a registry is out of
 * reach its remaining names are not asked, so a hung host costs one timeout,
 * not one per name; npm's is told apart by the folder whose `.npmrc` names it.
 */
async function judgeManifests({
  manifests,
  lookUps = {},
  fetchUrl = globalThis.fetch,
  now,
  isStrict,
}) {
  const unreachableRegistries = new Set();
  const judgedFindings = new Set();
  const lines = [];

  for (const manifest of manifests) {
    if (manifest.privateSource !== null) {
      lines.push({
        outcome: SKIPPED,
        text: `${manifest.path}: ${manifest.privateSource}; skipped, no name looked up`,
      });

      continue;
    }

    const { registryFolder } = manifest;
    const registry = `${manifest.ecosystem}\0${registryFolder ?? ""}`;
    const adapter = DependencyRegistries.ADAPTERS[manifest.ecosystem];
    const lookUp = lookUps[manifest.ecosystem] ?? adapter.lookUp;

    for (const entry of manifest.added) {
      const location = entry.line
        ? `${entry.origin ?? manifest.path}:${entry.line}`
        : manifest.path;

      // why: an include staged on its own and read through its parent
      // names the same line twice; one finding is enough.
      const finding = `${location}\0${entry.name}`;

      if (judgedFindings.has(finding)) {
        continue;
      }

      judgedFindings.add(finding);

      const answer = await judgeEntry({
        entry,
        adapter,
        lookUp: (name) =>
          unreachableRegistries.has(registry)
            ? { outcome: UNREACHABLE }
            : lookUp(name, { fetchUrl, registryFolder }),
      });

      if (answer.outcome === UNREACHABLE) {
        unreachableRegistries.add(registry);
      }

      const judgedAnswer =
        answer.outcome === MISSING && adapter.isMissingWarned
          ? { ...answer, outcome: UNKNOWN }
          : answer;

      lines.push({
        outcome: judgedAnswer.outcome,
        text: `${location}: ${describeAnswer(entry, judgedAnswer, now)}`,
      });
    }
  }

  const verdict = buildVerdict(lines, isStrict);
  return verdict;
}

async function judgeEntry({ entry, adapter, lookUp }) {
  if (entry.target === null) {
    const localAnswer = { outcome: FOUND, isLocal: true };
    return localAnswer;
  }

  if (!adapter.isValidName(entry.target)) {
    const invalidAnswer = {
      outcome: MISSING,
      detail: `not a valid ${adapter.label} package name`,
    };

    return invalidAnswer;
  }

  const answer = await lookUp(entry.target);
  return answer;
}

function describeAnswer(entry, answer, now) {
  const name = entry.target ?? entry.name;
  const ageDays = answer.createdAt
    ? Math.floor((now - Date.parse(answer.createdAt)) / DAY_MS)
    : null;

  const foundText =
    ageDays !== null && ageDays < YOUNG_PACKAGE_DAYS
      ? `${name}: first published ${ageDays} day(s) ago. Warning: a new name can be a squatted one`
      : `${name}: on the registry`;

  const texts = {
    [MISSING]: `${name}: ${answer.detail ?? "not on the registry. Check the name before installing it"}`,
    [UNVERIFIABLE]: `${name}: the registry refused the question (${answer.detail}); not verified`,
    [UNREACHABLE]: `${name}: the registry could not be reached; skipped, not verified`,
    [UNKNOWN]: `${name}: ${answer.detail ?? "unknown to the public proxy"}. A warning, not a refusal: a private module belongs in GOPRIVATE`,
    [FOUND]: answer.isLocal
      ? `${entry.name}: ${entry.skipReason}, not looked up`
      : foundText,
  };

  const answerText = texts[answer.outcome];
  return answerText;
}

function buildVerdict(lines, isStrict) {
  const isRefused = lines.some(({ outcome }) => outcome === MISSING);
  const isUnreached = lines.some(({ outcome }) => outcome === UNREACHABLE);
  const exitCode = isRefused || (isStrict && isUnreached) ? 1 : 0;
  const addedCount = lines.filter(({ outcome }) => outcome !== SKIPPED).length;

  const heading = isRefused
    ? "check-dependencies: refused. The registry does not know a package this change adds:"
    : `check-dependencies: ${addedCount} added package(s) read.`;

  const verdict = {
    exitCode,
    message: [heading, ...lines.map(({ text }) => `  ${text}`), ""].join("\n"),
  };

  return verdict;
}

export const CheckDependencies = {
  judgeDependencies,
  judgeManifests,
  readManifests,
  readGit,
  listAddedDependencies,
  readRegistryName: DependencyManifests.readRegistryName,
  classifyNpmAnswer: DependencyRegistries.classifyNpmAnswer,
  readOptions,
  run,
};

function isDirectInvocation() {
  if (!process.argv[1]) {
    const noEntry = false;
    return noEntry;
  }

  const currentFile = fileURLToPath(import.meta.url);
  const entryFile = fileSystem.realpathSync(path.resolve(process.argv[1]));

  const isEntry = currentFile === entryFile;
  return isEntry;
}

if (isDirectInvocation()) {
  run();
}
