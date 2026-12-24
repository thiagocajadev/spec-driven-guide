/**
 * NuGet Manifest: the packages of a .NET project file, and the configuration that
 * replaces nuget.org.
 */

import path from "node:path";

import { ManifestEntries } from "./dependency-manifests-entries.mjs";
import { ManifestFolders } from "./dependency-manifests-folders.mjs";
import { ManifestXml } from "./dependency-manifests-xml.mjs";

const { NO_CONTEXT, makeSkippedEntry } = ManifestEntries;
const { listInsideFolders, listWorkingFolders, labelLocalConfig } =
  ManifestFolders;
const { prepareXmlText, countLines, readXmlElement, readXmlAttribute } =
  ManifestXml;

const NUGET_PUBLIC_SOURCE = "https://api.nuget.org/v3/index.json";

/**
 * why: each `<PackageReference Include="...">` of a project, its version an
 * attribute or a child; `Update` changes a reference made elsewhere and adds
 * none. An `Include` built from an MSBuild property or a wildcard is named
 * and not looked up. A `nuget.config` that names a source other than
 * nuget.org, in the project's folder, above it, or the user's own, routes
 * every name.
 */
function readProjectManifest(manifestText, context = NO_CONTEXT) {
  const projectText = prepareXmlText(manifestText);

  if (!/<Project[\s>]/.test(projectText)) {
    const unreadable = null;
    return unreadable;
  }

  const entries = [
    // why: an attribute value may hold a `>` (a Condition), so a quoted
    // value is read whole.
    ...projectText.matchAll(
      /<PackageReference\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g,
    ),
  ].flatMap((match) => {
    const include = readXmlAttribute(match[1], "Include");
    const line = countLines(projectText, match.index);
    const closing = /[\s\S]*?<\/PackageReference\s*>/y;
    closing.lastIndex = match.index;

    const childText = match[1].trimEnd().endsWith("/")
      ? ""
      : (closing.exec(projectText)?.[0] ?? "");

    const spec =
      readXmlAttribute(match[1], "Version") ??
      readXmlElement(childText, "Version") ??
      "";

    const references = (include ?? "")
      .split(";")
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => {
        const isComputed = /[$*%@]/.test(name);
        const entry = isComputed
          ? makeSkippedEntry(
              name,
              "an MSBuild property or wildcard, not verified",
            )
          : { name, spec, target: name, skipReason: null };

        const located = { ...entry, line, origin: null };
        return located;
      });

    return references;
  });

  const reading = {
    entries,
    privateSource: findRestoreSource(projectText) ?? findNugetSource(context),
  };

  return reading;
}

const RESTORE_SOURCE_ELEMENTS = [
  "RestoreSources",
  "RestoreAdditionalProjectSources",
];

// why: a project can name its own package sources, as a nuget.config does.
function findRestoreSource(projectText) {
  const declaration = RESTORE_SOURCE_ELEMENTS.flatMap((name) =>
    [
      ...projectText.matchAll(
        new RegExp(`<${name}(?:\\s[^>]*)?>([^<]*)</${name}\\s*>`, "g"),
      ),
    ].map((match) => ({ name, sources: match[1], index: match.index })),
  ).find(({ sources }) =>
    sources
      .split(";")
      .map((source) => source.trim().toLowerCase())
      .some((source) => source !== "" && source !== NUGET_PUBLIC_SOURCE),
  );

  const source = declaration
    ? `it names a package source in ${declaration.name} (line ${countLines(projectText, declaration.index)})`
    : null;

  return source;
}

const NUGET_CONFIG_NAMES = ["nuget.config", "NuGet.Config", "NuGet.config"];

/**
 * why: NuGet reads every `nuget.config` from the project's folder up to the
 * drive's root, any case of the name, then the user's own. A package source
 * other than nuget.org in any of them can serve the project's own packages.
 */
function findNugetSource(context) {
  const projectFolder = path.posix.dirname(context.manifestPath);
  const insidePaths = context
    .listFiles()
    .filter(
      (filePath) =>
        path.posix.basename(filePath).toLowerCase() === "nuget.config" &&
        isAncestorFolder(path.posix.dirname(filePath), projectFolder),
    );

  const { environment } = context;
  const home = environment.HOME || environment.USERPROFILE || "";
  const userConfig =
    context.platform === "win32"
      ? environment.APPDATA &&
        path.join(environment.APPDATA, "NuGet", "NuGet.Config")
      : home && path.join(home, ".nuget", "NuGet", "NuGet.Config");

  const configs = [
    ...insidePaths.map((configPath) => ({
      label: configPath,
      read: () => context.readSibling(configPath),
    })),
    ...listWorkingFolders(context, listInsideFolders(context.manifestPath))
      .flatMap((folder) =>
        NUGET_CONFIG_NAMES.map((name) => path.join(folder, name)),
      )
      .concat(userConfig ? [userConfig] : [])
      .map((configPath) => ({
        label: labelLocalConfig(
          context,
          configPath,
          "a NuGet config outside the repository",
        ),
        read: () => context.readLocalFile(configPath),
      })),
  ];

  const routing = configs.find((config) => {
    const sourcesText =
      prepareXmlText(config.read() ?? "").match(
        /<packageSources>([\s\S]*?)<\/packageSources>/,
      )?.[1] ?? "";

    const isRouted = [...sourcesText.matchAll(/<add\b([^>]*)>/g)].some(
      ([, attributes]) =>
        (readXmlAttribute(attributes, "value") ?? "").trim().toLowerCase() !==
        NUGET_PUBLIC_SOURCE,
    );

    return isRouted;
  });

  const source = routing
    ? `${routing.label} names a package source other than nuget.org`
    : null;

  return source;
}

// why: "." is the repository's root, above every folder.
function isAncestorFolder(folder, descendant) {
  const isAncestor =
    folder === "." ||
    descendant === folder ||
    descendant.startsWith(`${folder}/`);

  return isAncestor;
}

export const NugetManifest = {
  readProjectManifest,
};
