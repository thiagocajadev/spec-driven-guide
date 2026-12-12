#!/usr/bin/env node
/**
 * git-guard: blocking PreToolUse hook for shell commands.
 *
 * Reads Claude Code's hook JSON from stdin and refuses the git commands that
 * move work past the developer's review: `git push` and `git reset --hard`.
 * It inspects the `command` string of any tool that carries one, so the same
 * refusal holds for `Bash`, `PowerShell` and any other shell tool, and it
 * splits a command line the same way for every shell.
 *
 * A form it cannot parse reliably (a wrapper such as `bash -c`, `iex` or
 * `Start-Process`, or a quoted string later evaluated) is refused when it
 * names git and a blocked subcommand: a false refusal costs a retry, a false
 * pass costs a push. The same holds for an inline alias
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
 * The commit gate in `workflow.md` asks for the same thing in text. This is
 * the enforced half, for harnesses that run hooks.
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
const GIT_MENTION = /(?<![\w.-])git(?:\.exe)?(?![\w./\\-])/i;
const VARIABLE_CALL = /^\$/;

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

const BLOCKED_SUBCOMMANDS = [
  {
    pattern: /^push\b/i,
    mention: /\bpush\b/i,
    reason:
      "git push publishes commits nobody reviewed on the remote. The developer pushes after approving the commit.",
  },
  {
    pattern: /^reset\b.*\s--hard\b/is,
    mention: /\breset\b.*\s--hard\b/is,
    reason:
      "git reset --hard discards uncommitted work with no undo. Ask the developer first, or keep the work with git stash.",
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

  const refusal = findBlockedCommand(command);

  if (refusal === null) {
    process.exit(0);
  }

  process.stderr.write(`git-guard: blocked. ${refusal}\n`);
  process.exit(BLOCKED_EXIT_CODE);
}

/**
 * why: a substitution (`$(...)`, `<(...)`, a backtick pair) runs before the
 * command around it, so its body is checked as a command of its own, even
 * inside a git message or a search tool's arguments.
 */
function findBlockedCommand(command) {
  const substitutionRefusal =
    [...command.matchAll(SUBSTITUTION)]
      .map((match) => match[1] ?? match[2] ?? match[3])
      .map((body) => findBlockedCommand(body))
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
      .map((segment) => findSegmentRefusal(segment, isEvaluated))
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

  const executableName = baseName.replace(/\.exe$/, "");
  return executableName;
}

function findSegmentRefusal(segment, isEvaluated) {
  if (segment.executable === "git") {
    const parsedRefusal = findGitRefusal(segment.argumentsText);
    return parsedRefusal;
  }

  // why: `& $g push` calls whatever the variable holds, git included.
  const variableRefusal = VARIABLE_CALL.test(segment.executable)
    ? findGitRefusal(segment.argumentsText)
    : null;

  if (variableRefusal !== null) {
    return variableRefusal;
  }

  const isExemptSearch = SEARCH_TOOLS.has(segment.executable) && !isEvaluated;

  if (isExemptSearch) {
    const searchRefusal = null;
    return searchRefusal;
  }

  const mentionRefusal = findMentionRefusal(segment.text);
  return mentionRefusal;
}

function findGitRefusal(argumentsText) {
  const gitMatch = argumentsText.match(GIT_OPTIONS_AND_SUBCOMMAND);
  const options = gitMatch?.[1] ?? "";
  const subcommand = gitMatch?.[2] ?? "";
  const aliasBodies = [...options.matchAll(INLINE_ALIAS)]
    .map((match) => match[1])
    .join(" ");

  const blockedRule = BLOCKED_SUBCOMMANDS.find(
    (rule) => rule.pattern.test(subcommand) || rule.mention.test(aliasBodies),
  );

  const refusal = blockedRule?.reason ?? null;
  return refusal;
}

function findMentionRefusal(segmentText) {
  const gitMention = segmentText.match(GIT_MENTION);

  if (!gitMention) {
    const noMention = null;
    return noMention;
  }

  const afterGit = segmentText.slice(gitMention.index + gitMention[0].length);
  const blockedRule = BLOCKED_SUBCOMMANDS.find((rule) =>
    rule.mention.test(afterGit),
  );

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
