/**
 * UI Roles: reads the color roles that style sheets and `<style>` blocks declare,
 * for the light theme and the dark one.
 */

import { UiFiles } from "./check-ui-files.mjs";

const { STYLE_EXTENSIONS, BLOCK_COMMENT, LINE_COMMENT } = UiFiles;

const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
const DARK_SELECTOR = /\.dark\b|\[data-(?:theme|mode)=["']?dark["']?\]/;
const LIGHT_SELECTOR = /\.light\b|\[data-(?:theme|mode)=["']?light["']?\]/;
const ROOT_SELECTOR =
  /^(?::root|html|body|:host|\.dark|\.light|\[data-(?:theme|mode)=["']?(?:dark|light)["']?\])(?:[.:[][^\s>+~]*)?$/;

const NEGATION = /:not\([^)]*\)/g;
const THEME_AT_RULE =
  /^@(?:theme|layer|supports)\b|^@media\s*\(\s*prefers-color-scheme:\s*(?:dark|light)\s*\)$/;

const DARK_MEDIA = /prefers-color-scheme:\s*dark/;
const LIGHT_MEDIA = /prefers-color-scheme:\s*light/;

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

export const UiRoles = {
  collectRoles,
};
