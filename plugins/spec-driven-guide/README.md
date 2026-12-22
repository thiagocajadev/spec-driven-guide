# Spec-Driven Guide

Install this plugin once, and every new project you start in Claude Code gets [Spec-Driven Guide](https://specdrivenguide.org): the agent shows you what it will build and waits for your approval before it writes code.

- **Spec Lane**, for features and critical changes: a specification, a plan, the code, the tests and the commit, with your approval along the way.
- **Fast Lane**, for routine changes: one short brief, one approval.

## Install

In Claude Code, 2.1.277 or newer:

```text
/plugin install spec-driven-guide --marketplace thiagocajadev/spec-driven-guide
```

## Try it

Open an empty folder in Claude Code and ask for what you want:

- "Build me a page that lists my recipes"
- "Create a small tool that renames my photos by date"
- "Install the spec-driven guide in this project"

The third one is how you add the guide to a project that already has files. Without it, the plugin leaves that project alone.

You can also call it by name: `/spec-driven-guide:setup`.

## What it runs and writes

- The plugin is text: one skill, with no script. The skill has the agent run the npm package `spec-driven-guide` with `npx`, at the exact version of the plugin. It needs Node.js 24 or newer and writes only inside the project.
- It writes `AGENTS.md` and the `.ai/` folder, and adds a block to `.gitignore`. It also adds a block to `.gitattributes`, unless that file already declares the line endings. A project with no `.editorconfig` gets one with that block.
- If you have your own `AGENTS.md`, it stays as it is, and the guide goes to `AGENTS.sdg.md` beside it. The agent does not read that file on its own: merge it into yours, or add a line there that points at it.
- In a project with a `package.json`, it also adds `scripts/bump.mjs` and a `bump` script, unless you have a script named `bump`, `release` or `version`. If the project uses Husky as well, `.husky/pre-push` runs `npm test` before each push.
- It removes a `CLAUDE.md` only when that file is the pointer to `AGENTS.md` that older versions of the guide wrote.
- `AGENTS.md` tells the agent how to work in that project. Commit it with the project, and everyone who clones it gets the guide.
- Run in a folder inside a repository, it installs at the root of that repository.
- It refuses your home folder, the root of a drive, and a project with an `AGENTS.sdg.md` or a folder it would replace inside `.ai/`, such as `.ai/commands/`, that it did not write. Without your request, it also refuses a project that has files or commits. It changes nothing in a project that already has the guide.

## What leaves your machine

The install downloads one package from the npm registry and sends nothing about your project. In a project with the guide, two scripts use the network, and neither sends your code or your files:

- **The update check** asks the npm registry which releases of `spec-driven-guide` exist, and downloads one when it applies.
- **The dependency check** is off until you turn on the guide's `pre-commit` hook or run it yourself. It sends the name of each package you add to the registry of that language: npm, PyPI, crates.io, the Go module proxy, Maven Central or nuget.org. npm is asked through your own npm settings, login included. A name that does not exist is refused.

## Updates in each project

The guide lives in the project, not in the plugin. When a conversation starts, a script of the guide asks the npm registry for a newer release, at most once a day.

Small releases apply some days after they come out, and you approve the commit. A major one waits for you to ask. To keep the notices and stop the automatic apply, set `"autoUpdate": false` under `selections` in the project's `.ai/.sdg-manifest.json`. To turn both off, set `SDG_AUTO_UPDATE=off`.

## Remove the plugin

New projects stop getting the guide, and the ones that have it keep it:

```bash
claude plugin uninstall spec-driven-guide@spec-driven-guide
```

## When something goes wrong

The installer prints the reason when it refuses, and writes no file. With no connection to npm, it cannot install. For anything else, [open an issue](https://github.com/thiagocajadev/spec-driven-guide/issues).

## License

ISC. The characters, such as Cadija, are not part of it: [CHARACTERS.md](CHARACTERS.md) says how you can use them.
