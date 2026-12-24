/**
 * UI Tells: the marks of a generic interface, and the search for them in a file.
 */

import { UiFiles } from "./check-ui-files.mjs";

const { BLOCK_COMMENT, LINE_COMMENT } = UiFiles;

const IGNORE_MARK = "check-ui-ignore";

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
const MARKUP_COMMENT = /<!--[\s\S]*?-->/g;
const NOT_A_LINE_BREAK = /[^\n]/g;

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

export const UiTells = {
  findTells,
};
