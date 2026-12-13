import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { DependencyManifests } from "./dependency-manifests.mjs";

describe("dependency-manifests, the manifest kinds", () => {
  it("finds package.json at any depth and nothing else", () => {
    const inputPaths = [
      "package.json",
      "packages/app/package.json",
      String.raw`packages\app\package.json`,
      "package.json.bak",
      "README.md",
    ];

    const expectedEcosystems = ["npm", "npm", "npm", null, null];
    const actualEcosystems = inputPaths.map(
      (filePath) =>
        DependencyManifests.findManifestKind(filePath)?.ecosystem ?? null,
    );

    assert.deepEqual(actualEcosystems, expectedEcosystems);
  });

  it("reads a package.json and refuses one that is not an object", () => {
    const reading = DependencyManifests.readPackageManifest(
      JSON.stringify({
        dependencies: { "left-pad": "^1.3.0", local: "file:../local" },
      }),
    );

    const expectedResult = [
      [
        ["left-pad", "left-pad", null],
        ["local", null, "file:../local is not a registry version"],
      ],
      null,
      null,
    ];

    const actualResult = [
      reading.entries.map(({ name, target, skipReason }) => [
        name,
        target,
        skipReason,
      ]),
      DependencyManifests.readPackageManifest("[]"),
      DependencyManifests.readPackageManifest('{ "name": '),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });
});

describe("dependency-manifests, what a change adds", () => {
  it("counts a new name and a kept name with a new target", () => {
    const before = [
      { name: "kept", spec: "^1.0.0", target: "kept" },
      { name: "moved", spec: "^1.0.0", target: "moved" },
    ];

    const after = [
      { name: "kept", spec: "^1.0.0", target: "kept" },
      { name: "moved", spec: "npm:other@1", target: "other" },
      { name: "fresh", spec: "^1.0.0", target: "fresh" },
    ];

    const expectedNames = ["moved", "fresh"];
    const actualNames = DependencyManifests.listAddedEntries(before, after).map(
      ({ name }) => name,
    );

    assert.deepEqual(actualNames, expectedNames);
  });
});
