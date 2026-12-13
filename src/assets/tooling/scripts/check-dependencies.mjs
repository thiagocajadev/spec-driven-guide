#!/usr/bin/env node
/**
 * check-dependencies: refuses a dependency the registry does not know.
 *
 *   node check-dependencies.mjs            # staged package.json against HEAD
 *   node check-dependencies.mjs --base <ref> [--strict]
 *
 * Lists the names added to `package.json` (dependencies, devDependencies,
 * optionalDependencies, peerDependencies) and asks npm about each:
 * - a name the registry answers with 404 is refused: an agent can write a
 *   package that does not exist, and an attacker can register it later;
 * - a package first published less than 30 days ago warns;
 * - a private registry that refuses the question (401, 403) warns that it
 *   could not verify;
 * - an unreachable registry reports skipped and exits 0, or exits 1 under
 *   `--strict`, which CI runs: a check that could not run never reads as passed.
 *
 * Only `package.json` is read. A spec that is not a registry version (a path,
 * a git URL, a workspace) is named and left alone. `npm` itself answers, so the
 * project's `.npmrc` registry and auth apply, and only names already in the
 * manifest leave the machine.
 *
 * why: OWASP LLM05 and LLM09 both describe a hallucinated package name an
 * attacker registers (docs/research/ANTI-SLOP-SURVEY.md). A new dependency in
 * an ai-driven run stays an impediment whatever this says; it informs.
 */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const MANIFEST = "package.json";
const DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];

const STRICT_FLAG = "--strict";
const BASE_FLAG = "--base";
const YOUNG_PACKAGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const REGISTRY_TIMEOUT_MS = 15000;
// why: npm's own naming rule, with no leading dash, so a name can never be
// read as an option; the name also follows `--` on npm's command line.
const PACKAGE_NAME = /^(?:@[a-z0-9~][a-z0-9-._~]*\/)?[a-z0-9~][a-z0-9-._~]*$/;
const NPM_ALIAS = /^npm:((?:@[^/@]+\/)?[^@]+)(?:@.*)?$/;
// why: a path, a URL, a git remote, a workspace and the `owner/repo` GitHub
// shorthand are not registry versions; looking them up would read as found.
const NON_REGISTRY_SPEC =
  /^(?:file:|link:|workspace:|git\+|git:|git@|ssh:|github:|gitlab:|bitbucket:|https?:|\.{0,2}\/|[\w.-]+\/[\w.-]+(?:#.*)?$)/;

const MISSING = "missing";
const FOUND = "found";
const UNVERIFIABLE = "unverifiable";
const UNREACHABLE = "unreachable";
const UNCHANGED = "unchanged";
const UNREADABLE = "unreadable";
const READ = "read";

function run() {
  reportDependencies(process.cwd());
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
function reportDependencies(projectDirectory) {
  const options = readOptions(process.argv.slice(2));
  const reading = readManifests(projectDirectory, options);

  if (reading.kind === UNCHANGED) {
    process.stdout.write(
      "check-dependencies: package.json unchanged, skipped.\n",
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

  const verdict = judgeDependencies({
    ...reading.manifests,
    readRegistry: readNpmRegistry,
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
 * is what CI holds after checkout.
 */
function readManifests(projectDirectory, options) {
  const problem = findReadingProblem(projectDirectory, options);

  if (problem !== null) {
    return problem;
  }

  const changedPaths = options.isBaseMode
    ? readGit(projectDirectory, [
        "diff",
        "--name-only",
        options.baseRef,
        "--",
        MANIFEST,
      ])
    : readGit(projectDirectory, [
        "diff",
        "--cached",
        "--name-only",
        "--",
        MANIFEST,
      ]);

  if (changedPaths === null) {
    const diffFailure = {
      kind: UNREADABLE,
      reason: "git could not list the changed files; not verified.",
      isFatal: false,
    };

    return diffFailure;
  }

  if (!changedPaths.trim()) {
    const unchanged = { kind: UNCHANGED };
    return unchanged;
  }

  const beforeText = readGit(projectDirectory, [
    "show",
    `${options.isBaseMode ? options.baseRef : "HEAD"}:${MANIFEST}`,
  ]);

  const afterText = options.isBaseMode
    ? readFileText(path.join(projectDirectory, MANIFEST))
    : readGit(projectDirectory, ["show", `:${MANIFEST}`]);

  const before = parseManifest(beforeText);
  const after = parseManifest(afterText);

  const reading =
    after === null || afterText === null
      ? {
          kind: UNREADABLE,
          reason: "refused. package.json is missing or is not valid JSON.",
          isFatal: true,
        }
      : { kind: READ, manifests: { before: before ?? {}, after } };

  return reading;
}

function findReadingProblem(projectDirectory, options) {
  const isRepository =
    readGit(projectDirectory, ["rev-parse", "--git-dir"]) !== null;

  if (!isRepository) {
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
      readGit(projectDirectory, [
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

function readGit(projectDirectory, gitArguments) {
  try {
    const gitOutput = execFileSync("git", gitArguments, {
      cwd: projectDirectory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

    return gitOutput;
  } catch {
    const noOutput = null;
    return noOutput;
  }
}

function readFileText(filePath) {
  try {
    const fileText = fileSystem.readFileSync(filePath, "utf8");
    return fileText;
  } catch {
    const noText = null;
    return noText;
  }
}

/**
 * why: a manifest absent before the change reads as empty, so every name in it
 * counts as added; one that does not parse reads as null, which refuses.
 */
function parseManifest(manifestText) {
  if (!manifestText) {
    const emptyManifest = {};
    return emptyManifest;
  }

  const manifest = parseJson(manifestText);
  return manifest;
}

/**
 * why: a key kept with a new target (`foo` moved from `^1.0.0` to
 * `npm:other@1` or to a git URL) installs other code under a known name, so
 * a dependency counts as added when its name or its resolved target is new.
 */
function listAddedDependencies(before, after) {
  const readTargets = (manifest) =>
    DEPENDENCY_SECTIONS.flatMap((section) =>
      Object.entries(manifest[section] ?? {}).map(([name, spec]) => {
        const dependency = { name, spec: String(spec) };
        const target = readRegistryName(dependency) ?? dependency.spec;

        const entry = { ...dependency, target };
        return entry;
      }),
    );

  const knownTargets = new Map(
    readTargets(before).map(({ name, target }) => [name, target]),
  );

  const addedDependencies = readTargets(after)
    .filter(({ name, target }) => knownTargets.get(name) !== target)
    .map(({ name, spec }) => ({ name, spec }));

  return addedDependencies;
}

function readRegistryName({ name, spec }) {
  const aliasMatch = spec.match(NPM_ALIAS);

  if (aliasMatch) {
    const aliasTarget = aliasMatch[1];
    return aliasTarget;
  }

  const registryName = NON_REGISTRY_SPEC.test(spec) ? null : name;
  return registryName;
}

/**
 * why: pure over the two manifests and an injected registry reader, so the
 * suite judges every outcome without the network. Once the registry is out of
 * reach the remaining names are not asked, so a hung registry costs one
 * timeout, not one per name.
 */
function judgeDependencies({ before, after, readRegistry, now, isStrict }) {
  const added = listAddedDependencies(before, after);
  const reachState = { isReachable: true };
  const askRegistry = (name) => {
    const answer = reachState.isReachable
      ? readRegistry(name)
      : { outcome: UNREACHABLE };

    reachState.isReachable &&= answer.outcome !== UNREACHABLE;
    return answer;
  };

  const lines = added.map((dependency) =>
    judgeDependency(dependency, askRegistry, now),
  );

  const isRefused = lines.some(({ outcome }) => outcome === MISSING);
  const isUnreached = lines.some(({ outcome }) => outcome === UNREACHABLE);
  const exitCode = isRefused || (isStrict && isUnreached) ? 1 : 0;

  const heading = isRefused
    ? "check-dependencies: refused. The registry does not know a package this change adds:"
    : `check-dependencies: ${added.length} added package(s) read.`;

  const verdict = {
    exitCode,
    message: [heading, ...lines.map(({ text }) => `  ${text}`), ""].join("\n"),
  };

  return verdict;
}

function judgeDependency(dependency, readRegistry, now) {
  const registryName = readRegistryName(dependency);

  if (registryName === null) {
    const localLine = {
      outcome: FOUND,
      text: `${dependency.name}: ${dependency.spec} is not a registry version, not looked up`,
    };

    return localLine;
  }

  if (!PACKAGE_NAME.test(registryName)) {
    const invalidLine = {
      outcome: MISSING,
      text: `${registryName}: not a valid npm package name`,
    };

    return invalidLine;
  }

  const answer = readRegistry(registryName);
  const dependencyLine = describeAnswer(registryName, answer, now);
  return dependencyLine;
}

function describeAnswer(registryName, answer, now) {
  const ageDays = answer.createdAt
    ? Math.floor((now - Date.parse(answer.createdAt)) / DAY_MS)
    : null;

  const texts = {
    [MISSING]: `${registryName}: not on the registry. Check the name before installing it`,
    [UNVERIFIABLE]: `${registryName}: the registry refused the question (${answer.detail}); not verified`,
    [UNREACHABLE]: `${registryName}: the registry could not be reached; skipped, not verified`,
    [FOUND]:
      ageDays !== null && ageDays < YOUNG_PACKAGE_DAYS
        ? `${registryName}: first published ${ageDays} day(s) ago. Warning: a new name can be a squatted one`
        : `${registryName}: on the registry`,
  };

  const answerLine = { outcome: answer.outcome, text: texts[answer.outcome] };
  return answerLine;
}

function readNpmRegistry(registryName) {
  const npmCommand = resolveNpmCommand();
  const outcome = spawnSync(
    npmCommand.executable,
    [
      ...npmCommand.prefix,
      "view",
      "--json",
      "--",
      registryName,
      "name",
      "time.created",
    ],
    { encoding: "utf8", timeout: REGISTRY_TIMEOUT_MS },
  );

  const answer = classifyNpmAnswer(outcome);
  return answer;
}

/**
 * why: Windows runs `npm.cmd` only through a shell, which concatenates the
 * arguments unescaped. Node runs npm's own script instead: the path npm sets
 * for its scripts, or the copy installed beside `node`; `npm` on the PATH
 * is the last resort, and on Windows it fails and reads as unreachable.
 */
function resolveNpmCommand() {
  const besideNode = path.join(
    path.dirname(process.execPath),
    "node_modules",
    "npm",
    "bin",
    "npm-cli.js",
  );

  const npmScript = [process.env.npm_execpath, besideNode].find(
    (candidate) =>
      path.basename(candidate ?? "") === "npm-cli.js" &&
      fileSystem.existsSync(candidate),
  );

  const npmCommand = npmScript
    ? { executable: process.execPath, prefix: [npmScript] }
    : { executable: "npm", prefix: [] };

  return npmCommand;
}

function classifyNpmAnswer({ status, stdout, stderr, error }) {
  const errorText = `${stdout ?? ""}\n${stderr ?? ""}`;

  const parsed = status === 0 ? parseJson(stdout) : null;

  if (parsed !== null) {
    const foundAnswer = { outcome: FOUND, createdAt: parsed["time.created"] };
    return foundAnswer;
  }

  if (/\bE404\b/.test(errorText)) {
    const missingAnswer = { outcome: MISSING };
    return missingAnswer;
  }

  const authCode = errorText.match(/\b(E401|E403|ENEEDAUTH)\b/);

  const otherAnswer = authCode
    ? { outcome: UNVERIFIABLE, detail: authCode[1] }
    : { outcome: UNREACHABLE, detail: error?.code ?? "no answer" };

  return otherAnswer;
}

// why: an answer npm printed but nobody can read is no answer, not a pass.
function parseJson(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed;
  } catch {
    const unreadable = null;
    return unreadable;
  }
}

export const CheckDependencies = {
  judgeDependencies,
  listAddedDependencies,
  readRegistryName,
  classifyNpmAnswer,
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
