/**
 * dependency-registries: asks a package registry whether a name exists.
 *
 * Each ecosystem has one adapter, `lookUp(name) → answer`, where the answer's
 * `outcome` is one of:
 * - `found`, with `createdAt` when the registry gives a first-publish time;
 * - `missing`: the registry answered that it does not know the name;
 * - `unverifiable`: the registry refused the question (401, 403), with `detail`;
 * - `unreachable`: no answer, or one nobody can read, with `detail`.
 *
 * npm is asked through `npm view`, so the project's `.npmrc` registry and
 * auth apply. Every other registry is asked over HTTPS with Node's own
 * `fetch`, injected, so the suite never reaches the network. The hosts are
 * fixed here and never read from a manifest, every request is a read-only
 * GET with a timeout, and none carries anything from the project but the name.
 *
 * why: `check-dependencies.mjs` judges; this module only asks, so the
 * orchestrator stays small and each adapter is tested on its own.
 */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";

const FOUND = "found";
const MISSING = "missing";
const UNVERIFIABLE = "unverifiable";
const UNREACHABLE = "unreachable";

const REGISTRY_TIMEOUT_MS = 15000;
const HTTP_OK = 200;
// why: 410 is how the Go module proxy says a module is gone or never was.
const MISSING_STATUSES = new Set([404, 410]);
const REFUSED_STATUSES = new Set([401, 403]);
// why: npm's own naming rule, with no leading dash, so a name can never be
// read as an option; the name also follows `--` on npm's command line.
const NPM_PACKAGE_NAME =
  /^(?:@[a-z0-9~][a-z0-9-._~]*\/)?[a-z0-9~][a-z0-9-._~]*$/;
// why: a name after PEP 503 normalization, which the manifest reader applies.
const PYPI_PACKAGE_NAME = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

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

/**
 * why: one request shape for every HTTPS registry. A 404 or 410 is the
 * registry's own word that the name is unknown; a refusal warns; anything
 * else, a body that does not parse included, is no answer, never a pass.
 * `readBody` turns the parsed body into the answer's extra fields.
 */
async function askHttpRegistry({ url, fetchUrl, headers = {}, readBody }) {
  try {
    const response = await fetchUrl(url, {
      method: "GET",
      headers,
      redirect: "follow",
      signal: AbortSignal.timeout(REGISTRY_TIMEOUT_MS),
    });

    const answer = await classifyHttpResponse(response, readBody);
    return answer;
  } catch (error) {
    const unreachableAnswer = {
      outcome: UNREACHABLE,
      detail: error?.cause?.code ?? error?.name ?? "no answer",
    };

    return unreachableAnswer;
  }
}

async function classifyHttpResponse(response, readBody) {
  // why: the host and the scheme are fixed in the code; a redirect off HTTPS
  // is no answer the check trusts.
  const isOffHttps =
    typeof response.url === "string" &&
    response.url !== "" &&
    new URL(response.url).protocol !== "https:";

  if (isOffHttps) {
    const insecureAnswer = {
      outcome: UNREACHABLE,
      detail: "redirected off HTTPS",
    };

    return insecureAnswer;
  }

  if (MISSING_STATUSES.has(response.status)) {
    const missingAnswer = { outcome: MISSING };
    return missingAnswer;
  }

  if (REFUSED_STATUSES.has(response.status)) {
    const refusedAnswer = {
      outcome: UNVERIFIABLE,
      detail: `HTTP ${response.status}`,
    };

    return refusedAnswer;
  }

  const bodyFields =
    response.status === HTTP_OK ? readBody(await response.text()) : null;

  const answer =
    bodyFields === null
      ? { outcome: UNREACHABLE, detail: `HTTP ${response.status}` }
      : { outcome: FOUND, ...bodyFields };

  return answer;
}

// why: an answer printed but unreadable is no answer, not a pass.
function parseJson(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed;
  } catch {
    const unreadable = null;
    return unreadable;
  }
}

/**
 * why: PyPI answers a known project with its releases; the oldest upload is
 * its first publish. A body without the project's `info` is no answer.
 */
function readPypiBody(bodyText) {
  const body = parseJson(bodyText);

  if (typeof body?.info !== "object" || body.info === null) {
    const unreadable = null;
    return unreadable;
  }

  const uploadTimes = Object.values(body.releases ?? {})
    .flat()
    .map((file) => file?.upload_time_iso_8601)
    .filter((uploadTime) => typeof uploadTime === "string")
    .sort();

  const fields = uploadTimes.length > 0 ? { createdAt: uploadTimes[0] } : {};
  return fields;
}

/**
 * why: one entry per ecosystem: the label a finding names, the naming rule
 * checked before any request (a name that breaks it is refused unasked), and
 * the lookup. `lookUp(name, { fetchUrl })` takes the injected `fetch`.
 */
const ADAPTERS = {
  npm: {
    label: "npm",
    isValidName: (name) => NPM_PACKAGE_NAME.test(name),
    lookUp: (name) => readNpmRegistry(name),
  },
  pypi: {
    label: "PyPI",
    isValidName: (name) => PYPI_PACKAGE_NAME.test(name),
    lookUp: (name, { fetchUrl }) =>
      askHttpRegistry({
        url: `https://pypi.org/pypi/${encodeURIComponent(name)}/json`,
        fetchUrl,
        readBody: readPypiBody,
      }),
  },
};

export const DependencyRegistries = {
  ADAPTERS,
  readNpmRegistry,
  classifyNpmAnswer,
  askHttpRegistry,
  readPypiBody,
  parseJson,
  FOUND,
  MISSING,
  UNVERIFIABLE,
  UNREACHABLE,
};
