import crypto from "node:crypto";
import fileSystem from "node:fs";
import path from "node:path";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { CommandText } from "../core/command-text.mjs";
import { FsUtils } from "../core/fs-utils.mjs";

const { getDirname } = FsUtils;
const { spellCommand } = CommandText;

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
  /(?:^|\/)tooling\/scripts\/fixtures(?:\/|$)/,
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

  return hashes;
}

/**
 * why: the manifest is committed and read on every machine of the team, so its
 * keys use `/` whatever the platform that wrote them. `path.join` here gave a
 * Windows install `skills\code-style.md`, a key no other platform finds.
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

const MANIFEST_STATE = Object.freeze({
  loaded: "loaded",
  absent: "absent",
  unreadable: "unreadable",
});

/**
 * why: a manifest that does not parse holds choices an install would replace
 * with the defaults, and "no manifest, run init" sent the developer to do just
 * that. Git still has the file, so the way out is to bring it back.
 */
function findManifestProblem(projectRoot) {
  const { state } = inspectManifest(projectRoot);

  const problems = {
    [MANIFEST_STATE.loaded]: null,
    [MANIFEST_STATE.absent]: {
      code: "MANIFEST_MISSING",
      message: "The guide is not installed here: no .ai/.sdg-manifest.json.",
      advice: `Run \`${spellCommand({ command: "init", targetDirectory: projectRoot })}\` to install it.`,
    },
    [MANIFEST_STATE.unreadable]: {
      code: "MANIFEST_UNREADABLE",
      message: ".ai/.sdg-manifest.json does not parse, so nothing was written.",
      advice:
        "Bring it back with `git checkout -- .ai/.sdg-manifest.json`, or delete it to install with the defaults.",
    },
  };

  const problem = problems[state];
  return problem;
}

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
    const manifest = JSON.parse(TextFile.read(manifestPath));
    const isRecord =
      typeof manifest === "object" &&
      manifest !== null &&
      !Array.isArray(manifest);

    // why: `null` is valid JSON, and a command that took it for a manifest broke.
    if (!isRecord) {
      throw new TypeError("the manifest is not an object");
    }

    const loadedManifest = { manifest, state: MANIFEST_STATE.loaded };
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
  loadManifest,
  findManifestProblem,
  inspectManifest,
  MANIFEST_STATE,
};
