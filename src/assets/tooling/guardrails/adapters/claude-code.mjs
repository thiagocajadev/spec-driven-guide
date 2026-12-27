/** Claude Code: where its hook is written, and how its payload reads. */

const HOOK_PATH = ".ai/kit/tooling/guardrails/guardrails.mjs";
const NAME = "claude-code";
const EVENT = "PreToolUse";

function buildEntry() {
  const hookEntry = {
    matcher: "Bash|PowerShell|Edit|Write|NotebookEdit",
    hooks: [
      {
        type: "command",
        command: "node",
        args: [`\${CLAUDE_PROJECT_DIR}/${HOOK_PATH}`, NAME],
        timeout: 10,
      },
    ],
  };

  return hookEntry;
}

function readCall({ cwd, tool_input: toolInput }) {
  const file = toolInput?.file_path ?? toolInput?.notebook_path;

  const call = {
    directory: cwd,
    appDirectory: process.env.CLAUDE_PROJECT_DIR,
    command: toolInput?.command,
    files: typeof file === "string" ? [file] : [],
  };

  return call;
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

export const ClaudeCodeAdapter = {
  name: NAME,
  label: "Claude Code",
  settingsFile: ".claude/settings.json",
  personalFiles: [".claude/settings.local.json"],
  event: EVENT,
  note: "Claude Code reads it in the next conversation.",
  buildEntry,
  readCall,
  spellAnswer,
};
