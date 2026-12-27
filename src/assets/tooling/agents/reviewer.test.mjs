import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";

const REVIEWER_URL = new URL("./reviewer.md", import.meta.url);
const FRONTMATTER = /^---\n([\s\S]*?)\n---\n/;

/**
 * why: one text serves every app, so nothing in it may belong to one: a key only
 * one app reads, or a model only one of them has.
 */
describe("the reviewer", () => {
  it("carries only the keys every app reads", () => {
    const [, frontmatter] = readReviewer().match(FRONTMATTER);

    const expectedKeys = ["name", "description"];
    const actualKeys = frontmatter
      .split("\n")
      .map((line) => line.slice(0, line.indexOf(":")));

    assert.deepEqual(actualKeys, expectedKeys);
  });

  it("holds itself to reading, away from what the author wrote of the change", () => {
    const limits = [
      "do not edit anything",
      "Do not run tests",
      "Skip the Session Start",
      "Do not read `.ai/backlog/`",
    ];

    const reviewerText = readReviewer();

    const expectedMissing = [];
    const actualMissing = limits.filter(
      (limit) => !reviewerText.includes(limit),
    );

    assert.deepEqual(actualMissing, expectedMissing);
  });
});

function readReviewer() {
  const reviewerText = fileSystem.readFileSync(REVIEWER_URL, "utf8");
  return reviewerText;
}
