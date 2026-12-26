/**
 * Guard Segments: splits a command line into its programs, says in which folder
 * each one runs, and finds a download piped into an interpreter.
 */

import { GuardVocabulary } from "./git-guard-vocabulary.mjs";
import { GuardPaths } from "./git-guard-paths.mjs";

const {
  DIRECTORY_CHANGE_MENTION,
  ARGUMENT_TOKEN,
  LEADING_GROUPING,
  readExecutableName,
  findToolOf,
} = GuardVocabulary;
const { resolveLiteralPath } = GuardPaths;

const PIPE = /\|&?/;
const ENVIRONMENT_PREFIX = /^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/;
const DOT_SOURCE_PREFIX = /^\.\s+/;
const EXECUTABLE_AND_ARGUMENTS = /^(?:"([^"]*)"|'([^']*)'|(\S+))(.*)$/s;
const VARIABLE_CALL = /^\$/;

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

// why: the download row reads its interpreters from the evaluators, plus the
// script runtimes a remote installer is piped into; the evaluators alone stay
// the search-tool exemption's list.
const INTERPRETERS = new Set([
  ...EVALUATORS,
  "python",
  "python3",
  "py",
  "node",
  "perl",
  "ruby",
  "php",
]);

// why: `curl x | sudo bash` and `| env sh` run the interpreter through a
// wrapper, which names it among its own arguments.
const PRIVILEGE_WRAPPERS = new Set([
  "sudo",
  "doas",
  "env",
  "command",
  "exec",
  "nohup",
  "time",
  "nice",
]);

const DOWNLOADER_MENTION =
  /(?<![\w.-])(?:curl|wget|invoke-webrequest|iwr|invoke-restmethod|irm)(?:\.exe)?(?![\w./\\-])|\.Download(?:String|Data)\s*\(/i;
// why: cmd's `cd..` and `cd\` change folder with no space after the command.
const GLUED_DIRECTORY_CHANGE = /^(?:cd|chdir)[.\\/]/i;

const DIRECTORY_CHANGES = new Set([
  "cd",
  "chdir",
  "pushd",
  "set-location",
  "sl",
  "push-location",
]);
// why: PowerShell turns text into code with this call as well as with `iex`.
const SCRIPT_BLOCK_FACTORY = /\[scriptblock\]::create\s*\(/i;
const QUOTES_AND_BRACES = /["'{}]/g;

function readPipeline(commandText) {
  const pipeline = commandText.split(PIPE).map(readSegment);
  return pipeline;
}

/**
 * why: `curl x | sh` pipes the script in, while `sh -c "$(curl x)"`,
 * `bash <(curl x)` and `iex (iwr x)` hand it over as an argument; both run
 * what nobody read. A mention is enough, since the guard does not parse
 * quotes: a false refusal costs a retry with `-o <file>`. `| { sh; }` and
 * `| (bash)` group the interpreter, which a lone brace leaves among the
 * arguments; `| $SHELL` names it through a variable, which may hold any.
 */
function isDownloadEvaluated(pipeline) {
  const isEvaluated = pipeline.some((segment, index) => {
    const strippedExecutable = segment.executable.replace(LEADING_GROUPING, "");
    const firstArgument =
      segment.argumentsText.match(ARGUMENT_TOKEN)?.[0] ?? "";

    const executable =
      strippedExecutable === ""
        ? readExecutableName(firstArgument)
        : strippedExecutable;

    const isWrappedInterpreter =
      PRIVILEGE_WRAPPERS.has(executable) &&
      (segment.argumentsText.match(ARGUMENT_TOKEN) ?? []).some((token) =>
        INTERPRETERS.has(readExecutableName(token)),
      );

    const isInterpreter =
      INTERPRETERS.has(executable) ||
      VARIABLE_CALL.test(executable) ||
      isWrappedInterpreter ||
      SCRIPT_BLOCK_FACTORY.test(segment.text) ||
      segment.isDotSourced;

    const isFedDownload =
      isInterpreter &&
      pipeline
        .slice(0, index + 1)
        .some((earlier) => DOWNLOADER_MENTION.test(earlier.text));

    return isFedDownload;
  });

  return isEvaluated;
}

/**
 * why: a relative delete target is read against the folder the shell stands
 * in when it runs, so each segment carries the folder the `cd` before it left;
 * `null` is a folder the guard cannot know.
 */
function placeSegments(segments, guard) {
  const directoriesAfter = segments.reduce(
    (directories, segment) => [
      ...directories,
      readDirectoryAfter(segment, directories.at(-1), guard),
    ],
    [guard.workingDirectory],
  );

  const placedSegments = segments.map((segment, index) => ({
    ...segment,
    directory: directoriesAfter[index],
  }));

  return placedSegments;
}

function readDirectoryAfter(segment, directory, guard) {
  const executable = segment.executable.replace(LEADING_GROUPING, "");

  if (GLUED_DIRECTORY_CHANGE.test(segment.text.replace(LEADING_GROUPING, ""))) {
    const unknownDirectory = null;
    return unknownDirectory;
  }

  if (DIRECTORY_CHANGES.has(executable)) {
    const changedDirectory = readChangedDirectory(segment, directory, guard);
    return changedDirectory;
  }

  const isToolSegment = findToolOf(executable) !== null;
  const isUnknownChange =
    !isToolSegment && DIRECTORY_CHANGE_MENTION.test(segment.text);

  const nextDirectory = isUnknownChange ? null : directory;
  return nextDirectory;
}

/**
 * why: a `cd` inside a subshell ends with it, and the guard cannot tell
 * where; `cd` alone, `cd -` and a destination it cannot resolve leave the
 * folder unknown.
 */
function readChangedDirectory(segment, directory, guard) {
  const isSubshell = segment.executable.startsWith("(");
  const destination = (segment.argumentsText.match(ARGUMENT_TOKEN) ?? []).find(
    (token) => !token.startsWith("-") && !/^\/d$/i.test(token),
  );

  const changedDirectory =
    isSubshell || destination === undefined
      ? null
      : resolveLiteralPath(
          destination.replace(QUOTES_AND_BRACES, ""),
          directory,
          guard,
        );

  return changedDirectory;
}

function readSegment(rawSegment) {
  const rawText = rawSegment.trim();
  const unprefixedText = rawText.replace(ENVIRONMENT_PREFIX, "");
  const invocation = unprefixedText.replace(DOT_SOURCE_PREFIX, "");

  const parts = invocation.match(EXECUTABLE_AND_ARGUMENTS);
  const executableToken = parts?.[1] ?? parts?.[2] ?? parts?.[3] ?? "";

  const segment = {
    rawText,
    text: invocation,
    executable: readExecutableName(executableToken),
    argumentsText: parts?.[4] ?? "",
    isDotSourced: DOT_SOURCE_PREFIX.test(unprefixedText),
  };

  return segment;
}

export const GuardSegments = {
  VARIABLE_CALL,
  EVALUATORS,
  readPipeline,
  isDownloadEvaluated,
  placeSegments,
};
