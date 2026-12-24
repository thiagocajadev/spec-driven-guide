import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const CLI_PATH = path.join(import.meta.dirname, "../../bin/index.mjs");
const PACKAGE_FILE = '{\n  "name": "sample",\n  "version": "1.0.0"\n}\n';

const PROJECT_SHAPES = {
  "an empty folder": {},
  "a package with husky": {
    "package.json": PACKAGE_FILE,
    ".husky/pre-commit": "npm run lint\n",
    ".gitignore": "node_modules\n",
  },
  "a package that releases on its own": {
    "package.json":
      '{\n  "name": "sample",\n  "scripts": { "release": "x" }\n}\n',
  },
  "a project with its own router and line endings": {
    "AGENTS.md": "# Ours\n",
    ".gitattributes": "* text=auto eol=crlf\n",
    ".editorconfig": "root = true\n",
    "src/main.js": "main();\n",
  },
  "a project with settings of Claude Code": {
    ".claude/settings.json": '{ "model": "opus" }\n',
  },
  "a project whose settings are not plain JSON": {
    ".claude/settings.json": '{ // ours\n "model": "opus" }\n',
  },
  "an install of an older layout": {
    ".ai/skills/code-style.md": "# old\n",
    "CLAUDE.md": "# Ours\n",
  },
};

function makeProject(files) {
  const projectRoot = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-shape-"),
  );

  for (const [relativePath, content] of Object.entries(files)) {
    const filePath = path.join(projectRoot, relativePath);
    fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
    fileSystem.writeFileSync(filePath, content);
  }

  return projectRoot;
}

function readTree(projectRoot) {
  const files = fileSystem
    .readdirSync(projectRoot, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));

  const tree = Object.fromEntries(
    files.map((filePath) => [
      path.relative(projectRoot, filePath).split(path.sep).join("/"),
      fileSystem.readFileSync(filePath, "utf8"),
    ]),
  );

  return tree;
}

function callInit(projectRoot, flags = []) {
  const outcome = spawnSync(process.execPath, [CLI_PATH, "init", ...flags], {
    cwd: projectRoot,
    encoding: "utf8",
  });

  return outcome.stdout;
}

function listChangedPaths(treeBefore, treeAfter) {
  const allPaths = new Set([
    ...Object.keys(treeBefore),
    ...Object.keys(treeAfter),
  ]);

  const changedPaths = [...allPaths]
    .filter((filePath) => treeBefore[filePath] !== treeAfter[filePath])
    .filter((filePath) => !filePath.startsWith(".ai/kit/"))
    .sort();

  return changedPaths;
}

function readPreviewedPaths(previewText) {
  const previewedPaths = previewText
    .split("\n")
    .filter((line) => /^ {4}\S/.test(line) && !line.includes(".ai/kit/"))
    .map((line) => line.trim())
    .sort();

  return previewedPaths;
}

describe("init --dry-run", () => {
  for (const [shapeName, files] of Object.entries(PROJECT_SHAPES)) {
    it(`names every file a real install touches in ${shapeName}, and writes nothing`, () => {
      const projectRoot = makeProject(files);

      try {
        const treeBefore = readTree(projectRoot);
        const previewText = callInit(projectRoot, ["--dry-run"]);
        const treeAfterPreview = readTree(projectRoot);
        callInit(projectRoot);

        const expected = {
          tree: treeBefore,
          paths: listChangedPaths(treeBefore, readTree(projectRoot)),
        };

        const actual = {
          tree: treeAfterPreview,
          paths: readPreviewedPaths(previewText),
        };

        assert.deepEqual(actual, expected);
      } finally {
        fileSystem.rmSync(projectRoot, { recursive: true, force: true });
      }
    });
  }

  // why: a junction links a folder on Windows with no privilege.
  it("names no settings file where a link leads outside the project", () => {
    const projectRoot = makeProject({});
    const outsideFolder = makeProject({ "settings.json": "{}\n" });
    const linkPath = path.join(projectRoot, ".claude");
    fileSystem.symlinkSync(outsideFolder, linkPath, "junction");

    try {
      const previewText = callInit(projectRoot, ["--dry-run"]);
      const installText = callInit(projectRoot);

      const expected = {
        isPreviewed: false,
        isToldSo: true,
        outsideText: "{}\n",
      };

      const actual = {
        isPreviewed: previewText.includes(".claude/settings.json"),
        isToldSo: installText.includes("leads outside the project"),
        outsideText: fileSystem.readFileSync(
          path.join(outsideFolder, "settings.json"),
          "utf8",
        ),
      };

      assert.deepEqual(actual, expected);
    } finally {
      fileSystem.unlinkSync(linkPath);
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
      fileSystem.rmSync(outsideFolder, { recursive: true, force: true });
    }
  });

  it("names each file of the kit where the developer would lose an edit", () => {
    const projectRoot = makeProject({});
    callInit(projectRoot);

    const editedPath = path.join(projectRoot, ".ai/kit/skills/code-style.md");

    fileSystem.appendFileSync(editedPath, "mine\n");
    fileSystem.writeFileSync(
      path.join(projectRoot, ".ai/kit/skills/mine.md"),
      "# mine\n",
    );

    try {
      const previewText = callInit(projectRoot, ["--dry-run"]);

      const expected = [true, true];
      const actual = ["code-style.md", "mine.md"].map((name) =>
        previewText.includes(`    .ai/kit/skills/${name}\n`),
      );

      assert.deepEqual(actual, expected);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  it("never writes through a link, not even one that loops", () => {
    const projectRoot = makeProject({ "team/tasks.md": "# Tasks\n" });
    const teamFolder = path.join(projectRoot, "team");
    fileSystem.mkdirSync(path.join(projectRoot, ".ai"));

    // why: a junction needs no privilege on Windows; elsewhere the type is ignored.
    fileSystem.symlinkSync(
      teamFolder,
      path.join(projectRoot, ".ai", "backlog"),
      "junction",
    );

    fileSystem.symlinkSync(
      teamFolder,
      path.join(teamFolder, "loop"),
      "junction",
    );

    try {
      const previewText = callInit(projectRoot, ["--dry-run"]);

      const expected = { entries: ["loop", "tasks.md"], isPreviewed: true };
      const actual = {
        entries: fileSystem.readdirSync(teamFolder).sort(),
        isPreviewed: previewText.includes(".ai/backlog/stack.md"),
      };

      assert.deepEqual(actual, expected);
    } finally {
      fileSystem.rmSync(projectRoot, { recursive: true, force: true });
    }
  });
});
