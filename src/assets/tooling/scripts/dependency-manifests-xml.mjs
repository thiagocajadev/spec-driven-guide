/**
 * Manifest XML: reads the elements and attributes that a `pom.xml`, a .NET project
 * and their configuration files use.
 */

// why: a comment keeps its newlines, so every line number still holds, and a
// CDATA section reads as the text it holds.
function prepareXmlText(xmlText) {
  const prepared = xmlText
    .replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, " "))
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, content) => content);

  return prepared;
}

function countLines(text, index) {
  const line = text.slice(0, index).split("\n").length;
  return line;
}

function readXmlElement(xmlText, name) {
  const value =
    xmlText
      .match(new RegExp(`<${name}(?:\\s[^>]*)?>([^<]*)</${name}\\s*>`))?.[1]
      .trim() ?? null;

  return value;
}

function readXmlAttribute(attributesText, name) {
  const value =
    attributesText
      .match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`))
      ?.slice(1)
      .find((group) => group !== undefined) ?? null;

  return value;
}

export const ManifestXml = {
  prepareXmlText,
  countLines,
  readXmlElement,
  readXmlAttribute,
};
