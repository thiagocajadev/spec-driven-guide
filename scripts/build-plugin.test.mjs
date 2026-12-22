import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { BuildPlugin } from "./build-plugin.mjs";

const {
  REPOSITORY_ROOT,
  PLUGIN_ROOT,
  LANE_SOURCE,
  SKILL_PATH,
  buildLane,
  buildSkill,
} = BuildPlugin;

const PLUGIN_FILES = [
  ".claude-plugin/icon.png",
  ".claude-plugin/plugin.json",
  "CHARACTERS.md",
  "LICENSE",
  "PRIVACY.md",
  "README.md",
  "skills/plan-first/SKILL.md",
];

const KIT_REFERENCE =
  /\.ai\/|sdg-|impact map|command file|END skills|ai-driven|`land:`|`audit:`/g;

const MARKDOWN_FILE = /[\w-]+\.md\b/g;
const KNOWN_FILES = ["CHANGELOG.md"];

// why: the Claude directory matches words, not behavior, and refused 15.0.1 for
// these: install steps, package managers, hooks, and names of agent or settings
// files. A file over 256 KiB waits for a reviewer.
const REFUSED_WORD =
  /\b(?:un)?install\w*|\b(?:npm|npx|pnpm|yarn|bun|pip|brew|curl)\b|\bhooks?\b|\b(?:CLAUDE|AGENTS)(?:\.\w+)*\.md\b|\bagents-md\b|\bsettings?\b|\bcredentials?\b|\bsecrets?\b|\bpermissions\b|\.mcp\.json|\$\{?[A-Za-z_]|&#?\w+;/gi;

const TEXT_FILE = /\.(?:md|json)$/;
const LARGEST_FILE_BYTES = 256 * 1024;

describe("BuildPlugin", () => {
  it("finds in the skill the lane that fast-lane.md builds", () => {
    const actual = readText(PLUGIN_ROOT, SKILL_PATH);
    const expected = buildSkill(actual, readText(REPOSITORY_ROOT, LANE_SOURCE));

    assert.equal(actual, expected, "Run `npm run build:plugin`.");
  });

  it("names no file of the kit, which the plugin's project does not have", () => {
    const laneText = buildLane(readText(REPOSITORY_ROOT, LANE_SOURCE));
    const lessonText = laneText.slice(laneText.indexOf("# Fast Lane"));

    const expected = [];
    const actual = [
      ...(lessonText.match(KIT_REFERENCE) ?? []),
      ...lessonText
        .match(MARKDOWN_FILE)
        .filter((fileName) => !KNOWN_FILES.includes(fileName)),
    ];

    assert.deepEqual(actual, expected);
  });

  it("stops when a passage it replaces left fast-lane.md", () => {
    const rewordedLane = "# Fast Lane\n\nA lane with other words.\n";

    const expectedMessage = /holds this passage 0 times, not once/;
    const buildReworded = () => buildLane(rewordedLane);

    assert.throws(buildReworded, expectedMessage);
  });

  it("stops when the skill lost the marks that hold the lane", () => {
    const laneText = readText(REPOSITORY_ROOT, LANE_SOURCE);

    const expectedMessage = /lost the marks/;
    const buildUnmarked = () => buildSkill("# Plan first\n", laneText);

    assert.throws(buildUnmarked, expectedMessage);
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

  it("holds no word the Claude directory refuses", () => {
    const actual = PLUGIN_FILES.filter((name) => TEXT_FILE.test(name)).flatMap(
      (name) => findRefusedWords(name),
    );

    const expected = [];

    assert.deepEqual(actual, expected);
  });

  it("holds no file large enough to wait for a reviewer", () => {
    const actual = PLUGIN_FILES.filter((name) => {
      const { size } = fileSystem.statSync(path.join(PLUGIN_ROOT, name));
      return size > LARGEST_FILE_BYTES;
    });

    const expected = [];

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

function findRefusedWords(fileName) {
  const words = readText(PLUGIN_ROOT, fileName).match(REFUSED_WORD) ?? [];
  const refusedWords = words.map((word) => `${fileName}: ${word}`);
  return refusedWords;
}

function readText(root, relativePath) {
  const fileText = fileSystem.readFileSync(
    path.join(root, relativePath),
    "utf8",
  );

  return fileText;
}
