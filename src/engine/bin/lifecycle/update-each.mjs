/**
 * Update Each: one update plan for every project right under a folder, so a
 * developer with many projects does not open them one by one.
 *
 * It judges each project, then hands each one it can touch to the update of a
 * single project, in a process of its own whose folder is that project, since
 * the audit reads the folder it runs in. It never commits.
 */

import fileSystem from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { AutoUpdatePolicy } from "../../../assets/tooling/scripts/auto-update-policy.mjs";
import { SessionMode } from "../../../assets/tooling/scripts/session-mode.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { KitEmission } from "../../lib/domain/kit-emission.mjs";
import { ManifestUtils } from "../../lib/domain/manifest-utils.mjs";
import { Updater } from "./update-bundle.mjs";

const { compareVersions, readDirtyInstallFiles } = AutoUpdatePolicy;
const { inspectManifest, MANIFEST_STATE } = ManifestUtils;
const { success, fail } = ResultUtils;

const require = createRequire(import.meta.url);
const packageJson = require("../../../../package.json");

const CLI_ENTRY = fileURLToPath(new URL("../index.mjs", import.meta.url));
const GUIDES_DIRECTORY = fileURLToPath(
  new URL("../../../../docs/guides/", import.meta.url),
);

const SESSION_FILE = path.join(".ai", "backlog", "session.md");
const CAUSE_LINE_COUNT = 3;
const RELEASE = /^\d+\.\d+\.\d+$/;
const OUTPUT_LIMIT_BYTES = 64 * 1024 * 1024;
const RESULT_LINE = /^\s*(?:✅ Updated to|❌|Already failing before)/;

function updateEach(parentDirectory, options = {}) {
  const updateOutcome = orchestrateEach(parentDirectory, options);
  return updateOutcome;
}

function orchestrateEach(
  parentDirectory,
  { isApproved = false, applyProject = applyInOwnProcess },
) {
  if (!isFolder(parentDirectory)) {
    const missingFolder = refuse(`"${parentDirectory}" is not a folder`);
    return missingFolder;
  }

  const projects = listProjects(parentDirectory).map(judgeProject);

  if (projects.length === 0) {
    const noProjects = refuse(
      `no project with the guide right under ${parentDirectory}`,
    );

    return noProjects;
  }

  console.log(describePlan(projects, { parentDirectory, isApproved }));
  const readyProjects = projects.filter(isReady);

  if (!isApproved || readyProjects.length === 0) {
    const plannedOnly = success({ projects, applied: [] });
    return plannedOnly;
  }

  const applied = readyProjects.map((project) =>
    reportApplied(project, applyProject(project.directory)),
  );

  const appliedOutcome = concludeUpdate(projects, applied);
  return appliedOutcome;
}

function isFolder(directory) {
  const stats = fileSystem.statSync(directory, { throwIfNoEntry: false });
  const isDirectory = stats?.isDirectory() ?? false;
  return isDirectory;
}

function refuse(reason) {
  console.log(`\n  ❌ update --each: ${reason}. Nothing was written.\n`);
  process.exitCode = 1;

  const refusal = fail(reason, "EACH_REFUSED");
  return refusal;
}

/**
 * why: only the folders right under it. A walk to the bottom would reach the
 * worktrees and the fixtures inside each project, which nobody asked to update.
 */
function listProjects(parentDirectory) {
  const projectDirectories = fileSystem
    .readdirSync(parentDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(parentDirectory, entry.name))
    .filter(
      (directory) => inspectManifest(directory).state !== MANIFEST_STATE.absent,
    )
    .sort();

  return projectDirectories;
}

function judgeProject(directory) {
  const { manifest } = inspectManifest(directory);
  const installedVersion = manifest?.sdgAgentVersion;
  const project = { name: path.basename(directory), directory };

  if (!RELEASE.test(installedVersion)) {
    const unnamedRelease = {
      ...project,
      status: "skipped",
      reason: "its manifest does not name a release",
    };

    return unnamedRelease;
  }

  const verdict = judgeRelease(directory, installedVersion);

  const judgedProject = { ...project, installedVersion, ...verdict };
  return judgedProject;
}

function judgeRelease(directory, installedVersion) {
  const versionOrder = compareVersions(installedVersion, packageJson.version);

  if (versionOrder === 0) {
    const currentVerdict = { status: "current" };
    return currentVerdict;
  }

  const reason =
    versionOrder > 0
      ? "this CLI is older, and an update never moves back"
      : findSkipReason(directory);

  const verdict =
    reason === null
      ? {
          status: "ready",
          majors: Updater.listCrossedMajors(
            installedVersion,
            packageJson.version,
          ),
          removedFiles: KitEmission.listOffCanonFiles(directory),
        }
      : { status: "skipped", reason };

  return verdict;
}

function findSkipReason(directory) {
  if (hasOpenTask(directory)) {
    const openTask = "a task is in progress in .ai/backlog/session.md";
    return openTask;
  }

  const { isTreeDirty, dirtyFiles, detail } = readDirtyInstallFiles({
    projectRoot: directory,
  });

  if (!isTreeDirty) {
    return null;
  }

  const dirtyReason =
    dirtyFiles.length > 0 ? `uncommitted changes in ${detail}` : detail;

  return dirtyReason;
}

/**
 * why: the session is looked for upward, so a project with none of its own
 * would answer for a task open in a folder above it.
 */
function hasOpenTask(directory) {
  const hasOwnSession = fileSystem.existsSync(
    path.join(directory, SESSION_FILE),
  );

  const isOpen = hasOwnSession && SessionMode.isTaskInProgress(directory);
  return isOpen;
}

function describePlan(projects, { parentDirectory, isApproved }) {
  const readyProjects = projects.filter(isReady);

  const lines = [
    "",
    `  🔄 Update plan to v${packageJson.version}, for the projects right under ${parentDirectory}`,
    "",
    ...projects.map(describeProject),
    ...describeGuides(readyProjects),
    "",
    describeNextStep({ parentDirectory, isApproved, readyProjects }),
    "",
  ];

  const planText = lines.join("\n");
  return planText;
}

function isReady({ status }) {
  const isUpdatable = status === "ready";
  return isUpdatable;
}

function describeProject({ name, status, reason, ...plan }) {
  const DESCRIPTIONS = {
    ready: () => `  ➕ ${name}: ${describeReady(plan)}`,
    current: () => `  ✅ ${name}: already on this release`,
    skipped: () => `  ⏭️  ${name}: skipped, ${reason}`,
  };

  const projectLine = DESCRIPTIONS[status]();
  return projectLine;
}

/**
 * why: a file somebody wrote inside the kit goes away with the update, so it
 * is named here, as the plan of a single project does.
 */
function describeReady({ installedVersion, majors, removedFiles }) {
  const removalLines = removedFiles.map(
    (relativePath) =>
      `\n      removes .ai/kit/${relativePath.replaceAll("\\", "/")}`,
  );

  const readyText = `v${installedVersion}${describeMajors(majors)}${removalLines.join("")}`;
  return readyText;
}

function describeMajors(majors) {
  const majorNames = majors.map((major) => `v${major}`).join(", ");

  const majorNote = majors.length === 0 ? "" : `, crosses ${majorNames}`;
  return majorNote;
}

/**
 * why: a major changes what the rules ask of a project, and its guide lists
 * the steps an install cannot take alone. Said once, for all the projects.
 */
function describeGuides(readyProjects) {
  const majors = new Set(readyProjects.flatMap((project) => project.majors));

  if (majors.size === 0) {
    const noGuides = [];
    return noGuides;
  }

  const guideLines = [
    "",
    "  ⚠️  Read the guide of each major before applying. An agent applies a major only when the developer names it:",
    ...[...majors].sort((left, right) => left - right).map(describeGuide),
  ];

  return guideLines;
}

function describeGuide(major) {
  const guidePath = path.join(GUIDES_DIRECTORY, `MIGRATION-v${major}.md`);

  const guide = fileSystem.existsSync(guidePath)
    ? guidePath
    : "no guide ships; its CHANGELOG section says what breaks";

  const guideLine = `      v${major}: ${guide}`;
  return guideLine;
}

function describeNextStep({ parentDirectory, isApproved, readyProjects }) {
  if (readyProjects.length === 0) {
    const nothingToUpdate = "  Nothing to update.";
    return nothingToUpdate;
  }

  const nextStep = isApproved
    ? `  Applying to ${readyProjects.length} project(s), one at a time.`
    : `  Nothing was written. Apply with: npx spec-driven-guide@${packageJson.version} update --each "${parentDirectory}" --yes`;

  return nextStep;
}

function applyInOwnProcess(directory) {
  const { status, stdout, stderr, error } = spawnSync(
    process.execPath,
    [CLI_ENTRY, "update", "--yes"],
    { cwd: directory, encoding: "utf8", maxBuffer: OUTPUT_LIMIT_BYTES },
  );

  const outcome = {
    isUpdated: status === 0,
    output: [stdout, stderr, error?.message].filter(Boolean).join("\n"),
  };

  return outcome;
}

function reportApplied({ name }, { isUpdated, output }) {
  const heading = `  ${isUpdated ? "✅" : "❌"} ${name}`;
  const detailLines = readDetail(output).map((line) => `      ${line}`);

  const advice = isUpdated
    ? []
    : [
        "      For the whole cause: npx spec-driven-guide audit, in the project",
      ];

  console.log([heading, ...detailLines, ...advice].join("\n"));

  const appliedProject = { name, isUpdated };
  return appliedProject;
}

/**
 * why: an update that stopped halfway printed none of the lines it ends with,
 * and its last lines are then the only cause there is.
 */
function readDetail(output) {
  const writtenLines = output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

  const resultLines = writtenLines.filter((line) => RESULT_LINE.test(line));

  const detail =
    resultLines.length > 0
      ? resultLines
      : writtenLines.slice(-CAUSE_LINE_COUNT);

  return detail;
}

function concludeUpdate(projects, applied) {
  const failedNames = applied
    .filter(({ isUpdated }) => !isUpdated)
    .map(({ name }) => name);

  const updatedCount = applied.length - failedNames.length;

  console.log(
    `\n  ${updatedCount} updated, ${failedNames.length} with a problem. Nothing was committed: review and commit each one.\n`,
  );

  if (failedNames.length > 0) {
    process.exitCode = 1;

    const incompleteUpdate = fail(
      `a problem in ${failedNames.join(", ")}`,
      "EACH_INCOMPLETE",
    );

    return incompleteUpdate;
  }

  const completeUpdate = success({ projects, applied });
  return completeUpdate;
}

export const EachUpdater = { updateEach };
