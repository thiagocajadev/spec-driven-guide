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
const COMMENT = /(^|\s)#.*$/gm;
const REDIRECTION = /\d*>{1,2}\s*\S*/g;
const CHANGE_FOLDER = /^\s*(?:cd|pushd|Set-Location)\s+(?:\/d\s+)?(\S+)\s*$/i;
const COMMAND_BREAK = /&&|\|\||[;&|\r\n]|\$\(|`/;
const LEADING_WORDS = String.raw`^\s*(?:[({]\s*)*(?:(?:sudo|then|do|else|env|time)\s+)*(?:(?:\$env:)?\w+\s*=\s*\S*\s+)*(?:&\s*)?`;
const GIT = String.raw`${LEADING_WORDS}(?:\S*[\\/])?git(?:\.exe)?(?:\s+--?\w[\w-]*(?:=\S+)?(?:\s+(?!-)\S+)??)*?\s+`;
const GITHUB = String.raw`${LEADING_WORDS}gh(?:\.exe)?\s+(?:(?:-R|--repo)[\s=]\S+\s+)?`;
const NO_WRITE = String.raw`(?!.*\s--dry-run\b)`;
const STEP_OUT = String.raw`(?!.*\s--(?:abort|quit)\b)`;

// why: to unstage loses nothing, unless the same command restores the files too.
const UNSTAGE_ONLY = String.raw`(?=.*\s(?:--staged|-S)\b)(?!.*\s(?:--worktree|-W)\b)`;

const matchGit = (form, flags) => new RegExp(`${GIT}${form}`, flags);
const matchGitHub = (form) => new RegExp(`${GITHUB}${form}`);

const PACKAGE_TOOLS = String.raw`${LEADING_WORDS}(?:(?:npm|pnpm|bun|yarn(?:\s+npm)?)(?:\.cmd)?\s+(?:-\S+\s+(?:(?!-)\S+\s+)??)*?(?:un)?publish|(?:(?:npx|bunx|pnpm|yarn)\s+)?changeset\s+publish|(?:poetry|uv)\s+publish|cargo\s+(?:publish|yank)|twine\s+upload|gem\s+push|dotnet\s+nuget\s+push)\b`;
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
        String.raw`(?:checkout|restore)\b(?!${UNSTAGE_ONLY}).*\s(?:\.|:/|\*)(?=\s|$)`,
      ),
      matchGit(String.raw`stash\s+(?:drop|clear)\b`),
      matchGit(String.raw`branch\b.*\s-\w*D`),
      matchGit(
        String.raw`branch\b(?=.*\s(?:-d|--delete)\b)(?=.*\s(?:-f|--force)\b)`,
      ),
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
  String.raw`${LEADING_WORDS}(?:rm(?=.*\s(?:-\w*r|--recursive))|(?:Remove-Item|ri|rd|rmdir|del)(?=.*\s(?:-Recurse|\/s)\b))\s+(.*)$`,
  "i",
);

/**
 * The actions a command takes, each named once. `isRunApproved` lets the closing
 * merge of an AI-Driven run through. A path is read from `workingDirectory`,
 * where the shell is, and a `cd` before it counts.
 */
function listCommandActions(
  command,
  { projectRoot, workingDirectory = projectRoot, isRunApproved = false },
) {
  const pieces = placePieces(splitCommand(command), workingDirectory);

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
    })
    .replace(COMMENT, "$1");

  const pieces = bareCommand.split(COMMAND_BREAK).map((piece) => ({
    plainText: piece.replace(/\0\d+\0/g, "_"),
    spelledText: piece,
    quotedValues,
  }));

  return pieces;
}

function placePieces(pieces, workingDirectory) {
  let folder = workingDirectory;

  const placedPieces = pieces.map((piece) => {
    const placedPiece = { ...piece, folder };
    const [, target] = piece.spelledText.match(CHANGE_FOLDER) ?? [];

    if (
      target !== undefined &&
      !/^\$(?!(?:env:)?(?:TEMP|TMP|TMPDIR|HOME|USERPROFILE)\b)/i.test(target)
    ) {
      folder = path.resolve(folder, spellPath(target, piece.quotedValues));
    }

    return placedPiece;
  });

  return placedPieces;
}

function deletesOutside({ spelledText, quotedValues, folder }, projectRoot) {
  const [, targetsText] =
    spelledText.replace(REDIRECTION, "").match(RECURSIVE_DELETE) ?? [];

  if (targetsText === undefined) {
    const isOtherCommand = false;
    return isOtherCommand;
  }

  const isOutside = targetsText
    .split(/\s+/)
    .filter((target) => target !== "" && !/^-|^\/[sq]$/i.test(target))
    .map((target) => restoreQuotes(target, quotedValues))
    .some((target) => isOuterFolder(target, { projectRoot, folder }));

  return isOutside;
}

function restoreQuotes(target, quotedValues) {
  const restoredTarget = target.replace(
    /\0(\d+)\0/g,
    (_, position) => quotedValues[position],
  );

  return restoredTarget;
}

function isOuterFolder(target, { projectRoot, folder }) {
  // why: only the shell knows what another variable holds, and most name a
  // folder of the project, so only the home folder counts by its name.
  const driveTarget = spellPath(target, []);

  if (driveTarget.startsWith("$")) {
    const isUnknown = false;
    return isUnknown;
  }

  const plainTarget = driveTarget.replace(/(?:^|[\\/])\*$/, "");
  const fullTarget = path.resolve(folder, plainTarget);
  const relativePath = path.relative(projectRoot, fullTarget);

  const isOuter =
    relativePath === "" ||
    relativePath === ".git" ||
    relativePath.split(path.sep)[0] === ".." ||
    path.isAbsolute(relativePath);

  const isInTemporaryFolder = isWithin(os.tmpdir(), fullTarget);
  const needsOk = isOuter && !isInTemporaryFolder;
  return needsOk;
}

/** The path as Node reads it: quotes back, and the home, the temporary folder and the drive named. */
function spellPath(target, quotedValues) {
  const homeTarget = restoreQuotes(target, quotedValues)
    .replace(/^~(?=$|[\\/])/, os.homedir())
    .replace(/^\$(?:env:)?(?:HOME|USERPROFILE)\b/i, os.homedir())
    .replace(
      /^(?:\/tmp|\$(?:env:)?(?:TEMP|TMP|TMPDIR))(?=$|[\\/])/i,
      os.tmpdir(),
    );

  const spelledPath =
    process.platform === "win32"
      ? homeTarget.replace(/^\/([A-Za-z])(?=\/|$)/, "$1:/")
      : homeTarget;

  return spelledPath;
}

function isWithin(folder, target) {
  const relativePath = path.relative(folder, target);

  const isInside =
    relativePath !== "" &&
    relativePath.split(path.sep)[0] !== ".." &&
    !path.isAbsolute(relativePath);

  return isInside;
}

export const GuardrailActions = { listCommandActions };
