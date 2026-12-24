/**
 * Hooks Bundle: shows what wiring the guards and the commit hooks would
 * change, and changes it only when asked.
 */

import { HookWiring } from "../../lib/domain/hook-wiring.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";

const { planWiring, applyWiring } = HookWiring;
const { success, fail } = ResultUtils;

const GUARD_PURPOSES = {
  "git-guard": "refuses a push, a publish and the commands with no undo",
  "approval-guard": "refuses an edit while no approved cycle is open",
};

function wire(targetDirectory = process.cwd(), options = {}) {
  const wiringOutcome = orchestrateWiring(targetDirectory, options);
  return wiringOutcome;
}

function orchestrateWiring(targetDirectory, { isApproved = false }) {
  const plan = planWiring(targetDirectory);

  if (plan.refusal) {
    const refusedWiring = reportFailure(plan.refusal, "HOOKS_REFUSED");
    return refusedWiring;
  }

  const hasChanges = countChanges(plan) > 0;
  console.log(describePlan(plan, { isApproved, hasChanges }).join("\n"));

  if (!isApproved || !hasChanges) {
    const plannedOnly = success(plan);
    return plannedOnly;
  }

  const appliedWiring = applyPlan(targetDirectory, plan);
  return appliedWiring;
}

function reportFailure(reason, code) {
  console.log(`\n  ❌ hooks: ${reason}.\n`);
  process.exitCode = 1;

  const failedWiring = fail(reason, code);
  return failedWiring;
}

function countChanges({ guards, commitHooks }) {
  const missingHooks = (commitHooks.hooks ?? []).filter(
    ({ status }) => status === "add",
  );

  const changes = [
    guards.some(({ status }) => status === "add"),
    commitHooks.setsHooksPath,
    missingHooks.length > 0,
  ].filter(Boolean);

  return changes.length;
}

function describePlan(plan, { isApproved, hasChanges }) {
  const lines = [
    "",
    "  🪝 Hooks plan",
    "",
    ...plan.guards.flatMap((guard) => [...describeGuard(guard), ""]),
    ...describeCommitHooks(plan.commitHooks),
    "",
    describeNextStep({ isApproved, hasChanges }),
    "",
  ];

  return lines;
}

function describeGuard(guard) {
  const DESCRIPTIONS = {
    add: () => [
      `  ${guard.name}, in Claude Code: ${GUARD_PURPOSES[guard.name]}.`,
      `      + ${guard.file}: one PreToolUse entry; the rest of the file stays`,
    ],
    wired: () => [`  ✅ ${guard.name} is already registered.`],
    blocked: () => [
      `  ⚠️  ${guard.name} not wired: ${guard.reason}.`,
      "      Add this under hooks.PreToolUse yourself:",
      ...indentJson(guard.entry),
    ],
  };

  const guardLines = DESCRIPTIONS[guard.status]();
  return guardLines;
}

function indentJson(entry) {
  const jsonLines = JSON.stringify(entry, null, 2)
    .split("\n")
    .map((line) => `        ${line}`);

  return jsonLines;
}

function describeCommitHooks(commitHooks) {
  if (commitHooks.status === "blocked") {
    const blockedLines = [
      `  ⚠️  Commit hooks not wired: ${commitHooks.reason}.`,
    ];

    return blockedLines;
  }

  const hookLines = [
    "  Commit hooks, in git: refuse a credential, an unknown dependency and a subject with no type.",
    ...commitHooks.hooks.flatMap(describeHook),
    ...describePrepare(commitHooks.prepare),
    ...describeHooksPath(commitHooks),
    ...describeExecutableBit(commitHooks),
  ];

  return hookLines;
}

function describeHook({ status, file, line }) {
  const DESCRIPTIONS = {
    add: () => [`      + ${file}: calls the kit's hook`],
    wired: () => [`      ✅ ${file} already runs the kit's checks`],
    own: () => [
      `      ⚠️  ${file} is yours and stays as it is. To run the kit's checks too, add this line near its top:`,
      `          ${line}`,
    ],
  };

  const hookLines = DESCRIPTIONS[status]();
  return hookLines;
}

function describePrepare({ status, command }) {
  const DESCRIPTIONS = {
    none: () => [],
    add: () => [
      `      + package.json: "prepare": "${command}", so npm turns the hooks on in each clone`,
    ],
    own: () => [
      '      ⚠️  package.json has its own "prepare" script, which stays. For the hooks to run in each clone, add this to it:',
      `          ${command}`,
    ],
  };

  const prepareLines = DESCRIPTIONS[status]();
  return prepareLines;
}

function describeHooksPath({ setsHooksPath, needsHuskyInstall, folder }) {
  if (setsHooksPath) {
    const settingLines = [
      `      + git config core.hooksPath ${folder}, in this clone`,
    ];

    return settingLines;
  }

  const huskyLines = needsHuskyInstall
    ? [
        `      ⚠️  git does not read ${folder}/ yet. Run \`npx husky\` to turn it on.`,
      ]
    : [];

  return huskyLines;
}

/**
 * why: Windows keeps no execute bit, and git on Linux and macOS ignores a hook
 * without one. Staging is the developer's, so the command is only printed.
 */
function describeExecutableBit({ needsExecutableBit, hooks }) {
  const newFiles = hooks
    .filter(({ status }) => status === "add")
    .map(({ file }) => file);

  const executableLines =
    needsExecutableBit && newFiles.length > 0
      ? [
          "      When you commit them, stage them as executable, or Linux and macOS skip them:",
          `          git add --chmod=+x ${newFiles.join(" ")}`,
        ]
      : [];

  return executableLines;
}

function describeNextStep({ isApproved, hasChanges }) {
  if (!hasChanges) {
    const nothingToAdd = "  Nothing to add.";
    return nothingToAdd;
  }

  const nextStep = isApproved
    ? "  Applying."
    : "  Nothing was written. Apply with: npx spec-driven-guide hooks --yes";

  return nextStep;
}

function applyPlan(targetDirectory, plan) {
  try {
    applyWiring(targetDirectory, plan);
  } catch (error) {
    const failedWiring = reportFailure(error.message, "HOOKS_WRITE_FAILED");
    return failedWiring;
  }

  console.log("  ✅ Done. Review the change and commit it.\n");

  const appliedWiring = success(plan);
  return appliedWiring;
}

export const HooksRunner = { wire };
