/**
 * Guardrail Wiring: turns the one hook of the guide on in the app the developer
 * names, and off again. The install never calls it.
 *
 * Each app says in its adapter where the entry goes and what it holds, so
 * nothing here knows an app by name.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { FsUtils } from "../core/fs-utils.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { HookUnwiring } from "./hook-unwiring.mjs";
import { SettingsFile } from "./settings-file.mjs";

const { safeReadJson } = FsUtils;
const { planGuardrailRemoval, applyUnwiring } = HookUnwiring;
const { GUARDRAIL_FOLDER, isPlainObject, isInsideProject, writeCheckedJson } =
  SettingsFile;

const HOOK_SCRIPT = `${GUARDRAIL_FOLDER}guardrails.mjs`;

function turnOnGuardrail(projectDirectory, adapter) {
  const problem = findProblem(projectDirectory, adapter);

  if (problem !== null) {
    const blockedOutcome = { status: "blocked", problem };
    return blockedOutcome;
  }

  if (isGuardrailOn(projectDirectory, adapter)) {
    const readyOutcome = { status: "ready" };
    return readyOutcome;
  }

  writeEntry(projectDirectory, adapter);

  const addedOutcome = { status: "added" };
  return addedOutcome;
}

function findProblem(
  projectDirectory,
  { label, settingsFile, event, needsRepositoryTop = false },
) {
  if (!fileSystem.existsSync(path.join(projectDirectory, HOOK_SCRIPT))) {
    const missingKit = "the guide is not installed here";
    return missingKit;
  }

  if (!isInsideProject(projectDirectory, settingsFile)) {
    const outsideFile = `${settingsFile} leads outside the project`;
    return outsideFile;
  }

  const isRepositoryTop = fileSystem.existsSync(
    path.join(projectDirectory, ".git"),
  );

  if (needsRepositoryTop && !isRepositoryTop) {
    const misplacedGuide = `in ${label} the hook starts only where the guide is at the top of a git repository`;
    return misplacedGuide;
  }

  const settingsPath = path.join(projectDirectory, settingsFile);
  const isPresent = fileSystem.existsSync(settingsPath);
  const settings = isPresent ? safeReadJson(settingsPath) : {};

  const problem = isMergeable(settings, event)
    ? null
    : `${settingsFile} is not JSON this command can add to`;

  return problem;
}

function isMergeable(settings, event) {
  const hooks = settings?.hooks ?? {};
  const entries = hooks[event] ?? [];

  const canMerge =
    isPlainObject(settings) && isPlainObject(hooks) && Array.isArray(entries);

  return canMerge;
}

function isGuardrailOn(projectDirectory, adapter) {
  const isOn = planGuardrailRemoval(projectDirectory, adapter).length > 0;
  return isOn;
}

function writeEntry(projectDirectory, { settingsFile, event, buildEntry }) {
  const settingsPath = path.join(projectDirectory, settingsFile);
  const isPresent = fileSystem.existsSync(settingsPath);
  const originalText = isPresent ? TextFile.read(settingsPath) : null;
  const settings = isPresent ? JSON.parse(originalText) : {};
  const hooks = settings.hooks ?? {};

  const mergedSettings = {
    ...settings,
    hooks: { ...hooks, [event]: [...(hooks[event] ?? []), buildEntry()] },
  };

  fileSystem.mkdirSync(path.dirname(settingsPath), { recursive: true });
  writeCheckedJson(settingsPath, mergedSettings, originalText);
}

function turnOffGuardrail(projectDirectory, adapter) {
  const plans = planGuardrailRemoval(projectDirectory, adapter);
  const blockedPlan = plans.find(({ blockedBy }) => blockedBy);

  if (blockedPlan) {
    const problem = `${blockedPlan.file} ${blockedPlan.blockedBy}`;
    const blockedOutcome = { status: "blocked", problem };
    return blockedOutcome;
  }

  plans.forEach((plan) => applyUnwiring(projectDirectory, plan));

  const outcome = { status: plans.length > 0 ? "removed" : "absent" };
  return outcome;
}

export const GuardrailWiring = {
  turnOnGuardrail,
  turnOffGuardrail,
  isGuardrailOn,
};
