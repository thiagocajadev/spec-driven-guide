import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AutoUpdatePolicy } from "./auto-update-policy.mjs";

const {
  readSettings,
  readReleases,
  selectCandidate,
  decide,
  readDirtyInstallFiles,
} = AutoUpdatePolicy;

const NOW = Date.parse("2026-12-13T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const REGISTRY_URL = "https://registry.npmjs.org/spec-driven-guide";

function daysBefore(days) {
  const isoDate = new Date(NOW - days * DAY_MS).toISOString();
  return isoDate;
}

function buildRelease(version, ageDays, isDeprecated = false) {
  const release = { version, publishedAt: daysBefore(ageDays), isDeprecated };
  return release;
}

function buildRegistryFetch({ body, status = 200, url = REGISTRY_URL }) {
  const requests = [];

  const fetchUrl = async (requestUrl, options) => {
    requests.push({ requestUrl, options });

    const response = new Response(body, { status });
    Object.defineProperty(response, "url", { value: url });

    return response;
  };

  const registryFake = { fetchUrl, requests };
  return registryFake;
}

const OPEN_PROJECT = {
  autoUpdate: true,
  isTaskInProgress: false,
  isTreeDirty: false,
};

const OPEN_SETTINGS = { isDisabled: false, isCi: false };

describe("AutoUpdatePolicy", () => {
  describe("readSettings()", () => {
    it("turns the check off for SDG_AUTO_UPDATE=off and skips it under CI", () => {
      const environments = [
        {},
        { SDG_AUTO_UPDATE: "OFF" },
        { SDG_AUTO_UPDATE: "0" },
        { CI: "true" },
        { CI: "false" },
        { CI: "" },
      ];

      const expectedSettings = [
        { isDisabled: false, isCi: false },
        { isDisabled: true, isCi: false },
        { isDisabled: true, isCi: false },
        { isDisabled: false, isCi: true },
        { isDisabled: false, isCi: false },
        { isDisabled: false, isCi: false },
      ];

      const actualSettings = environments.map(readSettings);

      assert.deepEqual(actualSettings, expectedSettings);
    });
  });

  describe("readReleases()", () => {
    it("reads each plain release with its publish time and deprecation", async () => {
      const body = JSON.stringify({
        name: "spec-driven-guide",
        versions: {
          "11.8.0": {},
          "11.9.0": { deprecated: "broken build" },
          "12.0.0-beta.1": {},
          "1.2.3; rm -rf /": {},
        },
        time: {
          "11.8.0": "2026-12-01T00:00:00.000Z",
          "11.9.0": "2026-12-05T00:00:00.000Z",
          "12.0.0-beta.1": "2026-12-06T00:00:00.000Z",
          "1.2.3; rm -rf /": "2026-12-06T00:00:00.000Z",
        },
      });

      const registryFake = buildRegistryFetch({ body });

      const expectedReleases = [
        {
          version: "11.8.0",
          publishedAt: "2026-12-01T00:00:00.000Z",
          isDeprecated: false,
        },
        {
          version: "11.9.0",
          publishedAt: "2026-12-05T00:00:00.000Z",
          isDeprecated: true,
        },
      ];

      const expectedOutcome = "found";
      const actual = await readReleases({ fetchUrl: registryFake.fetchUrl });
      const actualOutcome = actual.outcome;
      const actualReleases = actual.releases;

      assert.equal(actualOutcome, expectedOutcome);
      assert.deepEqual(actualReleases, expectedReleases);
    });

    it("asks only the npm registry and carries nothing from the project", async () => {
      const body = JSON.stringify({
        name: "spec-driven-guide",
        versions: {},
        time: {},
      });

      const registryFake = buildRegistryFetch({ body });

      const expectedUrl = REGISTRY_URL;
      const expectedMethod = "GET";
      await readReleases({ fetchUrl: registryFake.fetchUrl });
      const [actualRequest] = registryFake.requests;
      const actualUrl = actualRequest.requestUrl;
      const actualMethod = actualRequest.options.method;

      assert.equal(actualUrl, expectedUrl);
      assert.equal(actualMethod, expectedMethod);
    });

    it("reports no answer as unreachable, never as a release list", async () => {
      const failingFetch = async () => {
        throw new Error("getaddrinfo ENOTFOUND");
      };

      const registryDown = buildRegistryFetch({ body: "", status: 503 });
      const redirected = buildRegistryFetch({
        body: "{}",
        url: "http://mirror.specdrivenguide.org/spec-driven-guide",
      });

      const expectedOutcomes = ["unreachable", "unreachable", "unreachable"];
      const actualOutcomes = await Promise.all(
        [failingFetch, registryDown.fetchUrl, redirected.fetchUrl].map(
          async (fetchUrl) => (await readReleases({ fetchUrl })).outcome,
        ),
      );

      assert.deepEqual(actualOutcomes, expectedOutcomes);
    });

    it("refuses a document that is not this package's or not JSON", async () => {
      const foreign = buildRegistryFetch({
        body: JSON.stringify({ name: "left-pad", versions: {}, time: {} }),
      });

      const garbled = buildRegistryFetch({ body: "<html>" });

      const expectedOutcomes = ["invalid", "invalid"];
      const actualOutcomes = await Promise.all(
        [foreign.fetchUrl, garbled.fetchUrl].map(
          async (fetchUrl) => (await readReleases({ fetchUrl })).outcome,
        ),
      );

      assert.deepEqual(actualOutcomes, expectedOutcomes);
    });

    it("refuses a body over the size cap that declares no size", async () => {
      const oversizedBody = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(5 * 1024 * 1024 + 1));
          controller.close();
        },
      });

      const registryFake = buildRegistryFetch({ body: oversizedBody });

      const expectedOutcome = "oversized";
      const actual = await readReleases({ fetchUrl: registryFake.fetchUrl });
      const actualOutcome = actual.outcome;

      assert.equal(actualOutcome, expectedOutcome);
    });
  });

  describe("selectCandidate()", () => {
    it("picks the newest release of the installed major past the cooldown", () => {
      const releases = [
        buildRelease("11.8.0", 30),
        buildRelease("11.8.1", 10),
        buildRelease("11.9.0", 8),
        buildRelease("11.10.0", 2),
        buildRelease("11.11.0", 9, true),
        buildRelease("12.0.0", 20),
      ];

      const expectedSelection = {
        eligibleVersion: "11.9.0",
        coolingVersion: "11.10.0",
        newerMajorVersion: "12.0.0",
      };

      const actual = selectCandidate({
        releases,
        installedVersion: "11.8.0",
        now: NOW,
      });

      const actualSelection = {
        eligibleVersion: actual.eligible?.version,
        coolingVersion: actual.cooling?.version,
        newerMajorVersion: actual.newerMajor?.version,
      };

      assert.deepEqual(actualSelection, expectedSelection);
    });

    it("counts a release published exactly seven days ago as eligible", () => {
      const releases = [buildRelease("11.8.1", 7)];

      const expectedVersion = "11.8.1";
      const actual = selectCandidate({
        releases,
        installedVersion: "11.8.0",
        now: NOW,
      });

      const actualVersion = actual.eligible?.version;

      assert.equal(actualVersion, expectedVersion);
    });

    it("keeps the newer aged release when an older backport is still cooling", () => {
      const releases = [buildRelease("11.9.0", 10), buildRelease("11.8.5", 1)];

      const expectedSelection = { eligible: "11.9.0", cooling: null };
      const actual = selectCandidate({
        releases,
        installedVersion: "11.8.0",
        now: NOW,
      });

      const actualSelection = {
        eligible: actual.eligible?.version,
        cooling: actual.cooling?.version ?? null,
      };

      assert.deepEqual(actualSelection, expectedSelection);
    });

    it("selects nothing when the installed version is unreadable", () => {
      const releases = [buildRelease("11.9.0", 10)];

      const expectedSelection = {
        eligible: null,
        cooling: null,
        newerMajor: null,
      };

      const actualSelection = selectCandidate({
        releases,
        installedVersion: "garbled",
        now: NOW,
      });

      assert.deepEqual(actualSelection, expectedSelection);
    });

    it("finds nothing when the installed release is the newest", () => {
      const releases = [buildRelease("11.8.0", 30), buildRelease("11.7.0", 60)];

      const expectedSelection = {
        eligible: null,
        cooling: null,
        newerMajor: null,
      };

      const actualSelection = selectCandidate({
        releases,
        installedVersion: "11.8.0",
        now: NOW,
      });

      assert.deepEqual(actualSelection, expectedSelection);
    });
  });

  describe("decide()", () => {
    const eligibleSelection = {
      eligible: buildRelease("11.9.0", 8),
      cooling: null,
      newerMajor: null,
    };

    it("applies an eligible release with the command pinned to it", () => {
      const expectedVerdict = {
        verdict: "apply",
        version: "11.9.0",
        command: "npx spec-driven-guide@11.9.0 update --auto",
        newerMajor: null,
      };

      const actualVerdict = decide({
        settings: OPEN_SETTINGS,
        selection: eligibleSelection,
        project: OPEN_PROJECT,
      });

      assert.deepEqual(actualVerdict, expectedVerdict);
    });

    it("only reports an eligible release when the project holds it back", () => {
      const projects = [
        { ...OPEN_PROJECT, autoUpdate: false },
        { ...OPEN_PROJECT, isTaskInProgress: true },
        { ...OPEN_PROJECT, isTreeDirty: true },
      ];

      const expectedReasons = ["opted-out", "in-cycle", "dirty-tree"];
      const actualVerdicts = projects.map((project) =>
        decide({
          settings: OPEN_SETTINGS,
          selection: eligibleSelection,
          project,
        }),
      );

      const actualReasons = actualVerdicts.map((verdict) => verdict.reason);
      const actualKinds = new Set(
        actualVerdicts.map((verdict) => verdict.verdict),
      );

      const expectedKinds = new Set(["notify"]);

      assert.deepEqual(actualReasons, expectedReasons);
      assert.deepEqual(actualKinds, expectedKinds);
    });

    it("applies when the manifest predates the setting", () => {
      const expectedVerdict = "apply";
      const actual = decide({
        settings: OPEN_SETTINGS,
        selection: eligibleSelection,
        project: { ...OPEN_PROJECT, autoUpdate: undefined },
      });

      const actualVerdict = actual.verdict;

      assert.equal(actualVerdict, expectedVerdict);
    });

    it("skips before anything else when switched off or under CI", () => {
      const settingsList = [
        { isDisabled: true, isCi: true },
        { isDisabled: false, isCi: true },
      ];

      const expectedVerdicts = [
        { verdict: "skipped", reason: "disabled" },
        { verdict: "skipped", reason: "ci" },
      ];

      const actualVerdicts = settingsList.map((settings) =>
        decide({
          settings,
          selection: eligibleSelection,
          project: OPEN_PROJECT,
        }),
      );

      assert.deepEqual(actualVerdicts, expectedVerdicts);
    });

    it("reports a release inside the cooldown with the day it becomes eligible", () => {
      const selection = {
        eligible: null,
        cooling: buildRelease("11.9.0", 2),
        newerMajor: null,
      };

      const expectedVerdict = {
        verdict: "notify",
        reason: "cooldown",
        version: "11.9.0",
        eligibleOn: "2026-12-18",
        newerMajor: null,
      };

      const actualVerdict = decide({
        settings: OPEN_SETTINGS,
        selection,
        project: OPEN_PROJECT,
      });

      assert.deepEqual(actualVerdict, expectedVerdict);
    });

    it("reports a newer major and never applies it", () => {
      const selection = {
        eligible: null,
        cooling: null,
        newerMajor: buildRelease("12.0.0", 40),
      };

      const expectedVerdict = {
        verdict: "notify",
        reason: "major",
        version: "12.0.0",
        newerMajor: "12.0.0",
      };

      const actualVerdict = decide({
        settings: OPEN_SETTINGS,
        selection,
        project: OPEN_PROJECT,
      });

      assert.deepEqual(actualVerdict, expectedVerdict);
    });

    it("says current when no release is newer", () => {
      const selection = { eligible: null, cooling: null, newerMajor: null };

      const expectedVerdict = { verdict: "current" };
      const actualVerdict = decide({
        settings: OPEN_SETTINGS,
        selection,
        project: OPEN_PROJECT,
      });

      assert.deepEqual(actualVerdict, expectedVerdict);
    });
  });

  describe("readDirtyInstallFiles()", () => {
    it("names the install files with uncommitted changes", () => {
      const runGit = () => " M AGENTS.md\n?? scripts/bump.mjs\n";

      const expectedTree = {
        isTreeDirty: true,
        detail: "AGENTS.md, scripts/bump.mjs",
        dirtyFiles: ["AGENTS.md", "scripts/bump.mjs"],
      };

      const actualTree = readDirtyInstallFiles({ projectRoot: ".", runGit });

      assert.deepEqual(actualTree, expectedTree);
    });

    it("asks git about the committed kit, so a local edit there waits", () => {
      const askedPaths = [];
      const runGit = (gitArguments) => {
        askedPaths.push(...gitArguments);

        const kitEdit = " M .ai/kit/skills/code-style.md\n";
        return kitEdit;
      };

      const actual = readDirtyInstallFiles({ projectRoot: ".", runGit });

      const expectedAskedPath = ".ai/kit";
      const expectedIsTreeDirty = true;
      const actualAskedKit = askedPaths.includes(expectedAskedPath);
      const actualIsTreeDirty = actual.isTreeDirty;

      assert.ok(actualAskedKit);
      assert.equal(actualIsTreeDirty, expectedIsTreeDirty);
    });

    it("asks git about the line-ending files an install writes", () => {
      const askedPaths = [];
      const runGit = (gitArguments) => {
        askedPaths.push(...gitArguments);
        return "";
      };

      readDirtyInstallFiles({ projectRoot: ".", runGit });

      const lineEndingFiles = [
        ".gitattributes",
        ".editorconfig",
        ".ai/backlog/context.md",
      ];

      const expectedUnasked = [];
      const actualUnasked = lineEndingFiles.filter(
        (filePath) => !askedPaths.includes(filePath),
      );

      assert.deepEqual(actualUnasked, expectedUnasked);
    });

    it("reads a clean tree as clean", () => {
      const runGit = () => "";

      const expectedIsTreeDirty = false;
      const actual = readDirtyInstallFiles({ projectRoot: ".", runGit });
      const actualIsTreeDirty = actual.isTreeDirty;

      assert.equal(actualIsTreeDirty, expectedIsTreeDirty);
    });

    it("reads a folder git cannot read as dirty", () => {
      const runGit = () => null;

      const expectedTree = {
        isTreeDirty: true,
        detail: "not a git repository",
        dirtyFiles: [],
      };

      const actualTree = readDirtyInstallFiles({ projectRoot: ".", runGit });

      assert.deepEqual(actualTree, expectedTree);
    });
  });
});
