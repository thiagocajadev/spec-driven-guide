/**
 * Text Dedent: a template tag for text written indented inside code.
 *
 * It strips the smallest indentation found on the indented lines, interpolated
 * ones included, and trims both ends. An interpolated line that already starts
 * at the margin stays there.
 */

const INDENTED_LINE = /^[ \t]+(?=\S)/;

function dedent(strings, ...values) {
  const indentedText = String.raw({ raw: strings }, ...values);
  const lines = indentedText.split("\n");
  const margin = computeMargin(lines);

  const dedentedText = lines
    .map((line) => stripMargin(line, margin))
    .join("\n")
    .trim();

  return dedentedText;
}

function computeMargin(lines) {
  const indentations = lines
    .map((line) => line.match(INDENTED_LINE)?.at(0).length)
    .filter((length) => length !== undefined);

  const margin = indentations.length === 0 ? 0 : Math.min(...indentations);
  return margin;
}

function stripMargin(line, margin) {
  const isIndented = line.startsWith(" ") || line.startsWith("\t");
  if (!isIndented) {
    return line;
  }

  const strippedLine = line.slice(margin);
  return strippedLine;
}

export const TextDedent = { dedent };
