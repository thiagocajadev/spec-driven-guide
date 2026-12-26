import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { TextFile } from "./text-file.mjs";
import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";

const { normalize, read, readFormat, detectFormat, format, write } = TextFile;

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.join(currentDirectory, "..", "..", "..");
const FILE_READ = /\.readFile(?:Sync)?\s*\(/g;
const SOURCE_FILE = /\.(?:mjs|cjs|js)$/;
const TEST_FILE = /\.test\.(?:mjs|cjs|js)$/;
const LF_LINES = ["# Changelog", "", "## [Unreleased]", "", "- Pending.", ""];

/**
 * why: each raw read is one more place where `\r` must be remembered, so the
 * guard counts every `readFile` and `readFileSync` call, whatever its
 * encoding argument, and allows only these. `rewrite` reads bytes to tell
 * another encoding from UTF-8. Two hashes read bytes:
 * `hashFile` in `manifest-utils.mjs` and `check-sync.mjs`. The manifest's
 * `hashFileAsLf` forgives CRLF and nothing else, so a byte order mark or a
 * lone carriage return in a kit file still counts as an edit. The bump is
 * copied alone into a project's `scripts/`, so it carries a copy of the
 * rule, held to this module by `bump.test.mjs`.
 */
const ALLOWED_RAW_READS = new Map([
  [path.join("assets", "tooling", "scripts", "text-file.mjs"), 3],
  [path.join("assets", "tooling", "scripts", "bump.mjs"), 1],
  [path.join("engine", "lib", "domain", "manifest-utils.mjs"), 2],
  [path.join("engine", "bin", "audit", "check-sync.mjs"), 1],
]);

function makeDirectory() {
  const directory = TemporaryDirectory.make("sdg-text-file-");
  return directory;
}

function listSourceFiles(directory) {
  const entries = fileSystem.readdirSync(directory, { withFileTypes: true });

  const sourceFiles = entries.flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      return listSourceFiles(entryPath);
    }

    const isSource =
      SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name);

    return isSource ? [entryPath] : [];
  });

  return sourceFiles;
}

function countRawReads(filePath) {
  const sourceText = fileSystem.readFileSync(filePath).toString();

  const rawReadCount = (sourceText.match(FILE_READ) ?? []).length;
  return rawReadCount;
}

describe("TextFile.normalize", () => {
  it("turns CRLF, a lone CR and a leading byte order mark into plain LF", () => {
    const input = "\uFEFFfirst\r\nsecond\rthird\n";

    const expected = "first\nsecond\nthird\n";
    const actual = normalize(input);

    assert.equal(actual, expected);
  });

  it("leaves LF text as it is", () => {
    const input = LF_LINES.join("\n");

    const expected = input;
    const actual = normalize(input);

    assert.equal(actual, expected);
  });
});

describe("TextFile.read", () => {
  it("reads a CRLF file with a byte order mark as the same text as its LF twin", () => {
    const directory = makeDirectory();
    const lfPath = path.join(directory, "lf.md");
    const crlfPath = path.join(directory, "crlf.md");

    fileSystem.writeFileSync(lfPath, LF_LINES.join("\n"));
    fileSystem.writeFileSync(crlfPath, `\uFEFF${LF_LINES.join("\r\n")}`);

    const expected = read(lfPath);
    const actual = read(crlfPath);

    assert.equal(actual, expected);
  });
});

describe("TextFile.detectFormat", () => {
  it("reads the line ending of the first line and the byte order mark", () => {
    const inputs = ["a\nb\n", "a\r\nb\r\n", "\uFEFFa\r\nb\n", "no break"];

    const expected = [
      { eol: "\n", hasBom: false },
      { eol: "\r\n", hasBom: false },
      { eol: "\r\n", hasBom: true },
      { eol: "\n", hasBom: false },
    ];

    const actual = inputs.map(detectFormat);

    assert.deepEqual(actual, expected);
  });
});

describe("TextFile.readFormat", () => {
  it("answers LF without a mark for a file that does not exist yet", () => {
    const missingPath = path.join(makeDirectory(), "missing.md");

    const expected = { eol: "\n", hasBom: false };
    const actual = { ...readFormat(missingPath) };

    assert.deepEqual(actual, expected);
  });
});

describe("TextFile.format", () => {
  it("writes LF text back with CRLF and a mark, and leaves no bare LF", () => {
    const input = LF_LINES.join("\n");
    const crlfFormat = { eol: "\r\n", hasBom: true };

    const expected = `\uFEFF${LF_LINES.join("\r\n")}`;
    const actual = format(input, crlfFormat);

    assert.equal(actual, expected);
  });

  it("does not double a CR when the text already carries CRLF", () => {
    const input = "a\r\nb\n";
    const crlfFormat = { eol: "\r\n", hasBom: false };

    const expected = "a\r\nb\r\n";
    const actual = format(input, crlfFormat);

    assert.equal(actual, expected);
  });
});

describe("TextFile.write", () => {
  it("rewrites a CRLF file in CRLF after an edit made on its LF reading", () => {
    const directory = makeDirectory();
    const filePath = path.join(directory, "tasks.md");

    fileSystem.writeFileSync(filePath, LF_LINES.join("\r\n"));

    const edited = `${read(filePath)}- Added.\n`;
    write(filePath, edited, readFormat(filePath));

    const expected = `${LF_LINES.join("\r\n")}- Added.\r\n`;
    const actual = fileSystem.readFileSync(filePath).toString();

    assert.equal(actual, expected);
  });
});

describe("TextFile.rewrite", () => {
  it("leaves a file saved in another encoding byte for byte, and names it", (test) => {
    const filePath = path.join(makeDirectory(), "notes.txt");
    const latinBytes = Buffer.from("# configura\u00e7\u00e3o\n", "latin1");
    const warning = test.mock.method(console, "error", () => {});
    fileSystem.writeFileSync(filePath, latinBytes);

    TextFile.rewrite(filePath, "# other\n");

    const expected = { bytes: latinBytes, isNamed: true };
    const actual = {
      bytes: fileSystem.readFileSync(filePath),
      isNamed: warning.mock.calls[0].arguments[0].includes(filePath),
    };

    assert.deepEqual(actual, expected);
  });

  it("writes a UTF-8 file back in its own line ending", () => {
    const filePath = path.join(makeDirectory(), "notes.txt");
    fileSystem.writeFileSync(filePath, "a\u00e7\u00e3o\r\n");

    TextFile.rewrite(filePath, "a\u00e7\u00e3o\nb\n");

    const expected = "a\u00e7\u00e3o\r\nb\r\n";
    const actual = fileSystem.readFileSync(filePath, "utf8");

    assert.equal(actual, expected);
  });
});

describe("text reads in src/", () => {
  it("go through TextFile, except the hashes and the bump's copy", () => {
    const sourceFiles = listSourceFiles(SOURCE_ROOT);

    const expected = [];
    const actual = sourceFiles
      .map((filePath) => ({
        file: path.relative(SOURCE_ROOT, filePath),
        count: countRawReads(filePath),
      }))
      .filter(({ file, count }) => count > (ALLOWED_RAW_READS.get(file) ?? 0))
      .map(({ file, count }) => `${file}: ${count}`);

    assert.deepEqual(actual, expected);
  });
});
