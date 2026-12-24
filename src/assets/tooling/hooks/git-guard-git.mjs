/**
 * Guard Git: reads a git command past its options and aliases, and finds the rule
 * that refuses it.
 */

import { GuardRules } from "./git-guard-rules.mjs";

const { RESET_TO_REVISION_REASON } = GuardRules;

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
// why: a commit message may say `-n` or `--no-verify` as text; its quoted
// value is blanked before the flags are read.
const QUOTED_MESSAGE =
  /(\s(?:-[A-Za-z]*m\s*|--message(?:=|\s+)))(["'])(?:(?!\2).)*\2/gs;

function findGitRefusal(argumentsText, gitRules, guard) {
  const gitMatch = argumentsText.match(GIT_OPTIONS_AND_SUBCOMMAND);
  const options = gitMatch?.[1] ?? "";
  const subcommand = (gitMatch?.[2] ?? "").replace(QUOTED_MESSAGE, '$1""');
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
      (rule.pattern.test(subcommand) ||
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
};
