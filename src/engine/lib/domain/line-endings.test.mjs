import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { LineEndings } from "./line-endings.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const {
  writeLineEndings,
  planLineEndings,
  renderManagedBlock,
  composeGitattributes,
  recordContextEol,
  judgeLineEndings,
} = LineEndings;

const BLOCK_START = "# >>> spec-driven-guide, managed block";
const PLACEHOLDER_EOL =
  "eol: [`lf` or `crlf` as `.gitattributes` / `.editorconfig` declare it, or `undeclared`. Write in that ending and never add code that converts between endings.]";

const CONTEXT_LINES = [
  "# demo: a demo",
  "",
  "## Commands",
  "",
  "test: `npm test`",
  PLACEHOLDER_EOL,
  "",
  "## Decisions",
  "",
];

function makeProject(files) {
  const projectDirectory = TemporaryDirectory.make("sdg-line-endings-");

  fileSystem.mkdirSync(path.join(projectDirectory, ".ai", "backlog"), {
    recursive: true,
  });

  for (const [relativePath, content] of Object.entries(files)) {
    fileSystem.writeFileSync(
      path.join(projectDirectory, relativePath),
      content,
    );
  }

  return projectDirectory;
}

function readProjectFile(projectDirectory, relativePath) {
  const filePath = path.join(projectDirectory, relativePath);

  const content = fileSystem.existsSync(filePath)
    ? fileSystem.readFileSync(filePath).toString()
    : null;

  return content;
}

function lsFilesLine(index, workingCopy, attributes, filePath) {
  const line = `i/${index}\tw/${workingCopy}\tattr/${attributes}\t${filePath}`;
  return line;
}

describe("LineEndings.planLineEndings", () => {
  it("chooses LF in a kit block when nothing declares an ending", () => {
    const expected = { eol: "lf", source: "default", hasBlock: true };
    const { eol, source, hasBlock } = planLineEndings({
      gitattributesText: null,
      editorconfigText: null,
    });

    const actual = { eol, source, hasBlock };

    assert.deepEqual(actual, expected);
  });

  it("keeps a developer's CRLF in .gitattributes and writes no block", () => {
    const expected = { eol: "crlf", source: "gitattributes", hasBlock: false };
    const { eol, source, hasBlock } = planLineEndings({
      gitattributesText: "* text=auto eol=crlf\n*.png binary\n",
      editorconfigText: null,
    });

    const actual = { eol, source, hasBlock };

    assert.deepEqual(actual, expected);
  });

  it("enforces in git the CRLF an .editorconfig declares for every file", () => {
    const expected = { eol: "crlf", source: "editorconfig", hasBlock: true };
    const { eol, source, hasBlock } = planLineEndings({
      gitattributesText: null,
      editorconfigText: "root = true\n\n[*]\nend_of_line = crlf\n",
    });

    const actual = { eol, source, hasBlock };

    assert.deepEqual(actual, expected);
  });

  it("reads an end_of_line under [*.bat] as an exception, not the project's choice", () => {
    const expected = "lf";
    const actual = planLineEndings({
      gitattributesText: null,
      editorconfigText: "[*.bat]\nend_of_line = crlf\n",
    }).eol;

    assert.equal(actual, expected);
  });

  it("does not read the kit's own block as the developer's declaration", () => {
    const gitattributesText = `${renderManagedBlock("lf")}\n`;

    const expected = { source: "default", developerBody: "" };
    const { source, developerBody } = planLineEndings({
      gitattributesText,
      editorconfigText: null,
    });

    const actual = { source, developerBody };

    assert.deepEqual(actual, expected);
  });
});

describe("LineEndings.planLineEndings, rule order", () => {
  it("reads the last rule for every file, as git does", () => {
    const expected = "crlf";
    const actual = planLineEndings({
      gitattributesText: "* text=auto eol=lf\n* text=auto eol=crlf\n",
      editorconfigText: null,
    }).eol;

    assert.equal(actual, expected);
  });
});

describe("LineEndings.renderManagedBlock", () => {
  it("carries the sample's rules with the chosen ending for every file", () => {
    const block = renderManagedBlock("crlf");

    const expected = {
      startsWithMarker: true,
      declaresCrlf: true,
      keepsBatchFiles: true,
      keepsBinaries: true,
    };

    const actual = {
      startsWithMarker: block.startsWith(BLOCK_START),
      declaresCrlf: block.includes("\n* text=auto eol=crlf\n"),
      keepsBatchFiles: block.includes("*.bat text eol=crlf"),
      keepsBinaries: block.includes("*.png binary"),
    };

    assert.deepEqual(actual, expected);
  });
});

describe("LineEndings.composeGitattributes", () => {
  it("puts the block first, so every rule of the developer wins over it", () => {
    const developerBody = "learned.md merge=union";
    const plan = { eol: "lf", developerBody, hasBlock: true };

    const expected = `${renderManagedBlock("lf")}\n\n${developerBody}\n`;
    const actual = composeGitattributes(plan);

    assert.equal(actual, expected);
  });
});

describe("LineEndings.recordContextEol", () => {
  it("fills the template placeholder", () => {
    const contextText = CONTEXT_LINES.join("\n");

    const expected = true;
    const actual = recordContextEol(contextText, "lf").includes(
      "\neol: `lf`, declared by `.gitattributes`.",
    );

    assert.equal(actual, expected);
  });

  it("leaves an ending the developer wrote", () => {
    const contextText = CONTEXT_LINES.join("\n").replace(
      PLACEHOLDER_EOL,
      "eol: `crlf`, a .NET solution that must stay on CRLF.",
    );

    const expected = contextText;
    const actual = recordContextEol(contextText, "lf");

    assert.equal(actual, expected);
  });

  it("updates the line it wrote itself when the project's ending changes", () => {
    const contextText = recordContextEol(CONTEXT_LINES.join("\n"), "lf");

    const expected = true;
    const actual = recordContextEol(contextText, "crlf").includes(
      "\neol: `crlf`, declared by `.gitattributes`.",
    );

    assert.equal(actual, expected);
  });

  it("adds the line at the end of ## Commands in a brief written before it existed", () => {
    const contextText = CONTEXT_LINES.filter(
      (line) => line !== PLACEHOLDER_EOL,
    ).join("\n");

    const expected = true;
    const actual = recordContextEol(contextText, "lf").includes(
      "test: `npm test`\neol: `lf`",
    );

    assert.equal(actual, expected);
  });
});

describe("LineEndings.writeLineEndings", () => {
  it("declares LF, creates .editorconfig and records the ending in a bare project", () => {
    const projectDirectory = makeProject({
      [path.join(".ai", "backlog", "context.md")]: CONTEXT_LINES.join("\n"),
    });

    writeLineEndings(projectDirectory);

    const expected = {
      hasBlock: true,
      hasEditorconfig: true,
      recordsLf: true,
    };

    const actual = {
      hasBlock: readProjectFile(projectDirectory, ".gitattributes").includes(
        "* text=auto eol=lf",
      ),
      hasEditorconfig: readProjectFile(
        projectDirectory,
        ".editorconfig",
      ).startsWith("root = true"),
      recordsLf: readProjectFile(
        projectDirectory,
        path.join(".ai", "backlog", "context.md"),
      ).includes("eol: `lf`"),
    };

    assert.deepEqual(actual, expected);
  });

  it("writes nothing into a project whose .gitattributes declares CRLF, and keeps its .editorconfig", () => {
    const gitattributesText = "* text=auto eol=crlf\r\n";
    const editorconfigText = "root = true\r\n\r\n[*]\r\nindent_size = 4\r\n";
    const projectDirectory = makeProject({
      ".gitattributes": gitattributesText,
      ".editorconfig": editorconfigText,
    });

    writeLineEndings(projectDirectory);

    const expected = { gitattributesText, editorconfigText };
    const actual = {
      gitattributesText: readProjectFile(projectDirectory, ".gitattributes"),
      editorconfigText: readProjectFile(projectDirectory, ".editorconfig"),
    };

    assert.deepEqual(actual, expected);
  });

  it("removes its block once the developer declares an ending of their own", () => {
    const projectDirectory = makeProject({});

    writeLineEndings(projectDirectory);

    const blockText = readProjectFile(projectDirectory, ".gitattributes");
    fileSystem.writeFileSync(
      path.join(projectDirectory, ".gitattributes"),
      `* text=auto eol=crlf\n\n${blockText}`,
    );

    writeLineEndings(projectDirectory);

    const expected = "* text=auto eol=crlf\n";
    const actual = readProjectFile(projectDirectory, ".gitattributes");

    assert.equal(actual, expected);
  });

  it("leaves a developer's own .gitattributes byte for byte, missing final newline included", () => {
    const gitattributesText = "\n* text=auto eol=crlf";
    const projectDirectory = makeProject({
      ".gitattributes": gitattributesText,
    });

    writeLineEndings(projectDirectory);

    const expected = gitattributesText;
    const actual = readProjectFile(projectDirectory, ".gitattributes");

    assert.equal(actual, expected);
  });

  it("keeps the lines after a start marker whose end was edited away", () => {
    const projectDirectory = makeProject({
      ".gitattributes": `${BLOCK_START}\n*.sh text eol=lf\n`,
    });

    writeLineEndings(projectDirectory);

    const expected = true;
    const actual = readProjectFile(projectDirectory, ".gitattributes").endsWith(
      "\n\n*.sh text eol=lf\n",
    );

    assert.equal(actual, expected);
  });

  it("moves a block an earlier release wrote last above the developer's rules", () => {
    const ownRules = "*.sln text eol=crlf\nfixtures/** -text";
    const projectDirectory = makeProject({
      ".gitattributes": `${ownRules}\n\n${renderManagedBlock("lf")}\n`,
    });

    writeLineEndings(projectDirectory);

    const expected = `${renderManagedBlock("lf")}\n\n${ownRules}\n`;
    const actual = readProjectFile(projectDirectory, ".gitattributes");

    assert.equal(actual, expected);
  });

  it("writes the same files on a second run", () => {
    const projectDirectory = makeProject({});

    writeLineEndings(projectDirectory);
    const expected = readProjectFile(projectDirectory, ".gitattributes");

    writeLineEndings(projectDirectory);
    const actual = readProjectFile(projectDirectory, ".gitattributes");

    assert.equal(actual, expected);
  });
});

describe("LineEndings, in a folder of a larger repository", () => {
  function makeMember(rootFiles, memberFiles = {}) {
    const repositoryRoot = makeProject({ ".git": "", ...rootFiles });
    const member = path.join(repositoryRoot, "packages", "a");
    fileSystem.mkdirSync(member, { recursive: true });

    for (const [name, text] of Object.entries(memberFiles)) {
      fileSystem.writeFileSync(path.join(member, name), text);
    }

    return member;
  }

  function readWritten(member) {
    writeLineEndings(member);

    const writtenTexts = [".gitattributes", ".editorconfig"].map((name) =>
      readProjectFile(member, name),
    );

    return writtenTexts;
  }

  it("follows the files of the folders above, and writes neither over them", () => {
    const declared = makeMember({
      ".gitattributes": "* text=auto eol=crlf\n",
      ".editorconfig": "[*]\nindent_style = tab\n",
    });

    const expectedWritten = [null, null];
    const actualWritten = readWritten(declared);

    assert.deepEqual(actualWritten, expectedWritten);
  });

  it("takes the ending of an .editorconfig above, and keeps a block already here", () => {
    const inherited = makeMember({
      ".editorconfig": "[*]\nend_of_line = crlf\n",
    });

    const blockText = `${renderManagedBlock("lf")}\n`;
    const installed = makeMember(
      { ".gitattributes": "* text=auto eol=crlf\n" },
      { ".gitattributes": blockText },
    );

    const [inheritedAttributes] = readWritten(inherited);
    const [installedAttributes] = readWritten(installed);

    const expected = { takesCrlf: true, keepsBlock: true };
    const actual = {
      takesCrlf: inheritedAttributes.includes("* text=auto eol=crlf"),
      keepsBlock: installedAttributes.includes("* text=auto eol=lf"),
    };

    assert.deepEqual(actual, expected);
  });

  it("reads every .editorconfig up to the one that says it is the root", () => {
    const rootText = "[*]\nend_of_line = crlf\n";
    const members = [
      "[*]\nindent_style = tab\n",
      "root = true\n\n[*]\nindent_style = tab\n",
    ].map((ownText) =>
      makeMember({ ".editorconfig": rootText }, { ".editorconfig": ownText }),
    );

    const expectedEndings = ["crlf", "lf"];
    const actualEndings = members.map(
      (member) => readWritten(member)[0].match(/^\* text=auto eol=(\w+)/m)[1],
    );

    assert.deepEqual(actualEndings, expectedEndings);
  });

  it("reads nothing above a folder that no repository holds", () => {
    const outerFolder = makeProject({
      ".gitattributes": "* text=auto eol=crlf\n",
    });

    const looseProject = path.join(outerFolder, "app");
    fileSystem.mkdirSync(looseProject);

    const [actualAttributes] = readWritten(looseProject);
    const expectedRule = /eol=lf/;

    assert.match(actualAttributes, expectedRule);
  });
});

describe("LineEndings.judgeLineEndings", () => {
  it("warns an undeclared project and names the update that declares it", () => {
    const expected = { isWarning: true, namesUpdate: true };
    const verdict = judgeLineEndings({ declaredEol: null, lsFilesOutput: "" });

    const actual = {
      isWarning: verdict.isWarning,
      namesUpdate: verdict.reason.includes("update"),
    };

    assert.deepEqual(actual, expected);
  });

  it("warns about files stored in CRLF and names the renormalize commit", () => {
    const lsFilesOutput = [
      lsFilesLine("crlf", "crlf", "text=auto eol=lf", "src/old.js"),
      lsFilesLine("lf", "lf", "text=auto eol=lf", "src/new.js"),
      lsFilesLine("-text", "-text", "-text", "logo.png"),
    ].join("\n");

    const expected = { isWarning: true, namesRenormalize: true, count: true };
    const verdict = judgeLineEndings({ declaredEol: "lf", lsFilesOutput });

    const actual = {
      isWarning: verdict.isWarning,
      namesRenormalize: verdict.reason.includes("git add --renormalize ."),
      count: verdict.reason.includes("1 file(s) stored in CRLF"),
    };

    assert.deepEqual(actual, expected);
  });

  it("warns about a working copy still in CRLF and names the refresh", () => {
    const lsFilesOutput = lsFilesLine("lf", "crlf", "text=auto eol=lf", "a.md");

    const expected = { isWarning: true, namesRefresh: true };
    const verdict = judgeLineEndings({ declaredEol: "lf", lsFilesOutput });

    const actual = {
      isWarning: verdict.isWarning,
      namesRefresh: verdict.reason.includes("git reset --hard"),
    };

    assert.deepEqual(actual, expected);
  });

  it("passes a declared project whose files agree, binaries and batch files included", () => {
    const lsFilesOutput = [
      lsFilesLine("lf", "lf", "text=auto eol=lf", "a.md"),
      lsFilesLine("lf", "crlf", "text eol=crlf", "run.bat"),
      lsFilesLine("-text", "-text", "-text", "logo.png"),
    ].join("\n");

    const expected = {
      isFailure: false,
      reason: "LF, declared by .gitattributes",
    };

    const actual = judgeLineEndings({ declaredEol: "lf", lsFilesOutput });

    assert.deepEqual(actual, expected);
  });
});
