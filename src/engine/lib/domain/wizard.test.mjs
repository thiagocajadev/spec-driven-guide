import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { PromptUtils } from "../infra/prompt-utils.mjs";
import { WizardUtils } from "./wizard.mjs";

const { validateSelections } = WizardUtils;

describe("WizardUtils (Non-Interactive)", () => {
  describe("validateSelections()", () => {
    it("accepts valid flavor", () => {
      const input = { flavor: "vertical-slice" };

      const expectedSuccess = true;

      const actual = validateSelections(input);
      const actualIsSuccess = actual.isSuccess;

      assert.equal(actualIsSuccess, expectedSuccess);
    });

    it("rejects missing flavor", () => {
      const input = {};

      const expectedFailure = true;
      const expectedCode = "MISSING_FLAVOR";
      const actual = validateSelections(input);
      const actualIsFailure = actual.isFailure;
      const actualErrorCode = actual.error.code;

      assert.equal(actualIsFailure, expectedFailure);
      assert.equal(actualErrorCode, expectedCode);
    });

    it("rejects unknown flavor", () => {
      const input = { flavor: "nonexistent" };

      const expectedFailure = true;
      const expectedCode = "INVALID_FLAVOR";
      const expectedInMessage = "nonexistent";
      const actual = validateSelections(input);
      const actualIsFailure = actual.isFailure;
      const actualErrorCode = actual.error.code;
      const hasExpectedInMessage =
        actual.error.message.includes(expectedInMessage);

      assert.equal(actualIsFailure, expectedFailure);
      assert.equal(actualErrorCode, expectedCode);
      assert.ok(hasExpectedInMessage);
    });

    it("records auto-update as on when the selections leave it unstated", () => {
      const inputs = [
        { mode: "quick" },
        { flavor: "lite", autoUpdate: null },
        { flavor: "lite", autoUpdate: false },
      ];

      const expectedAutoUpdates = [true, true, false];
      const actualAutoUpdates = inputs.map(
        (input) => validateSelections(input).value.autoUpdate,
      );

      assert.deepEqual(actualAutoUpdates, expectedAutoUpdates);
    });

    it("applies default flavor for quick mode", () => {
      const input = { mode: "quick" };

      const expectedSuccess = true;
      const expectedFlavor = "lite";
      const actual = validateSelections(input);
      const actualIsSuccess = actual.isSuccess;
      const actualFlavor = actual.value.flavor;

      assert.equal(actualIsSuccess, expectedSuccess);
      assert.equal(actualFlavor, expectedFlavor);
    });

    it("accepts each supported flavor", () => {
      const expectedSuccess = true;
      for (const flavor of [
        "lite",
        "vertical-slice",
        "mvc",
        "hexagonal",
        "legacy",
      ]) {
        const actual = validateSelections({ flavor });
        const actualIsSuccess = actual.isSuccess;

        assert.equal(
          actualIsSuccess,
          expectedSuccess,
          `flavor ${flavor} should be accepted`,
        );
      }
    });
  });

  describe("gatherUserSelections()", () => {
    it("asks only what to call the person, and records nothing when they press Enter", async () => {
      const typed = await runWizard({
        choices: ["agents", "lite", "on"],
        name: "Ana",
      });

      const skipped = await runWizard({
        choices: ["agents", "lite", "on"],
        name: "",
      });

      const expectedQuestions = [
        "What should the agent call you? Enter to use your Git name",
      ];

      const actualQuestions = typed.questions;
      const expectedNames = ["Ana", undefined];
      const actualNames = [
        typed.selections.developerName,
        skipped.selections.developerName,
      ];

      assert.deepEqual(actualQuestions, expectedQuestions);
      assert.deepEqual(actualNames, expectedNames);
    });

    it("accepts a name the greeting can say, and says why it refuses another", async () => {
      const typedNames = ["João", "Ana  Lúcia", "", "Ana, Dev", "ana_99"];
      const actualVerdicts = [];

      for (const name of typedNames) {
        const wizardRun = await runWizard({
          choices: ["agents", "lite", "on"],
          name,
        });

        actualVerdicts.push(...wizardRun.verdicts);
      }

      const refusal = "Only letters, in up to three words.";
      const expectedVerdicts = [true, true, true, refusal, refusal];

      assert.deepEqual(actualVerdicts, expectedVerdicts);
    });

    it("quick setup asks no name and invents none", async () => {
      const actual = await runWizard({ choices: ["quick"], name: "Ana" });

      const expected = {
        questions: [],
        verdicts: [],
        selections: { mode: "quick", flavor: "lite", autoUpdate: true },
      };

      assert.deepEqual(actual, expected);
    });
  });

  describe("WizardUtils surface", () => {
    it("only exports gatherUserSelections and validateSelections", () => {
      const expectedKeys = ["gatherUserSelections", "validateSelections"];
      const actualKeys = Object.keys(WizardUtils).sort();

      const expectedSortedKeys = expectedKeys.sort();

      assert.deepEqual(actualKeys, expectedSortedKeys);
    });
  });
});

/**
 * why: the wizard takes its prompts when the module loads, so a fresh copy of
 * it is loaded with prompts that answer instead of waiting for a person.
 */
async function runWizard({ choices, name }) {
  const emptyDirectory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-wizard-"),
  );

  const { safeSelect, safeInput } = PromptUtils;
  const pendingChoices = [...choices];
  const questions = [];
  const verdicts = [];

  PromptUtils.safeSelect = async () => pendingChoices.shift();
  PromptUtils.safeInput = async ({ message, validate }) => {
    questions.push(message);
    verdicts.push(validate(name));
    return name;
  };

  try {
    const freshWizard = await import(`./wizard.mjs?copy=${Math.random()}`);
    const result =
      await freshWizard.WizardUtils.gatherUserSelections(emptyDirectory);

    const wizardRun = { questions, verdicts, selections: result.value };
    return wizardRun;
  } finally {
    Object.assign(PromptUtils, { safeSelect, safeInput });
    fileSystem.rmSync(emptyDirectory, { recursive: true, force: true });
  }
}
