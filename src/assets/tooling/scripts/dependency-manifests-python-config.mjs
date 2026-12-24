/**
 * Python Config: the package source that pip or uv takes from the environment or
 * from a configuration file, in place of PyPI.
 */

import path from "node:path";

import { ManifestEntries } from "./dependency-manifests-entries.mjs";
import { ManifestFolders } from "./dependency-manifests-folders.mjs";
import { ManifestToml } from "./dependency-manifests-toml.mjs";

const { NO_CONTEXT } = ManifestEntries;
const { listInsideFolders, listWorkingFolders, labelLocalConfig } =
  ManifestFolders;
const { readToml } = ManifestToml;

// why: a setting that names an index counts unless it is PyPI's own; one
// that names a folder of archives, or turns the index off, always counts.
const PYPI_ADDRESS = /^https:\/\/(?:pypi\.org|pypi\.python\.org)\/simple\/?$/i;
const PYTHON_INDEX_KEYS = new Set([
  "index",
  "index-url",
  "pypi-url",
  "extra-index-url",
  "default-index",
]);

const PYTHON_SOURCE_VARIABLES = [
  ["PIP_INDEX_URL", "index-url"],
  ["PIP_PYPI_URL", "pypi-url"],
  ["PIP_EXTRA_INDEX_URL", "extra-index-url"],
  ["PIP_FIND_LINKS", "find-links"],
  ["PIP_NO_INDEX", "no-index"],
  ["UV_DEFAULT_INDEX", "default-index"],
  ["UV_INDEX", "index"],
  ["UV_INDEX_URL", "index-url"],
  ["UV_EXTRA_INDEX_URL", "extra-index-url"],
  ["UV_FIND_LINKS", "find-links"],
];

/**
 * why: pip and uv also take their index from the environment and from files
 * of their own, which can serve the project's private names. Either tool
 * reads either manifest, so both are looked at. A value is never printed: an
 * index URL can carry credentials.
 */
function findPythonConfigSource(partialContext) {
  const context = { ...NO_CONTEXT, ...partialContext };
  const variable = PYTHON_SOURCE_VARIABLES.find(([name, key]) =>
    isOtherPythonSource(key, context.environment[name] ?? ""),
  );

  const sourceName =
    variable?.[0] ?? findPipConfigFile(context) ?? findUvConfigFile(context);

  const source = sourceName
    ? `${sourceName} names a package source other than PyPI`
    : null;

  return source;
}

// why: a list is split on spaces and commas, and uv writes `name=url`.
function isOtherPythonSource(key, value) {
  const addresses = value
    .split(/[\s,]+/)
    .map((address) => address.replace(/^[\w.-]+=/, ""))
    .filter(Boolean);

  const isOtherIndex =
    PYTHON_INDEX_KEYS.has(key) &&
    addresses.some((address) => !PYPI_ADDRESS.test(address));

  const isArchiveFolder = key === "find-links" && addresses.length > 0;
  const isIndexOff =
    key === "no-index" &&
    addresses.length > 0 &&
    !/^(?:0|false|no|off|n|f)$/i.test(value.trim());

  const isOther = isOtherIndex || isArchiveFolder || isIndexOff;
  return isOther;
}

function findPipConfigFile(context) {
  const configPath = listPipConfigPaths(context).find((filePath) => {
    const configText = context.readLocalFile(filePath);
    const isRouted =
      configText !== null &&
      readPipSettings(configText).some(([key, value]) =>
        isOtherPythonSource(key, value),
      );

    return isRouted;
  });

  const label = configPath
    ? labelLocalConfig(
        context,
        configPath,
        "a pip configuration file outside the repository",
      )
    : null;

  return label;
}

/**
 * why: pip's own list: global, user (the old place too), the virtual
 * environment's, then `PIP_CONFIG_FILE`; the null device there turns every
 * file off.
 */
function listPipConfigPaths({ environment, platform }) {
  const home = environment.HOME || environment.USERPROFILE || "";
  const isWindows = platform === "win32";
  const fileName = isWindows ? "pip.ini" : "pip.conf";
  const chosenFile = environment.PIP_CONFIG_FILE || "";

  if (["/dev/null", "nul"].includes(chosenFile.toLowerCase())) {
    const noFiles = [];
    return noFiles;
  }

  const sharedFolders = {
    win32: [environment.PROGRAMDATA || String.raw`C:\ProgramData`],
    darwin: splitFolders(
      environment.XDG_DATA_DIRS,
      "/Library/Application Support",
    ),
  };

  const userFolders = {
    win32: [environment.APPDATA],
    darwin: [
      environment.XDG_DATA_HOME,
      home && path.join(home, "Library", "Application Support"),
      home && path.join(home, ".config"),
    ],
  };

  const pipFolders = [
    ...(sharedFolders[platform] ??
      splitFolders(environment.XDG_CONFIG_DIRS, "/etc/xdg")),
    ...(userFolders[platform] ?? [
      environment.XDG_CONFIG_HOME || (home && path.join(home, ".config")),
    ]),
  ];

  const configPaths = [
    ...(isWindows ? [] : ["/etc/pip.conf"]),
    ...pipFolders
      .filter(Boolean)
      .map((folder) => path.join(folder, "pip", fileName)),
    home && path.join(home, isWindows ? "pip" : ".pip", fileName),
    environment.VIRTUAL_ENV && path.join(environment.VIRTUAL_ENV, fileName),
    chosenFile,
  ].filter(Boolean);

  return configPaths;
}

function splitFolders(folderList, fallbackFolder) {
  const folders = (folderList || fallbackFolder).split(":");
  return folders;
}

/**
 * why: an ini file, read as Python's configparser does: a line indented past
 * the setting above it goes on with its value, and a section header closes
 * that setting. pip takes `index_url` and `--index-url` as `index-url`.
 */
function readPipSettings(configText) {
  const settings = [];
  let settingIndent = Infinity;

  const filledLines = configText
    .split(/\r?\n/)
    .filter((line) => /^\s*[^\s#;]/.test(line));

  for (const line of filledLines) {
    const indent = line.search(/\S/);
    const settingMatch = line.trim().match(/^([^\s=:[]+)\s*[=:]\s*(.*)$/);

    if (indent > settingIndent) {
      settings.at(-1)[1] += ` ${line.trim()}`;
    } else if (settingMatch) {
      const [, key, value] = settingMatch;
      settings.push([normalizePipKey(key), value]);
      settingIndent = indent;
    } else {
      settingIndent = Infinity;
    }
  }

  return settings;
}

function normalizePipKey(key) {
  const pipKey = key.toLowerCase().replaceAll("_", "-").replace(/^--/, "");
  return pipKey;
}

/**
 * why: uv reads the nearest `uv.toml` from the project up, then the user's
 * and the system's; `UV_CONFIG_FILE` takes the place of them all. One that
 * does not parse may name any source, so it routes too.
 */
function findUvConfigFile(context) {
  const outsideLabel = "a uv configuration file outside the repository";
  const chosenFile = context.environment.UV_CONFIG_FILE;
  const insideFolders = listInsideFolders(context.manifestPath);

  const projectConfigs = insideFolders.map((folder) => {
    const label = path.posix.join(folder, "uv.toml");
    const config = { label, read: () => context.readSibling(label) };
    return config;
  });

  const localPaths = chosenFile
    ? [chosenFile]
    : [
        ...listWorkingFolders(context, insideFolders).map((folder) =>
          path.join(folder, "uv.toml"),
        ),
        ...listUvUserPaths(context),
      ];

  const localConfigs = localPaths.map((filePath) => ({
    label: labelLocalConfig(context, filePath, outsideLabel),
    read: () => context.readLocalFile(filePath),
  }));

  const routing = [...(chosenFile ? [] : projectConfigs), ...localConfigs].find(
    ({ read }) => {
      const configText = read();
      const isRouted = configText !== null && isUvRouted(readToml(configText));
      return isRouted;
    },
  );

  const label = routing?.label ?? null;
  return label;
}

function listUvUserPaths({ environment, platform }) {
  const home = environment.HOME || environment.USERPROFILE || "";
  const folders =
    platform === "win32"
      ? [
          environment.APPDATA,
          environment.PROGRAMDATA || String.raw`C:\ProgramData`,
        ]
      : [
          environment.XDG_CONFIG_HOME || (home && path.join(home, ".config")),
          ...splitFolders(environment.XDG_CONFIG_DIRS, "/etc/xdg"),
          "/etc",
        ];

  const configPaths = folders
    .filter(Boolean)
    .map((folder) => path.join(folder, "uv", "uv.toml"));

  return configPaths;
}

function isUvRouted(document) {
  const isRouted =
    document === null ||
    document.statements.some(({ path: keyPath, node }) => {
      const [key, field] = keyPath[0] === "pip" ? keyPath.slice(1) : keyPath;
      const isRead = field === undefined || field === "url";
      const isOther =
        isRead &&
        listTomlTexts(node).some((text) => isOtherPythonSource(key, text));

      return isOther;
    });

  return isRouted;
}

// why: an index is a string, a list of strings or a list of tables.
function listTomlTexts(node) {
  const texts = {
    array: () => node.items.flatMap(listTomlTexts),
    table: () => (node.entries.url ? listTomlTexts(node.entries.url) : []),
  };

  const listed = texts[node.kind]?.() ?? [node.value];
  return listed;
}

export const PythonConfig = {
  findPythonConfigSource,
};
