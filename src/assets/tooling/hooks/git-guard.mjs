#!/usr/bin/env node
/**
 * git-guard: blocking PreToolUse hook for shell commands.
 *
 * Reads Claude Code's hook JSON from stdin and refuses the commands that move
 * work past the developer's review. Always: `git push`, `git merge` (but the
 * closing `git merge --ff-only ai-driven/<slug>` of an AI-Driven run), the ones
 * with no undo (`git reset --hard`, `git clean -f`), a commit that skips the
 * hooks (`--no-verify`, `core.hooksPath`, `HUSKY=0` or git configuration set
 * through the environment), a checkout or restore of the whole tree, a forced
 * checkout or switch, `git stash drop` and `clear`, `npm publish` and its
 * kin, also when an `npm run` script reaches it, `gh pr merge`, the
 * `gh release` commands that write and a `gh api` call that writes. During an
 * AI-Driven run, also the history rewrites the run's package never covers:
 * `git rebase`, `git commit --amend`, a `git reset` that moves the branch
 * (to a revision, read with `git rev-parse` in the payload's `cwd`),
 * `git branch -D`, `git filter-branch`, and `git pull`, which a run never
 * needs. `session-mode.mjs` says whether a run is in progress, read from the
 * payload's `cwd`.
 *
 * Beyond git, two shell forms in every mode: a recursive delete whose target
 * is outside the project (its git top-level), the project itself, its `.git`,
 * the root, the home folder, or a path the guard cannot resolve (a variable,
 * a substitution, a folder an earlier `cd` left unknown); and a download piped
 * into an interpreter, or handed to one as an argument (`sh -c "$(curl ...)"`,
 * `iex (iwr ...)`), which runs code nobody read.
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
import os from "node:os";
import fileSystem from "node:fs";
import { fileURLToPath } from "node:url";

import { GuardVocabulary } from "./git-guard-vocabulary.mjs";
import { GuardRules } from "./git-guard-rules.mjs";
import { GuardProject } from "./git-guard-project.mjs";
import { GuardPaths } from "./git-guard-paths.mjs";
import { GuardDeletes } from "./git-guard-deletes.mjs";
import { GuardSegments } from "./git-guard-segments.mjs";
import { GuardGit } from "./git-guard-git.mjs";

const { GIT, PACKAGE_MANAGER, GITHUB_CLI, TOOL_EXECUTABLES, findToolOf } =
  GuardVocabulary;
const { ALWAYS, BLOCKED_COMMANDS } = GuardRules;
const {
  readAiDrivenRun,
  readPackageScript,
  resolvesToCommit,
  readProjectRoot,
  readRealPath,
  readPhysicalPath,
  readOnce,
} = GuardProject;
const { resolveLiteralPath } = GuardPaths;
const { findRecursiveDeleteRefusal, readDeletion, isRecursiveFlag } =
  GuardDeletes;
const {
  VARIABLE_CALL,
  EVALUATORS,
  readPipeline,
  isDownloadEvaluated,
  placeSegments,
} = GuardSegments;
const { findGitRefusal, blankMessages } = GuardGit;

const BLOCKED_EXIT_CODE = 2;
// why: a lone `&` is bash's background operator and PowerShell's call
// operator; `2>&1` and `&>` are redirections, not separators, and `|&` is a
// pipe. The pipes are split apart from the rest, so a pipeline stays whole.
const COMMAND_SEPARATOR = /&&|\|\||[;\r\n]|(?<![<>|])&(?!>)/;
// why: the shell joins these lines before it reads the command. A backslash
// joins with nothing between, a PowerShell backtick with a space, and a pipe
// goes on to the next line, or starts it in PowerShell.
const BACKSLASH_CONTINUATION = /(?<!\\)((?:\\\\)*)\\\r?\n/g;
const BACKTICK_CONTINUATION = /`\r?\n/g;
const PIPE_CONTINUATION = /\|[ \t]*\r?\n|\r?\n[ \t]*\|(?!\|)/g;
// why: another tool that carries a command does not say its shell, so its text
// is read both ways.
const SHELLS_BY_TOOL = new Map([
  ["Bash", ["bash"]],
  ["PowerShell", ["powershell"]],
]);
const ANY_SHELL = ["bash", "powershell"];
const SUBSTITUTION = /\$\(([^)]*)\)|<\(([^)]*)\)|`([^`]*)`/g;
// why: `HUSKY=0` stops husky's runner before any hook, and the
// `GIT_CONFIG_*` variables set `core.hooksPath` without naming it, so the
// assignment itself is refused in every shell's syntax.
const HOOK_SKIP_ASSIGNMENT =
  /(?:^|[\s;&|(])(?:export\s+|set\s+|env\s+)?(?:\$env:)?(?:HUSKY\s*=\s*["']?0\b|GIT_CONFIG_(?:PARAMETERS|COUNT|KEY_\d+|VALUE_\d+)\s*=)/i;
const HOOK_SKIP_REASON =
  "Setting HUSKY=0 or git configuration through the environment skips the hooks the project runs on every commit, the scope check of an AI-Driven run among them. Commit with the hooks on.";
const SCRIPT_DEPTH_LIMIT = 3;
// why: npm, pnpm and yarn read the script in the folder one of these names.
const FOLDER_OPTION =
  /(?<=\s)(?:--prefix|--dir|--cwd|--workspace|--filter|-C|-F|-w)(?:=|\s+)("[^"]*"|'[^']*'|\S+)/g;
const RUN_SCRIPT_VERBS = new Set(["run", "run-script", "rum", "urn"]);
const NPM_SCRIPT_SHORTCUTS = new Set(["test", "start", "stop", "restart"]);
// why: npm runs `pre<name>` and `post<name>` around `<name>`, so a publish
// hidden in either runs too.
const SCRIPT_HOOK_PREFIXES = ["", "pre", "post"];
// why: a quoted string is text (a commit message, a search pattern), except
// right after `=`, where it is the value an assignment sets.
const QUOTED_TEXT = /(?<!=\s*)(["'])(?:(?!\1).)*\1/gs;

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
const DOWNLOAD_EVALUATION_REASON =
  "A download piped into an interpreter, or handed to one, runs code nobody read. Save it to a file (curl -o, Invoke-WebRequest -OutFile), read it, then run it, or ask the developer.";

const UNPARSED_FORM_NOTE = [
  " This line names it in a form the guard cannot parse.",
  "If it only mentions the command as text, write it with a file tool",
  "(a commit message goes through git commit -F <file>),",
  "or search with a search tool.",
].join(" ");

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
  const workingDirectory = readRealPath(startDirectory);
  const guardOptions = {
    isAiDrivenRun,
    readPackageScript: (scriptName, directory) =>
      readPackageScript(directory ?? startDirectory, scriptName),
    resolvesToCommit: (revision) => resolvesToCommit(startDirectory, revision),
    workingDirectory,
    homeDirectory: readRealPath(os.homedir()),
    readProjectRoot: readOnce(() => readProjectRoot(workingDirectory)),
    resolvePath: readPhysicalPath,
  };

  const shells = SHELLS_BY_TOOL.get(payload.tool_name) ?? ANY_SHELL;
  const refusal =
    shells
      .map((shell) => findBlockedCommand(command, { ...guardOptions, shell }))
      .find(Boolean) ?? null;

  if (refusal === null) {
    process.exit(0);
  }

  process.stderr.write(`git-guard: blocked. ${refusal}\n`);
  process.exit(BLOCKED_EXIT_CODE);
}

/**
 * why: pure over the command and its options, so a test reads the verdict
 * without a session file, a `package.json` or a repository; the hook passes
 * readers bound to the payload's folder.
 */
function findBlockedCommand(command, guardOptions = {}) {
  const isAiDrivenRun = Boolean(guardOptions.isAiDrivenRun);
  const workingDirectory = guardOptions.workingDirectory ?? process.cwd();

  const guard = {
    isAiDrivenRun,
    isPowerShell: guardOptions.shell === "powershell",
    activeRules: BLOCKED_COMMANDS.filter(
      (rule) => rule.scope === ALWAYS || isAiDrivenRun,
    ),
    readPackageScript: guardOptions.readPackageScript ?? (() => null),
    resolvesToCommit: guardOptions.resolvesToCommit ?? (() => false),
    workingDirectory,
    homeDirectory: guardOptions.homeDirectory ?? os.homedir(),
    readProjectRoot: guardOptions.readProjectRoot ?? (() => workingDirectory),
    resolvePath: guardOptions.resolvePath ?? null,
    scriptDepth: 0,
  };

  const refusal = findCommandRefusal(command, guard);
  return refusal;
}

/**
 * why: a message may hold the line breaks and separators that split a command, and
 * a `--no-verify` after it would land in a piece that no longer names git. So
 * the command is read twice, as written and with its messages blanked.
 */
function findCommandRefusal(command, guard) {
  const joinedCommand = joinContinuedLines(command, guard.isPowerShell);
  const readings = [
    ...new Set([
      joinedCommand,
      blankMessages(joinedCommand, guard.isPowerShell),
    ]),
  ];

  const refusal =
    readings
      .map((reading) => findJoinedRefusal(reading, guard))
      .find(Boolean) ?? null;

  return refusal;
}

function joinContinuedLines(command, isPowerShell) {
  const joinedCommand = isPowerShell
    ? command.replace(BACKTICK_CONTINUATION, " ")
    : command.replace(BACKSLASH_CONTINUATION, "$1");

  const pipedCommand = joinedCommand.replace(PIPE_CONTINUATION, "| ");
  return pipedCommand;
}

/**
 * why: a substitution (`$(...)`, `<(...)`, a backtick pair) runs before the
 * command around it, so its body is checked as a command of its own, even
 * inside a git message or a search tool's arguments.
 */
function findJoinedRefusal(command, guard) {
  const substitutionRefusal =
    [...command.matchAll(SUBSTITUTION)]
      .map((match) => match[1] ?? match[2] ?? match[3])
      .map((body) => findCommandRefusal(body, guard))
      .find(Boolean) ?? null;

  if (substitutionRefusal !== null) {
    return substitutionRefusal;
  }

  const pipelines = command.split(COMMAND_SEPARATOR).map(readPipeline);
  const downloadRefusal = pipelines.some(isDownloadEvaluated)
    ? DOWNLOAD_EVALUATION_REASON
    : null;

  if (downloadRefusal !== null) {
    return downloadRefusal;
  }

  const segments = placeSegments(pipelines.flat(), guard);
  const isEvaluated = segments.some((segment) =>
    EVALUATORS.has(segment.executable),
  );

  const refusal =
    segments
      .map((segment) => findSegmentRefusal(segment, isEvaluated, guard))
      .find(Boolean) ?? null;

  return refusal;
}

function findSegmentRefusal(segment, isEvaluated, guard) {
  const isExemptSearch = SEARCH_TOOLS.has(segment.executable) && !isEvaluated;
  const isHookSkip =
    !isExemptSearch &&
    HOOK_SKIP_ASSIGNMENT.test(segment.rawText.replace(QUOTED_TEXT, '""'));

  if (isHookSkip) {
    return HOOK_SKIP_REASON;
  }

  const deleteRefusal = isExemptSearch
    ? null
    : findRecursiveDeleteRefusal(segment, guard);

  if (deleteRefusal !== null) {
    return deleteRefusal;
  }

  const tool = findToolOf(segment.executable);

  if (tool !== null) {
    const isBareInvocation = segment.rawText === segment.text;
    const parsedRefusal = findParsedRefusal({
      tool,
      executable: segment.executable,
      argumentsText: segment.argumentsText,
      guard,
      directory: segment.directory,
      isBareInvocation,
    });

    return parsedRefusal;
  }

  // why: `& $g push` calls whatever the variable holds, any guarded tool.
  const variableRefusal = VARIABLE_CALL.test(segment.executable)
    ? findVariableRefusal(segment.argumentsText, guard)
    : null;

  if (variableRefusal !== null) {
    return variableRefusal;
  }

  if (isExemptSearch) {
    const searchRefusal = null;
    return searchRefusal;
  }

  const mentionRefusal = findMentionRefusal(segment.text, guard.activeRules);
  return mentionRefusal;
}

function findVariableRefusal(argumentsText, guard) {
  const refusal =
    [...TOOL_EXECUTABLES.keys()]
      .map((tool) =>
        findParsedRefusal({ tool, executable: "npm", argumentsText, guard }),
      )
      .find(Boolean) ?? null;

  return refusal;
}

function findParsedRefusal({
  tool,
  executable,
  argumentsText,
  guard,
  directory = guard.workingDirectory,
  isBareInvocation = false,
}) {
  const toolRules = guard.activeRules.filter((rule) => rule.tool === tool);

  if (tool === GIT) {
    const gitRefusal = findGitRefusal(argumentsText, toolRules, {
      ...guard,
      isBareInvocation,
    });

    return gitRefusal;
  }

  const blockedRule = toolRules.find((rule) =>
    rule.pattern.test(argumentsText),
  );

  if (blockedRule) {
    const ruleReason = blockedRule.reason;
    return ruleReason;
  }

  const scriptRefusal =
    tool === PACKAGE_MANAGER
      ? findScriptRefusal({ executable, argumentsText, guard, directory })
      : null;

  return scriptRefusal;
}

/**
 * why: `npm run release` runs whatever `package.json` maps it to, so the
 * script's body is checked as a command, a nested run included, up to a depth
 * that also ends a script calling itself. Options may sit before the name
 * (`npm run --silent release`, `npm run -w pkg release`), so every word
 * after the run verb is tried as a name: a false refusal costs a retry. The
 * script may sit in the folder an option names, so each is read there too.
 */
function findScriptRefusal({ executable, argumentsText, guard, directory }) {
  const isTooDeep = guard.scriptDepth >= SCRIPT_DEPTH_LIMIT;
  const scriptNames = isTooDeep
    ? []
    : readScriptNames(executable, argumentsText);

  const folders = listScriptFolders({ argumentsText, guard, directory });

  const refusal =
    scriptNames
      .flatMap((scriptName) =>
        SCRIPT_HOOK_PREFIXES.map((prefix) => `${prefix}${scriptName}`),
      )
      .flatMap((scriptName) =>
        folders.map((folder) =>
          findScriptBodyRefusal({ scriptName, folder, guard }),
        ),
      )
      .find(Boolean) ?? null;

  return refusal;
}

function listScriptFolders({ argumentsText, guard, directory }) {
  const optionFolders = [...argumentsText.matchAll(FOLDER_OPTION)]
    .map((match) => stripQuotes(match[1]))
    .map((folder) => resolveLiteralPath(folder, directory, guard))
    .filter((folder) => folder !== null);

  const folders = [directory ?? guard.workingDirectory, ...optionFolders];
  return folders;
}

function stripQuotes(word) {
  const plainWord = word.replace(/^["']|["']$/g, "");
  return plainWord;
}

function readScriptNames(executable, argumentsText) {
  const words = argumentsText
    .trim()
    .split(/\s+/)
    .map(stripQuotes)
    .filter((word) => word !== "" && !word.startsWith("-"));

  const runIndex = words.findIndex((word) =>
    RUN_SCRIPT_VERBS.has(word.toLowerCase()),
  );

  if (runIndex !== -1) {
    const namesAfterVerb = words.slice(runIndex + 1);
    return namesAfterVerb;
  }

  // why: `pnpm --filter cli release` names the package first, while the `-w`
  // of pnpm takes no value, so the first word is read with and without them.
  const [nameAfterOptions = ""] = argumentsText
    .replace(FOLDER_OPTION, " ")
    .trim()
    .split(/\s+/)
    .map(stripQuotes)
    .filter((word) => !word.startsWith("-"));

  const scriptNames = [
    ...new Set([...words.slice(0, 1), nameAfterOptions]),
  ].filter(
    (name) =>
      name !== "" && (executable !== "npm" || NPM_SCRIPT_SHORTCUTS.has(name)),
  );

  return scriptNames;
}

function findScriptBodyRefusal({ scriptName, folder, guard }) {
  const scriptBody = guard.readPackageScript(scriptName, folder);

  const bodyRefusal =
    scriptBody === null
      ? null
      : findCommandRefusal(scriptBody, {
          ...guard,
          workingDirectory: folder,
          scriptDepth: guard.scriptDepth + 1,
        });

  const refusal =
    bodyRefusal === null
      ? null
      : `The script "${scriptName}" runs a refused command. ${bodyRefusal}`;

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

export const GitGuard = {
  findBlockedCommand,
  readScriptNames,
  readDeletion,
  isRecursiveFlag,
  resolveLiteralPath,
  readPhysicalPath,
  isDownloadEvaluated,
  run,
};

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
