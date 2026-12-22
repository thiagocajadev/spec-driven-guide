/**
 * Build Plugin: pins the plugin to the version of the package.
 *
 * `plugins/spec-driven-guide/` holds text only, since the Claude directory
 * takes scripts from verified companies alone: its skill has the agent run the
 * npm package at one exact version. That version, in the skill and in
 * `plugin.json`, and the two notices come from here; the rest is written by hand.
 *
 * Run it at each release, after the bump. A test fails while the version is not
 * the package's. Publish on npm before the push: the plugin on `main` runs the
 * version it names.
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
const COPIED_NOTICES = ["LICENSE", "CHARACTERS.md"];

const MANIFEST_PATH = ".claude-plugin/plugin.json";
const SKILL_PATH = "skills/setup/SKILL.md";
const MANIFEST_VERSION = /(?<="version": ")[^"]*/;
const PINNED_VERSION = /(?<=spec-driven-guide@)\d+\.\d+\.\d+/;

function run() {
  buildPlugin();
}

function buildPlugin() {
  const { version } = JSON.parse(
    fileSystem.readFileSync(path.join(REPOSITORY_ROOT, "package.json"), "utf8"),
  );

  for (const notice of COPIED_NOTICES) {
    fileSystem.copyFileSync(
      path.join(REPOSITORY_ROOT, notice),
      path.join(PLUGIN_ROOT, notice),
    );
  }

  writeVersion(MANIFEST_PATH, MANIFEST_VERSION, version);
  writeVersion(SKILL_PATH, PINNED_VERSION, version);

  console.log(`The plugin now installs v${version}.`);
}

function writeVersion(relativePath, versionPattern, version) {
  const filePath = path.join(PLUGIN_ROOT, relativePath);
  const fileText = fileSystem.readFileSync(filePath, "utf8");

  const versionedText = fileText.replace(versionPattern, version);

  fileSystem.writeFileSync(filePath, versionedText);
}

export const BuildPlugin = {
  REPOSITORY_ROOT,
  PLUGIN_ROOT,
  MANIFEST_PATH,
  SKILL_PATH,
  MANIFEST_VERSION,
  PINNED_VERSION,
};

const isDirectRun = process.argv[1] === fileURLToPath(import.meta.url);
if (isDirectRun) {
  run();
}
