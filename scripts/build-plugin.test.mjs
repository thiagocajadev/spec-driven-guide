import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { BuildPlugin } from "./build-plugin.mjs";

const { REPOSITORY_ROOT, PLUGIN_ROOT } = BuildPlugin;
const STALE_MESSAGE = "Run `npm run build:plugin`.";
const FOREIGN_IMPORT = /^import .* from "(?!node:|\.)/m;

describe("BuildPlugin", () => {
  it("left the plugin at the version of the package", () => {
    const expected = readVersion(REPOSITORY_ROOT, "package.json");
    const actualKit = readVersion(PLUGIN_ROOT, "kit/package.json");
    const actualPlugin = readVersion(PLUGIN_ROOT, ".claude-plugin/plugin.json");

    assert.equal(actualKit, expected, STALE_MESSAGE);
    assert.equal(actualPlugin, expected, STALE_MESSAGE);
  });

  it("ships an installer that imports no package", () => {
    const engineRoot = path.join(PLUGIN_ROOT, "kit", "src", "engine");

    const actual = fileSystem
      .readdirSync(engineRoot, { recursive: true })
      .filter((fileName) => fileName.endsWith(".mjs"))
      .filter((fileName) => hasForeignImport(path.join(engineRoot, fileName)));

    const expected = [];

    assert.deepEqual(actual, expected);
  });

  it("lists in the marketplace the plugin by its folder", () => {
    const marketplacePath = path.join(
      REPOSITORY_ROOT,
      ".claude-plugin/marketplace.json",
    );

    const { plugins } = JSON.parse(
      fileSystem.readFileSync(marketplacePath, "utf8"),
    );

    const actual = plugins.map(({ name, source }) => [name, source]);
    const expected = [["spec-driven-guide", "./plugins/spec-driven-guide"]];

    assert.deepEqual(actual, expected);
  });
});

function readVersion(root, relativePath) {
  const manifestText = fileSystem.readFileSync(
    path.join(root, relativePath),
    "utf8",
  );

  const { version } = JSON.parse(manifestText);
  return version;
}

function hasForeignImport(filePath) {
  const sourceText = fileSystem.readFileSync(filePath, "utf8");
  const isForeign = FOREIGN_IMPORT.test(sourceText);
  return isForeign;
}
