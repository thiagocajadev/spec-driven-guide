import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CliParser } from "./cli-parser.mjs";

const { parseCliArgs } = CliParser;

describe("CliParser", () => {
  describe("parseCliArgs()", () => {
    it("parses a subcommand and positional target directory", () => {
      const input = ["init", "my-project", "--flavor", "lite"];

      const expectedSubcommand = "init";
      const expectedTargetDir = "my-project";
      const expectedFlavor = "lite";
      const actual = parseCliArgs(input);
      const actualSubcommand = actual.subcommand;
      const actualTargetDir = actual.targetDirectory;
      const actualFlavor = actual.flavor;

      assert.equal(actualSubcommand, expectedSubcommand);
      assert.equal(actualTargetDir, expectedTargetDir);
      assert.equal(actualFlavor, expectedFlavor);
    });

    it("correctly parses positional arg after a flag with value", () => {
      const input = ["init", "--flavor", "mvc", "my-project"];

      const expectedTargetDir = "my-project";
      const expectedFlavor = "mvc";
      const actual = parseCliArgs(input);
      const actualTargetDir = actual.targetDirectory;
      const actualFlavor = actual.flavor;

      assert.equal(actualTargetDir, expectedTargetDir);
      assert.equal(actualFlavor, expectedFlavor);
    });

    it("takes --each beside update alone, and names it as no option elsewhere", () => {
      const commandLines = [
        ["update", "--each", "projects"],
        ["review", "--each", "projects"],
        ["--each=projects"],
      ];

      const expected = [
        { parentDirectory: "projects", unknownFlags: [] },
        { parentDirectory: "projects", unknownFlags: ["--each"] },
        { parentDirectory: "projects", unknownFlags: ["--each=projects"] },
      ];

      const actual = commandLines.map((commandLine) => {
        const { parentDirectory, unknownFlags } = parseCliArgs(commandLine);

        const parsedFlags = { parentDirectory, unknownFlags };
        return parsedFlags;
      });

      assert.deepEqual(actual, expected);
    });

    it("handles missing subcommand and default to null", () => {
      const input = ["--help"];

      const expectedSubcommand = null;
      const expectedHelp = true;
      const actual = parseCliArgs(input);
      const actualSubcommand = actual.subcommand;
      const actualHelp = actual.help;

      assert.equal(actualSubcommand, expectedSubcommand);
      assert.equal(actualHelp, expectedHelp);
    });

    it("identifies help and version flags (long and short)", () => {
      const inputHelpLong = ["--help"];
      const inputHelpShort = ["-h"];
      const inputVersionLong = ["--version"];
      const inputVersionShort = ["-v"];

      const expectedTrue = true;
      const actualHelpLong = parseCliArgs(inputHelpLong).help;
      const actualHelpShort = parseCliArgs(inputHelpShort).help;
      const actualVersionLong = parseCliArgs(inputVersionLong).version;
      const actualVersionShort = parseCliArgs(inputVersionShort).version;

      assert.equal(actualHelpLong, expectedTrue);
      assert.equal(actualHelpShort, expectedTrue);
      assert.equal(actualVersionLong, expectedTrue);
      assert.equal(actualVersionShort, expectedTrue);
    });

    it("handles dry-run flag", () => {
      const input = ["init", "--dry-run"];

      const expectedDryRun = true;

      const actual = parseCliArgs(input);
      const actualIsDryRun = actual.isDryRun;

      assert.equal(actualIsDryRun, expectedDryRun);
    });

    it("parses --quick flag", () => {
      const input = ["init", "--quick"];

      const expectedQuick = true;

      const actual = parseCliArgs(input);
      const actualQuick = actual.quick;

      assert.equal(actualQuick, expectedQuick);
    });

    it("defaults quick to false when flag is absent", () => {
      const input = ["init", "--flavor", "lite"];

      const expectedQuick = false;

      const actual = parseCliArgs(input);
      const actualQuick = actual.quick;

      assert.equal(actualQuick, expectedQuick);
    });

    it("reads --yes as the approval to apply an update, absent by default", () => {
      const inputs = [["update", "--yes"], ["update"]];

      const expectedApprovals = [true, false];
      const actualApprovals = inputs.map(
        (input) => parseCliArgs(input).isApproved,
      );

      assert.deepEqual(actualApprovals, expectedApprovals);
    });

    it("reads --auto as the unattended apply, absent by default", () => {
      const inputs = [
        ["update", "--auto"],
        ["update", "--yes"],
      ];

      const expectedAutos = [true, false];
      const actualAutos = inputs.map((input) => parseCliArgs(input).isAuto);

      assert.deepEqual(actualAutos, expectedAutos);
    });

    it("reads --no-bump as false and its absence as unstated", () => {
      const inputs = [["init", "--no-bump"], ["init"]];

      const expected = [false, null];
      const actual = inputs.map((input) => parseCliArgs(input).bump);

      assert.deepEqual(actual, expected);
    });

    it("reads a flavor flag with no value as empty, apart from an absent one, and takes it with =", () => {
      const inputs = [["init", "--flavor"], ["init"], ["init", "--flavor=mvc"]];

      const expected = ["", null, "mvc"];
      const actual = inputs.map((input) => parseCliArgs(input).flavor);

      assert.deepEqual(actual, expected);
    });

    it("reads --no-auto-update as false and its absence as unstated", () => {
      const inputs = [
        ["init", "--quick", "--no-auto-update"],
        ["init", "--quick"],
      ];

      const expectedAutoUpdates = [false, null];
      const actualAutoUpdates = inputs.map(
        (input) => parseCliArgs(input).autoUpdate,
      );

      assert.deepEqual(actualAutoUpdates, expectedAutoUpdates);
    });

    it("reads --require, spaced or with =, as a comma-separated list, keeps an empty value, and never takes it for the target", () => {
      const inputs = [
        ["audit", "--require", "kit, router"],
        ["audit", "--require=kit,router"],
        ["audit", "--require"],
        ["audit", "--require="],
        ["audit"],
      ];

      const expectedRequired = [
        ["kit", "router"],
        ["kit", "router"],
        [""],
        [""],
        [],
      ];

      const expectedTargets = [null, null, null, null, null];
      const actualRequired = inputs.map(
        (input) => parseCliArgs(input).requiredChecks,
      );

      const actualTargets = inputs.map(
        (input) => parseCliArgs(input).targetDirectory,
      );

      assert.deepEqual(actualRequired, expectedRequired);
      assert.deepEqual(actualTargets, expectedTargets);
    });

    it("reads a command written behind an option, and a folder of that name with ./", () => {
      const inputs = [
        ["--yes", "update"],
        ["--yes", "update", "app"],
        ["--flavor", "lite", "init", "app"],
        ["--yes", "./update"],
        ["--yes", "app"],
      ];

      const expectedReadings = [
        ["update", null],
        ["update", "app"],
        ["init", "app"],
        [null, "./update"],
        [null, "app"],
      ];

      const actualReadings = inputs.map((input) => {
        const { subcommand, targetDirectory } = parseCliArgs(input);
        const reading = [subcommand, targetDirectory];
        return reading;
      });

      assert.deepEqual(actualReadings, expectedReadings);
    });

    it("does not expose an idioms field (legacy flag removed in v5.0)", () => {
      const input = ["init", "--flavor", "lite"];

      const expectedAbsent = false;
      const actual = parseCliArgs(input);
      const hasIdiomsField = Object.prototype.hasOwnProperty.call(
        actual,
        "idioms",
      );

      assert.equal(hasIdiomsField, expectedAbsent);
    });
  });
});
