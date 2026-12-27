/**
 * Gitignore Block: writes the lines of the kit in `.gitignore`, and keeps the ones
 * the developer wrote.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

const MANAGED_BLOCK_START = "# >>> spec-driven-guide, managed block";
const MANAGED_BLOCK_END = "# <<< spec-driven-guide";

/**
 * The block is rewritten whole on every run, which is what lets an entry be
 * retired as easily as added. The kit is written by the CLI and committed by
 * the project, so a fresh clone runs its hooks with no restore and a kit change
 * shows in the pull request that makes it. `.ai/kit/` is deliberately not a
 * reclaimed line: one the developer writes outside the markers survives, and
 * is how a project keeps the kit out of git. Inside the backlog only the
 * session pointer and the blast-radius map are volatile; the task queue,
 * context, stack, learned and troubleshoot stay versioned as team knowledge.
 */
/**
 * why: `.env.*` alone also ignores `.env.example`, the one env file a project
 * commits on purpose, and since the block is written last it overrides any
 * negation the developer put above it. The negation ships inside the block.
 */
const MANAGED_BLOCKS = [
  {
    header: "# Environment: never commit secrets",
    entries: [".env", ".env.*", "!.env.example"],
  },
  {
    header: "# AI artifacts: session state, not project logic",
    entries: [
      ".ai/backlog/session.md",
      ".ai/backlog/impact-map.md",
      "tmp/",
      "temp/",
    ],
  },
];

/**
 * why: no vendor directory belongs in the block above, and `.claude/` was the
 * exception that proved the rule wrong. It holds `settings.json`, `commands/`
 * and `agents/`, which the developer writes and the team shares, so the blanket
 * entry discarded them the way the pre-v6 `.ai/backlog/` line discarded team
 * knowledge. `.cursor/` and `.kiro/` were spared on the same grounds. SDG
 * installs `.ai/` and takes no position on any other tool's directory.
 */

/**
 * why: `.ai/backlog/` was emitted before the volatility policy, and left in the
 * body it keeps learned.md and troubleshoot.md out of git in every project
 * installed before v6. `.ai/backlog/tasks.md` joins it for the opposite reason:
 * the queue and its record are durable now, and only the session pointer moved
 * out, so a line this block emitted for eight majors has to be taken back or it
 * keeps discarding what the split just made worth versioning. The two em dash
 * headers are stored data from before the punctuation sweep, kept for the same
 * reason the legacy sentinels of `instruction-assembler-names.mjs` are.
 * `.ai/last-prompt.md` joins them because the feature that wrote it was removed in v3 and the entry outlived it by six
 * majors, ignoring a file nothing has produced since.
 */
const LEGACY_GITIGNORE_LINES = [
  "# Environment — never commit secrets",
  "# AI artifacts — session state, not project logic",
  ".ai/backlog/",
  ".ai/backlog/tasks.md",
  ".ai/last-prompt.md",
  "# Runtime scratch: the harness writes it, the repository never carries it",
  ".claude/",
];

const BLOCK_LINES = MANAGED_BLOCKS.flatMap((block) => [
  block.header,
  ...block.entries,
]);
const RECLAIMED_LINES = [...BLOCK_LINES, ...LEGACY_GITIGNORE_LINES];
const GUIDE_HEADERS = RECLAIMED_LINES.filter((line) => line.startsWith("#"));

const BLOCK_NOTE =
  "# Rewritten whole on every init. Lines outside the markers are yours.";

/**
 * Writes the SDG-managed block into .gitignore. Everything outside the two
 * markers belongs to the developer and survives untouched. What the CLI once
 * emitted loose is reclaimed only while the file has no block yet and still
 * carries a header the CLI wrote: from then on, a line outside the block is one
 * the developer wrote.
 */
function writeGitignore(targetDirectory) {
  const gitignorePath = path.join(targetDirectory, ".gitignore");

  const existingContent = fileSystem.existsSync(gitignorePath)
    ? TextFile.read(gitignorePath)
    : "";

  const developerBody = extractDeveloperBody(existingContent);
  const managedBlock = renderManagedBlock(developerBody);

  const separator = developerBody.length > 0 ? "\n\n" : "";
  const content = `${developerBody}${separator}${managedBlock}\n`;

  if (content === existingContent) {
    return;
  }

  TextFile.rewrite(gitignorePath, content);
}

function extractDeveloperBody(existingContent) {
  const hasBlock = existingContent.includes(MANAGED_BLOCK_START);

  const ownContent = hasBlock
    ? removeManagedBlock(existingContent)
    : dropLooseLines(existingContent);

  const developerBody = ownContent.replace(/\n{3,}/g, "\n\n").trim();
  return developerBody;
}

/**
 * why: `.claude/` and `.ai/backlog/` are lines a developer writes too, and a
 * project that never had the guide lost them with no message. A header of the
 * guide is the proof that it wrote there; with none, the file stays whole.
 */
function dropLooseLines(existingContent) {
  const lines = existingContent.split("\n");
  const isGuideWritten = lines.some((line) =>
    GUIDE_HEADERS.includes(line.trim()),
  );

  if (!isGuideWritten) {
    return existingContent;
  }

  const keptLines = lines.filter(
    (line) => !RECLAIMED_LINES.includes(line.trim()),
  );

  const keptContent = keptLines.join("\n");
  return keptContent;
}

function removeManagedBlock(existingContent) {
  const startIndex = existingContent.indexOf(MANAGED_BLOCK_START);

  if (startIndex === -1) {
    return existingContent;
  }

  const beforeBlock = existingContent.slice(0, startIndex);
  const endIndex = existingContent.indexOf(MANAGED_BLOCK_END, startIndex);

  if (endIndex === -1) {
    const openContent = `${beforeBlock}${dropOpenBlock(existingContent.slice(startIndex))}`;
    return openContent;
  }

  const afterBlock = existingContent.slice(endIndex + MANAGED_BLOCK_END.length);
  const strippedContent = `${beforeBlock}${afterBlock}`;
  return strippedContent;
}

/**
 * why: a merge or a hand edit can take the end marker away, and what follows the
 * block may be the only line that keeps a secret out of git. So the lines of
 * the block go one by one, up to the first that is not its own. A line only an
 * earlier release wrote stays: the developer may have written it too.
 */
function dropOpenBlock(openBlock) {
  const lines = openBlock.split("\n");
  const blockLines = [MANAGED_BLOCK_START, BLOCK_NOTE, "", ...BLOCK_LINES];

  const firstOwnIndex = lines.findIndex(
    (line) => !blockLines.includes(line.trim()),
  );

  const developerLines = firstOwnIndex === -1 ? [] : lines.slice(firstOwnIndex);

  const developerText = developerLines.join("\n");
  return developerText;
}

function renderManagedBlock(developerBody) {
  const sections = MANAGED_BLOCKS.map(({ header, entries }) => {
    const writtenEntries = entries.filter(
      (entry) => !isFolderKept(entry, developerBody),
    );

    const section = [header, ...writtenEntries].join("\n");
    return section;
  });

  const blockLines = [
    MANAGED_BLOCK_START,
    BLOCK_NOTE,
    "",
    sections.join("\n\n"),
    "",
    MANAGED_BLOCK_END,
  ];

  const managedBlock = blockLines.join("\n");
  return managedBlock;
}

/**
 * why: git cannot bring back a file under a folder that is ignored, so a folder
 * the developer keeps a file of (`!tmp/keep.txt`) stays out of the block.
 */
function isFolderKept(entry, developerBody) {
  const isKept =
    entry.endsWith("/") &&
    developerBody
      .split("\n")
      .some((line) =>
        line.trim().replace(/^!\/?/, "!").startsWith(`!${entry}`),
      );

  return isKept;
}

export const GitignoreBlock = {
  writeGitignore,
};
