/**
 * Guardrail Switch: `hooks --for <app>` turns the guardrails hook on in the app
 * the developer names, and `--off` takes it out. Naming the app is the ok, so it
 * writes at once.
 */

import { GuardrailWiring } from "../../lib/domain/guardrail-wiring.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { AdapterCatalog } from "../../../assets/tooling/guardrails/adapters/adapter-catalog.mjs";

const { turnOnGuardrail, turnOffGuardrail } = GuardrailWiring;
const { success, fail } = ResultUtils;
const { ADAPTERS, findAdapter } = AdapterCatalog;

const RULES_FILE = ".ai/backlog/guardrails.md";
const OUTCOME_LINES = {
  added: ({ label, settingsFile, note }) => [
    `  ✅ The guardrails hook is on in ${label}, in ${settingsFile}. ${note}`,
    `      It reads ${RULES_FILE}: what is \`free\` there, or allowed by you in the chat, goes through.`,
  ],
  ready: ({ label }) => [`  ✅ The guardrails hook is already on in ${label}.`],
  removed: ({ label, settingsFile }) => [
    `  ✅ The guardrails hook is off in ${label}. The rest of ${settingsFile} stays as it was.`,
  ],
  absent: ({ label }) => [`  ✅ The guardrails hook is not on in ${label}.`],
};

function flip(targetDirectory, options) {
  const switchOutcome = orchestrateSwitch(targetDirectory, options);
  return switchOutcome;
}

function orchestrateSwitch(targetDirectory, { appName, isOff = false }) {
  const adapter = findAdapter(appName);

  if (adapter === undefined) {
    const refusal = refuse(
      `"${appName}" is not an app the hook was tried in. Use one of: ${listAppNames()}`,
    );

    return refusal;
  }

  const switchGuardrail = isOff ? turnOffGuardrail : turnOnGuardrail;
  const outcome = switchGuardrail(targetDirectory, adapter);

  if (outcome.status === "blocked") {
    const refusal = refuse(`${outcome.problem}. Nothing was written`);
    return refusal;
  }

  console.log(`\n${OUTCOME_LINES[outcome.status](adapter).join("\n")}\n`);

  const switched = success(outcome);
  return switched;
}

function refuse(reason) {
  console.error(`\n  ❌ hooks: ${reason}.\n`);
  process.exitCode = 1;

  const refusal = fail(reason, "GUARDRAIL_REFUSED");
  return refusal;
}

function listAppNames() {
  const appNames = ADAPTERS.map(({ name }) => name).join(", ");
  return appNames;
}

export const GuardrailSwitch = { flip, listAppNames };
