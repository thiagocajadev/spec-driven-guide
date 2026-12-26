/**
 * line-endings: one line ending per project, declared in the repository.
 *
 * Without a declaration each machine's git config decides, and a Windows
 * checkout with `core.autocrlf` turns every text file into CRLF while Linux and
 * macOS keep LF. `init` and `update` close that gap: a project that declares
 * nothing gets a managed block in `.gitattributes` with LF, built from the
 * kit's own sample, and an `.editorconfig` when it has none. A project that
 * already declares an ending in `.gitattributes` keeps it, legacy CRLF
 * included, and the kit writes nothing. One declared only in `.editorconfig`
 * gets the block with that same ending, so git enforces what the team chose.
 * The chosen ending is recorded in `.ai/backlog/context.md`, where the agent
 * reads it, unless the developer already wrote one there.
 *
 * The audit reads the result from `git ls-files --eol` and only warns: the
 * renormalize commit and the refresh of a working copy are the developer's.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { FsUtils } from "../core/fs-utils.mjs";

const { getDirname, listFoldersAbove } = FsUtils;

const __dirname = getDirname(import.meta.url);
const SAMPLES_DIR = path.join(
  __dirname,
  "../../..",
  "assets",
  "tooling",
  "line-endings",
);

const GITATTRIBUTES_SAMPLE = path.join(SAMPLES_DIR, "sdg.gitattributes");
const EDITORCONFIG_SAMPLE = path.join(SAMPLES_DIR, "sdg.editorconfig");
const GITATTRIBUTES_FILE = ".gitattributes";
const EDITORCONFIG_FILE = ".editorconfig";
const CONTEXT_FILE = path.join(".ai", "backlog", "context.md");

const BLOCK_START = "# >>> spec-driven-guide, managed block";
const BLOCK_END = "# <<< spec-driven-guide";
const BLOCK_NOTE =
  "# Rewritten whole on every init. Declare `* text=auto eol=crlf` outside the markers to keep CRLF.";

const DEFAULT_EOL = "lf";
const ALL_FILES_EOL = /^\*[ \t]+(?:.*[ \t])?eol=(lf|crlf)\b/gm;
const SAMPLE_ALL_FILES_LINE = /^\*[ \t]+text=auto[ \t]+eol=lf[ \t]*$/m;
const EDITOR_SECTION = /^\s*\[(.*)\]\s*$/;
const EDITOR_ROOT = /^\s*root\s*=\s*true\s*$/im;
const EDITOR_EOL = /^\s*end_of_line\s*=\s*(lf|crlf)\s*$/i;
const CONTEXT_EOL_LINE = /^eol:.*$/m;
const KIT_CONTEXT_EOL =
  /^eol:\s*(?:\[.*|`?undeclared`?\s*|`(?:lf|crlf)`, declared by `\.gitattributes`\. Write in that ending.*)$/;
const COMMANDS_HEADING = /^## Commands\s*$/m;
const NEXT_HEADING = /\n## /;
const LEADING_LINE_BREAK = /^\n/;
const LEADING_BLANK_LINES = /^(?:[ \t]*\n)+/;
const ATTRIBUTE_EOL = /\beol=(lf|crlf)\b/;
const LS_FILES_ENTRY = /^i\/(\S+)\s+w\/(\S*)\s+attr\/(.*?)\s*\t(.+)$/;
const GIT_OUTPUT_LIMIT = 64 * 1024 * 1024;

const SOURCE = Object.freeze({
  gitattributes: "gitattributes",
  editorconfig: "editorconfig",
  default: "default",
});

function writeLineEndings(targetDirectory) {
  const gitattributesPath = path.join(targetDirectory, GITATTRIBUTES_FILE);
  const editorconfigPath = path.join(targetDirectory, EDITORCONFIG_FILE);

  const foldersAbove = listFoldersAbove(targetDirectory);
  const editorconfigs = [targetDirectory, ...foldersAbove]
    .map((folder) => readOptionalText(path.join(folder, EDITORCONFIG_FILE)))
    .filter((text) => text !== null);

  const plan = planLineEndings({
    gitattributesText: readOptionalText(gitattributesPath),
    editorconfigText: joinEditorconfigs(editorconfigs),
    inheritedEol: readInheritedEol(foldersAbove),
  });

  writeGitattributes(gitattributesPath, plan);

  if (editorconfigs.length === 0) {
    writeDefaultEditorconfig(editorconfigPath, plan);
  }

  writeContextEol(path.join(targetDirectory, CONTEXT_FILE), plan.eol);

  return plan;
}

// why: an editor reads the files from the nearest up to one that says it is the
// root, and the nearest wins. The last text is the one read last here.
function joinEditorconfigs(nearestFirst) {
  const rootIndex = nearestFirst.findIndex((text) => EDITOR_ROOT.test(text));
  const readTexts =
    rootIndex === -1 ? nearestFirst : nearestFirst.slice(0, rootIndex + 1);

  const joinedText = readTexts.toReversed().join("\n");
  return joinedText;
}

function readInheritedEol(foldersAbove) {
  const inheritedEol =
    foldersAbove
      .map((folder) => readOptionalText(path.join(folder, GITATTRIBUTES_FILE)))
      .map((text) => readGitattributesEol(text ?? ""))
      .find((eol) => eol !== null) ?? null;

  return inheritedEol;
}

/**
 * why: the developer's own declaration in `.gitattributes` always wins, so a
 * project that must stay on CRLF says so once, outside the markers, and the
 * kit stops writing its block. `.editorconfig` is read second because only
 * git decides what a checkout holds; the editor setting is honored, not
 * trusted to enforce itself. A declaration of a folder above counts as theirs,
 * unless the block is already here: taking it out would change every file.
 */
function planLineEndings({
  gitattributesText,
  editorconfigText,
  inheritedEol = null,
}) {
  const developerBody = removeManagedBlock(gitattributesText ?? "")
    .replace(LEADING_BLANK_LINES, "")
    .trimEnd();

  const hasKitBlock = (gitattributesText ?? "").includes(BLOCK_START);
  const gitattributesEol =
    readGitattributesEol(developerBody) ?? (hasKitBlock ? null : inheritedEol);

  if (gitattributesEol !== null) {
    const developerPlan = {
      eol: gitattributesEol,
      source: SOURCE.gitattributes,
      developerBody,
      hasBlock: false,
    };

    return developerPlan;
  }

  const editorconfigEol = readEditorconfigEol(editorconfigText ?? "");

  const kitPlan = {
    eol: editorconfigEol ?? DEFAULT_EOL,
    source: editorconfigEol === null ? SOURCE.default : SOURCE.editorconfig,
    developerBody,
    hasBlock: true,
  };

  return kitPlan;
}

/**
 * why: git applies the last rule that matches a path, so of two `*` lines the
 * later one is the project's ending.
 */
function readGitattributesEol(gitattributesText) {
  const declarations = [...gitattributesText.matchAll(ALL_FILES_EOL)];
  const lastDeclaration = declarations.at(-1);

  const gitattributesEol =
    lastDeclaration === undefined ? null : lastDeclaration[1];

  return gitattributesEol;
}

/**
 * why: only the `[*]` section speaks for every file; an `end_of_line` under
 * `[*.bat]` is the exception the sample itself carries, not the project's
 * choice.
 */
function readEditorconfigEol(editorconfigText) {
  let isAllFilesSection = false;
  let editorconfigEol = null;

  for (const line of editorconfigText.split("\n")) {
    const section = line.match(EDITOR_SECTION);

    if (section !== null) {
      isAllFilesSection = section[1].trim() === "*";
    } else if (isAllFilesSection && EDITOR_EOL.test(line)) {
      editorconfigEol = line.match(EDITOR_EOL)[1].toLowerCase();
    }
  }

  return editorconfigEol;
}

function renderManagedBlock(eol) {
  const sampleLines = TextFile.read(GITATTRIBUTES_SAMPLE).trim().split("\n");
  const firstRuleIndex = sampleLines.findIndex(isRuleLine);
  const rules = sampleLines
    .slice(firstRuleIndex)
    .join("\n")
    .replace(SAMPLE_ALL_FILES_LINE, `* text=auto eol=${eol}`);

  const managedBlock = [BLOCK_START, BLOCK_NOTE, "", rules, "", BLOCK_END].join(
    "\n",
  );

  return managedBlock;
}

/**
 * why: the sample opens with a comment that tells a person how to copy it,
 * which means nothing inside the block; the rules and their own comments
 * start at the first line that is neither.
 */
function isRuleLine(line) {
  const isRule = line.trim() !== "" && !line.startsWith("#");
  return isRule;
}

function removeManagedBlock(content) {
  const startIndex = content.indexOf(BLOCK_START);
  if (startIndex === -1) {
    return content;
  }

  // why: a start marker whose end was edited away keeps what follows it; only
  // the marker goes, so no developer line is lost on the next run.
  const endIndex = content.indexOf(BLOCK_END, startIndex);
  const afterBlock =
    endIndex === -1
      ? content
          .slice(startIndex + BLOCK_START.length)
          .replace(LEADING_LINE_BREAK, "")
      : content.slice(endIndex + BLOCK_END.length);

  const strippedContent = `${content.slice(0, startIndex)}${afterBlock}`;
  return strippedContent;
}

/**
 * why: git applies the last rule that matches a path, so the block comes first
 * and every rule of the developer wins over it.
 */
function composeGitattributes(plan) {
  const parts = [
    plan.hasBlock ? renderManagedBlock(plan.eol) : "",
    plan.developerBody,
  ];

  const body = parts.filter((part) => part.length > 0).join("\n\n");

  const gitattributesText = body.length > 0 ? `${body}\n` : "";
  return gitattributesText;
}

/**
 * why: a project that declares its own ending owns the whole file; the kit
 * writes it only to add its block or to take one back, never to tidy a
 * missing final newline or a blank line that is the developer's.
 */
function writeGitattributes(gitattributesPath, plan) {
  const existingText = readOptionalText(gitattributesPath);
  const hasKitBlock = existingText?.includes(BLOCK_START) ?? false;

  if (!plan.hasBlock && !hasKitBlock) {
    return;
  }

  const nextText = composeGitattributes(plan);

  if (nextText === (existingText ?? "")) {
    return;
  }

  TextFile.rewrite(gitattributesPath, nextText);
}

/**
 * why: an `.editorconfig` carries a team's indentation and charset rules, which
 * are not the kit's to rewrite. The sample is written only where none exists
 * and the project had no ending of its own.
 */
function writeDefaultEditorconfig(editorconfigPath, plan) {
  if (plan.source !== SOURCE.default) {
    return;
  }

  const sampleLines = TextFile.read(EDITORCONFIG_SAMPLE).split("\n");

  const settings = sampleLines.slice(sampleLines.indexOf("root = true"));

  TextFile.write(editorconfigPath, settings.join("\n"));
}

function writeContextEol(contextPath, eol) {
  if (!fileSystem.existsSync(contextPath)) {
    return;
  }

  const contextText = TextFile.read(contextPath);
  const recordedText = recordContextEol(contextText, eol);

  if (recordedText === contextText) {
    return;
  }

  TextFile.rewrite(contextPath, recordedText);
}

/**
 * why: a value the developer wrote is theirs; the kit fills only the template
 * placeholder, `undeclared`, or the line it wrote itself, which follows the
 * project when its ending changes. A brief from before the line existed gets it at
 * the end of `## Commands`, which is where Phase TEST reads the commands.
 */
function recordContextEol(contextText, eol) {
  const eolLine = `eol: \`${eol}\`, declared by \`.gitattributes\`. Write in that ending and never add code that converts between endings.`;
  const currentLine = contextText.match(CONTEXT_EOL_LINE);

  if (currentLine !== null) {
    const isKitOwned = KIT_CONTEXT_EOL.test(currentLine[0]);
    const recordedText = isKitOwned
      ? contextText.replace(CONTEXT_EOL_LINE, eolLine)
      : contextText;

    return recordedText;
  }

  const recordedText = appendToCommands(contextText, eolLine);
  return recordedText;
}

function appendToCommands(contextText, line) {
  const headingMatch = contextText.match(COMMANDS_HEADING);
  if (headingMatch === null) {
    return contextText;
  }

  const afterHeading = headingMatch.index + headingMatch[0].length;
  const nextHeadingOffset = contextText
    .slice(afterHeading)
    .search(NEXT_HEADING);

  const sectionEnd =
    nextHeadingOffset === -1
      ? contextText.trimEnd().length
      : afterHeading + nextHeadingOffset;

  const section = contextText.slice(0, sectionEnd).trimEnd();

  const appendedText = `${section}\n${line}\n${contextText.slice(sectionEnd)}`;
  return appendedText;
}

function checkLineEndings(projectRoot) {
  const outcome = spawnSync("git", ["ls-files", "--eol"], {
    cwd: projectRoot,
    encoding: "utf8",
    maxBuffer: GIT_OUTPUT_LIMIT,
  });

  if (outcome.status !== 0) {
    const notRepository = {
      isFailure: false,
      isSkipped: true,
      reason: "skipped: not a git repository",
    };

    return notRepository;
  }

  const gitattributesText =
    readOptionalText(path.join(projectRoot, GITATTRIBUTES_FILE)) ?? "";

  const verdict = judgeLineEndings({
    declaredEol:
      readGitattributesEol(gitattributesText) ??
      readInheritedEol(listFoldersAbove(projectRoot)),
    lsFilesOutput: outcome.stdout,
  });

  return verdict;
}

/**
 * why: each gap has its own fix and its own owner. An undeclared project
 * needs `update`; files stored in CRLF need one renormalize commit, which the
 * developer approves; a working copy still in the old ending needs a fresh
 * checkout on this machine only. None of them is a broken gate, so each warns
 * with the command that closes it and leaves the exit code alone.
 */
function judgeLineEndings({ declaredEol, lsFilesOutput }) {
  if (declaredEol === null) {
    const undeclared = {
      isFailure: false,
      isWarning: true,
      reason:
        "undeclared: each machine's git config decides; run `npx spec-driven-guide update` to declare LF in .gitattributes",
    };

    return undeclared;
  }

  const entries = parseLsFiles(lsFilesOutput);
  const storedCrlf = entries.filter(isStoredCrlf).length;
  const staleCopies = entries.filter(isStaleWorkingCopy).length;

  if (storedCrlf > 0) {
    const needsRenormalize = {
      isFailure: false,
      isWarning: true,
      reason: `${eolName(declaredEol)} declared, ${storedCrlf} file(s) stored in CRLF: commit \`git add --renormalize .\` alone`,
    };

    return needsRenormalize;
  }

  if (staleCopies > 0) {
    const needsRefresh = {
      isFailure: false,
      isWarning: true,
      reason: `${eolName(declaredEol)} declared, ${staleCopies} file(s) in this working copy differ: on a clean tree run \`git rm --cached -r . -q\` then \`git reset --hard\``,
    };

    return needsRefresh;
  }

  const consistent = {
    isFailure: false,
    reason: `${eolName(declaredEol)}, declared by .gitattributes`,
  };

  return consistent;
}

function parseLsFiles(lsFilesOutput) {
  const entries = lsFilesOutput
    .split("\n")
    .map((line) => line.match(LS_FILES_ENTRY))
    .filter((match) => match !== null)
    .map(([, index, workingCopy, attributes]) => ({
      index,
      workingCopy,
      attributes,
    }));

  return entries;
}

function isStoredCrlf(entry) {
  const isTextByAttribute = !entry.attributes.includes("-text");
  const isCrlfInIndex = entry.index === "crlf" || entry.index === "mixed";

  const isStored = isTextByAttribute && isCrlfInIndex;
  return isStored;
}

function isStaleWorkingCopy(entry) {
  const declared = entry.attributes.match(ATTRIBUTE_EOL);
  const isOnDisk = entry.workingCopy === "lf" || entry.workingCopy === "crlf";

  const isStale =
    declared !== null && isOnDisk && entry.workingCopy !== declared[1];

  return isStale;
}

function eolName(eol) {
  const name = eol.toUpperCase();
  return name;
}

function readOptionalText(filePath) {
  if (!fileSystem.existsSync(filePath)) {
    const missingText = null;
    return missingText;
  }

  const text = TextFile.read(filePath);
  return text;
}

export const LineEndings = {
  writeLineEndings,
  planLineEndings,
  renderManagedBlock,
  composeGitattributes,
  recordContextEol,
  checkLineEndings,
  judgeLineEndings,
};
