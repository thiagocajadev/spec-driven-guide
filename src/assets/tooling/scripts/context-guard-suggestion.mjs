/**
 * context-guard-suggestion: the line that offers the context-guard hook.
 *
 * The kit wires nothing by default, so a project gains the reminder about long
 * conversations only if someone tells the developer it exists. `check-update`
 * prints this line at session start, and the agent offers the hook.
 *
 * It speaks only where the hook works and the answer is still open: inside
 * Claude Code, in an installed project, between cycles, with the hook in no
 * settings file Claude Code reads, and with no refusal recorded as
 * `context-guard: declined` under `## Mode` of `session.md`, which is local to
 * the developer.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";

import { SessionMode } from "./session-mode.mjs";
import { TextFile } from "./text-file.mjs";

const HOOK_FILE = "context-guard.mjs";
const DECLINED_LINE = /^context-guard: declined\b/;
const SUGGESTION =
  "Suggestion: the context-guard hook is off. It has you save the checkpoint before a long conversation compacts, and read it back after. Offer it before the first task and wire it only on a yes: `.ai/kit/tooling/recipes/context-guard.md`, Activate context-guard hook. On a no, write `context-guard: declined, <date>` under `## Mode` in `.ai/backlog/session.md`.";
const NO_SUGGESTION = [];

/**
 * why: the line rides on the update check, which never blocks a session, so a
 * settings file that cannot be read ends as no suggestion.
 */
function suggest({ projectRoot, environment }) {
  try {
    const isOpen = isOfferOpen({ projectRoot, environment });

    const suggestionLines = isOpen ? [SUGGESTION] : NO_SUGGESTION;
    return suggestionLines;
  } catch {
    return NO_SUGGESTION;
  }
}

function isOfferOpen({ projectRoot, environment }) {
  const isClaudeCode = environment.CLAUDECODE === "1";

  if (projectRoot === null || !isClaudeCode) {
    const hasNoUse = false;
    return hasNoUse;
  }

  const isSettled =
    SessionMode.isTaskInProgress(projectRoot) ||
    SessionMode.hasModeLine(projectRoot, DECLINED_LINE) ||
    isHookWired({ projectRoot, environment });

  const isOpen = !isSettled;
  return isOpen;
}

function isHookWired({ projectRoot, environment }) {
  const userDirectory =
    environment.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");

  const settingsPaths = [
    path.join(projectRoot, ".claude", "settings.json"),
    path.join(projectRoot, ".claude", "settings.local.json"),
    path.join(userDirectory, "settings.json"),
  ];

  const isWired = settingsPaths.some(
    (settingsPath) =>
      fileSystem.existsSync(settingsPath) &&
      TextFile.read(settingsPath).includes(HOOK_FILE),
  );

  return isWired;
}

export const ContextGuardSuggestion = { suggest };
