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
import { fileURLToPath } from "node:url";

import { DependencyManifests } from "./dependency-manifests.mjs";
import { DependencyRegistries } from "./dependency-registries.mjs";
import { ChangeSides } from "./check-dependencies-sides.mjs";
import { ManifestReadings } from "./check-dependencies-readings.mjs";
import { DependencyVerdict } from "./check-dependencies-verdict.mjs";

const { readGit } = ChangeSides;
const { UNCHANGED, UNREADABLE, readManifests } = ManifestReadings;
const { judgeManifests } = DependencyVerdict;

const STRICT_FLAG = "--strict";
const BASE_FLAG = "--base";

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
