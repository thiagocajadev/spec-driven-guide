import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { WritingLint } from "./writing-lint.mjs";

const {
  isScopedPath,
  extractContent,
  scanContent,
  formatHits,
  loadLexiconCatalog,
  parseLexiconMarkdown,
} = WritingLint;

const HOOK_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(HOOK_DIRECTORY, "../../../..");
const HOOK_PATH = path.join(HOOK_DIRECTORY, "writing-lint.mjs");
const NOTHING_SAID = "";

function buildCatalog(lexiconLines, language) {
  const content = lexiconLines.join("\n");
  const entries = parseLexiconMarkdown(content, language);

  const catalog = { entries, directory: "fixture", attemptedPaths: [] };
  return catalog;
}

function playHook({ content, cwd = REPOSITORY_ROOT, ...event }) {
  const payload = {
    tool_name: "Write",
    tool_input: { file_path: "docs/page.md", content },
    ...event,
  };

  const { status, stdout, stderr } = spawnSync(process.execPath, [HOOK_PATH], {
    cwd,
    input: JSON.stringify(payload),
    encoding: "utf8",
  });

  const answer = stdout === NOTHING_SAID ? null : JSON.parse(stdout);
  return { status, answer, report: stderr.trim() };
}

describe("writing-lint, as a hook", () => {
  const event = { hook_event_name: "PostToolUse" };

  it("hands the agent the report it prints, and blocks nothing", () => {
    const played = playHook({ content: "It is really fast.\n", ...event });

    const expected = { status: 0, isTermNamed: true, answer: played.report };
    const actual = {
      status: played.status,
      isTermNamed: played.report.includes('"really"'),
      answer: played.answer?.hookSpecificOutput.additionalContext,
    };

    assert.deepEqual(actual, expected);
  });

  it("finds the lexicon from a subfolder of the project", () => {
    const { report: actualReport } = playHook({
      content: "It is really fast.\n",
      cwd: HOOK_DIRECTORY,
      ...event,
    });

    const expectedTerm = /"really"/;

    assert.match(actualReport, expectedTerm);
  });

  it("tells the agent when no lexicon was read", () => {
    const { answer } = playHook({
      content: "Fast.\n",
      cwd: os.tmpdir(),
      ...event,
    });

    const expectedWarning = /Nothing was checked/;
    const actualContext = answer?.hookSpecificOutput.additionalContext ?? "";

    assert.match(actualContext, expectedWarning);
  });

  it("answers nothing on clean text, nor to a run by hand, which reads the report", () => {
    const clean = playHook({ content: "It is fast.\n", ...event });
    const byHand = playHook({ content: "It is really fast.\n" });

    const expected = { clean: [null, ""], byHand: [null, true] };
    const actual = {
      clean: [clean.answer, clean.report],
      byHand: [byHand.answer, byHand.report.includes('"really"')],
    };

    assert.deepEqual(actual, expected);
  });
});

describe("writing-lint.isScopedPath", () => {
  it("leaves out the changelog archive, whose released text is history", () => {
    const inputPath = "docs/CHANGELOG-archive.md";

    const expectedIsScoped = false;
    const actualIsScoped = isScopedPath(inputPath);

    assert.equal(actualIsScoped, expectedIsScoped);
  });

  it("accepts skills markdown under src/assets/skills", () => {
    const inputPath = "src/assets/skills/code-style.md";

    const expectedIsScoped = true;
    const actualIsScoped = isScopedPath(inputPath);

    assert.equal(actualIsScoped, expectedIsScoped);
  });

  it("accepts docs markdown", () => {
    const inputPath = "docs/concepts/CONSTITUTION.md";

    const expectedIsScoped = true;
    const actualIsScoped = isScopedPath(inputPath);

    assert.equal(actualIsScoped, expectedIsScoped);
  });

  it("accepts top-level README markdown", () => {
    const inputPath = "/abs/path/README.md";

    const expectedIsScoped = true;
    const actualIsScoped = isScopedPath(inputPath);

    assert.equal(actualIsScoped, expectedIsScoped);
  });

  it("accepts CHANGELOG.md", () => {
    const inputPath = "/repo/CHANGELOG.md";

    const expectedIsScoped = true;
    const actualIsScoped = isScopedPath(inputPath);

    assert.equal(actualIsScoped, expectedIsScoped);
  });

  it("accepts a post under the content tree", () => {
    const inputPath = "src/content/blog/seo-para-agentes.md";

    const expectedIsScoped = true;
    const actualIsScoped = isScopedPath(inputPath);

    assert.equal(actualIsScoped, expectedIsScoped);
  });

  it("accepts an mdx post under the content tree", () => {
    const inputPath = "/repo/src/content/blog/anti-patterns.mdx";

    const expectedIsScoped = true;
    const actualIsScoped = isScopedPath(inputPath);

    assert.equal(actualIsScoped, expectedIsScoped);
  });

  it("rejects the lexicon itself, which is a list of banned terms", () => {
    const inputPath = "src/assets/skills/lexicon/pt-BR.md";

    const expectedIsRejected = true;
    const actualIsRejected = !isScopedPath(inputPath);

    assert.equal(actualIsRejected, expectedIsRejected);
  });

  it("rejects the installed lexicon under .ai", () => {
    const inputPath = ".ai/kit/skills/lexicon/en.md";

    const expectedIsRejected = true;
    const actualIsRejected = !isScopedPath(inputPath);

    assert.equal(actualIsRejected, expectedIsRejected);
  });

  it("rejects the checklist, which quotes real defects to teach the classes", () => {
    const inputPath = "src/assets/skills/checklist-soul.md";

    const expectedIsRejected = true;
    const actualIsRejected = !isScopedPath(inputPath);

    assert.equal(actualIsRejected, expectedIsRejected);
  });

  it("rejects the soul, which spells out the punctuation it bans", () => {
    const inputPath = "src/assets/skills/writing-soul.md";

    const expectedIsRejected = true;
    const actualIsRejected = !isScopedPath(inputPath);

    assert.equal(actualIsRejected, expectedIsRejected);
  });

  it("rejects working-state filenames even when path is otherwise scoped", () => {
    const inputPath = ".ai/backlog/tasks.md";

    const expectedIsRejected = true;
    const actualIsRejected = !isScopedPath(inputPath);

    assert.equal(actualIsRejected, expectedIsRejected);
  });

  it("rejects non-markdown files", () => {
    const inputPath = "src/engine/lib/domain/install-selections.mjs";

    const expectedIsRejected = true;
    const actualIsRejected = !isScopedPath(inputPath);

    assert.equal(actualIsRejected, expectedIsRejected);
  });

  it("rejects empty filePath", () => {
    const inputPath = "";

    const expectedIsRejected = true;
    const actualIsRejected = !isScopedPath(inputPath);

    assert.equal(actualIsRejected, expectedIsRejected);
  });

  it("accepts an absolute Windows path, which Claude Code sends with backslashes", () => {
    const inputPath = "D:\\repo\\docs\\reference\\GUIDE.md";

    const expectedIsScoped = true;
    const actualIsScoped = isScopedPath(inputPath);

    assert.equal(actualIsScoped, expectedIsScoped);
  });

  it("accepts a relative path written with backslashes", () => {
    const inputPath = "src\\assets\\skills\\code-style.md";

    const expectedIsScoped = true;
    const actualIsScoped = isScopedPath(inputPath);

    assert.equal(actualIsScoped, expectedIsScoped);
  });

  it("rejects the lexicon when its path uses backslashes", () => {
    const inputPath = "D:\\repo\\.ai\\kit\\skills\\lexicon\\en.md";

    const expectedIsRejected = true;
    const actualIsRejected = !isScopedPath(inputPath);

    assert.equal(actualIsRejected, expectedIsRejected);
  });

  it("rejects a working-state filename when its path uses backslashes", () => {
    const inputPath = "D:\\repo\\docs\\learned.md";

    const expectedIsRejected = true;
    const actualIsRejected = !isScopedPath(inputPath);

    assert.equal(actualIsRejected, expectedIsRejected);
  });
});

describe("writing-lint.extractContent", () => {
  it("extracts content field for Write tool", () => {
    const inputTool = "Write";
    const inputPayload = { content: "hello world" };

    const expectedContent = "hello world";
    const actualContent = extractContent(inputTool, inputPayload);

    assert.equal(actualContent, expectedContent);
  });

  it("extracts new_string field for Edit tool", () => {
    const inputTool = "Edit";
    const inputPayload = { old_string: "a", new_string: "b" };

    const expectedContent = "b";
    const actualContent = extractContent(inputTool, inputPayload);

    assert.equal(actualContent, expectedContent);
  });

  it("joins all edits[].new_string for MultiEdit tool", () => {
    const inputTool = "MultiEdit";
    const inputPayload = {
      edits: [
        { old_string: "x", new_string: "first edit" },
        { old_string: "y", new_string: "second edit" },
      ],
    };

    const expectedContent = ["first edit", "second edit"].join("\n");
    const actualContent = extractContent(inputTool, inputPayload);

    assert.equal(actualContent, expectedContent);
  });

  it("returns null for unsupported tool name", () => {
    const inputTool = "Read";
    const inputPayload = { file_path: "x" };

    const expectedContent = null;
    const actualContent = extractContent(inputTool, inputPayload);

    assert.equal(actualContent, expectedContent);
  });

  it("returns null when toolInput is missing", () => {
    const inputTool = "Write";
    const inputPayload = null;

    const expectedContent = null;
    const actualContent = extractContent(inputTool, inputPayload);

    assert.equal(actualContent, expectedContent);
  });
});

describe("writing-lint.parseLexiconMarkdown", () => {
  it("reads one entry per bullet, keyed by the heading above it", () => {
    const inputLexicon = [
      "# Lexicon: Test",
      "",
      "## Banned adverbs",
      "",
      "- simply",
      "- really",
    ].join("\n");

    const expectedTerms = ["simply", "really"];
    const expectedClassName = "Banned adverbs";
    const actualEntries = parseLexiconMarkdown(inputLexicon, "en");
    const actualTerms = actualEntries.map((entry) => entry.term);
    const actualClassName = actualEntries[0].className;

    assert.deepEqual(actualTerms, expectedTerms);
    assert.equal(actualClassName, expectedClassName);
  });

  it("splits the accepted replacement written after the arrow", () => {
    const inputLexicon = ["## Banned jargon", "", "- navigate → handle"].join(
      "\n",
    );

    const expectedTerm = "navigate";
    const expectedSuggestion = "handle";
    const actualEntries = parseLexiconMarkdown(inputLexicon, "en");
    const actualTerm = actualEntries[0].term;
    const actualSuggestion = actualEntries[0].suggestion;

    assert.equal(actualTerm, expectedTerm);
    assert.equal(actualSuggestion, expectedSuggestion);
  });

  it("ignores bullets inside a fenced block, which document the format", () => {
    const inputLexicon = [
      "## How this file is read",
      "",
      "```",
      "- fenced → ignored",
      "```",
      "",
      "## Banned adverbs",
      "",
      "- simply",
    ].join("\n");

    const expectedTerms = ["simply"];
    const actualEntries = parseLexiconMarkdown(inputLexicon, "en");
    const actualTerms = actualEntries.map((entry) => entry.term);

    assert.deepEqual(actualTerms, expectedTerms);
  });

  it("ignores bullets that appear before any class heading", () => {
    const inputLexicon = ["# Lexicon: Test", "", "- orphan bullet"].join("\n");

    const expectedEntries = [];
    const actualEntries = parseLexiconMarkdown(inputLexicon, "en");

    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("carries the language it was parsed from", () => {
    const inputLexicon = ["## Banned adverbs", "", "- simplesmente"].join("\n");

    const expectedLanguage = "pt-BR";
    const actualEntries = parseLexiconMarkdown(inputLexicon, "pt-BR");
    const actualLanguage = actualEntries[0].language;

    assert.equal(actualLanguage, expectedLanguage);
  });
});

describe("writing-lint.loadLexiconCatalog", () => {
  it("loads both shipped lexicons from the repository root", () => {
    const inputRoot = REPOSITORY_ROOT;

    const expectedLanguages = ["en", "pt-BR"];
    const actualCatalog = loadLexiconCatalog(inputRoot);
    const actualLanguages = [
      ...new Set(actualCatalog.entries.map((entry) => entry.language)),
    ].sort();

    const actualHasEntries = actualCatalog.entries.length > 0;

    assert.deepEqual(actualLanguages, expectedLanguages);
    assert.ok(actualHasEntries);
  });

  it("reports every path it tried when no lexicon directory exists", () => {
    const inputRoot = path.join(REPOSITORY_ROOT, "no-such-project-root");

    const expectedDirectory = null;
    const expectedAttemptCount = 2;
    const expectedEntryCount = 0;
    const actualCatalog = loadLexiconCatalog(inputRoot);
    const actualDirectory = actualCatalog.directory;
    const actualAttemptCount = actualCatalog.attemptedPaths.length;
    const actualEntryCount = actualCatalog.entries.length;

    assert.equal(actualDirectory, expectedDirectory);
    assert.equal(actualAttemptCount, expectedAttemptCount);
    assert.equal(actualEntryCount, expectedEntryCount);
  });
});

describe("writing-lint.scanContent", () => {
  it("flags a banned adverb case-insensitively", () => {
    const inputCatalog = buildCatalog(["## Banned adverbs", "- simply"], "en");
    const inputContent = [
      "# Title",
      "",
      "This is Simply a test of banned terms.",
    ].join("\n");

    const expectedHitLine = 3;
    const expectedTerm = "simply";
    const actualHits = scanContent(
      inputContent,
      "docs/sample.md",
      inputCatalog,
    );

    const actualHitLine = actualHits[0].line;
    const actualTerm = actualHits[0].term;

    assert.equal(actualHitLine, expectedHitLine);
    assert.equal(actualTerm, expectedTerm);
  });

  it("flags an accented Portuguese term, where an ASCII boundary fails", () => {
    const inputCatalog = buildCatalog(
      ["## Banned adverbs", "- simplesmente"],
      "pt-BR",
    );

    const inputContent = "O parser simplesmente ignora a linha.";

    const expectedLanguage = "pt-BR";
    const expectedHitCount = 1;
    const actualHits = scanContent(
      inputContent,
      "src/content/post.md",
      inputCatalog,
    );

    const actualHitCount = actualHits.length;
    const actualLanguage = actualHits[0].language;

    assert.equal(actualHitCount, expectedHitCount);
    assert.equal(actualLanguage, expectedLanguage);
  });

  it("flags an em dash, which is punctuation rather than a word", () => {
    const inputCatalog = buildCatalog(
      ["## Banned punctuation", "- — → comma, colon, parentheses"],
      "en",
    );

    const inputContent = "The gate is loud — it never blocks.";

    const expectedClassName = "Banned punctuation";
    const expectedSuggestion = "comma, colon, parentheses";
    const actualHits = scanContent(inputContent, "docs/gate.md", inputCatalog);

    const actualClassName = actualHits[0].className;
    const actualSuggestion = actualHits[0].suggestion;

    assert.equal(actualClassName, expectedClassName);
    assert.equal(actualSuggestion, expectedSuggestion);
  });

  it("leaves the arrow alone, since it separates term from replacement", () => {
    const inputCatalog = buildCatalog(
      ["## Banned punctuation", "- — → comma, colon, parentheses"],
      "en",
    );

    const inputContent = "The cycle runs SPEC → PLAN → CODE → TEST → END.";

    const expectedHitCount = 0;
    const actualHits = scanContent(inputContent, "docs/cycle.md", inputCatalog);
    const actualHitCount = actualHits.length;

    assert.equal(actualHitCount, expectedHitCount);
  });

  it("leaves a plain hyphen alone, which the em dash rule does not cover", () => {
    const inputCatalog = buildCatalog(
      ["## Banned punctuation", "- — → comma, colon, parentheses"],
      "en",
    );

    const inputContent = "A flat-square badge with a well-known logo.";

    const expectedHitCount = 0;
    const actualHits = scanContent(inputContent, "docs/badge.md", inputCatalog);
    const actualHitCount = actualHits.length;

    assert.equal(actualHitCount, expectedHitCount);
  });

  it("does not fire on a term embedded in a longer word", () => {
    const inputCatalog = buildCatalog(["## Banned adverbs", "- just"], "en");
    const inputContent = "The parser will adjust the boundary.";

    const expectedHits = [];
    const actualHits = scanContent(
      inputContent,
      "docs/sample.md",
      inputCatalog,
    );

    assert.deepEqual(actualHits, expectedHits);
  });

  it("flags a phrase that ends in punctuation", () => {
    const inputCatalog = buildCatalog(
      ["## Banned openers", "- Here's the thing:"],
      "en",
    );

    const inputContent = "Here's the thing: this is bad copy.";

    const expectedClassName = "Banned openers";
    const actualHits = scanContent(inputContent, "docs/intro.md", inputCatalog);
    const actualClassName = actualHits[0].className;

    assert.equal(actualClassName, expectedClassName);
  });

  it("returns empty array for empty content", () => {
    const inputCatalog = buildCatalog(["## Banned adverbs", "- simply"], "en");
    const inputContent = "";

    const expectedHits = [];
    const actualHits = scanContent(inputContent, "docs/empty.md", inputCatalog);

    assert.deepEqual(actualHits, expectedHits);
  });

  it("returns empty array for clean prose", () => {
    const inputCatalog = buildCatalog(["## Banned adverbs", "- simply"], "en");
    const inputContent = [
      "# Pedagogical title",
      "",
      "Treat the reader as a peer. Explain the model first.",
    ].join("\n");

    const expectedHits = [];
    const actualHits = scanContent(inputContent, "docs/clean.md", inputCatalog);

    assert.deepEqual(actualHits, expectedHits);
  });
});

describe("writing-lint.formatHits", () => {
  it("names the class and the language of every hit", () => {
    const inputHits = [
      {
        filePath: "docs/x.md",
        line: 12,
        term: "simply",
        suggestion: null,
        className: "Banned adverbs",
        language: "en",
      },
    ];

    const expectedLine = 'docs/x.md:12 Banned adverbs (en): "simply"';
    const actualOutput = formatHits(inputHits);

    assert.equal(actualOutput, expectedLine);
  });

  it("appends the accepted replacement when the lexicon carries one", () => {
    const inputHits = [
      {
        filePath: "a.md",
        line: 4,
        term: "navigate",
        suggestion: "handle",
        className: "Banned jargon",
        language: "en",
      },
    ];

    const expectedLine = 'a.md:4 Banned jargon (en): "navigate" → "handle"';
    const actualOutput = formatHits(inputHits);

    assert.equal(actualOutput, expectedLine);
  });

  it("joins multiple hits with newlines", () => {
    const inputHits = [
      {
        filePath: "a.md",
        line: 1,
        term: "just",
        suggestion: null,
        className: "Banned adverbs",
        language: "en",
      },
      {
        filePath: "a.md",
        line: 4,
        term: "moram",
        suggestion: "aparecem",
        className: "Physical metaphor for mechanics",
        language: "pt-BR",
      },
    ];

    const expectedLines = [
      'a.md:1 Banned adverbs (en): "just"',
      'a.md:4 Physical metaphor for mechanics (pt-BR): "moram" → "aparecem"',
    ].join("\n");

    const actualOutput = formatHits(inputHits);

    assert.equal(actualOutput, expectedLines);
  });
});

/**
 * why: the voice check enforced only in this repository, and nothing said
 * how much padded text the lexicon catches in a project's prose. Each fixture
 * holds thirty padded sentences written for it; every one must be flagged by
 * its language's entries, or be excluded with a reason in words. The lexicon
 * is loaded in-process, never through the hook's stdin, which is silent on
 * Windows (troubleshoot.md).
 */
const FIXTURE_LANGUAGES = ["en", "pt-BR"];
const MINIMUM_FIXTURE_LINES = 30;
const EXCLUSION_LINE = /^exclude:\s*(.*?)\s*\|\s*(.*)$/;
const HAS_WORD = /[A-Za-z]{2,}/;

function readPaddedFixture(text) {
  const lines = text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "" && !line.startsWith("<!--"));

  const fixture = lines.reduce(
    (parsed, line) => {
      if (!line.startsWith("exclude:")) {
        return { ...parsed, sentences: [...parsed.sentences, line] };
      }

      const exclusion = line.match(EXCLUSION_LINE);
      const isWellFormed =
        exclusion !== null &&
        exclusion[1] !== "" &&
        HAS_WORD.test(exclusion[2]);

      const nextParsed = isWellFormed
        ? { ...parsed, exclusions: [...parsed.exclusions, exclusion[1]] }
        : { ...parsed, malformed: [...parsed.malformed, line] };

      return nextParsed;
    },
    { sentences: [], exclusions: [], malformed: [] },
  );

  return fixture;
}

function readFixtureText(language) {
  const fixtureText = fileSystem.readFileSync(
    path.join(HOOK_DIRECTORY, "fixtures", `padded-text.${language}.md`),
    "utf8",
  );

  return fixtureText;
}

/**
 * why: `loadLexiconCatalog` prefers the installed copy under `.ai/kit/`,
 * which only `init` refreshes, so the fixtures are read against the source
 * lexicon, copied alone into a project of its own.
 */
function loadSourceCatalog() {
  const projectRoot = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-lexicon-"),
  );

  const lexiconPath = path.join("src", "assets", "skills", "lexicon");

  fileSystem.cpSync(
    path.join(REPOSITORY_ROOT, lexiconPath),
    path.join(projectRoot, lexiconPath),
    { recursive: true },
  );

  try {
    const catalog = WritingLint.loadLexiconCatalog(projectRoot);
    return catalog;
  } finally {
    fileSystem.rmSync(projectRoot, { recursive: true, force: true });
  }
}

describe("writing-lint over the padded-text fixtures", () => {
  const catalog = loadSourceCatalog();

  it("reads the source lexicon, not the installed copy", () => {
    const expectedDirectory = /src[\\/]assets[\\/]skills[\\/]lexicon$/;
    const actualDirectory = catalog.directory;

    assert.match(actualDirectory, expectedDirectory);
  });

  it("flags every padded sentence with its own language's lexicon", () => {
    const expectedMisses = FIXTURE_LANGUAGES.map((language) => ({
      language,
      misses: [],
    }));

    const actualMisses = FIXTURE_LANGUAGES.map((language) => {
      const languageCatalog = {
        ...catalog,
        entries: catalog.entries.filter((entry) => entry.language === language),
      };

      const misses = readPaddedFixture(
        readFixtureText(language),
      ).sentences.filter(
        (sentence) =>
          WritingLint.scanContent(sentence, "fixture.md", languageCatalog)
            .length === 0,
      );

      return { language, misses };
    });

    assert.deepEqual(actualMisses, expectedMisses);
  });

  it("holds thirty lines per language, each exclusion with a reason in words", () => {
    const expectedShapes = FIXTURE_LANGUAGES.map((language) => ({
      language,
      isLongEnough: true,
      malformed: [],
    }));

    const actualShapes = FIXTURE_LANGUAGES.map((language) => {
      const fixture = readPaddedFixture(readFixtureText(language));
      const lineCount = fixture.sentences.length + fixture.exclusions.length;

      const shape = {
        language,
        isLongEnough: lineCount >= MINIMUM_FIXTURE_LINES,
        malformed: fixture.malformed,
      };

      return shape;
    });

    assert.deepEqual(actualShapes, expectedShapes);
  });

  it("reads an exclusion without a reason as malformed", () => {
    const inputText = [
      "exclude: A robust parser. |",
      "exclude: A robust parser. | ...",
      "exclude: A robust parser.",
      "exclude: | a reason with words",
      "exclude: A robust parser. | robust names a measured property",
    ].join("\n");

    const expectedFixture = {
      sentences: [],
      exclusions: ["A robust parser."],
      malformed: [
        "exclude: A robust parser. |",
        "exclude: A robust parser. | ...",
        "exclude: A robust parser.",
        "exclude: | a reason with words",
      ],
    };

    const actualFixture = readPaddedFixture(inputText);

    assert.deepEqual(actualFixture, expectedFixture);
  });
});
