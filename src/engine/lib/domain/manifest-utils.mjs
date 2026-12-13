import crypto from "node:crypto";
import fileSystem from "node:fs";
import path from "node:path";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { FsUtils } from "../core/fs-utils.mjs";

const { getDirname } = FsUtils;

const __dirname = getDirname(import.meta.url);
const ASSETS_DIR = path.join(__dirname, "../../..", "assets");
const INSTRUCTIONS_DIR = path.join(ASSETS_DIR, "instructions");
const SKILLS_DIR = path.join(ASSETS_DIR, "skills");
const TOOLING_DIR = path.join(ASSETS_DIR, "tooling");

function hashFile(filePath) {
  if (!fileSystem.existsSync(filePath)) {
    const missingFile = null;
    return missingFile;
  }

  const content = fileSystem.readFileSync(filePath);
  const hash = crypto.createHash("sha256").update(content).digest("hex");
  return hash;
}

/**
 * why: the kit is committed, and a Windows checkout with `core.autocrlf` turns
 * every line ending into CRLF, while the release hashes its LF source. The
 * kit's files are text, so the comparison reads them with LF endings, the way
 * Router Sync reads the router; a change to the text itself still differs.
 * This is the one text read outside `TextFile`: it forgives CRLF and nothing
 * else, so a byte order mark or a lone carriage return still counts as an edit.
 */
function hashFileAsLf(filePath) {
  if (!fileSystem.existsSync(filePath)) {
    const missingFile = null;
    return missingFile;
  }

  const lfContent = fileSystem
    .readFileSync(filePath, "utf8")
    .replace(/\r\n/g, "\n");

  const lfHash = crypto.createHash("sha256").update(lfContent).digest("hex");
  return lfHash;
}

/**
 * why: the consumer kit carries what an agent reads and what a hook runs, never
 * the package's own tests or the fixtures only those tests read. The hashes,
 * the copy, the off-canon listing and the maintainer mirror all ask this one
 * predicate, so the kit an install writes and the kit the audit expects never
 * disagree about a test file.
 */
const PACKAGE_ONLY_PATTERNS = [
  /\.test\.mjs$/,
  /(?:^|\/)tooling\/hooks\/fixtures(?:\/|$)/,
];

function isPackageOnlyAsset(assetPath) {
  const posixPath = assetPath.replaceAll("\\", "/");

  const isPackageOnly = PACKAGE_ONLY_PATTERNS.some((pattern) =>
    pattern.test(posixPath),
  );

  return isPackageOnly;
}

/**
 * why: every flavor ships, whichever one init chose, so a flavor switch
 * rewrites the manifest and one router line instead of the kit, and the hashes
 * depend on no selection.
 */
function computeHashes(
  instructionsDir = INSTRUCTIONS_DIR,
  skillsDir = SKILLS_DIR,
  toolingDir = TOOLING_DIR,
) {
  const scanTargets = [
    { directory: skillsDir, prefix: "skills" },
    { directory: toolingDir, prefix: "tooling" },
    { directory: path.join(instructionsDir, "templates"), prefix: "templates" },
    {
      directory: path.join(instructionsDir, "competencies"),
      prefix: "competencies",
    },
    { directory: path.join(instructionsDir, "commands"), prefix: "commands" },
    { directory: path.join(instructionsDir, "flavors"), prefix: "flavors" },
  ];

  const hashes = {};

  for (const target of scanTargets) {
    scanDir(target.directory, target.prefix, hashes);
  }

  const resultHashes = hashes;
  return resultHashes;
}

/**
 * why: the manifest is committed and read on every machine of the team, so its
 * keys use `/` whatever the platform that wrote them. `path.join` here gave a
 * Windows install `skills\code-style.md`, which a macOS `review` then reported
 * as a file it had never seen.
 */
function scanDir(directory, relativePrefix, hashes) {
  if (!fileSystem.existsSync(directory)) {
    return;
  }

  const entries = fileSystem.readdirSync(directory, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    const relativeFilePath = path.posix.join(relativePrefix, entry.name);

    if (isPackageOnlyAsset(relativeFilePath)) {
      continue;
    }

    if (entry.isDirectory()) {
      scanDir(fullPath, relativeFilePath, hashes);
    } else if (entry.isFile()) {
      hashes[relativeFilePath] = hashFile(fullPath);
    }
  }
}

function compareHashes(stored, current) {
  const changed = [];
  const unchanged = [];
  const added = [];
  const storedHashes = normalizeManifestKeys(stored);

  for (const [relativeFilePath, currentHash] of Object.entries(current)) {
    if (!(relativeFilePath in storedHashes)) {
      added.push(relativeFilePath);
    } else if (storedHashes[relativeFilePath] !== currentHash) {
      changed.push(relativeFilePath);
    } else {
      unchanged.push(relativeFilePath);
    }
  }

  const comparisonResult = { changed, unchanged, added };
  return comparisonResult;
}

/**
 * why: a manifest written on Windows before the keys became POSIX still carries
 * backslashes, and it stays committed until the next install rewrites it.
 */
function normalizeManifestKeys(contentHashes) {
  const entries = Object.entries(contentHashes).map(([manifestKey, hash]) => [
    manifestKey.replaceAll("\\", "/"),
    hash,
  ]);

  const normalizedHashes = Object.fromEntries(entries);
  return normalizedHashes;
}

function daysAgo(isoDate) {
  const ms = Date.now() - new Date(isoDate).getTime();

  const days = Math.floor(ms / (1000 * 60 * 60 * 24));

  if (days < 0) {
    const futureResult = "just now";
    return futureResult;
  }

  if (days === 0) {
    const todayResult = "today";
    return todayResult;
  }

  if (days === 1) {
    const yesterdayResult = "1 day ago";
    return yesterdayResult;
  }

  const daysResult = `${days} days ago`;
  return daysResult;
}

const MANIFEST_STATE = Object.freeze({
  loaded: "loaded",
  absent: "absent",
  unreadable: "unreadable",
});

function loadManifest(projectRoot) {
  const { manifest } = inspectManifest(projectRoot);
  return manifest;
}

/**
 * why: the audit has to tell a manifest that is not there from one that does
 * not parse, since either one beside a kit on disk fails and each has its own
 * fix. A UTF-8 byte order mark, which Windows PowerShell 5 and Notepad write,
 * is stripped first: `require` accepts it and `JSON.parse` rejects it, so the
 * same file read as a manifest to one tool and as nothing to the audit.
 */
function inspectManifest(projectRoot) {
  const manifestPath = path.join(projectRoot, ".ai", ".sdg-manifest.json");

  if (!fileSystem.existsSync(manifestPath)) {
    const absentManifest = { manifest: null, state: MANIFEST_STATE.absent };
    return absentManifest;
  }

  try {
    const content = TextFile.read(manifestPath);

    const loadedManifest = {
      manifest: JSON.parse(content),
      state: MANIFEST_STATE.loaded,
    };

    return loadedManifest;
  } catch {
    const unreadableManifest = {
      manifest: null,
      state: MANIFEST_STATE.unreadable,
    };

    return unreadableManifest;
  }
}

export const ManifestUtils = {
  isPackageOnlyAsset,
  hashFile,
  hashFileAsLf,
  computeHashes,
  compareHashes,
  daysAgo,
  loadManifest,
  inspectManifest,
  MANIFEST_STATE,
};
