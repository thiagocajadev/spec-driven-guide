/**
 * Maven Manifest: the dependencies of a `pom.xml`, with its properties, its parent
 * and the repositories that replace Maven Central.
 */

import path from "node:path";

import { ManifestEntries } from "./dependency-manifests-entries.mjs";
import { ManifestFolders } from "./dependency-manifests-folders.mjs";
import { ManifestXml } from "./dependency-manifests-xml.mjs";

const { NO_CONTEXT, makeSkippedEntry } = ManifestEntries;
const { resolveIncludePath } = ManifestFolders;
const { prepareXmlText, countLines, readXmlElement } = ManifestXml;

// why: the elements that hold a `<groupId>` other than the project's own,
// removed before the project's coordinates are read.
const POM_NESTED_ELEMENTS = [
  "profiles",
  "build",
  "reporting",
  "dependencyManagement",
  "dependencies",
  "parent",
  "repositories",
  "pluginRepositories",
  "distributionManagement",
];

const POM_PROPERTY = /\$\{([^}]*)\}/g;

/**
 * why: every `<dependency>` of a `pom.xml`, in `<dependencies>`, in
 * `<dependencyManagement>` and in a plugin's own list, asked as
 * `groupId:artifactId`. A `${property}` is resolved from the same file; one
 * it does not define is named and not looked up. A `system` dependency is a
 * file on disk, and a module of this repository is built here, so neither is
 * asked. A file that declares its own `<repositories>`, a parent in the
 * repository that does, or a Maven settings file that mirrors Maven Central or
 * adds a repository, routes every name.
 */
function readPomManifest(manifestText, context = NO_CONTEXT) {
  const pomText = prepareXmlText(manifestText);

  if (!/<project[\s>]/.test(pomText)) {
    const unreadable = null;
    return unreadable;
  }

  const project = readPomProject(pomText);
  const reactorArtifacts = listReactorArtifacts(context);

  const entries = [
    ...pomText.matchAll(/<dependency(?:\s[^>]*)?>([\s\S]*?)<\/dependency\s*>/g),
  ].map((match) =>
    readPomDependency({
      blockText: match[1].replace(
        /<exclusions(?:\s[^>]*)?>[\s\S]*?<\/exclusions\s*>/g,
        "",
      ),
      line: countLines(pomText, match.index),
      project,
      reactorArtifacts,
    }),
  );

  const repositoryLine = findRepositoryLine(pomText);
  const ownSource =
    repositoryLine === null
      ? null
      : `it declares its own repositories (line ${repositoryLine})`;

  const reading = {
    entries,
    privateSource:
      ownSource ??
      findParentRepositories(pomText, context) ??
      findMavenSettingsSource(context),
  };

  return reading;
}

// why: a plugin's own dependencies come from its plugin repositories.
function findRepositoryLine(pomText) {
  const repositoryIndex = pomText.search(
    /<(?:repositories|pluginRepositories)[\s>]/,
  );

  const line =
    repositoryIndex === -1 ? null : countLines(pomText, repositoryIndex);

  return line;
}

/**
 * why: a child inherits the repositories of its parent, and of the parent's
 * own. One outside the repository is never opened, and a pom that names
 * itself above ends the walk.
 */
function findParentRepositories(pomText, context) {
  const visitedPaths = new Set([context.manifestPath]);
  let parent = readParentPom(pomText, context.manifestPath, context);

  while (parent !== null && !visitedPaths.has(parent.pomPath)) {
    const repositoryLine = findRepositoryLine(parent.pomText);

    if (repositoryLine !== null) {
      const source = `its parent ${parent.pomPath} declares its own repositories (line ${repositoryLine})`;
      return source;
    }

    visitedPaths.add(parent.pomPath);
    parent = readParentPom(parent.pomText, parent.pomPath, context);
  }

  const noSource = null;
  return noSource;
}

/**
 * why: Maven looks for the parent at `<relativePath>`, `../pom.xml` when it
 * is absent, and nowhere on disk when it is empty; a folder stands for its
 * `pom.xml`. A pom found there with other coordinates is not the parent, and
 * Maven then fetches the real one.
 */
function readParentPom(pomText, pomPath, context) {
  const parentText = findParentElement(pomText);
  const isFetched = /<relativePath\s*(?:\/>|>\s*<\/)/.test(parentText);

  if (parentText === "" || isFetched) {
    const noParent = null;
    return noParent;
  }

  const relativePath =
    readXmlElement(parentText, "relativePath") ?? "../pom.xml";

  const locatedPath = resolveIncludePath(pomPath, relativePath);
  const candidatePaths =
    locatedPath === null
      ? []
      : [locatedPath, path.posix.join(locatedPath, "pom.xml")];

  const [parent = null] = candidatePaths
    .map((candidatePath) => ({
      pomPath: candidatePath,
      fileText: context.readSibling(candidatePath),
    }))
    .filter(({ fileText }) => fileText !== null)
    .map(({ pomPath: foundPath, fileText }) => ({
      pomPath: foundPath,
      pomText: prepareXmlText(fileText),
    }))
    .filter((candidate) => isPomNamed(candidate.pomText, parentText));

  return parent;
}

function findParentElement(pomText) {
  const parentText =
    pomText.match(/<parent(?:\s[^>]*)?>([\s\S]*?)<\/parent\s*>/)?.[1] ?? "";

  return parentText;
}

function isPomNamed(pomText, parentText) {
  const { groupId, artifactId } = readPomProject(pomText);
  const isNamed =
    groupId === readXmlElement(parentText, "groupId") &&
    artifactId === readXmlElement(parentText, "artifactId");

  return isNamed;
}

/**
 * why: the project's own coordinates and properties, read with every nested
 * element that holds another `<groupId>` removed first.
 */
function readPomProject(pomText) {
  const parentText = findParentElement(pomText);

  const ownText = POM_NESTED_ELEMENTS.reduce(
    (text, name) =>
      text.replace(
        new RegExp(`<${name}(?:\\s[^>]*)?>[\\s\\S]*?</${name}\\s*>`, "g"),
        "",
      ),
    pomText,
  );

  const propertiesText =
    ownText.match(/<properties(?:\s[^>]*)?>([\s\S]*?)<\/properties\s*>/)?.[1] ??
    "";

  const groupId =
    readXmlElement(ownText, "groupId") ?? readXmlElement(parentText, "groupId");

  const properties = Object.fromEntries(
    [...propertiesText.matchAll(/<([\w.-]+)>([^<]*)<\/\1\s*>/g)].map(
      ([, name, value]) => [name, value.trim()],
    ),
  );

  const project = {
    groupId,
    artifactId: readXmlElement(ownText, "artifactId"),
    properties: {
      ...properties,
      "project.groupId": groupId,
      "pom.groupId": groupId,
      "project.artifactId": readXmlElement(ownText, "artifactId"),
      "project.version":
        readXmlElement(ownText, "version") ??
        readXmlElement(parentText, "version"),
    },
  };

  return project;
}

function readPomDependency({ blockText, line, project, reactorArtifacts }) {
  const rawGroupId = readXmlElement(blockText, "groupId") ?? "";
  const rawArtifactId = readXmlElement(blockText, "artifactId") ?? "";
  const groupId = resolvePomProperties(rawGroupId, project.properties);
  const artifactId = resolvePomProperties(rawArtifactId, project.properties);
  const name = `${groupId ?? rawGroupId}:${artifactId ?? rawArtifactId}`;
  const skipReason = [
    [
      groupId === null || artifactId === null,
      "a property this file does not define, not verified",
    ],
    [readXmlElement(blockText, "scope") === "system", "a system dependency"],
    [reactorArtifacts.has(name), "a module of this repository"],
    [
      isInOwnGroup(groupId, project.groupId),
      "a dependency in this project's own group, not verified",
    ],
  ].find(([isSkipped]) => isSkipped)?.[1];

  const entry = skipReason
    ? makeSkippedEntry(name, skipReason)
    : {
        name,
        spec: readXmlElement(blockText, "version") ?? "",
        target: name,
        skipReason: null,
      };

  const located = { ...entry, line, origin: null };
  return located;
}

/**
 * why: a company's artifacts share its group, and a parent or a settings file
 * this check cannot read may serve them; asking Maven Central would disclose
 * them. Central verifies who owns a group, so no one else can publish a name
 * there to squat it.
 */
function isInOwnGroup(groupId, projectGroupId) {
  const isOwn =
    Boolean(groupId && projectGroupId) &&
    (groupId === projectGroupId || groupId.startsWith(`${projectGroupId}.`));

  return isOwn;
}

// why: a property may name another; one this file does not define reads as
// null, never as its own text.
function resolvePomProperties(text, properties, depth = 0) {
  const isUnresolved = [...text.matchAll(POM_PROPERTY)].some(
    ([, key]) => typeof properties[key] !== "string",
  );

  if (isUnresolved || depth > 10) {
    const unresolved = null;
    return unresolved;
  }

  const resolved = text.replace(POM_PROPERTY, (_, key) => properties[key]);
  const final = resolved.includes("${")
    ? resolvePomProperties(resolved, properties, depth + 1)
    : resolved;

  return final;
}

/**
 * why: a module of a multi-module build is built here, not fetched; asking
 * Maven Central about it would disclose its name and refuse it unfound.
 */
function listReactorArtifacts(context) {
  const artifacts = new Set(
    context
      .listFiles()
      .filter((filePath) => path.posix.basename(filePath) === "pom.xml")
      .map((filePath) => context.readSibling(filePath))
      .filter((pomText) => pomText !== null)
      .map((pomText) => readPomProject(prepareXmlText(pomText)))
      .map(({ groupId, artifactId }) => `${groupId}:${artifactId}`),
  );

  return artifacts;
}

/**
 * why: Maven's user settings (`~/.m2/settings.xml`) and its installation's
 * (`$MAVEN_HOME/conf/settings.xml`) can mirror Maven Central with a company
 * repository or add one, which then serves the project's own artifacts.
 */
function findMavenSettingsSource(context) {
  const { environment } = context;
  const home = environment.HOME || environment.USERPROFILE || "";
  const mavenHome = environment.MAVEN_HOME || environment.M2_HOME || "";
  const settingsPaths = [
    home && path.join(home, ".m2", "settings.xml"),
    mavenHome && path.join(mavenHome, "conf", "settings.xml"),
  ].filter(Boolean);

  const routed = settingsPaths
    .map((settingsPath) => context.readLocalFile(settingsPath))
    .filter((settingsText) => settingsText !== null)
    .map(prepareXmlText)
    .some(
      (settingsText) =>
        /<(?:repository|pluginRepository)[\s/>]/.test(settingsText) ||
        [...settingsText.matchAll(/<mirrorOf>([^<]*)<\/mirrorOf\s*>/g)].some(
          ([, mirrorOf]) =>
            /(?:^|,)\s*(?:\*|central|external:\*)\s*(?:,|$)/.test(mirrorOf),
        ),
    );

  const source = routed
    ? "a Maven settings file outside the repository mirrors Maven Central or adds a repository"
    : null;

  return source;
}

export const MavenManifest = {
  readPomManifest,
};
