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

const RECLAIMED_LINES = [
  ...MANAGED_BLOCKS.flatMap((block) => [block.header, ...block.entries]),
  ...LEGACY_GITIGNORE_LINES,
];

/**
 * Writes the SDG-managed block into .gitignore. Everything outside the two
 * markers belongs to the developer and survives untouched; everything the CLI
 * ever emitted loose is reclaimed into the block, so an entry the canon drops
 * stops being ignored instead of lingering forever.
 */
function writeGitignore(targetDirectory) {
  const gitignorePath = path.join(targetDirectory, ".gitignore");

  const existingContent = fileSystem.existsSync(gitignorePath)
    ? TextFile.read(gitignorePath)
    : "";

  const developerBody = extractDeveloperBody(existingContent);
  const managedBlock = renderManagedBlock();

  const separator = developerBody.length > 0 ? "\n\n" : "";
  const content = `${developerBody}${separator}${managedBlock}\n`;

  if (content === existingContent) {
    return;
  }

  TextFile.write(gitignorePath, content, TextFile.readFormat(gitignorePath));
}

function extractDeveloperBody(existingContent) {
  const withoutBlock = removeManagedBlock(existingContent);

  const keptLines = withoutBlock
    .split("\n")
    .filter((line) => !RECLAIMED_LINES.includes(line.trim()));

  const collapsedBody = keptLines.join("\n").replace(/\n{3,}/g, "\n\n");
  const developerBody = collapsedBody.trim();
  return developerBody;
}

function removeManagedBlock(existingContent) {
  const startIndex = existingContent.indexOf(MANAGED_BLOCK_START);

  if (startIndex === -1) {
    return existingContent;
  }

  const beforeBlock = existingContent.slice(0, startIndex);
  const endIndex = existingContent.indexOf(MANAGED_BLOCK_END, startIndex);

  if (endIndex === -1) {
    return beforeBlock;
  }

  const afterBlock = existingContent.slice(endIndex + MANAGED_BLOCK_END.length);
  const strippedContent = `${beforeBlock}${afterBlock}`;
  return strippedContent;
}

function renderManagedBlock() {
  const sections = MANAGED_BLOCKS.map((block) =>
    [block.header, ...block.entries].join("\n"),
  );

  const blockLines = [
    MANAGED_BLOCK_START,
    "# Rewritten whole on every init. Lines outside the markers are yours.",
    "",
    sections.join("\n\n"),
    "",
    MANAGED_BLOCK_END,
  ];

  const managedBlock = blockLines.join("\n");
  return managedBlock;
}

export const GitignoreBlock = {
  writeGitignore,
};
