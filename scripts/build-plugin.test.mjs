import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { BuildPlugin } from "./build-plugin.mjs";

const {
  REPOSITORY_ROOT,
  PLUGIN_ROOT,
  MANIFEST_PATH,
  SKILL_PATH,
  MANIFEST_VERSION,
  PINNED_VERSION,
} = BuildPlugin;

const STALE_MESSAGE = "Run `npm run build:plugin`.";
const PLUGIN_FILES = [
  ".claude-plugin/icon.png",
  ".claude-plugin/plugin.json",
  "CHARACTERS.md",
  "LICENSE",
  "README.md",
  "skills/setup/SKILL.md",
];

describe("BuildPlugin", () => {
  it("left the plugin at the version of the package", () => {
    const packageText = readText(REPOSITORY_ROOT, "package.json");
    const expected = JSON.parse(packageText).version;

    const [actualManifest] = readText(PLUGIN_ROOT, MANIFEST_PATH).match(
      MANIFEST_VERSION,
    );

    const [actualSkill] = readText(PLUGIN_ROOT, SKILL_PATH).match(
      PINNED_VERSION,
    );

    assert.equal(actualManifest, expected, STALE_MESSAGE);
    assert.equal(actualSkill, expected, STALE_MESSAGE);
  });

  // why: one script in the folder and the Claude directory refuses the plugin.
  it("holds text and the icon, and no script", () => {
    const actual = fileSystem
      .readdirSync(PLUGIN_ROOT, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name))
      .map((filePath) => path.relative(PLUGIN_ROOT, filePath))
      .map((filePath) => filePath.replaceAll("\\", "/"))
      .sort();

    const expected = PLUGIN_FILES;

    assert.deepEqual(actual, expected);
  });

  it("lists in the marketplace the plugin by its folder", () => {
    const { plugins } = JSON.parse(
      readText(REPOSITORY_ROOT, ".claude-plugin/marketplace.json"),
    );

    const actual = plugins.map(({ name, source }) => [name, source]);
    const expected = [["spec-driven-guide", "./plugins/spec-driven-guide"]];

    assert.deepEqual(actual, expected);
  });
});

function readText(root, relativePath) {
  const fileText = fileSystem.readFileSync(
    path.join(root, relativePath),
    "utf8",
  );

  return fileText;
}
