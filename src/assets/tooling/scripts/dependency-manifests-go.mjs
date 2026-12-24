/**
 * Go Manifest: the modules of a `go.mod`, with its replacements, the private
 * modules and the proxy in force.
 */

import path from "node:path";

import { ManifestEntries } from "./dependency-manifests-entries.mjs";

const { NO_CONTEXT, makeSkippedEntry } = ManifestEntries;

// why: a replacement that starts with `./`, `../` or a root is a folder on
// disk, as Go reads it; anything else is another module, fetched instead.
const GO_LOCAL_REPLACEMENT = /^(?:\.{1,2}(?:[\\/]|$)|[\\/]|[A-Za-z]:[\\/])/;
const GO_DIRECTIVE = /^(require|replace)\b\s*(.*)$/;
const GO_PUBLIC_PROXY = "proxy.golang.org";

/**
 * why: `go.mod`'s own grammar, one directive per line or a `( )` block of
 * them, with `//` comments. A `require` is fetched; a `replace` to a folder
 * keeps the module off the proxy, and one to another module is fetched in
 * its place, so that is the name asked. A module the developer marked
 * private (`GOPRIVATE`, `GONOPROXY`) is never asked, and a `GOPROXY` whose
 * first entry is not the public proxy routes every name elsewhere. Each
 * setting is read as `go` reads it: the environment, then \`go env -w\`'s file.
 */
function readGoManifest(manifestText, context = NO_CONTEXT) {
  const directives = readGoDirectives(manifestText);

  if (directives === null) {
    return directives;
  }

  const readSetting = readGoEnvironment(context);
  const replacements = directives
    .filter(({ verb }) => verb === "replace")
    .map(({ words }) => readGoReplacement(words))
    .filter(Boolean);

  const privatePatterns = `${readSetting("GOPRIVATE")},${readSetting("GONOPROXY")}`;

  const reading = {
    entries: directives
      .filter(({ verb }) => verb === "require")
      .map(({ words, line }) =>
        readGoRequirement({ words, line, replacements, privatePatterns }),
      ),
    privateSource: readGoProxySource(readSetting("GOPROXY")),
  };

  return reading;
}

function readGoDirectives(manifestText) {
  const directives = [];
  let blockVerb = null;

  for (const [index, rawLine] of manifestText.split(/\r?\n/).entries()) {
    const text = rawLine.replace(/\/\/.*$/, "").trim();
    const line = index + 1;
    const directiveMatch = blockVerb === null ? text.match(GO_DIRECTIVE) : null;

    if (blockVerb !== null && text === ")") {
      blockVerb = null;
    } else if (blockVerb !== null && text !== "") {
      directives.push({ verb: blockVerb, words: splitGoWords(text), line });
    } else if (directiveMatch?.[2] === "(") {
      blockVerb = directiveMatch[1];
    } else if (directiveMatch) {
      directives.push({
        verb: directiveMatch[1],
        words: splitGoWords(directiveMatch[2]),
        line,
      });
    }
  }

  const parsed = blockVerb === null ? directives : null;
  return parsed;
}

// why: a module path may be quoted, with `"` or with backquotes.
function splitGoWords(text) {
  const words = (text.match(/"[^"]*"|`[^`]*`|\S+/g) ?? []).map((word) =>
    /^["`]/.test(word) ? word.slice(1, -1) : word,
  );

  return words;
}

function readGoReplacement(words) {
  const arrowIndex = words.indexOf("=>");

  const replacement =
    arrowIndex === 1 || arrowIndex === 2
      ? {
          path: words[0],
          version: arrowIndex === 2 ? words[1] : null,
          target: words[arrowIndex + 1] ?? "",
        }
      : null;

  return replacement;
}

function readGoRequirement({ words, line, replacements, privatePatterns }) {
  const [name = "", spec = ""] = words;
  // why: a replace for this version wins over one for every version, as in Go.
  const replacement =
    replacements.find(
      (candidate) => candidate.path === name && candidate.version === spec,
    ) ??
    replacements.find(
      (candidate) => candidate.path === name && candidate.version === null,
    );

  const target = replacement?.target ?? name;
  const skipReason =
    [
      [GO_LOCAL_REPLACEMENT.test(target), "a module replaced by a folder"],
      [
        matchesGoPatterns(privatePatterns, target),
        "a private module (GOPRIVATE or GONOPROXY)",
      ],
    ].find(([isSkipped]) => isSkipped)?.[1] ?? null;

  const entry = skipReason
    ? { ...makeSkippedEntry(name, skipReason), spec }
    : { name, spec, target, skipReason };

  const located = { ...entry, line, origin: null };
  return located;
}

/**
 * why: Go's own reading of GOPRIVATE and GONOPROXY: a comma list of glob
 * patterns, each matched against the module path's prefix with as many
 * elements as the pattern has; `*` never crosses a `/`. A path shorter
 * than the pattern fails on the pattern's own `/`, with no count needed.
 */
function matchesGoPatterns(patternList, modulePath) {
  const elements = modulePath.split("/");

  const isMatched = patternList
    .split(",")
    .map((pattern) => pattern.trim().replace(/\/+$/, ""))
    .filter(Boolean)
    .some((pattern) => {
      const count = pattern.split("/").length;
      const prefix = elements.slice(0, count).join("/");

      const isPrefixMatched = compileGoPattern(pattern).test(prefix);
      return isPrefixMatched;
    });

  return isMatched;
}

// why: a pattern Go cannot read matches nothing, as in Go.
function compileGoPattern(pattern) {
  const source = pattern
    .split(/(\*|\?|\[[^\]]*\])/)
    .map((piece) => GO_GLOB_PIECES[piece] ?? readGoGlobPiece(piece))
    .join("");

  try {
    const compiled = new RegExp(`^${source}$`);
    return compiled;
  } catch {
    const matchesNothing = /(?!)/;
    return matchesNothing;
  }
}

const GO_GLOB_PIECES = { "*": "[^/]*", "?": "[^/]" };

function readGoGlobPiece(piece) {
  const isClass = piece.startsWith("[");
  const regexPiece = isClass
    ? piece
    : piece.replace(/[.+^${}()|[\]\\]/g, "\\$&");

  return regexPiece;
}

// why: Go asks the first proxy in GOPROXY first; when that is not the public
// proxy, the developer routed every module elsewhere. The value is never
// printed: a proxy URL can carry credentials.
function readGoProxySource(goProxy) {
  const first = goProxy.split(/[,|]/)[0].trim();
  const host = URL.canParse(first) ? new URL(first).host : first;

  const source =
    first === "" || host === GO_PUBLIC_PROXY
      ? null
      : "GOPROXY names a source other than proxy.golang.org first";

  return source;
}

/**
 * why: `go env -w` keeps a setting in a file, `$GOENV` or `go/env` in the
 * user's config folder, which the environment does not show. A value in the
 * environment wins, as in Go; `GOENV=off` reads no file.
 */
function readGoEnvironment(context) {
  const { environment } = context;
  const envFile =
    environment.GOENV === "off"
      ? null
      : environment.GOENV || findGoEnvFile(context);

  const fileText = envFile ? context.readLocalFile(envFile) : null;
  const fileSettings = Object.fromEntries(
    (fileText ?? "")
      .split(/\r?\n/)
      .filter((line) => line.includes("=") && !line.startsWith("#"))
      .map((line) => [
        line.slice(0, line.indexOf("=")).trim(),
        line.slice(line.indexOf("=") + 1).trim(),
      ]),
  );

  const readSetting = (key) => environment[key] || fileSettings[key] || "";
  return readSetting;
}

// why: Go's `os.UserConfigDir`, per platform.
function findGoEnvFile({ environment, platform }) {
  const home = environment.HOME || environment.USERPROFILE || "";
  const configFolders = {
    win32: environment.APPDATA,
    darwin: home && path.join(home, "Library", "Application Support"),
  };

  const configFolder =
    platform in configFolders
      ? configFolders[platform]
      : environment.XDG_CONFIG_HOME || (home && path.join(home, ".config"));

  const envFile = configFolder ? path.join(configFolder, "go", "env") : null;
  return envFile;
}

export const GoManifest = {
  readGoManifest,
};
