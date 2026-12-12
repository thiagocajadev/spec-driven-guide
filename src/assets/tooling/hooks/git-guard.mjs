#!/usr/bin/env node
/**
 * git-guard: blocking PreToolUse hook for shell commands.
 *
 * Reads Claude Code's hook JSON from stdin and refuses the commands that move
 * work past the developer's review. Always: `git push`, `git merge`, the ones
 * with no undo (`git reset --hard`, `git clean -f`), a commit that skips the
 * hooks (`--no-verify`, `core.hooksPath`), `npm publish` and its kin,
 * `gh pr merge` and the `gh release` commands that write. During an ai-driven
 * run, also the history rewrites the run's package never covers: `git rebase`,
 * `git commit --amend`, a `git reset` that moves the branch, `git branch -D`
 * and `git filter-branch`. `session-mode.mjs` says whether a run is in
 * progress, read from the payload's `cwd`.
 *
 * It inspects the `command` string of any tool that carries one, so the same
 * refusal holds for `Bash`, `PowerShell` and any other shell tool, and it
 * splits a command line the same way for every shell.
 *
 * A form it cannot parse reliably (a wrapper such as `bash -c`, `iex` or
 * `Start-Process`, or a quoted string later evaluated) is refused when it
 * names a guarded tool and a blocked command: a false refusal costs a retry,
 * a false pass costs a push. The same holds for an inline alias
 * (`git -c alias.p=push p`), a variable called as a command (`& $g push`) and
 * the body of a substitution (`$(...)`, backticks), which runs first. Only a
 * search tool (`grep`, `rg`, `Select-String`) that no shell evaluates in the
 * same line may mention them. A quoted separator is not parsed, so a message
 * such as `git commit -m "a; git push"` is refused: commit with `-F <file>`.
 *
 * A refusal exits 2 with the reason on stderr, which the harness hands back to
 * the agent. Every other command, and every payload this hook cannot read,
 * exits 0: a guard that breaks the session on a malformed payload costs more
 * than the one command it might have missed.
 *
 * The commit gate in `workflow.md` and the limits in `ai-driven.md` ask for
 * the same thing in text. This is the enforced half, for harnesses that run
 * hooks.
 */

import process from "node:process";
import path from "node:path";
import fileSystem from "node:fs";
import { fileURLToPath } from "node:url";

const BLOCKED_EXIT_CODE = 2;
// why: a lone `&` is bash's background operator and PowerShell's call
// operator; `2>&1` and `&>` are redirections, not separators.
const SEGMENT_SEPARATOR = /&&|\|\||[;|\r\n]|(?<![<>])&(?!>)/;
const SUBSTITUTION = /\$\(([^)]*)\)|<\(([^)]*)\)|`([^`]*)`/g;
const ENVIRONMENT_PREFIX = /^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/;
const DOT_SOURCE_PREFIX = /^\.\s+/;
const EXECUTABLE_AND_ARGUMENTS = /^(?:"([^"]*)"|'([^']*)'|(\S+))(.*)$/s;
const EXECUTABLE_SUFFIX = /\.(?:exe|cmd)$/;
const OPTION_VALUE = String.raw`(?:"[^"]*"|'[^']*'|\S+)`;
const SEPARATE_VALUE_OPTIONS =
  "-C|-c|--git-dir|--work-tree|--namespace|--exec-path|--super-prefix|--config-env";
const GIT_OPTIONS_AND_SUBCOMMAND = new RegExp(
  String.raw`^((?:\s+(?:(?:${SEPARATE_VALUE_OPTIONS})\s+${OPTION_VALUE}|--[\w-]+(?:=${OPTION_VALUE})?|-[A-Za-z]))*)\s+(.+)$`,
  "s",
);
const INLINE_ALIAS = new RegExp(
  String.raw`alias\.[^=\s]*=(${OPTION_VALUE})`,
  "g",
);
const VARIABLE_CALL = /^\$/;

const GIT = "git";
const PACKAGE_MANAGER = "package manager";
const GITHUB_CLI = "gh";

const ALWAYS = "always";
const AI_DRIVEN_RUN = "ai-driven run";

const TOOL_EXECUTABLES = new Map([
  [GIT, new Set(["git"])],
  [PACKAGE_MANAGER, new Set(["npm", "pnpm", "yarn"])],
  [GITHUB_CLI, new Set(["gh"])],
]);

// why: a mention ends at a path separator or a dash, so `D:\DEV\git\repo`,
// `/usr/git/` and `git-guard.mjs` never read as the tool itself.
const TOOL_MENTIONS = new Map([
  [GIT, /(?<![\w.-])git(?:\.exe)?(?![\w./\\-])/i],
  [
    PACKAGE_MANAGER,
    /(?<![\w.-])(?:npm|pnpm|yarn)(?:\.cmd|\.exe)?(?![\w./\\-])/i,
  ],
  [GITHUB_CLI, /(?<![\w.-])gh(?:\.exe)?(?![\w./\\-])/i],
]);

const SEARCH_TOOLS = new Set([
  "grep",
  "egrep",
  "fgrep",
  "rg",
  "findstr",
  "select-string",
  "sls",
]);

const EVALUATORS = new Set([
  "sh",
  "bash",
  "zsh",
  "dash",
  "fish",
  "pwsh",
  "powershell",
  "cmd",
  "iex",
  "invoke-expression",
  "eval",
  "xargs",
  "source",
]);

const UNPARSED_FORM_NOTE = [
  " This line names it in a form the guard cannot parse.",
  "If it only mentions the command as text, write it with a file tool",
  "(a commit message goes through git commit -F <file>),",
  "or search with a search tool.",
].join(" ");

const RUN_LIMIT_NOTE =
  " During an ai-driven run a history rewrite is an impediment (ai-driven.md, Obstacle or impediment): park the epic and ask the developer.";

// why: a short-flag cluster such as `-fdx` carries `f` anywhere in it, and a
// double dash starts a long option, never a cluster.
const SHORT_FLAG = (letter) => String.raw`\s-(?!-)[A-Za-z]*${letter}`;
// why: git accepts any unambiguous prefix of a long option, so `--no-verif`
// and `--forc` are `--no-verify` and `--force`. Each prefix starts where
// git would no longer read it as another option.
const LONG_FORCE = String.raw`\s--f\w*`;
const LONG_NO_VERIFY = String.raw`\s--no-veri\w*`;
const REWIND_TARGET = String.raw`(?:\S*[~^]\d*|[0-9a-f]{7,40}|ORIG_HEAD|\S*@\{\d+\})(?:\s|$)`;

/**
 * Each row names its tool, when it applies, and two tests: `pattern` on the
 * parsed arguments (for git, after its global options; `optionsPattern` on
 * those options), and `mention` on the text after the tool's name, for the
 * forms the guard cannot parse and for an inline alias's body.
 */
const BLOCKED_COMMANDS = [
  {
    tool: GIT,
    scope: ALWAYS,
    pattern: /^push\b/i,
    mention: /\bpush\b/i,
    reason:
      "git push publishes commits nobody reviewed on the remote. The developer pushes after approving the commit.",
  },
  {
    tool: GIT,
    scope: ALWAYS,
    pattern: /^reset\b.*\s--ha\w*/is,
    mention: /\breset\b.*\s--ha\w*/is,
    reason:
      "git reset --hard discards uncommitted work with no undo. Ask the developer first, or keep the work with git stash.",
  },
  {
    tool: GIT,
    scope: ALWAYS,
    pattern: /^merge(?![\w-])(?!.*\s--(?:abort|quit)\b)/is,
    mention: /\bmerge(?![\w-])/i,
    reason:
      "git merge belongs to the developer in every mode (ai-driven.md, Obstacle or impediment). The developer merges after reviewing the branch.",
  },
  {
    tool: GIT,
    scope: ALWAYS,
    pattern: new RegExp(
      String.raw`^clean\b.*(?:${SHORT_FLAG("f")}|${LONG_FORCE})`,
      "s",
    ),
    mention: new RegExp(
      String.raw`\bclean\b.*(?:${SHORT_FLAG("f")}|${LONG_FORCE})`,
      "s",
    ),
    reason:
      "git clean -f deletes untracked files, which git never held, so there is no undo. Ask the developer first, or list them with git clean -n.",
  },
  {
    tool: GIT,
    scope: ALWAYS,
    pattern: new RegExp(
      String.raw`^commit\b.*(?:${LONG_NO_VERIFY}|${SHORT_FLAG("n")})|^config\b(?!.*\s--(?:get|get-all|list)\b).*\bcore\.hookspath\b`,
      "is",
    ),
    optionsPattern: /\bcore\.hookspath\b/i,
    mention: new RegExp(
      String.raw`\bcommit\b.*(?:${LONG_NO_VERIFY}|${SHORT_FLAG("n")})|\bcore\.hookspath\b`,
      "is",
    ),
    reason:
      "A commit that skips the hooks skips the checks the project runs on every commit, the scope check of an ai-driven run among them. Commit without --no-verify, -n or core.hooksPath, and leave core.hooksPath unset.",
  },
  {
    tool: GIT,
    scope: AI_DRIVEN_RUN,
    pattern: /^rebase(?![\w-])(?!.*\s--(?:abort|quit)\b)/is,
    mention: /\brebase(?![\w-])/i,
    reason: `git rebase rewrites commits.${RUN_LIMIT_NOTE}`,
  },
  {
    tool: GIT,
    scope: AI_DRIVEN_RUN,
    pattern: /^commit\b.*\s--am\w*/is,
    mention: /\bcommit\b.*\s--am\w*/is,
    reason: `git commit --amend rewrites the last commit.${RUN_LIMIT_NOTE}`,
  },
  {
    tool: GIT,
    scope: AI_DRIVEN_RUN,
    pattern: new RegExp(
      String.raw`^reset\b.*\s(?:--(?:so|mi|ke|me)\w*|${REWIND_TARGET})`,
      "s",
    ),
    mention: new RegExp(
      String.raw`\breset\b.*\s(?:--(?:so|mi|ke|me)\w*|${REWIND_TARGET})`,
      "s",
    ),
    reason: `A git reset to another commit moves the branch back.${RUN_LIMIT_NOTE}`,
  },
  {
    tool: GIT,
    scope: AI_DRIVEN_RUN,
    pattern: new RegExp(
      String.raw`^branch\b(?:(?=.*${SHORT_FLAG("D")})|(?=.*(?:${SHORT_FLAG("d")}|\s--del\w*))(?=.*(?:${SHORT_FLAG("f")}|\s--forc\w*)))`,
      "s",
    ),
    mention: new RegExp(String.raw`\bbranch\b.*${SHORT_FLAG("D")}`, "s"),
    reason: `git branch -D deletes commits no other branch holds.${RUN_LIMIT_NOTE}`,
  },
  {
    tool: GIT,
    scope: AI_DRIVEN_RUN,
    pattern: /^filter-(?:branch|repo)\b/i,
    mention: /\bfilter-(?:branch|repo)\b/i,
    reason: `git filter-branch and filter-repo rewrite history.${RUN_LIMIT_NOTE}`,
  },
  {
    tool: PACKAGE_MANAGER,
    scope: ALWAYS,
    pattern: /(?:^|\s)(?:un)?publish(?=\s|$)/i,
    mention: /\b(?:un)?publish(?![\w-])/i,
    reason:
      "Publishing a package belongs to the developer in every mode (ai-driven.md, Obstacle or impediment). The developer publishes after the release.",
  },
  {
    tool: GITHUB_CLI,
    scope: ALWAYS,
    pattern: /(?:^|\s)pr\s+merge(?=\s|$)/i,
    mention: /\bpr\s+merge\b/i,
    reason:
      "gh pr merge merges on the remote, which belongs to the developer in every mode (ai-driven.md, Obstacle or impediment).",
  },
  {
    tool: GITHUB_CLI,
    scope: ALWAYS,
    pattern:
      /(?:^|\s)release\s+(?:create|edit|delete|delete-asset|upload)(?=\s|$)/i,
    mention: /\brelease\s+(?:create|edit|delete|upload)\b/i,
    reason:
      "A gh release that writes publishes on the remote, which belongs to the developer in every mode (ai-driven.md, Obstacle or impediment).",
  },
];

async function run() {
  await orchestrateGuard();
}

async function orchestrateGuard() {
  const payload = await readStdinJson();

  if (payload === null) {
    process.stderr.write("git-guard: unreadable hook payload, allowed.\n");
    process.exit(0);
  }

  const command = payload.tool_input?.command;
  const isShellCommand = typeof command === "string";

  if (!isShellCommand) {
    process.exit(0);
  }

  const startDirectory =
    typeof payload.cwd === "string" ? payload.cwd : process.cwd();

  const isAiDrivenRun = await readAiDrivenRun(startDirectory);
  const refusal = findBlockedCommand(command, { isAiDrivenRun });

  if (refusal === null) {
    process.exit(0);
  }

  process.stderr.write(`git-guard: blocked. ${refusal}\n`);
  process.exit(BLOCKED_EXIT_CODE);
}

/**
 * why: a hook copied without `scripts/` would die on a static import, and the
 * harness reads that exit as a non-blocking error, letting every command
 * through. Loaded here, a missing module costs only the run rows.
 */
async function readAiDrivenRun(startDirectory) {
  try {
    const { SessionMode } = await import("../scripts/session-mode.mjs");

    const isAiDrivenRun = SessionMode.isAiDrivenRun(startDirectory);
    return isAiDrivenRun;
  } catch {
    process.stderr.write(
      "git-guard: session-mode.mjs not found, the ai-driven run rows are off.\n",
    );

    const noRunFlag = false;
    return noRunFlag;
  }
}

/**
 * why: pure over the command and the run flag, so a test reads the verdict
 * without a session file; the hook reads the flag from `session.md`.
 */
function findBlockedCommand(command, guardOptions = {}) {
  const isAiDrivenRun = Boolean(guardOptions.isAiDrivenRun);
  const activeRules = BLOCKED_COMMANDS.filter(
    (rule) => rule.scope === ALWAYS || isAiDrivenRun,
  );

  const refusal = findCommandRefusal(command, activeRules);
  return refusal;
}

/**
 * why: a substitution (`$(...)`, `<(...)`, a backtick pair) runs before the
 * command around it, so its body is checked as a command of its own, even
 * inside a git message or a search tool's arguments.
 */
function findCommandRefusal(command, activeRules) {
  const substitutionRefusal =
    [...command.matchAll(SUBSTITUTION)]
      .map((match) => match[1] ?? match[2] ?? match[3])
      .map((body) => findCommandRefusal(body, activeRules))
      .find(Boolean) ?? null;

  if (substitutionRefusal !== null) {
    return substitutionRefusal;
  }

  const segments = command.split(SEGMENT_SEPARATOR).map(readSegment);
  const isEvaluated = segments.some((segment) =>
    EVALUATORS.has(segment.executable),
  );

  const refusal =
    segments
      .map((segment) => findSegmentRefusal(segment, isEvaluated, activeRules))
      .find(Boolean) ?? null;

  return refusal;
}

function readSegment(rawSegment) {
  const invocation = rawSegment
    .trim()
    .replace(ENVIRONMENT_PREFIX, "")
    .replace(DOT_SOURCE_PREFIX, "");

  const parts = invocation.match(EXECUTABLE_AND_ARGUMENTS);
  const executableToken = parts?.[1] ?? parts?.[2] ?? parts?.[3] ?? "";

  const segment = {
    text: invocation,
    executable: readExecutableName(executableToken),
    argumentsText: parts?.[4] ?? "",
  };

  return segment;
}

function readExecutableName(token) {
  const baseName = token.split(/[\\/]/).pop().toLowerCase();

  const executableName = baseName.replace(EXECUTABLE_SUFFIX, "");
  return executableName;
}

function findSegmentRefusal(segment, isEvaluated, activeRules) {
  const tool = findToolOf(segment.executable);

  if (tool !== null) {
    const parsedRefusal = findParsedRefusal({
      tool,
      argumentsText: segment.argumentsText,
      activeRules,
    });

    return parsedRefusal;
  }

  // why: `& $g push` calls whatever the variable holds, any guarded tool.
  const variableRefusal = VARIABLE_CALL.test(segment.executable)
    ? findVariableRefusal(segment.argumentsText, activeRules)
    : null;

  if (variableRefusal !== null) {
    return variableRefusal;
  }

  const isExemptSearch = SEARCH_TOOLS.has(segment.executable) && !isEvaluated;

  if (isExemptSearch) {
    const searchRefusal = null;
    return searchRefusal;
  }

  const mentionRefusal = findMentionRefusal(segment.text, activeRules);
  return mentionRefusal;
}

function findToolOf(executable) {
  const toolEntry = [...TOOL_EXECUTABLES].find(([, executables]) =>
    executables.has(executable),
  );

  const tool = toolEntry?.[0] ?? null;
  return tool;
}

function findVariableRefusal(argumentsText, activeRules) {
  const refusal =
    [...TOOL_EXECUTABLES.keys()]
      .map((tool) => findParsedRefusal({ tool, argumentsText, activeRules }))
      .find(Boolean) ?? null;

  return refusal;
}

function findParsedRefusal({ tool, argumentsText, activeRules }) {
  const toolRules = activeRules.filter((rule) => rule.tool === tool);

  if (tool === GIT) {
    const gitRefusal = findGitRefusal(argumentsText, toolRules);
    return gitRefusal;
  }

  const blockedRule = toolRules.find((rule) =>
    rule.pattern.test(argumentsText),
  );

  const refusal = blockedRule?.reason ?? null;
  return refusal;
}

function findGitRefusal(argumentsText, gitRules) {
  const gitMatch = argumentsText.match(GIT_OPTIONS_AND_SUBCOMMAND);
  const options = gitMatch?.[1] ?? "";
  const subcommand = gitMatch?.[2] ?? "";
  const aliasBodies = [...options.matchAll(INLINE_ALIAS)]
    .map((match) => match[1])
    .join(" ");

  const blockedRule = gitRules.find(
    (rule) =>
      rule.pattern.test(subcommand) ||
      Boolean(rule.optionsPattern?.test(options)) ||
      rule.mention.test(aliasBodies),
  );

  const refusal = blockedRule?.reason ?? null;
  return refusal;
}

function findMentionRefusal(segmentText, activeRules) {
  const blockedRule = activeRules.find((rule) => {
    const toolMention = segmentText.match(TOOL_MENTIONS.get(rule.tool));

    if (!toolMention) {
      const isMentioned = false;
      return isMentioned;
    }

    const afterTool = segmentText.slice(
      toolMention.index + toolMention[0].length,
    );

    const isMentioned = rule.mention.test(afterTool);
    return isMentioned;
  });

  const refusal = blockedRule ? blockedRule.reason + UNPARSED_FORM_NOTE : null;
  return refusal;
}

async function readStdinJson() {
  let raw = "";

  for await (const chunk of process.stdin) {
    raw += chunk;
  }

  try {
    const parsed = JSON.parse(raw);
    return parsed;
  } catch {
    const malformedPayload = null;
    return malformedPayload;
  }
}

const GitGuard = {
  findBlockedCommand,
  run,
};

export { GitGuard };

function isDirectInvocation() {
  if (!process.argv[1]) {
    const noEntry = false;
    return noEntry;
  }

  const currentFile = fileURLToPath(import.meta.url);
  const entryFile = fileSystem.realpathSync(path.resolve(process.argv[1]));

  const isEntry = currentFile === entryFile;
  return isEntry;
}

if (isDirectInvocation()) {
  run();
}
