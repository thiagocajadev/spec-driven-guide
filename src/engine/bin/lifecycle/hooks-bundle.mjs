/**
 * Hooks Bundle: shows what wiring the hooks of Claude Code and the commit hooks
 * would change, and changes it only when asked.
 */

import { HookWiring } from "../../lib/domain/hook-wiring.mjs";
import { ResultUtils } from "../../lib/core/result-utils.mjs";
import { CommandText } from "../../lib/core/command-text.mjs";

const { spellCommand } = CommandText;
const { planWiring, applyWiring } = HookWiring;
const { success, fail } = ResultUtils;

const HOOK_PURPOSES = {
  "git-guard": "refuses a push, a publish and the commands with no undo",
  "approval-guard": "refuses an edit while no approved cycle is open",
  "approval-guard (turn start)":
    "notes each message of yours, which the guard waits for",
  "approval-guard (turn end)": "notes a plan the agent showed you",
  "approval-guard (answer by button)":
    "counts an ok you gave with a button as your message",
  "shell-watch (before a command)":
    "notes which files are already changed, while no approved cycle is open",
  "shell-watch (after a command)":
    "warns the agent when a command changed a file before your ok",
  "shell-watch (after a failed one)": "does the same when the command failed",
  "browser-watch": "warns the agent when it acts in a browser before your ok",
  greeting:
    "hands the agent Cadija's opening line in a new conversation, where the project has her on",
  "guide-first":
    "sends the agent to the guide before what the app remembers, and moves that memory into the backlog",
  "plan-reminder":
    "reminds the agent that a task list ends at your approval, and to title the conversation",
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
  console.log(
    describePlan(plan, { isApproved, hasChanges, targetDirectory }).join("\n"),
  );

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

function countChanges({ agentHooks, commitHooks }) {
  const missingHooks = (commitHooks.hooks ?? []).filter(
    ({ status }) => status === "add",
  );

  const changes = [
    agentHooks.some(({ status }) => status === "add"),
    commitHooks.setsHooksPath,
    missingHooks.length > 0,
  ].filter(Boolean);

  return changes.length;
}

function describePlan(plan, { isApproved, hasChanges, targetDirectory }) {
  const lines = [
    "",
    "  🪝 Hooks plan",
    "",
    ...plan.agentHooks.flatMap((agentHook) => [
      ...describeAgentHook(agentHook),
      "",
    ]),
    ...describeCommitHooks(plan.commitHooks),
    "",
    describeNextStep({ isApproved, hasChanges, targetDirectory }),
    "",
  ];

  return lines;
}

function describeAgentHook(agentHook) {
  const DESCRIPTIONS = {
    add: () => [
      `  ${agentHook.name}, in Claude Code: ${HOOK_PURPOSES[agentHook.name]}.`,
      `      + ${agentHook.file}: one ${agentHook.event} entry; the rest of the file stays`,
    ],
    wired: () => [`  ✅ ${agentHook.name} is already registered.`],
    blocked: () => [
      `  ⚠️  ${agentHook.name} not wired: ${agentHook.reason}.`,
      `      Add this under hooks.${agentHook.event} yourself:`,
      ...indentJson(agentHook.entry),
    ],
  };

  const hookLines = DESCRIPTIONS[agentHook.status]();
  return hookLines;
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

function describeNextStep({ isApproved, hasChanges, targetDirectory }) {
  if (!hasChanges) {
    const nothingToAdd = "  Nothing to add.";
    return nothingToAdd;
  }

  const nextStep = isApproved
    ? "  Applying."
    : `  Nothing was written. Apply with: ${spellCommand({ command: "hooks", targetDirectory, flags: ["--yes"] })}`;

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
