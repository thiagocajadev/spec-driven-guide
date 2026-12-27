/** Codex: where its hook is written, and how its payload reads. */

const HOOK_PATH = ".ai/kit/tooling/guardrails/guardrails.mjs";
const NAME = "codex";
const EVENT = "PreToolUse";
const PATCH_TOOL = "apply_patch";
const PATCHED_FILE =
  /^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+?)\s*$/gm;

/**
 * why: Codex runs the command in the folder of the conversation, which may be a
 * subfolder, and fills in no variable with the project. An alias of git runs at
 * the top of the repository, and `cmd`, PowerShell and `sh` read this line alike,
 * where a `$(…)` reaches `cmd` as plain text and the hook never starts.
 */
function buildEntry() {
  const hookEntry = {
    matcher: "Bash|apply_patch",
    hooks: [
      {
        type: "command",
        command: `git -c "alias.guardrails=!node ${HOOK_PATH}" guardrails ${NAME}`,
        timeout: 10,
      },
    ],
  };

  return hookEntry;
}

function readCall({ cwd, tool_name: toolName, tool_input: toolInput }) {
  const commandText = toolInput?.command ?? "";
  const isPatch = toolName === PATCH_TOOL;

  const call = {
    directory: cwd,
    command: isPatch ? undefined : commandText,
    files: isPatch ? listPatchedFiles(commandText) : [],
  };

  return call;
}

function listPatchedFiles(patchText) {
  const files = [...String(patchText).matchAll(PATCHED_FILE)].map(
    ([, file]) => file,
  );

  return files;
}

/**
 * why: the answer goes in the output and not in the exit code, since a shell
 * between the app and the hook may turn a 2 into a 1, which stops nothing.
 */
function spellAnswer(reason) {
  const answer = JSON.stringify({
    hookSpecificOutput: {
      hookEventName: EVENT,
      permissionDecision: "deny",
      permissionDecisionReason: reason,
    },
  });

  return answer;
}

export const CodexAdapter = {
  name: NAME,
  label: "Codex",
  settingsFile: ".codex/hooks.json",
  personalFiles: [],
  event: EVENT,
  note: "Codex asks you to trust the hook once: open it and run /hooks.",
  // why: the alias of git runs at the top of the repository, and elsewhere the
  // hook would not find its file.
  needsRepositoryTop: true,
  buildEntry,
  readCall,
  spellAnswer,
};
