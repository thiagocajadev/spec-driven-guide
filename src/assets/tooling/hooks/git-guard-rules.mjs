/**
 * Guard Rules: every git, package manager and GitHub CLI command the guard
 * refuses, when it refuses it and the reason it gives.
 */

import { GuardVocabulary } from "./git-guard-vocabulary.mjs";
import { GuardReadOnly } from "./git-guard-read-only.mjs";

const { GIT, PACKAGE_MANAGER, GITHUB_CLI } = GuardVocabulary;
const { isFieldRead, isIndexRestore, isHooksPathRead } = GuardReadOnly;

const ALWAYS = "always";
const AI_DRIVEN_RUN = "AI-Driven run";

const RUN_LIMIT_NOTE =
  " During an AI-Driven run a history rewrite is an impediment (ai-driven.md, Obstacle or impediment): park the epic and ask the developer.";

// why: a short-flag cluster such as `-fdx` carries `f` anywhere in it, and a
// double dash starts a long option, never a cluster.
const SHORT_FLAG = (letter) => String.raw`\s-(?!-)[A-Za-z]*${letter}`;
// why: git accepts any unambiguous prefix of a long option, so `--no-verif`
// and `--forc` are `--no-verify` and `--force`. Each prefix starts where
// git would no longer read it as another option.
const LONG_FORCE = String.raw`\s--f\w*`;
const LONG_NO_VERIFY = String.raw`\s--no-veri\w*`;
const WHOLE_TREE_PATHSPEC = String.raw`\s["']?(?:\.[\\/]?|:\/|\*)["']?(?:\s|$|["'])`;
const REWIND_TARGET = String.raw`(?:\S*[~^]\d*|[0-9a-f]{7,40}|ORIG_HEAD|\S*@\{\d+\})(?:\s|$)`;

/**
 * Each row names its tool, when it applies, and two tests: `pattern` on the
 * parsed arguments (for git, after its global options; `optionsPattern` on
 * those options), and `mention` on the text after the tool's name, for the
 * forms the guard cannot parse and for an inline alias's body. `isReadOnly`
 * lets through a form `pattern` finds that writes nothing.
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
    isAllowedInRun: (subcommand) => RUN_MERGE.test(subcommand),
    reason:
      "git merge belongs to the developer outside an AI-Driven run. A run ends with one merge, its own branch fast-forwarded after the final report: git merge --ff-only ai-driven/<slug> (ai-driven.md, Obstacle or impediment). Any other merge is the developer's.",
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
      String.raw`^(?:checkout|restore)\b(?=.*${WHOLE_TREE_PATHSPEC})`,
      "s",
    ),
    mention: new RegExp(
      String.raw`\b(?:checkout|restore)\b(?=.*${WHOLE_TREE_PATHSPEC})`,
      "s",
    ),
    isReadOnly: isIndexRestore,
    reason:
      "A checkout or restore of the whole tree discards every uncommitted change, with no undo. Restore the files you changed by name, or ask the developer first.",
  },
  {
    tool: GIT,
    scope: ALWAYS,
    pattern: new RegExp(
      String.raw`^(?:checkout|switch)\b.*(?:${SHORT_FLAG("f")}|${LONG_FORCE}|\s--disc\w*)`,
      "s",
    ),
    mention: new RegExp(
      String.raw`\b(?:checkout|switch)\b.*(?:${SHORT_FLAG("f")}|${LONG_FORCE}|\s--disc\w*)`,
      "s",
    ),
    reason:
      "A forced checkout or switch throws away uncommitted changes, with no undo. Commit or stash them first, or ask the developer.",
  },
  {
    tool: GIT,
    scope: ALWAYS,
    pattern: /^stash\s+(?:drop|clear)(?![\w-])/i,
    mention: /\bstash\s+(?:drop|clear)(?![\w-])/i,
    reason:
      "git stash drop and clear delete stashed work, which no branch holds. Ask the developer first.",
  },
  {
    tool: GIT,
    scope: ALWAYS,
    pattern: new RegExp(
      String.raw`^commit\b.*(?:${LONG_NO_VERIFY}|${SHORT_FLAG("n")})|^config\b(?!.*\s--(?:get|get-all|list)\b).*\bcore\.hookspath\b`,
      "is",
    ),
    optionsPattern: /\bcore\.hookspath\b/i,
    isReadOnly: isHooksPathRead,
    mention: new RegExp(
      String.raw`\bcommit\b.*(?:${LONG_NO_VERIFY}|${SHORT_FLAG("n")})|\bcore\.hookspath\b`,
      "is",
    ),
    reason:
      "A commit that skips the hooks skips the checks the project runs on every commit, the scope check of an AI-Driven run among them. Commit without --no-verify, -n or core.hooksPath, and leave core.hooksPath unset.",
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
    pattern: /^pull(?![\w-])/i,
    mention: /\bpull(?![\w-])/i,
    reason: `git pull brings in work the run's package never covered, and with --rebase it rewrites the run's commits.${RUN_LIMIT_NOTE}`,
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
  {
    tool: GITHUB_CLI,
    scope: ALWAYS,
    pattern:
      /(?:^|\s)api(?=\s)(?=.*(?:\s(?:-X(?:=|\s*)|--method(?:=|\s+))(?!["']?GET\b)["']?\w|\s-[fF](?:\s|=|$)|\s--(?:field|raw-field|input)(?:=|\s|$)))/is,
    mention:
      /\bapi\b.*(?:\s-X|--method|\s-[fF]\b|--field|--raw-field|--input)/is,
    isReadOnly: isFieldRead,
    reason:
      "A gh api call that writes acts on the remote, which belongs to the developer in every mode (ai-driven.md, Obstacle or impediment). Read with gh api's default GET, or name -X GET when the call has fields.",
  },
];

// why: a run's closing merge moves the default branch to the run's own
// branch and rewrites nothing; a merge commit, a squash or another branch
// would carry a decision nobody approved. git's global options and an
// environment prefix (`-C ../other`, `--git-dir`, `GIT_DIR=`) would aim it at
// another repository, so the closing merge is the bare command.
const RUN_MERGE =
  /^merge\s+(?:--ff-only\s+ai-driven\/\w[\w.-]*|ai-driven\/\w[\w.-]*\s+--ff-only)\s*$/;

const RESET_TO_REVISION_REASON = `A git reset to another commit moves the branch back.${RUN_LIMIT_NOTE}`;

export const GuardRules = {
  ALWAYS,
  BLOCKED_COMMANDS,
  RESET_TO_REVISION_REASON,
};
