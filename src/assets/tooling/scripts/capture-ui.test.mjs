import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { CaptureUi } from "./capture-ui.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const SCRIPT_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "capture-ui.mjs",
);

const PAGE_URL = "http://localhost:3000/settings?tab=keys";

/**
 * why: the suite runs with no browser, so these fakes stand in for
 * Playwright's chromium. `page.evaluate` answers in the order the script asks:
 * on a dark page, whether it is dark, the marking of the root, the measures.
 */
function makeBrowserType(options = {}) {
  const {
    failingChannels = [],
    isDarkBySystem = true,
    measures = { sidewaysPixels: 0, invisibleTextCount: 0 },
    drawImage = ({ colorScheme, viewport }) =>
      `${colorScheme}-${viewport.width}`,
    gotoError = null,
    httpStatus = 200,
  } = options;

  const calls = { contexts: [], channels: [], rootMarks: 0, closedBrowsers: 0 };
  const browser = {
    newContext: async (contextOptions) => {
      calls.contexts.push(contextOptions);

      const context = {
        newPage: async () => makePage(contextOptions),
        close: async () => {},
      };

      return context;
    },
    close: async () => {
      calls.closedBrowsers += 1;
    },
  };

  const browserType = {
    calls,
    launch: async ({ channel }) => {
      calls.channels.push(channel);

      if (failingChannels.includes(channel)) {
        throw new Error("executable missing\nlong trace");
      }

      return browser;
    },
  };

  return browserType;

  function makePage(contextOptions) {
    const page = {
      on: () => {},
      goto: async () => {
        if (gotoError !== null) {
          throw gotoError;
        }

        const response = { status: () => httpStatus };
        return response;
      },
      waitForTimeout: async () => {},
      evaluate: async (pageFunction) => {
        const answers = {
          isDarkPage: () => isDarkBySystem,
          measurePage: () => measures,
        };

        const answer = answers[pageFunction.name];

        if (answer === undefined) {
          calls.rootMarks += 1;
        }

        return answer?.();
      },
      screenshot: async () => Buffer.from(drawImage(contextOptions)),
    };

    return page;
  }
}

function makeFolder() {
  const folder = TemporaryDirectory.make("sdg-capture-");
  return folder;
}

async function captureWith(browserType) {
  const report = await CaptureUi.captureAll(browserType, {
    urls: [PAGE_URL],
    outputDirectory: makeFolder(),
  });

  return report;
}

describe("capture-ui.readRequest", () => {
  it("takes the urls and the output folder in any order", () => {
    const workingDirectory = path.resolve("project");
    const inputArguments = ["http://a.test", "--out", "shots", "http://b.test"];

    const expectedRequest = {
      urls: ["http://a.test", "http://b.test"],
      outputDirectory: path.join(workingDirectory, "shots"),
    };

    const actualRequest = CaptureUi.readRequest(
      workingDirectory,
      inputArguments,
    );

    assert.deepEqual(actualRequest, expectedRequest);
  });
});

describe("capture-ui browser", () => {
  it("names every browser it tried when none opens", async () => {
    const browserType = makeBrowserType({
      failingChannels: [undefined, "chrome", "msedge"],
    });

    const expectedMessage =
      /no browser opened\. bundled: executable missing \| chrome: .* \| msedge: /;

    const actualCapture = captureWith(browserType);

    await assert.rejects(actualCapture, expectedMessage);
  });

  it("captures nothing when --out names no folder", () => {
    const expectedUrls = [];
    const actualUrls = CaptureUi.readRequest(path.resolve("project"), [
      PAGE_URL,
      "--out",
    ]).urls;

    assert.deepEqual(actualUrls, expectedUrls);
  });
});

describe("capture-ui.measurePage", () => {
  it("counts transparent text, and not the text of a closed disclosure", (context) => {
    const visibleText = makeTextElement({ isRendered: true, isOpaque: true });
    const transparentText = makeTextElement({
      isRendered: true,
      isOpaque: false,
    });

    const collapsedText = makeTextElement({
      isRendered: false,
      isOpaque: false,
    });

    globalThis.document = {
      documentElement: { scrollWidth: 400, clientWidth: 390 },
      querySelectorAll: () => [visibleText, transparentText, collapsedText],
    };

    context.after(() => {
      delete globalThis.document;
    });

    const expectedMeasures = { sidewaysPixels: 10, invisibleTextCount: 1 };
    const actualMeasures = CaptureUi.measurePage();

    assert.deepEqual(actualMeasures, expectedMeasures);
  });
});

function makeTextElement({ isRendered, isOpaque }) {
  const element = {
    textContent: "Porta do servidor",
    getClientRects: () => [{}],
    checkVisibility: (options) => isRendered && (!options || isOpaque),
    closest: () => null,
  };

  return element;
}

describe("capture-ui.captureAll", () => {
  it("captures desktop and phone, in light and in dark", async () => {
    const browserType = makeBrowserType();
    const report = await captureWith(browserType);

    const expectedLabels = [
      "desktop light",
      "desktop dark",
      "phone light",
      "phone dark",
    ];

    const expectedWidths = [1440, 1440, 390, 390];
    const actualLabels = report.pages[0].shots.map(({ label }) => label);
    const actualWidths = browserType.calls.contexts.map(
      ({ viewport }) => viewport.width,
    );

    assert.deepEqual(actualLabels, expectedLabels);
    assert.deepEqual(actualWidths, expectedWidths);
  });

  it("marks the root dark only when the page ignored the system theme", async () => {
    const systemThemed = makeBrowserType({ isDarkBySystem: true });
    const classThemed = makeBrowserType({ isDarkBySystem: false });

    await captureWith(systemThemed);
    await captureWith(classThemed);

    const expectedSystemMarks = 0;
    const expectedClassMarks = 2;
    const actualSystemMarks = systemThemed.calls.rootMarks;
    const actualClassMarks = classThemed.calls.rootMarks;

    assert.equal(actualSystemMarks, expectedSystemMarks);
    assert.equal(actualClassMarks, expectedClassMarks);
  });

  it("reports what it measured and a dark theme that does not exist", async () => {
    const browserType = makeBrowserType({
      isDarkBySystem: false,
      measures: { sidewaysPixels: 42, invisibleTextCount: 3 },
      drawImage: ({ viewport }) => `same-${viewport.width}`,
    });

    const reportText = CaptureUi.formatReport(await captureWith(browserType));

    const expectedFragments = [
      "4 image(s)",
      "scrolls sideways by 42px",
      "3 text element(s) invisible",
      "dark renders the same as light",
    ];

    const expectedMissing = [];
    const actualMissing = expectedFragments.filter(
      (fragment) => !reportText.includes(fragment),
    );

    assert.deepEqual(actualMissing, expectedMissing);
  });

  it("falls back to an installed browser when the bundled one is missing", async () => {
    const browserType = makeBrowserType({
      failingChannels: [undefined, "chrome"],
    });

    await captureWith(browserType);

    const expectedChannels = [undefined, "chrome", "msedge"];
    const actualChannels = browserType.calls.channels;

    assert.deepEqual(actualChannels, expectedChannels);
  });

  it("reports a page the server answered with an error as a failure", async () => {
    const browserType = makeBrowserType({ httpStatus: 404 });
    const report = await captureWith(browserType);

    const expected = { hasFailure: true, isStatusNamed: true };
    const actual = {
      hasFailure: report.hasFailure,
      isStatusNamed: CaptureUi.formatReport(report).includes(
        "the server answered 404",
      ),
    };

    assert.deepEqual(actual, expected);
  });

  it("gives each page its own images when two names are equal", async () => {
    const report = await CaptureUi.captureAll(makeBrowserType(), {
      urls: ["/a/b", "/a-b", "/a-b-2", "/About", "/about"].map(
        (route) => `http://localhost:3000${route}`,
      ),
      outputDirectory: makeFolder(),
    });

    const filePaths = report.pages.flatMap(({ shots }) =>
      shots.map(({ filePath }) => filePath.toLowerCase()),
    );

    const expectedCount = filePaths.length;
    const actualCount = new Set(filePaths).size;

    assert.equal(actualCount, expectedCount);
  });

  it("reports a page that does not load as a failure and closes the browser", async () => {
    const browserType = makeBrowserType({
      gotoError: new Error("net::ERR_CONNECTION_REFUSED\ntrace"),
    });

    const report = await captureWith(browserType);

    const expectedFailure = "net::ERR_CONNECTION_REFUSED";
    const expectedClosed = 1;
    const actualFailure = report.pages[0].failure;
    const actualClosed = browserType.calls.closedBrowsers;
    const hasFailure = report.hasFailure;

    assert.ok(hasFailure);
    assert.equal(actualFailure, expectedFailure);
    assert.equal(actualClosed, expectedClosed);
  });
});

describe("capture-ui command", () => {
  it("says skipped, and installs nothing, in a project with no Playwright", () => {
    const projectRoot = makeFolder();

    const expectedStatus = 0;
    const expectedStart = "capture-ui: skipped, the project has no Playwright.";
    const expectedFiles = [];
    const actual = spawnSync(process.execPath, [SCRIPT_PATH, PAGE_URL], {
      cwd: projectRoot,
      encoding: "utf8",
    });

    const actualFiles = fileSystem.readdirSync(projectRoot);
    const hasSkipped = actual.stdout.startsWith(expectedStart);
    const actualStatus = actual.status;

    assert.equal(actualStatus, expectedStatus);
    assert.ok(hasSkipped);
    assert.deepEqual(actualFiles, expectedFiles);
  });

  it("prints the usage and exits 1 with no url", () => {
    const expectedStatus = 1;
    const expectedStart = "Usage:";
    const actual = spawnSync(process.execPath, [SCRIPT_PATH], {
      cwd: makeFolder(),
      encoding: "utf8",
    });

    const hasUsage = actual.stderr.startsWith(expectedStart);
    const actualStatus = actual.status;

    assert.equal(actualStatus, expectedStatus);
    assert.ok(hasUsage);
  });
});
