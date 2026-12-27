/**
 * Guardrail Actions: names what a shell command does, in the words of the table
 * in `.ai/backlog/guardrails.md`.
 *
 * It reads the common forms and no more. A command hidden in a script or in a
 * string handed to another shell goes unseen: the rule is the text the agent
 * reads, and this check only reminds.
 */

import path from "node:path";
import os from "node:os";

const HEREDOC =
  /(<<-?\s*\\?(["']?)([\w.-]+)\2[^\n]*)\r?\n[\s\S]*?\n[ \t]*\3(?=[\s)]|$)/g;
const QUOTED_VALUE = /"(?:\\.|[^"\\])*"|'[^']*'/gs;
const COMMAND_BREAK = /&&|\|\||[;&|\r\n]|\$\(|`/;
const LEADING_WORDS = String.raw`^\s*(?:[({]\s*)*(?:(?:\$env:)?\w+\s*=\s*\S*\s+)*(?:&\s*)?`;
const GIT = String.raw`${LEADING_WORDS}(?:\S*[\\/])?git(?:\.exe)?(?:\s+-{1,2}[\w-]+(?:=\S+)?(?:\s+(?!-)\S+)??)*?\s+`;
const GITHUB = String.raw`${LEADING_WORDS}gh(?:\.exe)?\s+`;
const NO_WRITE = String.raw`(?!.*\s--dry-run\b)`;
const STEP_OUT = String.raw`(?!.*\s--(?:abort|quit)\b)`;

const matchGit = (form, flags) => new RegExp(`${GIT}${form}`, flags);
const matchGitHub = (form) => new RegExp(`${GITHUB}${form}`);

const PACKAGE_TOOLS = String.raw`${LEADING_WORDS}(?:(?:npm|pnpm|bun|yarn(?:\s+npm)?)(?:\.cmd)?\s+(?:-\S+\s+)*(?:un)?publish|cargo\s+(?:publish|yank)|twine\s+upload|gem\s+push|dotnet\s+nuget\s+push)\b`;
const COMMAND_FORMS = new Map([
  ["push", [matchGit(String.raw`push\b${NO_WRITE}`)]],
  [
    "merge",
    [
      matchGit(String.raw`merge(?![\w-])${STEP_OUT}`),
      matchGitHub(String.raw`pr\s+merge\b`),
    ],
  ],
  ["publish", [new RegExp(`${PACKAGE_TOOLS}${NO_WRITE}`)]],
  [
    "release",
    [matchGitHub(String.raw`release\s+(?:create|edit|delete|upload)\b`)],
  ],
  [
    "discard",
    [
      matchGit(String.raw`reset\b.*\s--hard\b`),
      matchGit(
        String.raw`clean\b(?!.*\s(?:-\w*n|--dry-run)).*\s(?:-\w*f|--force\b)`,
      ),
      matchGit(
        String.raw`(?:checkout|switch)\b.*\s(?:-f|--force|--discard-changes)\b`,
      ),
      matchGit(
        String.raw`(?:checkout|restore)\b(?!.*\s--staged\b).*\s(?:\.|:/|\*)(?=\s|$)`,
      ),
      matchGit(String.raw`stash\s+(?:drop|clear)\b`),
      matchGit(String.raw`branch\b.*\s-\w*D`),
    ],
  ],
  [
    "rewrite",
    [
      matchGit(String.raw`rebase\b${STEP_OUT}`),
      matchGit(String.raw`commit\b.*\s--amend\b`),
      matchGit(String.raw`filter-(?:branch|repo)\b`),
    ],
  ],
  [
    "skip-checks",
    [
      matchGit(String.raw`commit\b.*\s(?:--no-verify\b|-[a-zA-Z]*n\b)`),
      /^\s*(?:export\s+|set\s+)?(?:\$env:)?HUSKY\s*=\s*["']?0\b/,
    ],
  ],
]);
// why: a run ends with this one merge, which its approved package names.
const RUN_CLOSING_MERGE = matchGit(
  String.raw`merge\s+--ff-only\s+ai-driven/\S+\s*$`,
);
const RECURSIVE_DELETE = new RegExp(
  String.raw`${LEADING_WORDS}(?:sudo\s+)?(?:rm(?=.*\s(?:-\w*r|--recursive))|(?:Remove-Item|ri|rd|rmdir|del)(?=.*\s(?:-Recurse|\/s)\b))\s+(.*)$`,
  "i",
);

/**
 * The actions a command takes, each named once. `isRunApproved` lets the closing
 * merge of an AI-Driven run through.
 */
function listCommandActions(command, { projectRoot, isRunApproved = false }) {
  const pieces = splitCommand(command);

  const namedActions = [...COMMAND_FORMS]
    .filter(([, forms]) =>
      pieces.some(({ plainText }) => {
        const isClosingMerge =
          isRunApproved && RUN_CLOSING_MERGE.test(plainText);

        const isMatch =
          !isClosingMerge && forms.some((form) => form.test(plainText));

        return isMatch;
      }),
    )
    .map(([action]) => action);

  const hasOuterDelete = pieces.some((piece) =>
    deletesOutside(piece, projectRoot),
  );

  const actions = hasOuterDelete ? [...namedActions, "delete"] : namedActions;
  return actions;
}

/**
 * why: a commit message may say `git push`, and a separator inside quotes splits
 * nothing. So each quoted value leaves the text the forms read, and comes back
 * only where a deletion needs its path.
 */
function splitCommand(command) {
  const quotedValues = [];
  const bareCommand = command
    .replace(HEREDOC, "$1")
    .replace(QUOTED_VALUE, (quotedValue) => {
      quotedValues.push(quotedValue.slice(1, -1));

      const placeholder = `\0${quotedValues.length - 1}\0`;
      return placeholder;
    });

  const pieces = bareCommand.split(COMMAND_BREAK).map((piece) => ({
    plainText: piece.replace(/\0\d+\0/g, "_"),
    spelledText: piece,
    quotedValues,
  }));

  return pieces;
}

function deletesOutside({ spelledText, quotedValues }, projectRoot) {
  const [, targetsText] = spelledText.match(RECURSIVE_DELETE) ?? [];

  if (targetsText === undefined) {
    const isOtherCommand = false;
    return isOtherCommand;
  }

  const isOutside = targetsText
    .split(/\s+/)
    .filter((target) => target !== "" && !/^-|^\/[sq]$/i.test(target))
    .map((target) =>
      target.replace(/\0(\d+)\0/g, (_, position) => quotedValues[position]),
    )
    .some((target) => isOuterFolder(target, projectRoot));

  return isOutside;
}

function isOuterFolder(target, projectRoot) {
  const isTemporary = /^\/tmp\/.|^\$(?:env:)?(?:TEMP|TMP|TMPDIR)[\\/]./i.test(
    target,
  );

  if (isTemporary) {
    const isOwnWork = false;
    return isOwnWork;
  }

  // why: only the shell knows what another variable holds, and most name a
  // folder of the project, so only the home folder counts by its name.
  const homeTarget = target
    .replace(/^~(?=$|[\\/])/, os.homedir())
    .replace(/^\$(?:env:)?(?:HOME|USERPROFILE)\b/i, os.homedir());

  if (homeTarget.startsWith("$")) {
    const isUnknown = false;
    return isUnknown;
  }

  const driveTarget =
    process.platform === "win32"
      ? homeTarget.replace(/^\/([A-Za-z])(?=\/|$)/, "$1:/")
      : homeTarget;

  const plainTarget = driveTarget.replace(/[\\/]\*$/, "");
  const relativePath = path.relative(
    projectRoot,
    path.resolve(projectRoot, plainTarget),
  );

  const isOuter =
    relativePath === "" ||
    relativePath === ".git" ||
    relativePath.split(path.sep)[0] === ".." ||
    path.isAbsolute(relativePath);

  const isInTemporaryFolder = isWithin(os.tmpdir(), driveTarget);
  const needsOk = isOuter && !isInTemporaryFolder;
  return needsOk;
}

function isWithin(folder, target) {
  const relativePath = path.relative(folder, path.resolve(target));

  const isInside =
    relativePath !== "" &&
    relativePath.split(path.sep)[0] !== ".." &&
    !path.isAbsolute(relativePath);

  return isInside;
}

export const GuardrailActions = { listCommandActions };
