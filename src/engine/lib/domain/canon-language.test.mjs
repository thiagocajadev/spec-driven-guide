import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

/**
 * why: the guide ships one set of instructions, in English, and each project
 * declares its own language. Portuguese slipped into a table of the interface
 * skill once, half instruction and half example, and nobody saw it for days.
 */
const REPOSITORY_ROOT = path.resolve(import.meta.dirname, "../../../..");

// Each file here holds Portuguese as its content, never as an instruction.
const PORTUGUESE_CONTENT = {
  "docs/README.pt-BR.md": "the translated README",
  "docs/CHANGELOG-archive.md": "history, kept as it was written",
  "docs/concepts/SPEC-DRIVEN-GUIDE.pt-BR.md": "the translated concept guide",
  "src/assets/skills/lexicon/pt-BR.md": "the terms the writing check looks for",
  "plugins/spec-driven-guide/kit/src/assets/skills/lexicon/pt-BR.md":
    "the same terms, in the copy the plugin ships",
  "plugins/spec-driven-guide/kit/src/assets/tooling/scripts/greet.mjs":
    "the same lines, in the copy the plugin ships",
  "src/assets/tooling/hooks/fixtures/padded-text.pt-BR.md":
    "the padded text that check is tested on",
  "src/assets/tooling/scripts/greet.mjs": "what Cadija says in Portuguese",
  "src/engine/lib/domain/canon-copies.test.mjs":
    "quotes of the translated README",
  "src/engine/lib/domain/canon-language.test.mjs": "the words this test finds",
  "tests/evals/scenarios.mjs": "requests written in Portuguese",
  "scripts/eval-canon.test.mjs": "replies written in Portuguese",
};

const TEXT_FILE = /\.(?:md|mjs|js|json|ya?ml|toml|sh)$|(?:^|\/)\.?husky\//;
// why: these words are common in Portuguese and are neither English words nor
// names used in code, so one of them is enough.
const PORTUGUESE_WORD =
  /(?<![\p{L}\p{N}_])(?:não|nao|você|voce|uma|quando|porque|então|também|tambem|isso|esse|essa|pelo|pela|sobre|agora|ainda|depois|são|está|arquivos?|projetos?|pacotes?|usuários?|usuario|tarefas?|senhas?|mensagem|mensagens|título|frase|corrige|corrigir|adiciona|confirmar|excluir|salvar)(?![\p{L}\p{N}_])/iu;
const QUOTED_TEXT = /`[^`]*`|"[^"]*"|“[^”]*”/g;

describe("Canon language", () => {
  it("keeps Portuguese out of the instructions, the docs in English and the code", () => {
    const expected = [];
    const actual = listTextFiles()
      .filter((filePath) => !(filePath in PORTUGUESE_CONTENT))
      .flatMap((filePath) => findPortuguese(filePath, readText(filePath)));

    assert.deepEqual(actual, expected);
  });

  it("finds an instruction in Portuguese beside a quoted example, and accepts the example", () => {
    const skillText = [
      '| `list.empty` | "Nenhum item ainda", uma frase sobre o item |',
      '| `list.empty` | "Nenhum item ainda", one sentence on the item |',
    ].join("\n");

    const expected = ["skill.md:1 uma"];
    const actual = findPortuguese("skill.md", skillText);

    assert.deepEqual(actual, expected);
  });

  it("finds Portuguese inside a string of the code, where no quote excuses it", () => {
    const codeText = 'const message = "corrige o título";';

    const expected = ["tool.mjs:1 corrige"];
    const actual = findPortuguese("tool.mjs", codeText);

    assert.deepEqual(actual, expected);
  });

  it("names only files that exist and still hold Portuguese", () => {
    const expected = [];
    const actual = Object.keys(PORTUGUESE_CONTENT).filter(
      (filePath) => !PORTUGUESE_WORD.test(readText(filePath)),
    );

    assert.deepEqual(actual, expected);
  });
});

function listTextFiles() {
  const fileList = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { cwd: REPOSITORY_ROOT, encoding: "utf8" },
  );

  const textFiles = fileList
    .split("\0")
    .filter((filePath) => TEXT_FILE.test(filePath))
    .filter((filePath) =>
      fileSystem.existsSync(path.join(REPOSITORY_ROOT, filePath)),
    );

  return textFiles;
}

function readText(filePath) {
  const text = fileSystem.readFileSync(
    path.join(REPOSITORY_ROOT, filePath),
    "utf8",
  );

  return text;
}

function findPortuguese(filePath, text) {
  const isProse = filePath.endsWith(".md");

  const findings = text.split("\n").flatMap((line, index) => {
    const checkedText = isProse ? line.replace(QUOTED_TEXT, "") : line;
    const word = checkedText.match(PORTUGUESE_WORD)?.[0];

    const finding = word ? [`${filePath}:${index + 1} ${word}`] : [];
    return finding;
  });

  return findings;
}
