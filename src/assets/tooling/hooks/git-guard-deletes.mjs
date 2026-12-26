/**
 * Guard Deletes: finds a recursive delete in a command, in the syntax of each
 * shell, and refuses the one that reaches outside the project.
 */

import path from "node:path";

import { GuardVocabulary } from "./git-guard-vocabulary.mjs";
import { GuardPaths } from "./git-guard-paths.mjs";

const {
  DIRECTORY_CHANGE_MENTION,
  ARGUMENT_TOKEN,
  LEADING_GROUPING,
  findToolOf,
} = GuardVocabulary;
const { areTargetsInside } = GuardPaths;

// why: PowerShell maps `rm`, `del`, `erase`, `rmdir`, `rd` and `ri` to
// Remove-Item, and cmd reads `del`, `erase`, `rmdir` and `rd` with `/s`.
const DELETE_EXECUTABLES = new Set([
  "rm",
  "rmdir",
  "rd",
  "del",
  "erase",
  "remove-item",
  "ri",
]);

const CMD_DELETE_EXECUTABLES = new Set(["rmdir", "rd", "del", "erase"]);
const DELETE_MENTION =
  /(?<![\w.-])(rm|rmdir|rd|del|erase|remove-item|ri)(?:\.exe)?(?![\w.\\-]|\/(?![A-Za-z]))/gi;
// why: cmd reads `rd/s/q C:\x` with no space after the command and `/s/q`
// as two switches; the mention reads that form, since a split on `/` reads
// the command as `q`.
const CMD_SWITCHES = /^(?:\/[A-Za-z])+$/;
const CMD_SWITCH = /\/[A-Za-z]/g;
// why: PowerShell binds a value with a colon (`-Path:..`); a boolean such as
// `-Recurse:$true` names no target.
const BOUND_PARAMETER = /^-[A-Za-z][\w-]*:(.+)$/s;
// why: the word after one of these is its value, and a pipe may bring the targets:
// `... | Remove-Item -Recurse -ErrorAction SilentlyContinue` names none itself.
const VALUE_PARAMETERS = [
  "erroraction",
  "errorvariable",
  "warningaction",
  "warningvariable",
  "informationaction",
  "informationvariable",
  "progressaction",
  "outvariable",
  "outbuffer",
  "pipelinevariable",
  "filter",
  "include",
  "exclude",
  "stream",
  "credential",
];
const VALUE_PARAMETER_ALIAS = /^-(?:ea|ev|wa|wv|infa|proga|ov|ob|pv)$/i;
const BOOLEAN_VALUE = /^\$(?:true|false)$/i;

// why: a wrapper that runs a delete in another folder (`env -C /`,
// `sudo -D /`) leaves its relative targets unresolvable.
const DIRECTORY_OPTION =
  /(?:^|\s)(?:-C|-D|--chdir|--cwd|--directory|--working-directory)(?:[=\s]|$)/;
const QUOTES = /["']/g;
const REDIRECTION = /^(?:\d*|\*|&)[<>]/;
const REDIRECTION_OPERATOR = /^(?:\d*|\*|&)[<>]+&?$/;
// why: the brace that closes a PowerShell block stands after the last target.
// Only the brace goes: bash would delete what comes after it.
const CLOSING_BRACE = "}";
const PARENTHESIS = /[()]/;
const QUOTED_TOKEN = /^(?:"[^"]*"|'[^']*')$/;
const CMD_OPTION = /^\/[A-Za-z]$/;
const POWERSHELL_DELETE_EXECUTABLES = new Set(["remove-item", "ri"]);
const FORCE_PARAMETER = "-force";
// why: `-f` is `rm`'s own force flag, and PowerShell reads it as ambiguous
// with `-Filter`, so `-fo` is the shortest prefix that names `-Force`.
const FORCE_PREFIX_LENGTH = 3;

const RECURSIVE_DELETE_REASON =
  "A recursive delete whose target is outside the project, the project itself, its .git, the root, the home folder, or a path the guard cannot resolve (a variable, a substitution, a folder an earlier cd left unknown) has no undo the project holds. Delete inside the project by a literal path, or ask the developer.";
const UNBOUNDED_PROJECT_REASON =
  "The project's root is the home folder or a file system root, so the guard has no project boundary to measure a recursive delete against. Run it from a narrower repository, or ask the developer.";

/**
 * why: a delete named as the command is read in full; one named inside a
 * wrapper (`sudo rm`, `bash -c "rm ..."`, `xargs rm`, `find -exec rm`) is
 * read from the mention, and one with no target there gets its targets from
 * input the guard never sees, so it is refused. A git, npm or gh line is left
 * to its own rows, so `git rm -r` and a commit message pass.
 */
function findRecursiveDeleteRefusal(segment, guard) {
  const executable = segment.executable.replace(LEADING_GROUPING, "");

  if (DELETE_EXECUTABLES.has(executable)) {
    const deletion = readDeletion(executable, segment.argumentsText);
    const parsedRefusal = findDeletionRefusal(
      deletion,
      segment.directory,
      guard,
    );

    return parsedRefusal;
  }

  const isWrapped = findToolOf(executable) === null;
  const mentionRefusal = isWrapped
    ? findDeleteMentionRefusal(segment, guard)
    : null;

  return mentionRefusal;
}

function findDeleteMentionRefusal(segment, guard) {
  const mentionRefusals = [...segment.text.matchAll(DELETE_MENTION)].map(
    (mention) => {
      const textBefore = segment.text.slice(0, mention.index);
      const deletion = readDeletion(
        mention[1].toLowerCase(),
        segment.text.slice(mention.index + mention[0].length),
      );

      const isElsewhere =
        DIRECTORY_CHANGE_MENTION.test(textBefore) ||
        DIRECTORY_OPTION.test(textBefore);

      const mentionDirectory = isElsewhere ? null : segment.directory;
      const mentionRefusal = findDeletionRefusal(
        deletion,
        mentionDirectory,
        guard,
      );

      return mentionRefusal;
    },
  );

  const refusal = mentionRefusals.find((reason) => reason !== null) ?? null;
  return refusal;
}

/**
 * why: a project whose root is the home folder or a file system root holds
 * everything below it, so "inside the project" protects nothing there; every
 * recursive delete is refused with that cause, before its targets are read.
 */
function findDeletionRefusal(deletion, directory, guard) {
  if (!deletion.isRecursive) {
    const notRecursive = null;
    return notRecursive;
  }

  const projectRoot = guard.readProjectRoot();
  const isUnbounded =
    path.relative(path.parse(projectRoot).root, projectRoot) === "" ||
    path.relative(guard.homeDirectory, projectRoot) === "";

  if (isUnbounded) {
    return UNBOUNDED_PROJECT_REASON;
  }

  const refusal = areTargetsInside(deletion, directory, guard)
    ? null
    : RECURSIVE_DELETE_REASON;

  return refusal;
}

/**
 * why: options come before `--` and targets after it; cmd's `/s` and `/q`
 * are options only for its own delete commands, since `/s` is a path to
 * `rm`. A PowerShell comma list names several targets.
 */
function readDeletion(executable, argumentsText) {
  const isCmdStyle = CMD_DELETE_EXECUTABLES.has(executable);
  const tokens = (argumentsText.match(ARGUMENT_TOKEN) ?? [])
    .filter((token) => token !== CLOSING_BRACE)
    .flatMap((token) =>
      isCmdStyle && CMD_SWITCHES.test(token)
        ? token.match(CMD_SWITCH)
        : [token],
    );

  const endIndex = tokens.indexOf("--");
  const optionTokens = endIndex === -1 ? tokens : tokens.slice(0, endIndex);
  const boundValues = optionTokens
    .map((token) => token.match(BOUND_PARAMETER)?.[1])
    .filter((value) => value !== undefined && !BOOLEAN_VALUE.test(value));

  const isOption = (token) =>
    token.startsWith("-") ||
    REDIRECTION.test(token) ||
    (isCmdStyle && CMD_OPTION.test(token));

  const isValueOfOption = (index) => {
    const previousToken = optionTokens[index - 1] ?? "";
    const isValue =
      REDIRECTION_OPERATOR.test(previousToken) ||
      isValueParameter(previousToken);

    return isValue;
  };

  const targetTokens = [
    ...optionTokens.filter(
      (token, index) => !isOption(token) && !isValueOfOption(index),
    ),
    ...boundValues,
    ...(endIndex === -1 ? [] : tokens.slice(endIndex + 1)),
  ];

  const deletion = {
    isRecursive: optionTokens.some((token) =>
      isRecursiveFlag(token, isCmdStyle),
    ),
    isStarDotted:
      POWERSHELL_DELETE_EXECUTABLES.has(executable) ||
      optionTokens.some(isForceParameter),
    areParenthesesQuoted: tokens
      .filter((token) => PARENTHESIS.test(token))
      .every((token) => QUOTED_TOKEN.test(token)),
    targets: targetTokens
      .flatMap((token) => token.split(","))
      .map((target) => target.replace(QUOTES, ""))
      .filter((target) => target !== ""),
  };

  return deletion;
}

/**
 * why: `rm` takes `-r`, `-R` and `--recursive` (any prefix git-style tools
 * accept), alone or in a cluster of GNU and BSD flags such as `-rf` or `-rPf`; Remove-Item takes any prefix
 * of `-Recurse`, with or without `:$true`; cmd takes `/s`.
 */
function isRecursiveFlag(token, isCmdStyle) {
  const flag = token.toLowerCase().replace(/:.*$/s, "");
  const isLongRecursive = flag.length > 2 && "--recursive".startsWith(flag);
  const isShortCluster = /^-[dfiprvwx]+$/.test(flag) && flag.includes("r");
  const isRecurseParameter = flag.length > 1 && "-recurse".startsWith(flag);
  const isCmdRecursive = isCmdStyle && flag === "/s";

  const isRecursive =
    isLongRecursive || isShortCluster || isRecurseParameter || isCmdRecursive;

  return isRecursive;
}

// why: PowerShell takes any prefix of a name; two letters are left to `rm`.
function isValueParameter(token) {
  const name = token.slice(1).toLowerCase();
  const isNamed =
    token.startsWith("-") &&
    name.length > 2 &&
    VALUE_PARAMETERS.some((parameter) => parameter.startsWith(name));

  const isValueTaken = isNamed || VALUE_PARAMETER_ALIAS.test(token);
  return isValueTaken;
}

function isForceParameter(token) {
  const flag = token.toLowerCase().replace(/:.*$/s, "");
  const isForce =
    flag.length >= FORCE_PREFIX_LENGTH && FORCE_PARAMETER.startsWith(flag);

  return isForce;
}

export const GuardDeletes = {
  findRecursiveDeleteRefusal,
  readDeletion,
  isRecursiveFlag,
};
