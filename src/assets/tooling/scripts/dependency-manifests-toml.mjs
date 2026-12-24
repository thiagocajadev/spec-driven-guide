/**
 * Manifest TOML: reads the part of TOML that manifests and their configuration
 * files use, and the dependency tables in it.
 */

/**
 * why: a dependency is written inline (`x = "1"`, `x = { version = "1" }`)
 * or as its own table (`[dependencies.x]`, then `version = "1"`); both read
 * as one `{ section, name, line, fields }`, where `fields` maps each key to
 * its value node and a bare string is the version. A table with no key at all
 * is still a dependency: Cargo and Poetry take it as any version.
 */
function collectDependencyTables({ statements, tables }, isDependencySection) {
  const dependencies = new Map(
    tables
      .filter(({ path: keyPath }) => isDependencySection(keyPath.slice(0, -1)))
      .map(({ path: keyPath, line }) => [
        keyPath.join("\0"),
        {
          section: keyPath.slice(0, -1),
          name: keyPath.at(-1),
          line,
          fields: {},
        },
      ]),
  );

  for (const { path: keyPath, node, line } of statements) {
    const isInline = isDependencySection(keyPath.slice(0, -1));
    const isTableField =
      !isInline &&
      keyPath.length > 2 &&
      isDependencySection(keyPath.slice(0, -2));

    if (!isInline && !isTableField) {
      continue;
    }

    const nameIndex = keyPath.length - (isInline ? 1 : 2);
    const identity = keyPath.slice(0, nameIndex + 1).join("\0");
    const dependency = dependencies.get(identity) ?? {
      section: keyPath.slice(0, nameIndex),
      name: keyPath[nameIndex],
      line,
      fields: {},
    };

    const inlineFields = {
      string: { version: node },
      table: node.entries,
      array: { constraints: node },
    };

    dependency.fields = isInline
      ? (inlineFields[node.kind] ?? {})
      : { ...dependency.fields, [keyPath.at(-1)]: node };

    dependencies.set(identity, dependency);
  }

  const collected = [...dependencies.values()].sort(
    (first, second) => first.line - second.line,
  );

  return collected;
}

/**
 * why: the TOML the manifests use (tables, arrays of tables, dotted and
 * quoted keys, strings, arrays, inline tables), read with no dependency. A
 * value no reader needs (a number, a date, a boolean) keeps its raw text, and
 * anything it cannot read makes the whole file unreadable, which refuses.
 * The result is `{ statements, tables }`: each `key = value` with its full
 * key path, value node and line, and each table header with its path.
 */
function readToml(tomlText) {
  try {
    const document = parseTomlDocument(tomlText);
    return document;
  } catch {
    const unreadable = null;
    return unreadable;
  }
}

function parseTomlDocument(tomlText) {
  const cursor = {
    text: tomlText,
    index: 0,
    newlineIndexes: [...tomlText.matchAll(/\n/g)].map(({ index }) => index),
  };

  const statements = [];
  const tables = [];
  let tablePath = [];

  for (
    skipTomlBlank(cursor, true);
    cursor.index < tomlText.length;
    skipTomlBlank(cursor, true)
  ) {
    const line = readTomlLine(cursor);
    const isArrayTable = tomlText.startsWith("[[", cursor.index);

    if (tomlText.startsWith("[", cursor.index)) {
      cursor.index += isArrayTable ? 2 : 1;
      tablePath = readTomlKey(cursor);
      expectToml(cursor, isArrayTable ? "]]" : "]");
      tables.push({ path: tablePath, line });
    } else {
      const key = readTomlKey(cursor);
      expectToml(cursor, "=");
      statements.push(
        ...expandTomlStatement({
          path: [...tablePath, ...key],
          node: readTomlValue(cursor),
          line,
        }),
      );
    }

    skipTomlBlank(cursor, false);
    const isLineEnd = /^(?:\r?\n|$)/.test(tomlText.slice(cursor.index));

    if (!isLineEnd) {
      throw new Error(`TOML: text after a value at line ${line}`);
    }
  }

  const document = { statements, tables };
  return document;
}

function skipTomlBlank(cursor, isNewlineAllowed) {
  const blank = isNewlineAllowed ? /(?:\s|#[^\n]*)*/y : /(?:[ \t]|#[^\n]*)*/y;
  blank.lastIndex = cursor.index;
  blank.exec(cursor.text);
  cursor.index = blank.lastIndex;
}

// why: `a = { b = 1 }` is `a.b = 1`; each inline pair is also a statement,
// so a reader sees one shape whichever way a table is written.
function expandTomlStatement(statement) {
  const children =
    statement.node.kind === "table"
      ? statement.node.pairs.flatMap(({ path: childPath, node }) =>
          expandTomlStatement({
            path: [...statement.path, ...childPath],
            node,
            line: node.line,
          }),
        )
      : [];

  const expanded = [statement, ...children];
  return expanded;
}

// why: a binary search over the newlines, so a long file reads in n log n.
function readTomlLine(cursor) {
  let low = 0;
  let high = cursor.newlineIndexes.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if (cursor.newlineIndexes[middle] < cursor.index) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  const line = low + 1;
  return line;
}

function expectToml(cursor, token) {
  skipTomlBlank(cursor, false);

  if (!cursor.text.startsWith(token, cursor.index)) {
    throw new Error(`TOML: expected ${token} at line ${readTomlLine(cursor)}`);
  }

  cursor.index += token.length;
}

function readTomlKey(cursor) {
  const parts = [readTomlKeyPart(cursor)];
  skipTomlBlank(cursor, false);

  while (cursor.text[cursor.index] === ".") {
    cursor.index += 1;
    parts.push(readTomlKeyPart(cursor));
    skipTomlBlank(cursor, false);
  }

  return parts;
}

function readTomlKeyPart(cursor) {
  skipTomlBlank(cursor, false);
  const quote = cursor.text[cursor.index];

  if (quote === '"' || quote === "'") {
    const quotedPart = readTomlString(cursor).value;
    return quotedPart;
  }

  const bareKey = /[A-Za-z0-9_-]+/y;
  bareKey.lastIndex = cursor.index;
  const bareMatch = bareKey.exec(cursor.text);

  if (bareMatch === null) {
    throw new Error(`TOML: expected a key at line ${readTomlLine(cursor)}`);
  }

  cursor.index = bareKey.lastIndex;

  const barePart = bareMatch[0];
  return barePart;
}

function readTomlValue(cursor) {
  skipTomlBlank(cursor, false);
  const line = readTomlLine(cursor);
  const opening = cursor.text[cursor.index];

  if (opening === '"' || opening === "'") {
    const stringNode = { ...readTomlString(cursor), line };
    return stringNode;
  }

  if (opening === "[" || opening === "{") {
    const containerNode = { ...readTomlContainer(cursor, opening), line };
    return containerNode;
  }

  const scalar = /[^,\]}\r\n#]+/y;
  scalar.lastIndex = cursor.index;
  const rawValue = scalar.exec(cursor.text)?.[0].trim();

  if (!rawValue) {
    throw new Error(`TOML: expected a value at line ${line}`);
  }

  cursor.index = scalar.lastIndex;

  const scalarNode = { kind: "scalar", value: rawValue, line };
  return scalarNode;
}

/**
 * why: an array holds values and an inline table holds `key = value` pairs;
 * both take commas, a trailing one included, and blank lines and comments
 * between items.
 */
function readTomlContainer(cursor, opening) {
  const isArray = opening === "[";
  const closing = isArray ? "]" : "}";
  const items = [];
  const entries = {};
  const pairs = [];
  cursor.index += 1;

  for (
    skipTomlBlank(cursor, true);
    cursor.text[cursor.index] !== closing;
    skipTomlBlank(cursor, true)
  ) {
    if (isArray) {
      items.push(readTomlValue(cursor));
    } else {
      const key = readTomlKey(cursor);
      expectToml(cursor, "=");
      const node = readTomlValue(cursor);
      entries[key.join(".")] = node;
      pairs.push({ path: key, node });
    }

    skipTomlBlank(cursor, true);

    if (cursor.text[cursor.index] === ",") {
      cursor.index += 1;
    } else if (cursor.text[cursor.index] !== closing) {
      throw new Error(`TOML: expected , or ${closing}`);
    }
  }

  cursor.index += 1;

  const container = isArray
    ? { kind: "array", items }
    : { kind: "table", entries, pairs };

  return container;
}

const TOML_ESCAPES = {
  b: "\b",
  t: "\t",
  n: "\n",
  f: "\f",
  r: "\r",
  e: "\u001b",
};

// why: one pattern per string form: basic or literal, on one line or many.
const TOML_STRINGS = {
  '"""': /"""((?:\\[\s\S]|[^\\"]|"(?!""))*(?:"{1,2}(?="""))?)"""/y,
  '"': /"((?:\\[^\n]|[^\\"\n])*)"/y,
  "'''": /'''([\s\S]*?'{0,2})'''(?!')/y,
  "'": /'([^'\n]*)'/y,
};

function readTomlString(cursor) {
  const quote = cursor.text[cursor.index];
  const isMultiline = cursor.text.startsWith(quote.repeat(3), cursor.index);
  const isBasic = quote === '"';
  const body = TOML_STRINGS[isMultiline ? quote.repeat(3) : quote];

  body.lastIndex = cursor.index;
  const match = body.exec(cursor.text);

  if (match === null) {
    throw new Error(`TOML: unclosed string at line ${readTomlLine(cursor)}`);
  }

  cursor.index = body.lastIndex;
  const value = isBasic ? decodeTomlEscapes(match[1]) : match[1];
  const stringNode = { kind: "string", value };
  return stringNode;
}

function decodeTomlEscapes(text) {
  const decoded = text.replace(
    /\\(?:u([0-9a-fA-F]{4})|U([0-9a-fA-F]{8})|\r?\n\s*|([\s\S]))/g,
    (escape, shortCode, longCode, character) =>
      shortCode || longCode
        ? String.fromCodePoint(Number.parseInt(shortCode ?? longCode, 16))
        : (TOML_ESCAPES[character] ?? character ?? ""),
  );

  return decoded;
}

export const ManifestToml = {
  collectDependencyTables,
  readToml,
};
