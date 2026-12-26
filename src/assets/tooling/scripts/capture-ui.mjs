#!/usr/bin/env node
/**
 * capture-ui: photographs a running page at desktop and phone width, in light
 * and in dark, so someone can look at it.
 *
 *   node capture-ui.mjs <url>... [--out <folder>]   (default: tmp/ui-captures)
 *
 * It uses the Playwright the project already has (`playwright`,
 * `@playwright/test` or `playwright-core`), with its own Chromium or the
 * installed Chrome or Edge. With none it says skipped, installs nothing and
 * exits 0; the browser the harness provides does the same job by hand.
 *
 * Besides the images it prints what it measured on each page: sideways scroll,
 * text left invisible, script errors, and a dark theme that renders the same
 * as the light one. A theme that ignores `prefers-color-scheme` is tried again
 * with the `dark` class and `data-theme="dark"` on the root element. A page
 * that does not load exits 1.
 *
 * why: overflow, a border that vanished in dark and a hole in the layout do
 * not show in the source. The measures are facts about the page; whether it
 * looks right is for whoever reads the images.
 */

/* global document, getComputedStyle -- the two functions Playwright runs inside the page */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_OUTPUT = path.join("tmp", "ui-captures");
const OUTPUT_FLAG = "--out";
const PLAYWRIGHT_PACKAGES = [
  "playwright",
  "@playwright/test",
  "playwright-core",
];
const LAUNCH_CHANNELS = [undefined, "chrome", "msedge"];
const CAPTURED_EXIT = 0;
const FAILED_EXIT = 1;
const LOAD_TIMEOUT_MS = 30_000;
const FIRST_ERROR_STATUS = 400;
const SETTLE_MS = 600;
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

const THEMES = ["light", "dark"];
const USAGE = "Usage: node capture-ui.mjs <url>... [--out <folder>]\n";
const SKIPPED_TEXT =
  "capture-ui: skipped, the project has no Playwright. Capture 1440x900 and 390x844, in light and dark, with the browser the harness provides.\n";

async function run() {
  await captureRequested(process.cwd());
}

async function captureRequested(workingDirectory) {
  const request = readRequest(workingDirectory, process.argv.slice(2));

  if (request.urls.length === 0) {
    process.stderr.write(USAGE);
    process.exitCode = FAILED_EXIT;
    return;
  }

  const browserType = await findBrowserType(workingDirectory);

  if (browserType === null) {
    process.stdout.write(SKIPPED_TEXT);
    process.exitCode = CAPTURED_EXIT;
    return;
  }

  try {
    const report = await captureAll(browserType, request);

    process.stdout.write(formatReport(report));
    process.exitCode = report.hasFailure ? FAILED_EXIT : CAPTURED_EXIT;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = FAILED_EXIT;
  }
}

function readRequest(workingDirectory, commandArguments) {
  const flagIndex = commandArguments.indexOf(OUTPUT_FLAG);
  const hasFlag = flagIndex !== -1;
  const outputFolder = hasFlag ? commandArguments[flagIndex + 1] : undefined;
  const isFlagEmpty = hasFlag && outputFolder === undefined;
  const requestedUrls = commandArguments.filter(
    (argument, index) =>
      !hasFlag || (index !== flagIndex && index !== flagIndex + 1),
  );

  // why: an output folder left out is a command to fix, not one to guess.
  const urls = isFlagEmpty ? [] : requestedUrls;
  const request = {
    urls,
    outputDirectory: path.resolve(
      workingDirectory,
      outputFolder ?? DEFAULT_OUTPUT,
    ),
  };

  return request;
}

async function findBrowserType(workingDirectory) {
  const projectRequire = createRequire(
    path.join(workingDirectory, "package.json"),
  );

  for (const packageName of PLAYWRIGHT_PACKAGES) {
    const entryPath = resolvePackage(projectRequire, packageName);

    if (entryPath !== null) {
      const playwright = await import(pathToFileURL(entryPath).href);

      const browserType =
        playwright.chromium ?? playwright.default?.chromium ?? null;

      return browserType;
    }
  }

  const noBrowserType = null;
  return noBrowserType;
}

function resolvePackage(projectRequire, packageName) {
  try {
    const entryPath = projectRequire.resolve(packageName);
    return entryPath;
  } catch {
    const notInstalled = null;
    return notInstalled;
  }
}

async function captureAll(browserType, { urls, outputDirectory }) {
  fileSystem.mkdirSync(outputDirectory, { recursive: true });

  const browser = await launchBrowser(browserType);

  try {
    const pages = [];

    for (const { url, name } of nameEachUrl(urls)) {
      pages.push(await captureUrl(browser, { url, name, outputDirectory }));
    }

    const report = {
      outputDirectory,
      pages,
      hasFailure: pages.some(
        ({ shots, failure }) => failure !== null || shots.some(isErrorPage),
      ),
    };

    return report;
  } finally {
    await browser.close();
  }
}

// why: the package may be installed without its browser download; a Chrome or
// an Edge already on the machine renders the same page.
async function launchBrowser(browserType) {
  const failures = [];

  for (const channel of LAUNCH_CHANNELS) {
    try {
      const browser = await browserType.launch({ channel });
      return browser;
    } catch (error) {
      failures.push(
        `${channel ?? "bundled"}: ${error.message.split("\n").at(0)}`,
      );
    }
  }

  throw new Error(`capture-ui: no browser opened. ${failures.join(" | ")}`);
}

// why: `/a/b` and `/a-b` give one name, and so do `/About` and `/about` on a
// disk that ignores case, where the second image would take the place of the
// first. A repeated name gets the place of its url in front, which no other has.
function nameEachUrl(urls) {
  const names = urls.map(nameUrl);
  const comparedNames = names.map((name) => name.toLowerCase());
  const isAnyRepeated = new Set(comparedNames).size < names.length;

  const namedUrls = urls.map((url, index) => {
    const name = isAnyRepeated ? `${index + 1}-${names[index]}` : names[index];
    const namedUrl = { url, name };
    return namedUrl;
  });

  return namedUrls;
}

async function captureUrl(browser, { url, name, outputDirectory }) {
  const shots = [];

  try {
    for (const viewport of VIEWPORTS) {
      const pair = [];

      for (const theme of THEMES) {
        pair.push(
          await captureTheme(browser, {
            url,
            name,
            viewport,
            theme,
            outputDirectory,
          }),
        );
      }

      shots.push(...markSameTheme(pair));
    }

    const captured = { url, shots, failure: null };
    return captured;
  } catch (error) {
    const failed = { url, shots, failure: error.message.split("\n").at(0) };
    return failed;
  }
}

async function captureTheme(
  browser,
  { url, name, viewport, theme, outputDirectory },
) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    colorScheme: theme,
    reducedMotion: "reduce",
  });

  try {
    const page = await context.newPage();
    const scriptErrors = [];

    page.on("pageerror", (error) =>
      scriptErrors.push(error.message.split("\n").at(0)),
    );

    const response = await page.goto(url, {
      waitUntil: "load",
      timeout: LOAD_TIMEOUT_MS,
    });

    await page.waitForTimeout(SETTLE_MS);

    if (theme === "dark") {
      await forceDarkTheme(page);
    }

    const measures = await page.evaluate(measurePage);
    const filePath = path.join(
      outputDirectory,
      `${name}-${viewport.name}-${theme}.png`,
    );

    const image = await page.screenshot({ path: filePath, fullPage: true });
    const shot = {
      label: `${viewport.name} ${theme}`,
      filePath,
      image,
      httpStatus: response?.status() ?? null,
      scriptErrors,
      ...measures,
    };

    return shot;
  } finally {
    await context.close();
  }
}

/**
 * why: many projects switch on a class or an attribute and ignore the system
 * setting. The root is marked only when the page stayed light, so a page that
 * answered `prefers-color-scheme` is photographed as it is.
 */
async function forceDarkTheme(page) {
  const isDark = await page.evaluate(isDarkPage);

  if (isDark) {
    return;
  }

  await page.evaluate(() => {
    document.documentElement.classList.add("dark");
    document.documentElement.dataset.theme = "dark";
  });

  await page.waitForTimeout(SETTLE_MS);
}

// why: this function runs inside the page, so it can use nothing from here.
function isDarkPage() {
  const canvas = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });

  const backgrounds = [document.body, document.documentElement].map(
    (element) => getComputedStyle(element).backgroundColor,
  );

  const pageBackground = backgrounds.find(
    (color) => !/^(?:transparent|rgba\(0, 0, 0, 0\))$/.test(color),
  );

  canvas.fillStyle = pageBackground ?? "white";
  canvas.fillRect(0, 0, 1, 1);

  const [red, green, blue] = canvas.getImageData(0, 0, 1, 1).data;

  const isDark = 0.2126 * red + 0.7152 * green + 0.0722 * blue < 110;
  return isDark;
}

// why: this function runs inside the page, so it can use nothing from here.
function measurePage() {
  const root = document.documentElement;
  const invisibleTexts = [
    ...document.querySelectorAll("h1, h2, h3, p, li, td"),
  ].filter((element) => {
    const hasText = element.textContent.trim().length > 0;
    const hasBox = element.getClientRects().length > 0;
    // why: plain `checkVisibility()` is already false inside a closed
    // `<details>`, which hides its text on purpose.
    const isTransparent =
      element.checkVisibility() &&
      !element.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      });

    const isInvisible =
      hasText &&
      hasBox &&
      isTransparent &&
      !element.closest("[aria-hidden=true], [inert]");

    return isInvisible;
  });

  const measures = {
    sidewaysPixels: Math.max(0, root.scrollWidth - root.clientWidth),
    invisibleTextCount: invisibleTexts.length,
  };

  return measures;
}

function nameUrl(url) {
  const readableName = url
    .replace(/^[a-z]+:\/\//i, "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const urlName = readableName.slice(-80) || "page";
  return urlName;
}

function markSameTheme([lightShot, darkShot]) {
  const isSameImage = lightShot.image.equals(darkShot.image);

  const markedShots = [lightShot, { ...darkShot, isSameAsLight: isSameImage }];
  return markedShots;
}

function formatReport({ outputDirectory, pages }) {
  const shotCount = pages.reduce((total, { shots }) => total + shots.length, 0);
  const lines = [
    `capture-ui: ${shotCount} image(s) in ${outputDirectory}. Read each one; the measures below are not a review.`,
    ...pages.flatMap(formatPage),
  ];

  const reportText = `${lines.join("\n")}\n`;
  return reportText;
}

function formatPage({ url, shots, failure }) {
  const failureLines = failure === null ? [] : [`  failed: ${failure}`];
  const pageLines = [url, ...shots.map(formatShot), ...failureLines];
  return pageLines;
}

// why: the page of an error is an image like any other, and read as the screen
// it was meant to be.
function isErrorPage({ httpStatus }) {
  const isError = httpStatus !== null && httpStatus >= FIRST_ERROR_STATUS;
  return isError;
}

function formatShot(shot) {
  const problems = [
    isErrorPage(shot) && `the server answered ${shot.httpStatus}`,
    shot.sidewaysPixels > 0 && `scrolls sideways by ${shot.sidewaysPixels}px`,
    shot.invisibleTextCount > 0 &&
      `${shot.invisibleTextCount} text element(s) invisible`,
    shot.isSameAsLight && "dark renders the same as light",
    ...shot.scriptErrors.map((message) => `script error: ${message}`),
  ].filter(Boolean);

  const measureText =
    problems.length === 0 ? "no measured problem" : problems.join("; ");

  const shotLine = `  ${shot.label}: ${path.basename(shot.filePath)} (${measureText})`;
  return shotLine;
}

export const CaptureUi = {
  readRequest,
  findBrowserType,
  captureAll,
  formatReport,
  measurePage,
  nameUrl,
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
  await run();
}
