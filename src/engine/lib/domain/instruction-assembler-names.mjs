/**
 * Router Names: the root files the assembler writes or reads, and the marks that
 * tell a file of the kit from one the developer wrote.
 */

// Ownership markers: the canonical title line each generated file always
// carries. Their absence means the developer wrote the file, so we leave it.
const AGENTS_SENTINEL = "# Staff Engineer: Governance Command Center";

/**
 * why: both titles carried an em dash until the punctuation sweep replaced it.
 * A project installed before that release still holds the old line on disk, and
 * matching only the current sentinel would read it as a file the developer
 * wrote, emitting a sidecar instead of the update the developer asked for.
 * The em dash below is stored data, not prose, and stays for that reason.
 */
const LEGACY_SENTINELS = ["# Staff Engineer — Governance Command Center"];

/**
 * why: earlier releases wrote a `CLAUDE.md` whose only job was `@AGENTS.md`.
 * Claude Code now reads `AGENTS.md` itself, but only while no `CLAUDE.md`
 * exists, so the pointer the CLI left behind is what would stand between them.
 * These titles identify that pointer for removal; nothing writes them anymore.
 */
const CLAUDE_POINTER_SENTINELS = [
  "# SDG Agents: Claude Code Governance",
  "# SDG Agents — Claude Code Governance",
];
const AGENTS_NAME = "AGENTS.md";
const AGENTS_SIDECAR_NAME = "AGENTS.sdg.md";

export const RouterNames = {
  AGENTS_SENTINEL,
  LEGACY_SENTINELS,
  CLAUDE_POINTER_SENTINELS,
  AGENTS_NAME,
  AGENTS_SIDECAR_NAME,
};
