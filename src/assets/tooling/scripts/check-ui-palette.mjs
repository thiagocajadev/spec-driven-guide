/**
 * UI Palette: judges a palette, its contrast, the roles a theme forgot and the
 * surfaces that look the same.
 */

import { UiRoles } from "./check-ui-roles.mjs";
import { UiColors } from "./check-ui-colors.mjs";

const { collectRoles } = UiRoles;
const { resolveRole, expandReferences, computeContrast } = UiColors;

const TEXT_FLOOR = 4.5;
const CONTROL_FLOOR = 3;
const FLAT_SURFACE_RATIO = 1.02;
// why: a page that names one surface has no palette to ship twice.
const PALETTE_ROLE_COUNT = 3;
const THEMES = ["light", "dark"];
const FOREGROUND_SUFFIX = "-foreground";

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

export const UiPalette = {
  judgePalette,
};
