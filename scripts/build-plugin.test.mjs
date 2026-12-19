import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";

import { BuildPlugin } from "./build-plugin.mjs";

const KIT_REFERENCE =
  /\.ai\/|sdg-|impact map|command file|END skills|ai-driven|`land:`|`audit:`/g;

const MARKDOWN_FILE = /[\w-]+\.md\b/g;
const PROJECT_FILES = ["AGENTS.md", "CLAUDE.md", "CHANGELOG.md"];

describe("BuildPlugin", () => {
  it("finds on disk the skill that fast-lane.md builds", () => {
    const laneText = fileSystem.readFileSync(BuildPlugin.LANE_PATH, "utf8");

    const expected = BuildPlugin.buildSkill(laneText);
    const actual = fileSystem.readFileSync(BuildPlugin.SKILL_PATH, "utf8");

    assert.equal(actual, expected, "Run `npm run build:plugin`.");
  });

  it("names no file of the kit, which the plugin's project does not have", () => {
    const laneText = fileSystem.readFileSync(BuildPlugin.LANE_PATH, "utf8");
    const skillText = BuildPlugin.buildSkill(laneText);
    const lessonText = skillText.slice(skillText.indexOf("# Fast Lane"));

    const expected = [];
    const actual = [
      ...(lessonText.match(KIT_REFERENCE) ?? []),
      ...lessonText
        .match(MARKDOWN_FILE)
        .filter((fileName) => !PROJECT_FILES.includes(fileName)),
    ];

    assert.deepEqual(actual, expected);
  });

  it("stops when a passage it replaces left fast-lane.md", () => {
    const rewordedLane = "# Fast Lane\n\nA lane with other words.\n";

    const expectedMessage = /holds this passage 0 times, not once/;
    const buildReworded = () => BuildPlugin.buildSkill(rewordedLane);

    assert.throws(buildReworded, expectedMessage);
  });
});
