/**
 * dependency-manifests: reads the dependencies a manifest declares.
 *
 * Each manifest kind has a reader that takes the file's text and returns a
 * reading, `{ entries, privateSource }`, or null when the text does not parse.
 * An entry is `{ name, spec, target, line, skipReason }`:
 * - `target` is the name the registry is asked about, or null when the entry
 *   is not a registry version (a path, a URL, a git remote), and then
 *   `skipReason` says why it is left alone;
 * - `line` is the 1-based line of the declaration, or null where the format
 *   does not keep one (JSON);
 * - `origin` is the file that declares it when that is not the manifest
 *   itself (a `requirements.txt` include), or null.
 * `privateSource` names why the whole manifest routes its names to a source
 * other than the public registry; no name of such a manifest leaves the
 * machine.
 *
 * A reader also takes a context, `{ manifestPath, readSibling, listFiles,
 * environment, rootDirectory, readLocalFile }`: the manifest's path from the
 * repository root, a reader of another file on the same side of the change
 * (`readSibling(path) → text | null`), the files on that side, the
 * environment variables, the repository's folder, a reader of a file outside
 * it (`readLocalFile(absolutePath) → text | null`), for the settings a tool
 * keeps there, and the platform (`process.platform`), which says where.
 *
 * why: `check-dependencies.mjs` judges; this module only reads, so each
 * format is tested on its own and the orchestrator stays small.
 */

import path from "node:path";

const NPM = "npm";
const PYPI = "pypi";
const CRATES = "crates";
const GO = "go";

const DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];

const NPM_ALIAS = /^npm:((?:@[^/@]+\/)?[^@]+)(?:@.*)?$/;
// why: a path, a URL, a git remote, a workspace and the `owner/repo` GitHub
// shorthand are not registry versions; looking them up would read as found.
const NON_REGISTRY_SPEC =
  /^(?:file:|link:|workspace:|git\+|git:|git@|ssh:|github:|gitlab:|bitbucket:|https?:|\.{0,2}\/|[\w.-]+\/[\w.-]+(?:#.*)?$)/;

// why: the pathspec and the file test name the same files, so git lists
// only what a reader knows.
const MANIFEST_KINDS = [
  {
    ecosystem: NPM,
    pathspecs: [":(glob)**/package.json"],
    isManifest: (filePath) => path.posix.basename(filePath) === "package.json",
    read: readPackageManifest,
  },
  {
    ecosystem: PYPI,
    pathspecs: [":(glob)**/requirements*.txt", ":(glob)**/requirements/*.txt"],
    isManifest: (filePath) => REQUIREMENTS_PATH.test(filePath),
    read: readRequirementsManifest,
  },
  {
    ecosystem: PYPI,
    pathspecs: [":(glob)**/pyproject.toml"],
    isManifest: (filePath) =>
      path.posix.basename(filePath) === "pyproject.toml",
    read: readPyprojectManifest,
  },
  {
    ecosystem: CRATES,
    pathspecs: [":(glob)**/Cargo.toml"],
    isManifest: (filePath) => path.posix.basename(filePath) === "Cargo.toml",
    read: readCargoManifest,
  },
  {
    ecosystem: GO,
    pathspecs: [":(glob)**/go.mod"],
    isManifest: (filePath) => path.posix.basename(filePath) === "go.mod",
    read: readGoManifest,
  },
];

const NO_CONTEXT = {
  manifestPath: "",
  readSibling: () => null,
  listFiles: () => [],
  environment: {},
  rootDirectory: "",
  readLocalFile: () => null,
  platform: "",
};

function findManifestKind(filePath) {
  const posixPath = filePath.replaceAll("\\", "/");
  const kind =
    MANIFEST_KINDS.find((candidate) => candidate.isManifest(posixPath)) ?? null;

  return kind;
}

// why: an installed package's own manifest is not the project's declaration.
const INSTALLED_PACKAGES = ":(exclude,glob)**/node_modules/**";

function listManifestPathspecs() {
  const pathspecs = [
    ...MANIFEST_KINDS.flatMap((kind) => kind.pathspecs),
    INSTALLED_PACKAGES,
  ];

  return pathspecs;
}

function readPackageManifest(manifestText) {
  const manifest = parseJson(manifestText);
  const isObject =
    manifest !== null &&
    typeof manifest === "object" &&
    !Array.isArray(manifest);

  const reading = isObject
    ? { entries: readPackageEntries(manifest), privateSource: null }
    : null;

  return reading;
}

function readPackageEntries(manifest) {
  const entries = DEPENDENCY_SECTIONS.flatMap((section) =>
    Object.entries(manifest[section] ?? {}).map(([name, spec]) => {
      const dependency = { name, spec: String(spec) };
      const target = readRegistryName(dependency);

      const entry = {
        ...dependency,
        target,
        line: null,
        skipReason:
          target === null
            ? `${dependency.spec} is not a registry version`
            : null,
      };

      return entry;
    }),
  );

  return entries;
}

function readRegistryName({ name, spec }) {
  const aliasMatch = spec.match(NPM_ALIAS);

  if (aliasMatch) {
    const aliasTarget = aliasMatch[1];
    return aliasTarget;
  }

  const registryName = NON_REGISTRY_SPEC.test(spec) ? null : name;
  return registryName;
}

// why: pip reads these as a source of names other than PyPI, so a file that
// carries one routes its names elsewhere (an index, a folder of archives).
const PYTHON_INDEX_OPTION =
  /^(--index-url|--extra-index-url|--find-links|--no-index|-i|-f)(?=[\s=]|$|(?<=-[if])\S)/;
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
// why: a scheme or a drive letter, a root, or a home folder: never a path
// inside the repository.
const OUTSIDE_INCLUDE = /^(?:[a-z][a-z0-9+.-]*:|[\\/]|~)/i;

function readRequirementsManifest(manifestText, context = NO_CONTEXT) {
  const reading = readRequirementsFile({
    filePath: context.manifestPath,
    fileText: manifestText,
    context,
    visitedPaths: new Set([context.manifestPath]),
  });

  const parentSource =
    reading.privateSource === null ? findRoutingParent(context) : null;

  const routedReading = parentSource
    ? { ...reading, privateSource: parentSource }
    : reading;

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

  for (const { text, line } of readLogicalLines(fileText)) {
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

function resolveIncludePath(filePath, includePath) {
  const joinedPath = path.posix.normalize(
    path.posix.join(
      path.posix.dirname(filePath),
      includePath.replaceAll("\\", "/"),
    ),
  );

  const isOutside =
    OUTSIDE_INCLUDE.test(includePath) ||
    joinedPath === ".." ||
    joinedPath.startsWith("../");

  const includedPath = isOutside ? null : joinedPath;
  return includedPath;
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
  const isReadable = PYTHON_SPEC_START.test(nameMatch?.[2] ?? "!");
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

function makeSkippedEntry(name, skipReason) {
  const skippedEntry = { name, spec: "", target: null, skipReason };
  return skippedEntry;
}

// why: each tool's own way to name a package index in `pyproject.toml`.
const PYTHON_INDEX_PATHS = [
  "tool.poetry.source",
  "tool.uv.index",
  "tool.uv.index-url",
  "tool.uv.extra-index-url",
  "tool.uv.find-links",
  "tool.uv.pip.index-url",
  "tool.uv.pip.extra-index-url",
  "tool.uv.pip.find-links",
  "tool.pdm.source",
];

const POETRY_LOCAL_KEYS = ["path", "git", "url", "file", "source"];

/**
 * why: PEP 621 and PEP 735 list PEP 508 strings; Poetry keys a table by
 * name. A declared index routes the whole file, as an index line does in
 * `requirements.txt`.
 */
function readPyprojectManifest(manifestText) {
  const document = readToml(manifestText);

  if (document === null) {
    return document;
  }

  const indexDeclaration = [...document.tables, ...document.statements].find(
    ({ path: keyPath }) =>
      PYTHON_INDEX_PATHS.some((indexPath) =>
        `${keyPath.join(".")}.`.startsWith(`${indexPath}.`),
      ),
  );

  const listedEntries = document.statements
    .filter(({ path: keyPath }) => isPythonListPath(keyPath))
    .flatMap(({ node }) => (node.kind === "array" ? node.items : []))
    .filter((item) => item.kind === "string")
    .map((item) => ({
      ...readPythonRequirement(item.value),
      line: item.line,
      origin: null,
    }));

  const poetryEntries = collectDependencyTables(document, isPoetrySection)
    .filter(({ name }) => name.toLowerCase() !== "python")
    .map(readPoetryDependency);

  const reading = {
    entries: [...listedEntries, ...poetryEntries],
    privateSource: indexDeclaration
      ? `it declares its own package index (${indexDeclaration.path.join(".")}, line ${indexDeclaration.line})`
      : null,
  };

  return reading;
}

// why: compared as key paths, so a quoted group name with a dot still reads.
function isPythonListPath(keyPath) {
  const [first, second, third] = keyPath;
  const isListPath =
    (keyPath.length === 2 &&
      first === "project" &&
      second === "dependencies") ||
    (keyPath.length === 3 &&
      first === "project" &&
      second === "optional-dependencies") ||
    (keyPath.length === 2 && first === "dependency-groups") ||
    (keyPath.length === 3 &&
      first === "tool" &&
      second === "uv" &&
      third === "dev-dependencies");

  return isListPath;
}

function isPoetrySection(section) {
  const [tool, poetry, third, , fifth] = section;
  const isPoetry = tool === "tool" && poetry === "poetry";
  const isSection =
    isPoetry &&
    ((section.length === 3 &&
      (third === "dependencies" || third === "dev-dependencies")) ||
      (section.length === 5 && third === "group" && fifth === "dependencies"));

  return isSection;
}

function readPoetryDependency({ name, line, fields }) {
  // why: with several constraints, one that reaches PyPI is enough to ask.
  const tables = fields.constraints
    ? fields.constraints.items
        .filter((item) => item.kind === "table")
        .map((item) => item.entries)
    : [fields];

  const localKeys = tables.map((table) =>
    POETRY_LOCAL_KEYS.find((key) => key in table),
  );

  const localKey = localKeys.every(Boolean)
    ? (localKeys.find(Boolean) ?? null)
    : null;

  const entry = localKey
    ? makeSkippedEntry(name, `a dependency with a ${localKey} key`)
    : {
        name,
        spec: fields.version?.value ?? "*",
        target: normalizePythonName(name),
        skipReason: null,
      };

  const located = { ...entry, line, origin: null };
  return located;
}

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

const CARGO_SECTIONS = new Set([
  "dependencies",
  "dev-dependencies",
  "build-dependencies",
  "dev_dependencies",
  "build_dependencies",
]);

// why: each key that takes a dependency off crates.io; `registry` names a
// registry of the project's own, so its name never reaches crates.io.
const CARGO_LOCAL_KEYS = {
  workspace: () => "a dependency the workspace declares",
  path: () => "a path dependency",
  git: () => "a git dependency",
  registry: (node) => `a dependency on the registry ${node.value ?? "named"}`,
  "registry-index": (node) =>
    `a dependency on the registry ${node.value ?? "named"}`,
};

/**
 * why: Cargo's dependency tables, per target and for the workspace. A crate
 * renamed with `package` is fetched by its real name, so that is the one
 * asked; `workspace = true` is read where the workspace declares it.
 */
function readCargoManifest(manifestText, context = NO_CONTEXT) {
  const document = readToml(manifestText);

  const reading =
    document === null
      ? null
      : {
          entries: collectDependencyTables(document, isCargoSection).map(
            readCargoDependency,
          ),
          privateSource: findCargoReplacement(context),
        };

  return reading;
}

const CARGO_CONFIG_NAMES = ["config.toml", "config"];
const CARGO_REPLACEMENT_PATH = ["source", "crates-io", "replace-with"];

/**
 * why: Cargo reads `.cargo/config.toml` (or the older `.cargo/config`) in
 * the manifest's folder and in every folder above it, then in CARGO_HOME. A
 * source that replaces crates.io there (a company mirror) can serve the
 * project's own crates under crates.io's names, so none of them is asked. A
 * config inside the repository is read on the manifest's side of the change.
 */
function findCargoReplacement(context) {
  const insideFolders = [path.posix.dirname(context.manifestPath)];

  while (insideFolders.at(-1) !== ".") {
    insideFolders.push(path.posix.dirname(insideFolders.at(-1)));
  }

  const home = context.environment.HOME ?? context.environment.USERPROFILE;
  const outsideFolders = [
    ...(context.rootDirectory
      ? listParentFolders(context.rootDirectory).map((folder) =>
          path.join(folder, ".cargo"),
        )
      : []),
    context.environment.CARGO_HOME ?? (home && path.join(home, ".cargo")),
  ].filter(Boolean);

  const configs = [
    ...insideFolders.flatMap((folder) =>
      CARGO_CONFIG_NAMES.map((name) => {
        const configPath = path.posix.join(folder, ".cargo", name);
        const config = {
          label: configPath,
          read: () => context.readSibling(configPath),
        };

        return config;
      }),
    ),
    ...outsideFolders.flatMap((folder) =>
      CARGO_CONFIG_NAMES.map((name) => ({
        label: "a Cargo config outside the repository",
        read: () => context.readLocalFile(path.join(folder, name)),
      })),
    ),
  ];

  for (const config of configs) {
    const configText = config.read();
    const document = configText === null ? null : readToml(configText);
    const replacement = document?.statements.find(({ path: keyPath }) =>
      CARGO_REPLACEMENT_PATH.every((key, index) => keyPath[index] === key),
    );

    if (configText !== null && document === null) {
      const unreadable = `${config.label} does not parse, so where Cargo fetches from is unknown`;
      return unreadable;
    }

    if (replacement) {
      const replaced = `${config.label} replaces crates.io with the source ${replacement.node.value ?? "named"}`;
      return replaced;
    }
  }

  const noReplacement = null;
  return noReplacement;
}

function listParentFolders(folder) {
  const parent = path.dirname(folder);
  const parents =
    parent === folder ? [] : [parent, ...listParentFolders(parent)];

  return parents;
}

function isCargoSection(section) {
  const [first, second, third] = section;
  const isSection =
    (section.length === 1 && CARGO_SECTIONS.has(first)) ||
    (section.length === 2 &&
      first === "workspace" &&
      second === "dependencies") ||
    (section.length === 3 && first === "target" && CARGO_SECTIONS.has(third));

  return isSection;
}

function readCargoDependency({ name, line, fields }) {
  const localKey = Object.keys(CARGO_LOCAL_KEYS).find((key) => key in fields);

  const entry = localKey
    ? makeSkippedEntry(name, CARGO_LOCAL_KEYS[localKey](fields[localKey]))
    : {
        name,
        spec: fields.version?.value ?? "*",
        // why: a `package` that is not a string reads as no name, refused.
        target: fields.package ? (fields.package.value ?? "") : name,
        skipReason: null,
      };

  const located = { ...entry, line, origin: null };
  return located;
}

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

/**
 * why: a name kept with a new target (`foo` moved from `^1.0.0` to
 * `npm:other@1` or to a git URL) installs other code under a known name, so
 * an entry counts as added when its name or what it resolves to is new.
 */
function listAddedEntries(beforeEntries, afterEntries) {
  const readIdentity = (entry) => entry.target ?? entry.spec;
  const knownIdentities = new Map(
    beforeEntries.map((entry) => [entry.name, readIdentity(entry)]),
  );

  const addedEntries = afterEntries.filter(
    (entry) => knownIdentities.get(entry.name) !== readIdentity(entry),
  );

  return addedEntries;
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

function parseJson(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed;
  } catch {
    const unreadable = null;
    return unreadable;
  }
}

export const DependencyManifests = {
  findManifestKind,
  listManifestPathspecs,
  readPackageManifest,
  readPackageEntries,
  readRegistryName,
  readRequirementsManifest,
  readPyprojectManifest,
  readCargoManifest,
  readGoManifest,
  readPythonRequirement,
  normalizePythonName,
  collectDependencyTables,
  readToml,
  listAddedEntries,
  NPM,
  PYPI,
  CRATES,
  GO,
};
