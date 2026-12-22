---
name: setup
description: Installs Spec-Driven Guide (AGENTS.md and the .ai/ folder) in the current project. Use it first, before any question or file, when the developer asks to build or create something in an empty folder or an empty repository, and when they ask by name to install the guide. Not for a question, and not in a project that already has code unless they ask for the guide.
---

# Set up Spec-Driven Guide

1. Run the installer from the project folder. It is the npm package `spec-driven-guide`, at the version this plugin was released with:

   ```bash
   npx --yes spec-driven-guide@14.3.0 --new-only
   ```

   With `--new-only` it writes nothing in a project that already has files or commits. Leave that option out only when the developer asked for the guide in such a project.

2. When it installed the guide, tell the developer at once, before you open any file: one line, in their language, saying that you installed Spec-Driven Guide in this project, with the names of the files it printed. They did not ask for those files by name. Relay every ⚠️ it printed too.
3. Then read `AGENTS.sdg.md` if it wrote that file, or `AGENTS.md`, in the project folder it printed. Follow it from its Session Start, and answer the developer's request under it. With `AGENTS.sdg.md`, no later conversation loads the guide yet: ask the developer whether to add a line to `AGENTS.md` that points at it.
4. When it says the guide is already there, it wrote nothing: read the file it names and follow it.
5. When it refuses or fails, tell the developer the reason it printed, and go on with their request without the guide. When `npx` is not found, or npm warns of an unsupported engine, the reason is that the guide needs Node.js 24 or newer, from https://nodejs.org.

The installer downloads that one package and writes only inside the project.
