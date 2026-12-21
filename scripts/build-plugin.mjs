/**
 * Build Plugin: writes the copy of the kit that ships inside the plugin.
 *
 * `plugins/spec-driven-guide/` installs the guide with no download, so it
 * carries the installer, the files the installer imports and the canon. That
 * copy and the version in `plugin.json` come from here; the skill, the script
 * and the README beside them are written by hand.
 *
 * Run it at each release, after the bump: the plugin carries releases, never
 * unreleased work under the number of one. A test fails while its version is
 * not the package's.
 *
 *   npm run build:plugin
 */

import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const PLUGIN_ROOT = path.join(REPOSITORY_ROOT, "plugins", "spec-driven-guide");
const INSTALLER_ENTRY = "src/engine/bin/init/build-bundle.mjs";
const ASSETS_DIRECTORY = "src/assets";
const COPIED_NOTICES = ["LICENSE", "CHARACTERS.md"];

// why: the npm package leaves the same two out (`files` in package.json).
const UNSHIPPED_ASSET = /\.test\.mjs$|\/hooks\/fixtures\//;
const RELATIVE_IMPORT = /\b(?:from|import)\s*\(?\s*"(\.{1,2}\/[^"]+\.mjs)"/g;

function run() {
  buildPlugin();
}

function buildPlugin(pluginRoot = PLUGIN_ROOT) {
  const packageManifest = readJson(path.join(REPOSITORY_ROOT, "package.json"));
  const kitRoot = path.join(pluginRoot, "kit");
  const kitFiles = [
    ...new Set([...listImportedFiles(INSTALLER_ENTRY), ...listAssetFiles()]),
  ];

  fileSystem.rmSync(kitRoot, { recursive: true, force: true });
  copyFiles(kitFiles, kitRoot);
  copyFiles(COPIED_NOTICES, pluginRoot);
  writeKitManifest(kitRoot, packageManifest);
  writePluginVersion(pluginRoot, packageManifest.version);

  console.log(
    `Wrote ${kitFiles.length} files of v${packageManifest.version} to ${kitRoot}.`,
  );
}

function readJson(filePath) {
  const content = JSON.parse(fileSystem.readFileSync(filePath, "utf8"));
  return content;
}

/**
 * The installer and every file it reaches by a relative import, each by its
 * path from the repository root.
 */
function listImportedFiles(entryPath) {
  const pendingPaths = [entryPath];
  const importedPaths = new Set();

  while (pendingPaths.length > 0) {
    const filePath = pendingPaths.pop();
    if (importedPaths.has(filePath)) {
      continue;
    }

    importedPaths.add(filePath);
    pendingPaths.push(...readRelativeImports(filePath));
  }

  return importedPaths;
}

function readRelativeImports(filePath) {
  const sourceText = fileSystem.readFileSync(
    path.join(REPOSITORY_ROOT, filePath),
    "utf8",
  );

  const importedPaths = [...sourceText.matchAll(RELATIVE_IMPORT)].map(
    ([, specifier]) => path.posix.join(path.posix.dirname(filePath), specifier),
  );

  return importedPaths;
}

function listAssetFiles() {
  const assetsRoot = path.join(REPOSITORY_ROOT, ASSETS_DIRECTORY);

  const assetFiles = fileSystem
    .readdirSync(assetsRoot, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .map((filePath) => path.relative(REPOSITORY_ROOT, filePath))
    .map((filePath) => filePath.replaceAll("\\", "/"))
    .filter((filePath) => !UNSHIPPED_ASSET.test(filePath));

  return assetFiles;
}

function copyFiles(filePaths, destinationRoot) {
  for (const filePath of filePaths) {
    const destinationPath = path.join(destinationRoot, filePath);

    fileSystem.mkdirSync(path.dirname(destinationPath), { recursive: true });
    fileSystem.copyFileSync(
      path.join(REPOSITORY_ROOT, filePath),
      destinationPath,
    );
  }
}

/**
 * why: the installer reads its version from the `package.json` above `src/`,
 * and the plugin's script reads the Node.js it needs from the same file.
 */
function writeKitManifest(kitRoot, { name, version, type, license, engines }) {
  writeJson(path.join(kitRoot, "package.json"), {
    name,
    version,
    private: true,
    type,
    license,
    engines,
  });
}

function writeJson(filePath, content) {
  const contentText = `${JSON.stringify(content, null, 2)}\n`;
  fileSystem.writeFileSync(filePath, contentText);
}

function writePluginVersion(pluginRoot, version) {
  const manifestPath = path.join(pluginRoot, ".claude-plugin", "plugin.json");
  const manifestText = fileSystem.readFileSync(manifestPath, "utf8");

  const versionedText = manifestText.replace(
    /("version": )"[^"]*"/,
    `$1"${version}"`,
  );

  fileSystem.writeFileSync(manifestPath, versionedText);
}

export const BuildPlugin = {
  REPOSITORY_ROOT,
  PLUGIN_ROOT,
  buildPlugin,
};

const isDirectRun = process.argv[1] === fileURLToPath(import.meta.url);
if (isDirectRun) {
  run();
}
