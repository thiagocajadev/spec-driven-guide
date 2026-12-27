/**
 * Adapter Catalog: the apps the guardrails hook was tried in. An app enters here
 * once an agent of it ran the hook, never from its documentation alone.
 *
 * This folder is the one place where the guide names an app in code
 * (`no-harness-coupling.test.mjs`).
 */

import { ClaudeCodeAdapter } from "./claude-code.mjs";
import { CodexAdapter } from "./codex.mjs";

const ADAPTERS = [ClaudeCodeAdapter, CodexAdapter];

function findAdapter(appName) {
  const adapter = ADAPTERS.find(({ name }) => name === appName);
  return adapter;
}

export const AdapterCatalog = { ADAPTERS, findAdapter };
