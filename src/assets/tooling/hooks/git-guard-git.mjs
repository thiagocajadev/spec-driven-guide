/**
 * Guard Git: reads a git command past its options and aliases, and finds the rule
 * that refuses it.
 */

import { GuardRules } from "./git-guard-rules.mjs";

const { RESET_TO_REVISION_REASON } = GuardRules;

// why: a value may hold a quoted part or, in bash, a space after a backslash
// (`user.name="A B"`, `C:/a\ b`). PowerShell ends the word at that space, and
// a lone apostrophe opens no quote after a backslash, so every reading is tried,
// and a command one of them refuses is refused.
const PLAIN_VALUE = String.raw`(?:"[^"]*"|'[^']*'|\S+)`;
const OPTION_VALUE = String.raw`(?:"[^"]*"|'[^']*'|[^\s"'])+`;
const ESCAPED_OPTION_VALUE = String.raw`(?:"[^"]*"|'[^']*'|\\[\s\S]|[^\s"'\\])+`;
const SEPARATE_VALUE_OPTIONS =
  "-C|-c|--git-dir|--work-tree|--namespace|--exec-path|--super-prefix|--config-env";
const GIT_READINGS = [PLAIN_VALUE, OPTION_VALUE, ESCAPED_OPTION_VALUE].map(
  (optionValue) =>
    new RegExp(
      String.raw`^((?:\s+(?:(?:${SEPARATE_VALUE_OPTIONS})\s+${optionValue}|--[\w-]+(?:=${optionValue})?|-[A-Za-z]))*)\s+(.+)$`,
      "s",
    ),
);
const INLINE_ALIAS = new RegExp(
  String.raw`alias\.[^=\s]*=(${OPTION_VALUE})`,
  "g",
);
// why: a commit message may say `-n` or `--no-verify` as text; its value is
// blanked before the flags are read: a heredoc inside a substitution, a
// PowerShell here-string, or a quoted string. PowerShell escapes a quote with a
// backtick, so there `"C:\src\"` ends at its last quote.
const BASH_STRING = String.raw`"(?:\\.|[^"\\])*"`;
const POWERSHELL_STRING = '"(?:`.|[^"`])*"';
const [BASH_MESSAGE, POWERSHELL_MESSAGE] = [BASH_STRING, POWERSHELL_STRING].map(
  buildMessagePattern,
);

// why: any quoted value may hold a separator, not only a message: an author
// (`--author="R&D <a@b.org>"`), a config value, a path. A space takes the
// place of each one, so the value keeps what a rule may read (`-X "GET"`,
// `"app/(auth)"`). The body of a heredoc or of a here-string is text, and an
// apostrophe in it would open a quote that the shell never sees.
const QUOTED_SEPARATOR = /[;&|\r\n]/;
// why: a heredoc marker may be quoted or escaped, and hold a dash or a dot. Its
// last line may close a substitution: `EOF)`.
const HEREDOC_BODY =
  /(<<-?\s*\\?(["']?)([^\s"'<>|;&()]+)\2[^\n]*)\r?\n[\s\S]*?\n[ \t]*\3(?=[\s)]|$)/g;
const HERE_STRING = /@(["'])\r?\n[\s\S]*?\n\1@/g;
const LINE_COMMENT = "#";
// why: the `#` that opens a block comment never closes it, so `<#>` stays open.
const BLOCK_OPENING = "<#";
const BLOCK_COMMENT = "<#.";
// why: in bash, `$'it\'s'` takes an escape, which a plain single quote does not.
const ANSI_STRING = "$'";
const VALUE_MARKS = new Set(['"', "'", ANSI_STRING]);
// why: a comment opens where a word begins, and an operator begins one too.
const WORD_START = /[\s;&|()<>]/;

function buildMessagePattern(doubleQuotedString) {
  const messageValues = [
    String.raw`"\$\(cat\s+<<-?\s*(["']?)(\w+)\2\r?\n.*?\n\s*\3\s*\)"`,
    String.raw`@(["'])\r?\n.*?\n\4@`,
    doubleQuotedString,
    "'[^']*'",
  ].join("|");

  const messagePattern = new RegExp(
    String.raw`(\s(?:-[A-Za-z]*m\s*|--message(?:=|\s+)))(?:${messageValues})`,
    "gs",
  );

  return messagePattern;
}

function findGitRefusal(argumentsText, gitRules, guard) {
  const refusal =
    GIT_READINGS.map((reading) =>
      findReadingRefusal(argumentsText.match(reading), gitRules, guard),
    ).find(Boolean) ?? null;

  return refusal;
}

function findReadingRefusal(gitMatch, gitRules, guard) {
  const options = gitMatch?.[1] ?? "";
  const subcommand = blankMessages(gitMatch?.[2] ?? "", guard.isPowerShell);
  const aliasBodies = [...options.matchAll(INLINE_ALIAS)]
    .map((match) => match[1])
    .join(" ");

  const isRunAllowed = (rule) =>
    guard.isAiDrivenRun &&
    Boolean(guard.isBareInvocation) &&
    options.trim() === "" &&
    Boolean(rule.isAllowedInRun?.(subcommand));

  const blockedRule = gitRules.find(
    (rule) =>
      ((rule.pattern.test(subcommand) && !rule.isReadOnly?.(subcommand)) ||
        Boolean(rule.optionsPattern?.test(options)) ||
        rule.mention.test(aliasBodies)) &&
      !isRunAllowed(rule),
  );

  if (blockedRule) {
    const ruleReason = blockedRule.reason;
    return ruleReason;
  }

  const resetRefusal = findResetRevisionRefusal(subcommand, guard);
  return resetRefusal;
}

function blankMessages(commandText, isPowerShell) {
  const messagePattern = isPowerShell ? POWERSHELL_MESSAGE : BASH_MESSAGE;
  const blankedText = commandText.replace(messagePattern, '$1""');
  return blankedText;
}

/**
 * why: a regular expression pairs an apostrophe in `it\'s`, in a comment or in
 * a heredoc with the quote that opens a value, and then blanks the wrong span.
 * So the line is walked once, as the shell reads it: an escape, a quote of each
 * kind, and a comment to the end of its line or of its block.
 */
function calmQuotedSeparators(commandText, isPowerShell) {
  const escapeCharacter = isPowerShell ? "`" : "\\";
  const bodilessText = isPowerShell
    ? commandText.replace(HERE_STRING, '""')
    : commandText.replace(HEREDOC_BODY, "$1");

  const calmCharacters = [];
  let openMark = null;
  let isEscaped = false;
  // why: `$$` is a variable and `\$` is text, so only an odd run of plain
  // dollars leaves one to open `$'...'`.
  let dollarRun = 0;

  for (const character of bodilessText) {
    const isInValue = VALUE_MARKS.has(openMark);
    const isCalmed =
      isInValue && !isEscaped && QUOTED_SEPARATOR.test(character);

    const previousCharacter = calmCharacters.at(-1) ?? " ";
    const isAfterDollar = dollarRun % 2 === 1;
    calmCharacters.push(isCalmed ? " " : character);
    dollarRun = character === "$" && !isEscaped ? dollarRun + 1 : 0;

    if (isEscaped) {
      isEscaped = false;
    } else if (openMark === LINE_COMMENT) {
      openMark = character === "\n" ? null : LINE_COMMENT;
    } else if (openMark === BLOCK_OPENING) {
      openMark = BLOCK_COMMENT;
    } else if (openMark === BLOCK_COMMENT) {
      const isClosed = character === ">" && previousCharacter === "#";
      openMark = isClosed ? null : BLOCK_COMMENT;
    } else if (character === escapeCharacter && openMark !== "'") {
      isEscaped = true;
    } else if (isInValue) {
      openMark = character === openMark.at(-1) ? null : openMark;
    } else {
      openMark = readOpenedMark({
        character,
        previousCharacter,
        isAnsiString: !isPowerShell && isAfterDollar,
        isPowerShell,
      });
    }
  }

  const calmText = calmCharacters.join("");
  return calmText;
}

function readOpenedMark({
  character,
  previousCharacter,
  isAnsiString,
  isPowerShell,
}) {
  if (character === '"') {
    return character;
  }

  if (character === "'") {
    const quoteMark = isAnsiString ? ANSI_STRING : character;
    return quoteMark;
  }

  const isBlockComment =
    isPowerShell && character === LINE_COMMENT && previousCharacter === "<";

  if (isBlockComment) {
    return BLOCK_OPENING;
  }

  const isLineComment =
    character === LINE_COMMENT && WORD_START.test(previousCharacter);

  const openedMark = isLineComment ? LINE_COMMENT : null;
  return openedMark;
}

/**
 * why: `git reset main` moves the branch, while `git reset src/a.mjs` and
 * `git reset main -- src/a.mjs` only touch the index, so a lone operand that git
 * resolves to a commit other than HEAD is the one refused.
 */
function findResetRevisionRefusal(subcommand, guard) {
  const isRunReset = guard.isAiDrivenRun && /^reset(?![\w-])/i.test(subcommand);
  const operands = isRunReset ? readResetOperands(subcommand) : [];

  const isLoneRevision =
    operands.length === 1 &&
    !/^(?:HEAD|@)$/i.test(operands[0]) &&
    guard.resolvesToCommit(operands[0]);

  const refusal = isLoneRevision ? RESET_TO_REVISION_REASON : null;
  return refusal;
}

function readResetOperands(subcommand) {
  const tokens = subcommand.split(/\s+/).slice(1);
  const separatorIndex = tokens.indexOf("--");
  const beforeSeparator =
    separatorIndex === -1 ? tokens : tokens.slice(0, separatorIndex);

  const hasPathsAfterSeparator =
    separatorIndex !== -1 && tokens.length > separatorIndex + 1;

  const operands = beforeSeparator
    .filter((token) => token !== "" && !token.startsWith("-"))
    .map((token) => token.replace(/^["']|["']$/g, ""));

  const resetOperands = hasPathsAfterSeparator ? [...operands, "--"] : operands;
  return resetOperands;
}

export const GuardGit = {
  findGitRefusal,
  blankMessages,
  calmQuotedSeparators,
};
