/**
 * Dependency Verdict: asks the registries about the added names, and says what the
 * answers mean for the change.
 */

import { DependencyRegistries } from "./dependency-registries.mjs";

const { FOUND, MISSING, UNVERIFIABLE, UNREACHABLE } = DependencyRegistries;

const YOUNG_PACKAGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const SKIPPED = "skipped";
// why: a missing answer from a registry that cannot tell a private name from
// an unknown one (the Go proxy) warns instead of refusing.
const UNKNOWN = "unknown";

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

export const DependencyVerdict = {
  judgeManifests,
};
