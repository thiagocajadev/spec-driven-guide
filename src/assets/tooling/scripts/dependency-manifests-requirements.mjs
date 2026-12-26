/**
 * Requirements Manifest: the dependencies of a pip requirements file, with the
 * files it includes.
 */

import { ManifestEntries } from "./dependency-manifests-entries.mjs";
import { ManifestFolders } from "./dependency-manifests-folders.mjs";
import { PythonConfig } from "./dependency-manifests-python-config.mjs";
import { PythonIndex } from "./dependency-manifests-python-index.mjs";

const { NO_CONTEXT, makeSkippedEntry } = ManifestEntries;
const { resolveIncludePath, listInsideFolders } = ManifestFolders;
const { findPythonConfigSource } = PythonConfig;
const { readProjects, findProjectIndex } = PythonIndex;

// why: pip reads these as a source of names other than PyPI, so a file that
// carries one routes its names elsewhere (an index, a folder of archives).
const PYTHON_INDEX_OPTION =
  /^(--index-url|--pypi-url|--extra-index-url|--find-links|--no-index|-i|-f)(?=[\s=]|$|(?<=-[if])\S)/;
// why: pip takes several options on one line, each with its own value.
const PYTHON_OPTION_START = /\s+(?=-)/;
const PYTHON_INCLUDE_OPTION = /^(?:-r|--requirement)[\s=]*(\S+)/;
const PYTHON_EDITABLE_OPTION = /^(?:-e|--editable)[\s=]*(\S+)/;
const PYTHON_NAME =
  /^([A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?)\s*(?:\[[^\]]*\])?\s*(.*)$/s;
// why: after the name comes nothing, a version clause, a marker or a URL.
const PYTHON_SPEC_START = /^(?:$|[<>=!~;@(,])/;
const PYTHON_URL = /^(?:(?:git|hg|svn|bzr)\+|[a-z][a-z0-9+.-]*:\/\/|file:)/i;
const PYTHON_PATH =
  /^(?:\.|~|[A-Za-z]:)|[\\/]|\.(?:whl|zip|tar\.gz|tgz|tar\.bz2)$/i;
// why: `requirements.txt`, `requirements-dev.txt`, and the files of a
// `requirements/` folder: the names pip projects give their requirements.
const REQUIREMENTS_PATH =
  /(?:^|\/)(?:requirements[^/]*|requirements\/[^/]+)\.txt$/;

function readRequirementsManifest(manifestText, context = NO_CONTEXT) {
  const reading = readRequirementsFile({
    filePath: context.manifestPath,
    fileText: manifestText,
    context,
    visitedPaths: new Set([context.manifestPath]),
  });

  const privateSource =
    reading.privateSource ??
    findRoutingParent(context) ??
    findProjectIndex(
      readProjects(context, listInsideFolders(context.manifestPath)),
    ) ??
    findPythonConfigSource(context);

  const routedReading = { ...reading, privateSource };
  return routedReading;
}

/**
 * why: pip applies an index option to every file the file naming it
 * includes, so a file staged on its own is routed by a parent that includes
 * it and names a source; asking PyPI about its names would disclose them.
 */
function findRoutingParent(context) {
  const parentPaths = context
    .listFiles()
    .filter(
      (filePath) =>
        filePath !== context.manifestPath && REQUIREMENTS_PATH.test(filePath),
    );

  for (const parentPath of parentPaths) {
    const parentText = context.readSibling(parentPath);
    const visitedPaths = new Set([parentPath]);
    const parentReading =
      parentText === null
        ? null
        : readRequirementsFile({
            filePath: parentPath,
            fileText: parentText,
            context: { ...context, manifestPath: parentPath },
            visitedPaths,
          });

    if (
      parentReading?.privateSource &&
      visitedPaths.has(context.manifestPath)
    ) {
      const parentSource = `it is included by ${parentPath}, where ${parentReading.privateSource}`;
      return parentSource;
    }
  }

  const noParent = null;
  return noParent;
}

/**
 * why: pip's own reading, one logical line at a time. An option line is
 * pip's, not a name: an index routes the file, an include is read in turn,
 * an editable install is a path or a URL. Every other line is a requirement.
 */
function readRequirementsFile({ filePath, fileText, context, visitedPaths }) {
  const origin = filePath === context.manifestPath ? null : filePath;
  const entries = [];
  let privateSource = null;

  for (const { text, line } of readRequirementLines(fileText)) {
    const indexMatch = text.match(PYTHON_INDEX_OPTION);
    const includeMatch = text.match(PYTHON_INCLUDE_OPTION);
    const editableMatch = text.match(PYTHON_EDITABLE_OPTION);

    if (indexMatch) {
      privateSource ??= `it names a package source (${indexMatch[1]} at ${filePath}:${line})`;
    } else if (includeMatch) {
      const included = readInclude({
        includePath: includeMatch[1],
        location: { filePath, line, origin },
        context,
        visitedPaths,
      });

      entries.push(...included.entries);
      privateSource ??= included.privateSource;
    } else if (editableMatch) {
      entries.push({
        ...makeSkippedEntry(editableMatch[1], "an editable requirement"),
        line,
        origin,
      });
    } else if (!text.startsWith("-")) {
      entries.push({ ...readPythonRequirement(text), line, origin });
    }
  }

  const reading = { entries, privateSource };
  return reading;
}

// why: an option line is read one option at a time, so none hides another.
function readRequirementLines(fileText) {
  const requirementLines = readLogicalLines(fileText).flatMap(
    ({ text, line }) => {
      const pieces = text.startsWith("-")
        ? text.split(PYTHON_OPTION_START)
        : [text];

      const pieceLines = pieces.map((piece) => ({ text: piece, line }));
      return pieceLines;
    },
  );

  return requirementLines;
}

/**
 * why: a continuation joins the next physical line; a `#` at the start or
 * after a space opens a comment. The line kept is the first physical one.
 */
function readLogicalLines(fileText) {
  const logicalLines = [];
  let pending = null;

  fileText.split(/\r?\n/).forEach((physicalLine, index) => {
    const uncommented = physicalLine.replace(/(?:^|\s)#.*$/, "");
    const isContinued = uncommented.endsWith("\\");
    const piece = isContinued ? uncommented.slice(0, -1) : uncommented;

    pending = pending
      ? { ...pending, text: `${pending.text} ${piece}` }
      : { text: piece, line: index + 1 };

    if (!isContinued) {
      logicalLines.push(pending);
      pending = null;
    }
  });

  const nonBlankLines = [...logicalLines, ...(pending ? [pending] : [])]
    .map(({ text, line }) => ({ text: text.trim(), line }))
    .filter(({ text }) => text !== "");

  return nonBlankLines;
}

/**
 * why: an include is read on the same side of the change as the file that
 * names it, so a name it adds counts as added. One outside the repository is
 * never opened, one already read is not read twice, and one that cannot be
 * read is named, never silently passed.
 */
function readInclude({ includePath, location, context, visitedPaths }) {
  const includedPath = resolveIncludePath(location.filePath, includePath);
  const includeName = `-r ${includePath}`;

  if (includedPath === null || visitedPaths.has(includedPath)) {
    const skippedEntries =
      includedPath === null
        ? [makeSkippedEntry(includeName, "an include outside the repository")]
        : [];

    const outsideReading = {
      entries: skippedEntries.map((entry) => ({
        ...entry,
        line: location.line,
        origin: location.origin,
      })),
      privateSource: null,
    };

    return outsideReading;
  }

  visitedPaths.add(includedPath);
  const includedText = context.readSibling(includedPath);

  const reading =
    includedText === null
      ? {
          entries: [
            {
              ...makeSkippedEntry(includeName, "an include that is not there"),
              line: location.line,
              origin: location.origin,
            },
          ],
          privateSource: null,
        }
      : readRequirementsFile({
          filePath: includedPath,
          fileText: includedText,
          context,
          visitedPaths,
        });

  return reading;
}

/**
 * why: one reading for a requirements line and a PEP 508 string in
 * `pyproject.toml`. A URL, a VCS remote or a path is not a PyPI name; a line
 * no rule reads keeps its first word as the name, which the PyPI naming rule
 * then refuses, never passes.
 */
function readPythonRequirement(requirementText) {
  const text = requirementText.split(/\s+--/)[0].trim();
  const firstWord = text.split(/[\s;]/)[0];

  if (PYTHON_URL.test(text) || PYTHON_PATH.test(firstWord)) {
    const reason = PYTHON_URL.test(text)
      ? "a URL or VCS requirement"
      : "a path requirement";

    const localEntry = makeSkippedEntry(firstWord, reason);
    return localEntry;
  }

  const nameMatch = text.match(PYTHON_NAME);
  const isReadable = nameMatch !== null && PYTHON_SPEC_START.test(nameMatch[2]);

  const name = isReadable ? nameMatch[1] : text;
  const spec = isReadable ? nameMatch[2].split(";")[0].trim() : "";

  const entry = spec.startsWith("@")
    ? { ...makeSkippedEntry(name, "a URL requirement"), spec }
    : {
        name,
        spec,
        target: isReadable ? normalizePythonName(name) : text,
        skipReason: null,
      };

  return entry;
}

// why: PEP 503: PyPI compares names lowercase, with `-`, `_` and `.` alike.
function normalizePythonName(name) {
  const normalizedName = name.toLowerCase().replace(/[-_.]+/g, "-");
  return normalizedName;
}

export const RequirementsManifest = {
  REQUIREMENTS_PATH,
  readRequirementsManifest,
  readPythonRequirement,
  normalizePythonName,
};
