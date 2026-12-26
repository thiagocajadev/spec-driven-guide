/**
 * git-guard-scripts: reads a command the way the shell and the package manager
 * do, for `git-guard.mjs`: lines the shell joins, and the package scripts a
 * command runs, with the folder of each. It refuses nothing by itself.
 */

import { GuardPaths } from "./git-guard-paths.mjs";

const { resolveLiteralPath } = GuardPaths;

// why: the shell joins these lines before it reads the command. A backslash
// joins with nothing between, a PowerShell backtick with a space, and a pipe
// goes on to the next line, or starts it in PowerShell.
const BACKSLASH_CONTINUATION = /(?<!\\)((?:\\\\)*)\\\r?\n/g;
const BACKTICK_CONTINUATION = /`\r?\n/g;
const PIPE_CONTINUATION = /\|[ \t]*\r?\n|\r?\n[ \t]*\|(?!\|)/g;
// why: npm, pnpm and yarn read the script in the folder one of these names.
const FOLDER_OPTION =
  /(?<=\s)(?:--prefix|--dir|--cwd|--workspace|--filter|-C|-F|-w)(?:=|\s+)("[^"]*"|'[^']*'|\S+)/g;
const RUN_SCRIPT_VERBS = new Set(["run", "run-script", "rum", "urn"]);
const NPM_SCRIPT_SHORTCUTS = new Set(["test", "start", "stop", "restart"]);
// why: npm runs `pre<name>` and `post<name>` around `<name>`, so a publish
// hidden in either runs too.
const SCRIPT_HOOK_PREFIXES = ["", "pre", "post"];

function joinContinuedLines(command, isPowerShell) {
  const joinedCommand = isPowerShell
    ? command.replace(BACKTICK_CONTINUATION, " ")
    : command.replace(BACKSLASH_CONTINUATION, "$1");

  const pipedCommand = joinedCommand.replace(PIPE_CONTINUATION, "| ");
  return pipedCommand;
}

/**
 * why: npm runs the scripts around the one named, and an option may point at
 * another folder, so each pair of script and folder is a call to read.
 */
function listScriptCalls({ executable, argumentsText, guard, directory }) {
  const folders = listScriptFolders({ argumentsText, guard, directory });

  const scriptCalls = readScriptNames(executable, argumentsText)
    .flatMap((scriptName) =>
      SCRIPT_HOOK_PREFIXES.map((prefix) => `${prefix}${scriptName}`),
    )
    .flatMap((scriptName) => folders.map((folder) => ({ scriptName, folder })));

  return scriptCalls;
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

export const GuardScripts = {
  joinContinuedLines,
  listScriptCalls,
  readScriptNames,
};
