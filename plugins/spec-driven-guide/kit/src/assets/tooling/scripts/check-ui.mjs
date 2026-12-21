#!/usr/bin/env node
/**
 * check-ui: reads the UI source for what a person sees and the code hides.
 *
 *   node check-ui.mjs [<file or folder>...]   (default: the files git tracks)
 *
 * Errors, which exit 1:
 *   - a text role under 4.5:1 on its surface, in the light or the dark theme
 *   - a known color role declared in one theme while the other theme exists
 * Warnings, which exit 0:
 *   - a control boundary or focus color under 3:1
 *   - a card with the same color as the page
 *   - a project whose color roles have one theme only
 *   - a tell of a generated screen (`ui-ux.md`, Tells), by file and line
 *
 * Roles are the custom properties `ui-ux.md` names (`--background`, `--card`,
 * `--primary-foreground`), with or without Tailwind's `--color-` prefix,
 * declared on a root selector, in a `.dark` or `data-theme` block, under
 * `prefers-color-scheme`, or through `light-dark()`. Stylesheets and components
 * are read as one palette, and each `.html` page as its own. A line carrying
 * `check-ui-ignore` raises no tell.
 *
 * why: the skill once prescribed a primary color that failed the contrast the
 * same file required, and nobody saw it because nothing computed it. This
 * reads declared values only. It cannot see a rendered page, so passing it is
 * no substitute for looking (`capture-ui.mjs`).
 */

import fileSystem from "node:fs";
import path from "node:path";
import process from "node:process";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { TextFile } from "./text-file.mjs";

const STYLE_EXTENSIONS = new Set([".css", ".scss", ".pcss", ".less"]);
const MARKUP_EXTENSIONS = new Set([
  ".html",
  ".astro",
  ".vue",
  ".svelte",
  ".jsx",
  ".tsx",
]);

const SKIPPED_FOLDERS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  "coverage",
  "vendor",
  ".next",
  ".astro",
]);

const PAGE_EXTENSION = ".html";
const PASSED_EXIT = 0;
const FAILED_EXIT = 1;
const LIST_BUFFER_BYTES = 512 * 1024 * 1024;
const TEXT_FLOOR = 4.5;
const CONTROL_FLOOR = 3;
const FLAT_SURFACE_RATIO = 1.02;
const MAX_REFERENCE_DEPTH = 8;
// why: a page that names one surface has no palette to ship twice.
const PALETTE_ROLE_COUNT = 3;
const SHOWN_PER_RULE = 5;
const THEMES = ["light", "dark"];
const FOREGROUND_SUFFIX = "-foreground";
const IGNORE_MARK = "check-ui-ignore";

const THEMED_ROLES = new Set([
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "muted",
  "muted-foreground",
  "border",
  "input",
]);

const TEXT_PAIRS = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["link", "background"],
  ["link", "card"],
];

const CONTROL_PAIRS = [
  ["input", "background"],
  ["input", "card"],
  ["ring", "background"],
  ["ring", "card"],
];

const OVERUSED_FONTS =
  /font(?:-family|-sans|-display|-body|-heading)?\s*:\s*["']?(?:Inter|Roboto|Geist|Space Grotesk|Plus Jakarta Sans|Fraunces|Playfair Display)\b/i;

const TELLS = [
  {
    name: "gradient-text",
    pattern: /\bbg-clip-text\b|background-clip:\s*text/,
    advice: "use a solid color",
  },
  {
    name: "violet-gradient",
    pattern:
      /\b(?:from|via|to)-(?:purple|violet|indigo|fuchsia)-\d+.*\b(?:from|via|to)-(?:purple|violet|indigo|fuchsia|blue|pink|cyan)-\d+/,
    advice: "take the color from the subject",
  },
  {
    name: "tracked-label",
    pattern:
      /\buppercase\b[^"'`]*\btracking-(?:wide|wider|widest|\[)|\btracking-(?:wide|wider|widest|\[)[^"'`]*\buppercase\b/,
    advice: "use sentence case, or let the heading stand alone",
  },
  {
    name: "side-stripe",
    pattern:
      /\bborder-l-(?:2|4|8)\b[^"'`]*\brounded|\brounded[^"'`]*\bborder-l-(?:2|4|8)\b/,
    advice: "use a full border, a tint or an icon",
  },
  {
    name: "overused-font",
    pattern: OVERUSED_FONTS,
    advice: "choose a family for the subject",
  },
  {
    name: "transition-all",
    pattern: /\btransition-all\b|transition(?:-property)?:\s*all\b/,
    advice: "name the properties",
  },
  {
    name: "tiny-text",
    pattern:
      /\btext-\[(?:[0-9]|1[01])(?:\.\d+)?px\]|font-size:\s*(?:[0-9]|1[01])(?:\.\d+)?px/,
    advice: "12px is the floor",
  },
  {
    name: "raw-surface",
    pattern: /(?<![\w:-])bg-(?:white|black)(?![\w/-])/,
    advice: "use a color role, which both themes declare",
  },
];

const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
const MARKUP_COMMENT = /<!--[\s\S]*?-->/g;
// why: a comment of SCSS, Less or a script; `https://` is not one.
const LINE_COMMENT = /(?<=^|\s)\/\/.*$/gm;
const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
const NOT_A_LINE_BREAK = /[^\n]/g;
const DARK_SELECTOR = /\.dark\b|\[data-(?:theme|mode)=["']?dark["']?\]/;
const LIGHT_SELECTOR = /\.light\b|\[data-(?:theme|mode)=["']?light["']?\]/;
const ROOT_SELECTOR =
  /^(?::root|html|body|:host|\.dark|\.light|\[data-(?:theme|mode)=["']?(?:dark|light)["']?\])(?:[.:[][^\s>+~]*)?$/;

const NEGATION = /:not\([^)]*\)/g;
const THEME_AT_RULE =
  /^@(?:theme|layer|supports)\b|^@media\s*\(\s*prefers-color-scheme:\s*(?:dark|light)\s*\)$/;

const DARK_MEDIA = /prefers-color-scheme:\s*dark/;
const LIGHT_MEDIA = /prefers-color-scheme:\s*light/;
const NAMED_COLORS = { white: [1, 1, 1], black: [0, 0, 0] };
const CHANNEL_TRIPLE = /^[\d.]+(?:deg)?\s+[\d.]+%\s+[\d.]+%$/;

function run() {
  reportUi(process.cwd());
}

function reportUi(workingDirectory) {
  const requestedPaths = process.argv.slice(2);
  const missingPath = requestedPaths.find(
    (requestedPath) =>
      !fileSystem.existsSync(path.resolve(workingDirectory, requestedPath)),
  );

  if (missingPath !== undefined) {
    process.stderr.write(
      `check-ui: "${missingPath}" does not exist; pass a file or a folder.\n`,
    );

    process.exitCode = FAILED_EXIT;
    return;
  }

  const filePaths = listUiFiles(workingDirectory, requestedPaths);
  const sources = filePaths.map((filePath) =>
    readSource(workingDirectory, filePath),
  );

  const verdict = judgeSources(sources);

  process.stdout.write(formatVerdict(verdict));
  process.exitCode = verdict.exitCode;
}

function listUiFiles(workingDirectory, requestedPaths) {
  const candidatePaths =
    requestedPaths.length === 0
      ? listTrackedFiles(workingDirectory)
      : requestedPaths.flatMap((requestedPath) =>
          expandPath(path.resolve(workingDirectory, requestedPath)),
        );

  const uiFiles = candidatePaths.filter(isUiFile);
  return uiFiles;

  function listTrackedFiles(workingDirectory) {
    try {
      const listing = execFileSync(
        "git",
        ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        {
          cwd: workingDirectory,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
          maxBuffer: LIST_BUFFER_BYTES,
        },
      );

      const trackedFiles = listing
        .split("\0")
        .filter(Boolean)
        .map((relativePath) => path.join(workingDirectory, relativePath))
        .filter((filePath) => fileSystem.existsSync(filePath));

      return trackedFiles;
    } catch {
      const projectFiles = expandPath(workingDirectory);
      return projectFiles;
    }
  }

  function expandPath(targetPath) {
    if (fileSystem.statSync(targetPath).isFile()) {
      const singleFile = [targetPath];
      return singleFile;
    }

    const folderFiles = fileSystem
      .readdirSync(targetPath, { withFileTypes: true })
      .filter((entry) => !SKIPPED_FOLDERS.has(entry.name))
      .filter((entry) => entry.isFile() || entry.isDirectory())
      .flatMap((entry) => expandPath(path.join(targetPath, entry.name)));

    return folderFiles;
  }

  function isUiFile(filePath) {
    const extension = path.extname(filePath).toLowerCase();
    // why: only the folders inside the project count; a checkout under a
    // folder named `build` or `dist` is still the project.
    const folders = path
      .dirname(path.relative(workingDirectory, filePath))
      .split(path.sep);

    const isSkipped = folders.some((folder) => SKIPPED_FOLDERS.has(folder));
    const isUi =
      !isSkipped &&
      (STYLE_EXTENSIONS.has(extension) || MARKUP_EXTENSIONS.has(extension));

    return isUi;
  }
}

function readSource(workingDirectory, filePath) {
  const source = {
    label: path.relative(workingDirectory, filePath).split(path.sep).join("/"),
    extension: path.extname(filePath).toLowerCase(),
    text: TextFile.read(filePath),
  };

  return source;
}

/**
 * why: pure over the texts, so a test reads the verdict a project would meet,
 * and a run that found nothing to compute says skipped instead of passed.
 */
function judgeSources(sources) {
  const palettes = groupPalettes(sources).map(judgePalette);
  const findings = [
    ...palettes.flatMap((palette) => palette.findings),
    ...sources.flatMap(findTells),
  ];

  const hasError = findings.some((finding) => finding.level === "error");
  const verdict = {
    fileCount: sources.length,
    pairCount: palettes.reduce((total, { pairCount }) => total + pairCount, 0),
    unreadPairs: palettes.flatMap(({ unreadPairs }) => unreadPairs),
    findings,
    exitCode: hasError ? FAILED_EXIT : PASSED_EXIT,
  };

  return verdict;
}

// why: a standalone page such as offline.html declares its own `--muted`;
// merged with the app's stylesheets, it replaced the app's value and the
// contrast was computed between two pages that never meet.
function groupPalettes(sources) {
  const isPage = ({ extension }) => extension === PAGE_EXTENSION;
  const appSources = sources.filter((source) => !isPage(source));
  const pagePalettes = sources.filter(isPage).map((source) => ({
    prefix: `${source.label} `,
    sources: [source],
  }));

  const palettes = [{ prefix: "", sources: appSources }, ...pagePalettes];
  return palettes;
}

function judgePalette({ prefix, sources }) {
  const roles = collectRoles(sources);
  const contrast = judgeContrast(roles);
  const findings = [
    ...contrast.findings,
    ...findThemeGaps(roles),
    ...findFlatSurfaces(roles),
  ].map((finding) => ({ ...finding, message: `${prefix}${finding.message}` }));

  const judgedPalette = {
    pairCount: contrast.pairCount,
    unreadPairs: contrast.unreadPairs.map((label) => `${prefix}${label}`),
    findings,
  };

  return judgedPalette;
}

function collectRoles(sources) {
  const roles = { light: new Map(), dark: new Map() };
  const declarations = sources.flatMap((source) =>
    readRootDeclarations(readStyleText(source)),
  );

  const sharedDeclarations = declarations.filter(
    ({ theme }) => theme === "shared",
  );

  const darkDeclarations = declarations.filter(({ theme }) => theme === "dark");
  const lightDeclarations = declarations.filter(
    ({ theme }) => theme === "light",
  );

  sharedDeclarations.forEach(({ name, value }) => {
    const pair = splitLightDark(value);
    roles.light.set(name, pair.light);

    if (pair.isThemed) {
      roles.dark.set(name, pair.dark);
    }
  });

  lightDeclarations.forEach(({ name, value }) => roles.light.set(name, value));
  darkDeclarations.forEach(({ name, value }) => roles.dark.set(name, value));

  return roles;

  function readStyleText(source) {
    if (STYLE_EXTENSIONS.has(source.extension)) {
      const { text } = source;
      return text;
    }

    const styleText = [...source.text.matchAll(STYLE_BLOCK)]
      .map((match) => match[1])
      .join("\n");

    return styleText;
  }

  function splitLightDark(value) {
    const argumentText = readFunctionArguments(value, "light-dark");

    if (argumentText === null) {
      const plainPair = { light: value, dark: value, isThemed: false };
      return plainPair;
    }

    const [light, dark] = splitTopLevel(argumentText);
    const themedPair = { light, dark, isThemed: true };
    return themedPair;
  }

  function readFunctionArguments(value, functionName) {
    const trimmedValue = value.trim();
    const isCall =
      trimmedValue.startsWith(`${functionName}(`) && trimmedValue.endsWith(")");

    const argumentText = isCall
      ? trimmedValue.slice(functionName.length + 1, -1)
      : null;

    return argumentText;
  }

  function splitTopLevel(text) {
    const parts = [""];
    let depth = 0;

    for (const character of text) {
      depth += Number(character === "(") - Number(character === ")");

      if (character === "," && depth === 0) {
        parts.push("");
      } else {
        parts[parts.length - 1] += character;
      }
    }

    const trimmedParts = parts.map((part) => part.trim());
    return trimmedParts;
  }
}

/**
 * why: a small walk over braces instead of a CSS parser, since the kit ships
 * with no dependency. It keeps the stack of selectors and at-rules, which is
 * all that decides whether a custom property belongs to a theme.
 */
function readRootDeclarations(styleText) {
  const text = styleText.replace(BLOCK_COMMENT, "").replace(LINE_COMMENT, "");
  const statements = [];
  const openBlocks = [];
  let segment = "";
  let parenthesisDepth = 0;

  for (const character of text) {
    parenthesisDepth += Number(character === "(") - Number(character === ")");
    const isBoundary = parenthesisDepth <= 0 && "{};".includes(character);

    if (!isBoundary) {
      segment += character;
      continue;
    }

    if (character === "{") {
      openBlocks.push(segment.trim());
    } else {
      statements.push({ segment, openBlocks: [...openBlocks] });
    }

    if (character === "}") {
      openBlocks.pop();
    }

    segment = "";
    parenthesisDepth = 0;
  }

  const rootDeclarations = statements.flatMap(readDeclaration);
  return rootDeclarations;

  function readDeclaration({ segment: statementText, openBlocks: blocks }) {
    const match = statementText.trim().match(/^--([\w-]+)\s*:\s*([\s\S]+)$/);
    const theme = readBlockTheme(blocks);

    if (match === null || theme === null) {
      const noDeclaration = [];
      return noDeclaration;
    }

    const declaration = {
      name: match[1].replace(/^color-/, ""),
      value: match[2].trim(),
      theme,
    };

    // why: Tailwind's `--color-card: var(--card)`, or `hsl(var(--card))`,
    // names the role it aliases; kept, it would replace the value with a
    // reference to itself.
    const isSelfAlias = declaration.value.includes(
      `var(--${declaration.name})`,
    );

    const readDeclarations = isSelfAlias ? [] : [declaration];
    return readDeclarations;
  }

  function readBlockTheme(blocks) {
    // why: `:root:not(.dark)` names the dark class to say the opposite.
    const selectors = blocks
      .filter((block) => !block.startsWith("@"))
      .map((selector) => selector.replace(NEGATION, ""));

    const atRules = blocks.filter((block) => block.startsWith("@"));
    const isThemeBlock = atRules.some((rule) => /^@theme\b/.test(rule));
    const selectorParts = selectors.flatMap((selector) => selector.split(","));
    const isRootBlock =
      selectorParts.length > 0 &&
      selectorParts.every((part) => ROOT_SELECTOR.test(part.trim()));

    // why: a value for print or for one width is not the theme's value.
    const isConditional = atRules.some((rule) => !THEME_AT_RULE.test(rule));

    if (isConditional || (!isRootBlock && !isThemeBlock)) {
      const noTheme = null;
      return noTheme;
    }

    const isDark =
      selectors.some((selector) => DARK_SELECTOR.test(selector)) ||
      atRules.some((rule) => DARK_MEDIA.test(rule));

    const isLight =
      selectors.some((selector) => LIGHT_SELECTOR.test(selector)) ||
      atRules.some((rule) => LIGHT_MEDIA.test(rule));

    // why: `:root, .light` declares the base.
    if (isDark && !isLight) {
      const darkTheme = "dark";
      return darkTheme;
    }

    const theme = isLight ? "light" : "shared";
    return theme;
  }
}

function judgeContrast(roles) {
  const textPairs = listTextPairs(roles);
  const judgedThemes = hasDarkTheme(roles) ? THEMES : ["light"];
  const judgements = judgedThemes.flatMap((theme) => [
    ...textPairs.map((pair) => judgePair(roles, theme, pair, TEXT_FLOOR)),
    ...CONTROL_PAIRS.map((pair) =>
      judgePair(roles, theme, pair, CONTROL_FLOOR),
    ),
  ]);

  const declaredPairs = judgements.filter(({ isDeclared }) => isDeclared);
  const contrast = {
    pairCount: declaredPairs.filter(({ ratio }) => ratio !== null).length,
    unreadPairs: declaredPairs
      .filter(({ ratio }) => ratio === null)
      .map(({ label }) => label),
    findings: declaredPairs
      .filter(({ ratio, floor }) => ratio !== null && ratio < floor)
      .map(describePair),
  };

  return contrast;

  function listTextPairs(roles) {
    const ownPairs = [...roles.light.keys()]
      .filter((name) => name.endsWith(FOREGROUND_SUFFIX))
      .map((name) => [name, name.slice(0, -FOREGROUND_SUFFIX.length)]);

    const textPairs = [...TEXT_PAIRS, ...ownPairs];
    return textPairs;
  }

  // why: rounding 4.496 up would print "4.50:1, needs 4.5:1".
  function describePair({ label, ratio, floor }) {
    const shownRatio = (Math.floor(ratio * 100) / 100).toFixed(2);
    const finding = {
      level: floor === TEXT_FLOOR ? "error" : "warning",
      rule: "contrast",
      message: `${label} is ${shownRatio}:1, needs ${floor}:1`,
    };

    return finding;
  }
}

function hasDarkTheme(roles) {
  const isThemed = [...roles.dark.keys()].some((name) =>
    THEMED_ROLES.has(name),
  );

  return isThemed;
}

function judgePair(roles, theme, [textRole, surfaceRole], floor) {
  const isDeclared = roles.light.has(textRole) && roles.light.has(surfaceRole);
  const textColor = resolveRole(roles, theme, textRole);
  const surfaceColor = resolveRole(roles, theme, surfaceRole);
  const isReadable = textColor !== null && surfaceColor !== null;

  const judgement = {
    label: `${theme}: --${textRole} on --${surfaceRole}`,
    isDeclared,
    floor,
    ratio: isReadable ? computeContrast(textColor, surfaceColor) : null,
  };

  return judgement;
}

function resolveRole(roles, theme, role) {
  const value = readRoleValue(roles, theme, role);
  const color =
    value === undefined
      ? null
      : parseColor(expandReferences(roles, theme, value));

  return color;
}

function readRoleValue(roles, theme, role) {
  const darkValue = theme === "dark" ? roles.dark.get(role) : undefined;
  const roleValue = darkValue ?? roles.light.get(role);
  return roleValue;
}

function expandReferences(roles, theme, value, depth = 0) {
  if (depth > MAX_REFERENCE_DEPTH || !value.includes("var(")) {
    return value;
  }

  const expandedValue = value.replace(
    /var\(\s*--([\w-]+)\s*(?:,\s*([^()]*))?\)/g,
    (reference, name, fallback) =>
      readRoleValue(roles, theme, name.replace(/^color-/, "")) ??
      fallback ??
      "unresolved",
  );

  const resolvedValue = expandReferences(
    roles,
    theme,
    expandedValue,
    depth + 1,
  );

  return resolvedValue;
}

/**
 * Returns linear-light sRGB channels, or `null` for a value this script does
 * not compute: a gradient, `color-mix()`, a relative color, or a translucent
 * color, whose result depends on what sits behind it.
 */
function parseColor(value) {
  const colorText = value.trim().toLowerCase();

  if (Object.hasOwn(NAMED_COLORS, colorText)) {
    const namedColor = NAMED_COLORS[colorText];
    return namedColor;
  }

  if (colorText.startsWith("#")) {
    const hexColor = parseHex(colorText.slice(1));
    return hexColor;
  }

  if (CHANNEL_TRIPLE.test(colorText)) {
    const tripleColor = parseFunction("hsl", colorText);
    return tripleColor;
  }

  const call = colorText.match(/^(oklch|hsla?|rgba?)\(([^()]*)\)$/);
  const color =
    call === null ? null : parseFunction(call[1].replace(/a$/, ""), call[2]);

  return color;

  function parseHex(digits) {
    const isShort = digits.length === 3 || digits.length === 4;
    const fullDigits = isShort
      ? [...digits].map((digit) => digit + digit).join("")
      : digits;

    const isOpaque = fullDigits.length === 6 || fullDigits.endsWith("ff");

    if (!/^(?:[\da-f]{6}|[\da-f]{8})$/.test(fullDigits) || !isOpaque) {
      const notOpaque = null;
      return notOpaque;
    }

    const channels = [0, 2, 4].map(
      (start) => parseInt(fullDigits.slice(start, start + 2), 16) / 255,
    );

    const linearChannels = channels.map(toLinear);
    return linearChannels;
  }

  function parseFunction(space, argumentText) {
    const [channelText, alphaText = "1"] = argumentText.split("/");
    const parts = channelText.trim().split(/[\s,]+/);
    const alpha = parts.length === 4 ? parts.pop() : alphaText.trim();
    const numbers = parts.map((part) =>
      part === "none" ? 0 : parseFloat(part),
    );

    const isOpaque = alpha === "100%" || Number(alpha) === 1;
    const isComplete = numbers.length === 3 && numbers.every(Number.isFinite);

    if (
      !isOpaque ||
      !isComplete ||
      /[a-z]/.test(parts.join("").replace(/deg|none/g, ""))
    ) {
      const notComputable = null;
      return notComputable;
    }

    const convert = { oklch: convertOklch, hsl: convertHsl, rgb: convertRgb }[
      space
    ];

    const color = convert(numbers, parts);
    return color;
  }

  function convertRgb(numbers, parts) {
    const channels = numbers.map((number, position) =>
      parts[position].endsWith("%") ? number / 100 : number / 255,
    );

    const linearChannels = channels.map(toLinear);
    return linearChannels;
  }

  function convertHsl([hue, saturationPercent, lightnessPercent]) {
    const saturation = saturationPercent / 100;
    const lightness = lightnessPercent / 100;
    const amplitude = saturation * Math.min(lightness, 1 - lightness);
    const readChannel = (offset) => {
      const position = (offset + hue / 30) % 12;
      const channel =
        lightness -
        amplitude * Math.max(-1, Math.min(position - 3, 9 - position, 1));

      return channel;
    };

    const linearChannels = [0, 8, 4].map(readChannel).map(toLinear);
    return linearChannels;
  }

  // why: the matrices are Björn Ottosson's OKLab to linear sRGB, the ones the
  // CSS Color specification uses. Channels outside the gamut are clipped.
  function convertOklch(numbers, parts) {
    const lightness = parts[0].endsWith("%") ? numbers[0] / 100 : numbers[0];
    const chroma = parts[1].endsWith("%")
      ? (numbers[1] / 100) * 0.4
      : numbers[1];

    const hue = (numbers[2] * Math.PI) / 180;
    const greenRed = chroma * Math.cos(hue);
    const blueYellow = chroma * Math.sin(hue);

    const long =
      (lightness + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3;

    const medium =
      (lightness - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3;

    const short =
      (lightness - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3;

    const channels = [
      4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
      -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
      -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
    ];

    const clippedChannels = channels.map((channel) =>
      Math.min(1, Math.max(0, channel)),
    );

    return clippedChannels;
  }

  function toLinear(channel) {
    const linearChannel =
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

    return linearChannel;
  }
}

function computeContrast(firstColor, secondColor) {
  const luminances = [firstColor, secondColor].map(
    ([red, green, blue]) => 0.2126 * red + 0.7152 * green + 0.0722 * blue,
  );

  const contrast =
    (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);

  return contrast;
}

function findThemeGaps(roles) {
  const lightRoles = [...roles.light.keys()].filter((name) =>
    THEMED_ROLES.has(name),
  );

  const darkRoles = [...roles.dark.keys()].filter((name) =>
    THEMED_ROLES.has(name),
  );

  if (darkRoles.length === 0) {
    const hasPalette = lightRoles.length >= PALETTE_ROLE_COUNT;
    const singleTheme = {
      level: "warning",
      rule: "one-theme",
      message: `${lightRoles.length} color role(s) and no dark theme; ship both unless the developer asked for one`,
    };

    const themeFindings = hasPalette ? [singleTheme] : [];
    return themeFindings;
  }

  const lightOnly = lightRoles.filter(
    (name) => !roles.dark.has(name) && !isThemedByReference(roles, name),
  );

  const darkOnly = darkRoles.filter((name) => !roles.light.has(name));
  const gaps = [
    ...lightOnly.map((name) => describeGap(name, "light")),
    ...darkOnly.map((name) => describeGap(name, "dark")),
  ];

  return gaps;

  // why: `--card: var(--surface)` declared once follows the theme when
  // `--surface` changes in dark, so it is declared in both.
  function isThemedByReference(roles, name) {
    const value = roles.light.get(name);
    const isThemed =
      expandReferences(roles, "light", value) !==
      expandReferences(roles, "dark", value);

    return isThemed;
  }

  function describeGap(name, theme) {
    const finding = {
      level: "error",
      rule: "theme-gap",
      message: `--${name} is declared in the ${theme} theme only`,
    };

    return finding;
  }
}

function findFlatSurfaces(roles) {
  const judgedThemes = hasDarkTheme(roles) ? THEMES : ["light"];
  const flatSurfaces = judgedThemes
    .map((theme) =>
      judgePair(roles, theme, ["card", "background"], FLAT_SURFACE_RATIO),
    )
    .filter(
      ({ isDeclared, ratio, floor }) =>
        isDeclared && ratio !== null && ratio < floor,
    )
    .map(({ label }) => ({
      level: "warning",
      rule: "flat-surface",
      message: `${label} is the same color; separate the surfaces by lightness`,
    }));

  return flatSurfaces;
}

function findTells(source) {
  const lines = [BLOCK_COMMENT, MARKUP_COMMENT, LINE_COMMENT]
    .reduce(blankComments, source.text)
    .split("\n");

  const tells = lines.flatMap((line, index) =>
    line.includes(IGNORE_MARK)
      ? []
      : TELLS.filter(({ pattern }) => pattern.test(line)).map(
          ({ name, advice }) => ({
            level: "warning",
            rule: name,
            message: `${source.label}:${index + 1} ${advice}`,
          }),
        ),
  );

  return tells;

  // why: blanked, not removed, so the line numbers hold; the mark that
  // silences a line lives in a comment, so that comment stays.
  function blankComments(text, commentPattern) {
    const blankedText = text.replace(commentPattern, (comment) =>
      comment.includes(IGNORE_MARK)
        ? comment
        : comment.replace(NOT_A_LINE_BREAK, " "),
    );

    return blankedText;
  }
}

function formatVerdict(verdict) {
  if (verdict.fileCount === 0) {
    const skippedText = "check-ui: skipped, no UI file to read.\n";
    return skippedText;
  }

  const errors = verdict.findings.filter(({ level }) => level === "error");
  const warnings = verdict.findings.filter(({ level }) => level === "warning");
  const contrastText =
    verdict.pairCount === 0
      ? "contrast skipped, no color role it can compute"
      : `${verdict.pairCount} color pair(s) computed`;

  const lines = [
    `check-ui: ${verdict.fileCount} file(s), ${contrastText}, ${errors.length} error(s), ${warnings.length} warning(s).`,
    ...formatFindings(errors, errors.length),
    ...formatFindings(warnings, SHOWN_PER_RULE),
    ...verdict.unreadPairs.map((label) => `  not computed: ${label}`),
  ];

  const verdictText = `${lines.join("\n")}\n`;
  return verdictText;

  // why: a project meeting this check for the first time has dozens of one
  // tell, and a list nobody finishes reading hides the errors above it.
  function formatFindings(findings, shownPerRule) {
    const rules = [...new Set(findings.map(({ rule }) => rule))];
    const findingLines = rules.flatMap((rule) => {
      const ruleFindings = findings.filter((finding) => finding.rule === rule);
      const hiddenCount = ruleFindings.length - shownPerRule;
      const hiddenLines =
        hiddenCount > 0 ? [`  ... ${hiddenCount} more ${rule}`] : [];

      const ruleLines = [
        ...ruleFindings
          .slice(0, shownPerRule)
          .map(({ level, message }) => `  ${level} ${rule}: ${message}`),
        ...hiddenLines,
      ];

      return ruleLines;
    });

    return findingLines;
  }
}

export const CheckUi = {
  judgeSources,
  collectRoles,
  parseColor,
  computeContrast,
  findTells,
  formatVerdict,
  listUiFiles,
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
