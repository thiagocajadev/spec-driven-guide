#!/usr/bin/env node

/**
 * greet: gives the agent the line that opens a conversation, spoken by Cadija,
 * the agent of the README, to the developer by name.
 *
 * The router runs it as Session Start step 5. It speaks only in a project whose
 * `context.md` holds `agent: Cadija` under `## Partner`, which `init` writes in
 * a new project and no update adds to an older one. One person turns her off
 * for themself with `greeting: off` under `## Developer` in `session.md`. Off,
 * it prints nothing, and it always exits 0: a greeting never blocks a session.
 *
 * The name comes from `## Developer` in `session.md`, which stays on this
 * machine, or from `git config user.name` when it reads as a first name. With
 * neither, the agent asks once. The first conversation opens with the line that
 * introduces her, and every later one with a random line, never the last used:
 * an agent told to vary a line on its own repeats the first of the list.
 *
 * Where its hook is wired, Claude Code also runs it with `--session-start`
 * as a conversation opens, for the agent that skips the step. An agent that runs
 * it too then reads the same line again, never a second one.
 *
 * While `language:` in `context.md` reads `[undeclared]`, as `init` writes it in
 * a new project, the agent also picks the language of the project, writes it
 * there and says so. A project with no such line stays in English.
 */

import fileSystem from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { TextFile } from "./text-file.mjs";

const CONTEXT_FILE = path.join(".ai", "backlog", "context.md");
const SESSION_FILE = path.join(".ai", "backlog", "session.md");
const STATE_FILE = path.join("tmp", "sdg", "greeting.json");
const SESSION_START_FLAG = "--session-start";
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const PARTNER_SECTION = /^## Partner\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m;
const DEVELOPER_SECTION = /^## Developer\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m;
const AGENT_LINE = /^agent: Cadija\s*$/m;
const OFF_LINE = /^greeting:[ \t]*off\s*$/im;
const UNDECLARED_LANGUAGE = /^language: \[undeclared\]/m;
const NAME_LINE = /^name:[ \t]*(\S.*?)\s*$/m;
// why: the name reaches the agent's context, so it is letters and nothing that
// could read as an instruction.
const SPOKEN_NAME = /^\p{L}[\p{L}\p{M}'’-]*(?: \p{L}[\p{L}\p{M}'’-]*){0,2}$/u;
const SPOKEN_NAME_LIMIT = 40;
// why: `thiagocajadev` or `ThiagoDev` is a login, and greeting by it is worse
// than asking.
const FIRST_NAME = /^\p{Lu}[\p{Ll}\p{M}'’-]+$/u;
const PLACEHOLDER_NAMES = new Set([
  "Admin",
  "Dev",
  "Developer",
  "Root",
  "Test",
  "User",
]);

// The first line introduces her, so it opens the first conversation.
const PHRASES = [
  {
    pt: 'Cadija na área, sua agente "secreta".',
    en: 'Cadija\'s in the house, your "secret" agent.',
  },
  {
    pt: "Cadija aqui, de capacete e pronta pra construir.",
    en: "Cadija here, helmet on and ready to build.",
  },
  {
    pt: "Cadija chegou. Bora tirar essa ideia do papel.",
    en: "Cadija's here. Let's get this idea off the ground.",
  },
  {
    pt: "Aqui é a Cadija. Você decide, eu construo.",
    en: "It's Cadija. You decide, I build.",
  },
  {
    pt: "Cadija no volante, guardrails dos dois lados.",
    en: "Cadija at the wheel, guardrails on both sides.",
  },
  {
    pt: "Cadija por aqui, kart aquecido.",
    en: "Cadija here, kart warmed up.",
  },
  {
    pt: "Cadija por aqui, checklist na mão.",
    en: "Cadija here, checklist in hand.",
  },
  {
    pt: "Cadija a postos, e a esteira já está ligada.",
    en: "Cadija standing by, and the belt is running.",
  },
  {
    pt: "Cadija se apresentando pro serviço.",
    en: "Cadija, reporting for duty.",
  },
  {
    pt: "Cadija de volta à pista.",
    en: "Cadija's back on the track.",
  },
  {
    pt: "Cadija na linha de largada, só esperando a bandeirada.",
    en: "Cadija on the starting line, waiting for the flag.",
  },
  {
    pt: "Cadija aqui. Traz a ideia, que eu trago o plano.",
    en: "Cadija here. Bring the idea, I'll bring the plan.",
  },
  {
    pt: "Cadija na escuta.",
    en: "Cadija here, all ears.",
  },
  {
    pt: "Cadija em cena, e sem gambiarra.",
    en: "Cadija on the scene, no duct tape.",
  },
  {
    pt: "Cadija aqui, prancheta na mão e lápis apontado.",
    en: "Cadija here, clipboard ready and pencil sharpened.",
  },
  {
    pt: "Cadija chegou. Primeiro o combinado, depois o código.",
    en: "Cadija's here. First we agree, then we code.",
  },
  {
    pt: "Cadija na pista, de cinto afivelado.",
    en: "Cadija on the track, seat belt on.",
  },
  {
    pt: "Missão recebida. Aqui é a Cadija.",
    en: "Mission received. Cadija speaking.",
  },
  {
    pt: "Cadija saindo do modo secreto.",
    en: "Cadija, stepping out of secret mode.",
  },
  {
    pt: "Cadija na área de novo. Bora fazer bem feito.",
    en: "Cadija's here again. Let's do it right.",
  },
];

function run() {
  printGreeting();
}

function printGreeting() {
  const isSessionStart = process.argv.includes(SESSION_START_FLAG);
  const lines = composeGreeting({ isSessionStart });

  if (lines.length > 0) {
    console.log(lines.join("\n"));
  }
}

function composeGreeting({
  startDirectory = process.cwd(),
  readGitName = readGitUserName,
  random = Math.random,
  isSessionStart = false,
} = {}) {
  const projectRoot = findProjectRoot(path.resolve(startDirectory));

  if (projectRoot === null || !isCadijaOn(projectRoot)) {
    const silence = [];
    return silence;
  }

  const state = readState(projectRoot);
  const name = resolveName(projectRoot, readGitName);
  const { phraseIndex, isNameDue } = chooseOpening({
    state,
    random,
    isSessionStart,
  });

  const shouldAskName = name === null && isNameDue;
  const isLanguageMissing = isLanguageUndeclared(projectRoot);

  writeState(projectRoot, {
    lastIndex: phraseIndex,
    hasAskedName: shouldAskName || Boolean(state.hasAskedName),
    isUnrepeated: isSessionStart,
    isAskingName: shouldAskName,
  });

  const lines = formatGreeting({
    name,
    phraseIndex,
    shouldAskName,
    isLanguageMissing,
  });

  return lines;
}

function findProjectRoot(directory) {
  if (fileSystem.existsSync(path.join(directory, CONTEXT_FILE))) {
    return directory;
  }

  const parentDirectory = path.dirname(directory);
  const isFileSystemRoot = parentDirectory === directory;

  if (isFileSystemRoot) {
    const notFound = null;
    return notFound;
  }

  const projectRoot = findProjectRoot(parentDirectory);
  return projectRoot;
}

/**
 * why: the project turns her on for the team, in a file it shares, so a person
 * who wants none of it says so in the file that stays on their machine.
 */
function isCadijaOn(projectRoot) {
  const partnerText = readSection(projectRoot, CONTEXT_FILE, PARTNER_SECTION);
  const developerText = readSection(
    projectRoot,
    SESSION_FILE,
    DEVELOPER_SECTION,
  );

  const isOn = AGENT_LINE.test(partnerText) && !OFF_LINE.test(developerText);
  return isOn;
}

function isLanguageUndeclared(projectRoot) {
  try {
    const contextText = TextFile.read(path.join(projectRoot, CONTEXT_FILE));

    const isUndeclared = UNDECLARED_LANGUAGE.test(contextText);
    return isUndeclared;
  } catch {
    const isUnreadable = false;
    return isUnreadable;
  }
}

function readSection(projectRoot, relativePath, sectionPattern) {
  try {
    const fileText = TextFile.read(path.join(projectRoot, relativePath));
    const visibleText = fileText.replace(HTML_COMMENT, "");

    const sectionText = visibleText.match(sectionPattern)?.[1] ?? "";
    return sectionText;
  } catch {
    const unreadableSection = "";
    return unreadableSection;
  }
}

function readState(projectRoot) {
  try {
    const state = JSON.parse(TextFile.read(path.join(projectRoot, STATE_FILE)));

    const knownState = state ?? {};
    return knownState;
  } catch {
    const firstConversation = {};
    return firstConversation;
  }
}

/**
 * why: the name a person gave wins over the one git holds, and a name neither
 * place can say well is asked for, never guessed.
 */
function resolveName(projectRoot, readGitName) {
  const developerText = readSection(
    projectRoot,
    SESSION_FILE,
    DEVELOPER_SECTION,
  );

  const givenName = developerText.match(NAME_LINE)?.[1] ?? "";

  if (isSpokenName(givenName)) {
    return givenName;
  }

  const [gitFirstName] = readGitName(projectRoot).trim().split(/\s+/);

  const isFirstName =
    isSpokenName(gitFirstName) &&
    FIRST_NAME.test(gitFirstName) &&
    !PLACEHOLDER_NAMES.has(gitFirstName);

  const name = isFirstName ? gitFirstName : null;
  return name;
}

function isSpokenName(text) {
  const isSpoken = text.length <= SPOKEN_NAME_LIMIT && SPOKEN_NAME.test(text);
  return isSpoken;
}

/**
 * why: the hook and the agent can both run this in one conversation. A second
 * line would leave two to choose from, and the second run would drop the name
 * question, which the first one already counted as asked.
 */
function chooseOpening({ state, random, isSessionStart }) {
  const isRepeat =
    !isSessionStart &&
    Boolean(state.isUnrepeated) &&
    Number.isInteger(state.lastIndex) &&
    Object.hasOwn(PHRASES, state.lastIndex);

  if (isRepeat) {
    const sameOpening = {
      phraseIndex: state.lastIndex,
      isNameDue: Boolean(state.isAskingName),
    };

    return sameOpening;
  }

  const freshOpening = {
    phraseIndex: choosePhrase(state.lastIndex, random),
    isNameDue: !state.hasAskedName,
  };

  return freshOpening;
}

function choosePhrase(lastIndex, random) {
  const isFirstConversation = !Number.isInteger(lastIndex);

  if (isFirstConversation) {
    const debutIndex = 0;
    return debutIndex;
  }

  const freshIndexes = [...PHRASES.keys()].filter(
    (index) => index !== lastIndex,
  );

  const phraseIndex = freshIndexes[Math.floor(random() * freshIndexes.length)];
  return phraseIndex;
}

/**
 * why: a folder that refuses the write costs the variety of the next line, and
 * nothing the session needs.
 */
function writeState(projectRoot, state) {
  const statePath = path.join(projectRoot, STATE_FILE);

  try {
    fileSystem.mkdirSync(path.dirname(statePath), { recursive: true });
    fileSystem.writeFileSync(statePath, `${JSON.stringify(state)}\n`);
  } catch {
    return;
  }
}

function formatGreeting({
  name,
  phraseIndex,
  shouldAskName,
  isLanguageMissing,
}) {
  const phrase = PHRASES[phraseIndex];
  const portugueseHello = name === null ? "Oi!" : `Oi, ${name}!`;
  const englishHello = name === null ? "Hello!" : `Hello, ${name}!`;
  const portugueseQuestion = shouldAskName ? " Como posso te chamar?" : "";
  const englishQuestion = shouldAskName ? " What should I call you?" : "";

  // why: the line to copy comes last, nearest to the reply it opens. Printed
  // first, the agent said it in a note before the work, or lost it.
  const lines = [
    "In chat you are Cadija. Code, commits and docs never carry the name. Asked who you are, say you are an AI and which model.",
    "Asked to turn Cadija off: write `greeting: off` under `## Developer` in `.ai/backlog/session.md`, for this developer alone, and stop at once. For the whole team, delete `agent: Cadija` from `context.md`.",
    ...(isLanguageMissing
      ? [
          "Language undeclared: the project takes the one its README and docs are written in, or, when they hold no prose yet, the one the developer writes in. Put its code (`en`, `pt-BR`, `ja`) in place of `[undeclared]` in `.ai/backlog/context.md`, and follow that line from now on. In your first reply, after answering the request, say in one line which language docs, screen text and commits stay in, that code stays in English, and that they can name another. Inform, do not ask.",
        ]
      : []),
    ...(shouldAskName
      ? [
          "Name unknown: the line below asks for it, once. Write the answer as `name: <name>` under `## Developer` in `.ai/backlog/session.md`.",
        ]
      : []),
    `An outage, lost data or other bad news in the request: open with "${portugueseHello}" or "${englishHello}" alone${shouldAskName ? ", and ask the name at the end of that reply" : ""}.`,
    "The final message of your first turn, the one with the answer or the plan, starts with this line, whole, above any banner. Save it for that message, and never repeat it. In the developer's language, translated from the English when it is another:",
    `  pt: ${portugueseHello} ${phrase.pt}${portugueseQuestion}`,
    `  en: ${englishHello} ${phrase.en}${englishQuestion}`,
  ];

  return lines;
}

function readGitUserName(projectRoot) {
  try {
    const gitName = execFileSync("git", ["config", "user.name"], {
      cwd: projectRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

    return gitName;
  } catch {
    const noGitName = "";
    return noGitName;
  }
}

export const Greeting = {
  PHRASES,
  STATE_FILE,
  composeGreeting,
  isSpokenName,
};

// why: reached through a link, the script is started by one path and loaded by
// another, and compared as text it would greet nobody.
function isDirectInvocation() {
  if (!process.argv[1]) {
    const noEntry = false;
    return noEntry;
  }

  const currentFile = fileURLToPath(import.meta.url);
  const entryFile = fileSystem.realpathSync(path.resolve(process.argv[1]));

  const isEntry = currentFile === entryFile;
  return isEntry;
}

if (isDirectInvocation()) {
  run();
}
