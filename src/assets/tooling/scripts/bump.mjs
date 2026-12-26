#!/usr/bin/env node

/**
 * The release bump of the `manual` mode: picks the next version, writes it to
 * package.json (and every lockfile present: npm-shrinkwrap.json,
 * package-lock.json), and promotes
 * `## [Unreleased]` in CHANGELOG.md to that version, dated today.
 *
 *   node bump.mjs <feat|fix|docs|land|audit|refactor|major|patch|minor|auto>
 *
 * `auto` derives the level from the commits since the last tag, with the table
 * release-please applies in CI. Git is only read, never written: staging,
 * committing and tagging stay with the person who approves the release.
 *
 * why: one file, because four scripts did this job and drifted apart. `init`
 * copies it into a Node project as `scripts/bump.mjs`; here it runs in place.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const LEVEL_BY_TYPE = {
  feat: "minor",
  fix: "patch",
  docs: "patch",
  land: "patch",
  audit: "patch",
  refactor: "patch",
  major: "major",
  patch: "patch",
  minor: "minor",
};

const AUTO_TYPE = "auto";
const TAGGED_VERSION = /^v?(\d+\.\d+\.\d+)$/;
const PLAIN_VERSION = /^\d+\.\d+\.\d+$/;
// why: the message git writes for a merge names no change of its own.
const MERGE_SUBJECT =
  /^Merge (?:(?:(?:remote-tracking )?branch(?:es)?|tag|commit) '|pull request #)/;
const VERSION_TAGS = ["--match", "v[0-9]*.[0-9]*", "--match", "[0-9]*.[0-9]*"];
const GIT_OUTPUT_LIMIT = 256 * 1024 * 1024;
const FIRST_INDENTATION = /^\{\n([ \t]+)/;
const LINK_REFERENCE = /^\[[^\]]+\]:[ \t]*<?https?:\/\/\S+[ \t]*$/gm;
const LEVEL_PRECEDENCE = ["patch", "minor", "major"];
const UNRELEASED_HEADING = /^##[ \t]*\[Unreleased\].*$/im;
const NEXT_RELEASE_HEADING = /\n## \[/;
const SECTION_HEADING = /^###.*$/gm;
const FRESH_BLOCK = "## [Unreleased]\n\n### Added\n\n### Fixed\n\n";
const BYTE_ORDER_MARK = "\uFEFF";
const LEADING_BYTE_ORDER_MARK = /^\uFEFF/;
const ANY_LINE_BREAK = /\r\n?/g;
const FIRST_LINE_BREAK = /\r\n|\n/;
const CRLF = "\r\n";
const LF = "\n";

function run() {
  bumpFromCommandLine();
}

function bumpFromCommandLine() {
  const rootDirectory = process.cwd();
  const requestedType = process.argv[2];
  const packagePath = path.join(rootDirectory, "package.json");
  const packageData = readPackageJson(packagePath);
  const currentVersion = packageData.version;

  const level = resolveLevel(requestedType, () =>
    readCommitsSinceLastTag(currentVersion),
  );

  const nextVersion = incrementVersion(currentVersion, level);

  // why: every refusal is decided before the first write, so a refused bump
  // leaves every file exactly as it was.
  const plannedFiles = [
    planVersion(packagePath, nextVersion),
    ...planLockfiles(rootDirectory, nextVersion),
    ...planChangelog(rootDirectory, nextVersion),
  ];

  for (const { filePath, text, format } of plannedFiles) {
    writeTextFile(filePath, text, format);
  }

  console.log(`✅ ${currentVersion} → ${nextVersion} (${level})`);
  console.log("⚠️  Files updated. Commit only after the release is approved.");
}

function resolveLevel(requestedType, readCommits) {
  if (requestedType === AUTO_TYPE) {
    const derivedLevel = deriveLevel(readCommits());
    return derivedLevel;
  }

  const level = LEVEL_BY_TYPE[requestedType];
  if (level === undefined) {
    const acceptedTypes = [...Object.keys(LEVEL_BY_TYPE), AUTO_TYPE].join("|");
    throw new Error(`Usage: bump.mjs <${acceptedTypes}>`);
  }

  return level;
}

function deriveLevel(commitMessages) {
  const hasCommits = commitMessages.length > 0;
  if (!hasCommits) {
    throw new Error("No commits since the last tag. Nothing to release.");
  }

  const detectedTypes = commitMessages.map(detectBumpType);
  const strongestLevel = selectStrongestLevel(detectedTypes);

  if (strongestLevel === null) {
    throw new Error(
      "No commit since the last tag releases: chore and test never do.",
    );
  }

  return strongestLevel;
}

/**
 * why: the table in `versioning.md`, which the release-please config applies
 * in CI. A project that starts on a local bump and later wires the action keeps
 * producing the same numbers, so moving between the two modes never renumbers
 * a release. `version-table.test.mjs` holds this function to that table.
 */
function detectBumpType(commitMessage) {
  const [firstLine] = commitMessage.split("\n");
  const footer = commitMessage.split("\n").slice(1).join("\n");

  const BUMP_RULES = [
    { test: () => /^[a-z]+(\([^)]+\))?!:/.test(firstLine), value: "major" },
    { test: () => /BREAKING CHANGE:/m.test(footer), value: "major" },
    { test: () => /^(chore|test)(\([^)]+\))?:/.test(firstLine), value: "skip" },
    { test: () => MERGE_SUBJECT.test(firstLine), value: "skip" },
    { test: () => /^feat(\([^)]+\))?:/.test(firstLine), value: "minor" },
  ];

  const matchedRule = BUMP_RULES.find((rule) => rule.test());
  const bumpType = matchedRule?.value ?? "patch";
  return bumpType;
}

function selectStrongestLevel(bumpTypes) {
  const strongestLevel =
    LEVEL_PRECEDENCE.findLast((level) => bumpTypes.includes(level)) ?? null;

  return strongestLevel;
}

function incrementVersion(currentVersion, level) {
  // why: a pre-release leads to a version of its own, and a bump would skip it.
  if (!PLAIN_VERSION.test(currentVersion)) {
    throw new Error(`Not a plain x.y.z version: ${currentVersion}`);
  }

  const [major, minor, patch] = currentVersion.split(".").map(Number);

  const INCREMENTERS = {
    major: () => `${major + 1}.0.0`,
    minor: () => `${major}.${minor + 1}.0`,
    patch: () => `${major}.${minor}.${patch + 1}`,
  };

  const nextVersion = INCREMENTERS[level]();
  return nextVersion;
}

function planChangelog(rootDirectory, nextVersion) {
  const filePath = path.join(rootDirectory, "CHANGELOG.md");
  if (!fileSystem.existsSync(filePath)) {
    console.warn("⚠️  CHANGELOG.md not found. Bumping the version only.");
    return [];
  }

  const { text, format } = readTextFile(filePath);
  const releaseDate = formatLocalDate(new Date());

  const promotedText = promoteUnreleased(text, nextVersion, releaseDate);

  const plannedFiles = [{ filePath, text: promotedText, format }];
  return plannedFiles;
}

// why: in UTC, a release made in the evening of the Americas is dated tomorrow.
function formatLocalDate(date) {
  const shiftedTime = date.getTime() - date.getTimezoneOffset() * 60_000;
  const localDate = new Date(shiftedTime).toISOString().slice(0, 10);
  return localDate;
}

/**
 * Renames `## [Unreleased]` to the release heading, drops the scaffolding
 * sections the cycle left empty, and seeds a fresh Unreleased block above it.
 */
function promoteUnreleased(content, version, releaseDate) {
  guardNotAlreadyPromoted(content, version);

  const headingMatch = content.match(UNRELEASED_HEADING);
  if (headingMatch === null) {
    throw new Error("No `## [Unreleased]` heading found in CHANGELOG.md.");
  }

  guardNarrativePresent(content, headingMatch);

  const releaseHeading = `## [${version}] - ${releaseDate}`;
  const renamedContent = content.replace(UNRELEASED_HEADING, releaseHeading);
  const compactedContent = dropEmptySubsections(renamedContent, releaseHeading);

  const promotedContent = compactedContent.replace(
    releaseHeading,
    `${FRESH_BLOCK}${releaseHeading}`,
  );

  return promotedContent;
}

// why: a second run would otherwise stack two headings for one version, and the
// first symptom is a release whose notes sit under the wrong number.
function guardNotAlreadyPromoted(content, version) {
  const escapedVersion = version.replace(/\./g, "\\.");
  const versionHeading = new RegExp(`^##[ \t]*\\[${escapedVersion}\\]`, "m");

  if (versionHeading.test(content)) {
    throw new Error(`CHANGELOG.md already carries a [${version}] section.`);
  }
}

/**
 * why: promoting an empty block mints a version header with no narrative behind
 * it, which is the one thing a changelog exists to prevent. Section headings
 * with nothing under them, and link references, do not count as narrative.
 */
function guardNarrativePresent(content, headingMatch) {
  const bodyStart = headingMatch.index + headingMatch[0].length;
  const unreleasedBody = readBlockBody(content, bodyStart);
  const withoutScaffolding = unreleasedBody
    .replace(SECTION_HEADING, "")
    .replace(LINK_REFERENCE, "");

  const hasNarrative = withoutScaffolding.trim().length > 0;

  if (!hasNarrative) {
    throw new Error("[Unreleased] is empty. Write the entry before bumping.");
  }
}

function readBlockBody(content, bodyStart) {
  const remainder = content.slice(bodyStart);
  const nextReleaseOffset = remainder.search(NEXT_RELEASE_HEADING);
  const bodyEnd = nextReleaseOffset >= 0 ? nextReleaseOffset : remainder.length;

  const blockBody = remainder.slice(0, bodyEnd);
  return blockBody;
}

/**
 * `### Added` and `### Fixed` are scaffolding the next cycle writes into. A
 * cycle that only fixed things must not ship a released block advertising an
 * empty `### Added`: the scaffold belongs to `[Unreleased]`, not to history.
 */
function dropEmptySubsections(content, releaseHeading) {
  const blockStart = content.indexOf(releaseHeading) + releaseHeading.length;
  const releasedBlock = readBlockBody(content, blockStart);
  const blockEnd = blockStart + releasedBlock.length;

  const sections = releasedBlock.split(/\n(?=### )/);
  const populatedSections = sections.filter(isPopulatedSection);

  const compactedContent =
    content.slice(0, blockStart) +
    populatedSections.join("\n") +
    content.slice(blockEnd);

  return compactedContent;
}

function isPopulatedSection(section) {
  const isSubsection = section.startsWith("### ");
  if (!isSubsection) {
    return true;
  }

  const [, ...bodyLines] = section.split("\n");

  const hasBody = bodyLines.some((line) => line.trim().length > 0);
  return hasBody;
}

function readPackageJson(packagePath) {
  if (!fileSystem.existsSync(packagePath)) {
    throw new Error(`Not found: ${packagePath}`);
  }

  const parsed = JSON.parse(readTextFile(packagePath).text);

  const hasVersion =
    typeof parsed.version === "string" && parsed.version.length > 0;

  if (!hasVersion) {
    throw new Error(`Missing "version" field in ${packagePath}`);
  }

  return parsed;
}

// why: npm keeps the root version in two places of the lockfile, and rewrites
// both on the next `npm install` when they are left behind.
function planVersion(filePath, nextVersion) {
  const { text, format } = readTextFile(filePath);
  const versionedData = parseJson(filePath, text);
  versionedData.version = nextVersion;

  if (versionedData.packages?.[""]) {
    versionedData.packages[""].version = nextVersion;
  }

  const indentation = text.match(FIRST_INDENTATION)?.[1] ?? "  ";
  const versionedText = `${JSON.stringify(versionedData, null, indentation)}\n`;

  const plannedFile = { filePath, text: versionedText, format };
  return plannedFile;
}

function parseJson(filePath, text) {
  try {
    const parsed = JSON.parse(text);
    return parsed;
  } catch (cause) {
    const fileName = path.basename(filePath);
    throw new Error(`${fileName}: ${cause.message}`, { cause });
  }
}

// why: a published package may carry `npm-shrinkwrap.json` in place of
// `package-lock.json`, so every lockfile present is written.
const LOCKFILE_NAMES = ["npm-shrinkwrap.json", "package-lock.json"];

function planLockfiles(rootDirectory, nextVersion) {
  const plannedLockfiles = LOCKFILE_NAMES.map((name) =>
    path.join(rootDirectory, name),
  )
    .filter((lockfilePath) => fileSystem.existsSync(lockfilePath))
    .map((lockfilePath) => planVersion(lockfilePath, nextVersion));

  return plannedLockfiles;
}

/**
 * why: `init` copies this file alone into a project's `scripts/`, where
 * `text-file.mjs` does not sit beside it, so the bump carries its own copy of
 * that module's line-ending rule. `bump.test.mjs` holds the copy to the
 * module on the same inputs, so the two cannot drift apart.
 */
function readTextFile(filePath) {
  const rawText = fileSystem.readFileSync(filePath, "utf8");

  const textFile = {
    text: normalizeText(rawText),
    format: detectTextFormat(rawText),
  };

  return textFile;
}

function detectTextFormat(rawText) {
  const firstLineBreak = rawText.match(FIRST_LINE_BREAK);
  const isCrlf = firstLineBreak !== null && firstLineBreak[0] === CRLF;

  const textFormat = {
    eol: isCrlf ? CRLF : LF,
    hasBom: rawText.startsWith(BYTE_ORDER_MARK),
  };

  return textFormat;
}

function normalizeText(text) {
  const normalizedText = text
    .replace(LEADING_BYTE_ORDER_MARK, "")
    .replace(ANY_LINE_BREAK, LF);

  return normalizedText;
}

function formatText(text, textFormat) {
  const lfText = normalizeText(text);
  const body = textFormat.eol === CRLF ? lfText.replaceAll(LF, CRLF) : lfText;

  const formattedText = textFormat.hasBom ? `${BYTE_ORDER_MARK}${body}` : body;
  return formattedText;
}

function writeTextFile(filePath, text, textFormat) {
  fileSystem.writeFileSync(filePath, formatText(text, textFormat));
}

function readCommitsSinceLastTag(currentVersion) {
  const lastTag = readLastTag();
  refuseStaleTag(lastTag, currentVersion);

  const range = lastTag === null ? [] : [`${lastTag}..HEAD`];
  const logArguments = ["log", "-z", "--format=%B", ...range];
  const rawLog = readGitOutput(logArguments);
  const commitMessages = rawLog
    .split("\0")
    .filter((entry) => entry.trim() !== "");

  return commitMessages;
}

/**
 * why: `auto` reads the commits since the last tag, so a tag older than the
 * version in package.json means releases went untagged, and the range would
 * count commits those releases already shipped. A tag of another kind
 * (`pkg@1.0.0`, `baseline`) counts only where no version tag exists.
 */
function refuseStaleTag(lastTag, currentVersion) {
  const taggedVersion = lastTag?.match(TAGGED_VERSION)?.[1] ?? null;
  const isStale = taggedVersion !== null && taggedVersion !== currentVersion;

  if (isStale) {
    throw new Error(
      `The last tag, ${lastTag}, is not package.json's ${currentVersion}: the releases since it were not tagged, so auto would count commits they already shipped. Tag each release commit as v<version>, or pass the type instead of auto.`,
    );
  }
}

// why: no tag yet is the ordinary state before a first release, and git reports
// it with a non-zero exit that would otherwise read as a broken repository.
function readLastTag() {
  const lastTag = describeTag(VERSION_TAGS) ?? describeTag([]);
  return lastTag;
}

function describeTag(tagFilter) {
  try {
    const lastTag = execFileSync(
      "git",
      ["describe", "--tags", "--abbrev=0", ...tagFilter],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();

    return lastTag;
  } catch {
    return null;
  }
}

function readGitOutput(gitArguments) {
  try {
    const rawOutput = execFileSync("git", gitArguments, {
      encoding: "utf8",
      maxBuffer: GIT_OUTPUT_LIMIT,
    });

    return rawOutput;
  } catch {
    throw new Error("Could not read the commit history. Is this a git repo?");
  }
}

export const Bump = {
  resolveLevel,
  deriveLevel,
  detectBumpType,
  incrementVersion,
  promoteUnreleased,
  selectStrongestLevel,
  dropEmptySubsections,
  normalizeText,
  detectTextFormat,
  formatText,
};

function isDirectRun() {
  if (!process.argv[1]) {
    return false;
  }

  const currentFile = fileURLToPath(import.meta.url);
  const entryFile = fileSystem.realpathSync(path.resolve(process.argv[1]));

  const isEntry = currentFile === entryFile;
  return isEntry;
}

// why: the file is copied into projects that do not have the engine, so it
// carries its own entry guard instead of importing FsUtils.bootstrapIfDirect.
if (isDirectRun()) {
  try {
    run();
  } catch (error) {
    console.error(`❌ ${error.message}`);
    process.exit(1);
  }
}
