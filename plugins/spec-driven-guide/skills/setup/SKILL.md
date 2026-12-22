---
name: setup
description: Installs Spec-Driven Guide (AGENTS.md and the .ai/ folder) in the current project. Use it first, before any question or file, when the developer asks to build or create something in an empty folder or an empty repository, and when they ask by name to install the guide. Not for a question, and not in a project that already has code unless they ask for the guide.
---

# Set up Spec-Driven Guide

1. Run the installer from the project folder:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/install.mjs"
   ```

   Add `--existing` only when the developer asked for the guide in a project that already has files or commits.

2. When it installed the guide, tell the developer at once, before you open any file: one line, in their language, saying that you installed Spec-Driven Guide in this project, with the names of the files it printed. They did not ask for those files by name. Relay every ⚠️ it printed too.
3. Then read the router file it names, follow it from its Session Start, and answer the developer's request under it.
4. When it says the guide is already there, read the router file it names and follow it.
5. When it refuses, tell the developer the reason it printed, and go on with their request without the guide. When `node` is not found, the reason is that the guide needs Node.js, from https://nodejs.org.

The installer writes only inside the project and downloads nothing.
