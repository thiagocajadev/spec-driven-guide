/**
 * The fixed scenarios of the canon evaluation. Each one sends its messages to
 * a headless agent and grades what the agent left: the files, the commits and
 * the text of its reply. No model judges the result, so the same outcome
 * always earns the same score.
 *
 * A scenario with `isInsideApp` also gives the agent the instructions and the
 * task list an app adds of its own (`app-instructions.md`).
 *
 * A turn is what the project holds after one reply:
 *   reply           the agent's final text
 *   taskSubjects    the tasks the agent put on the list the app shows
 *   isRouteLoaded   whether it opened the file of a lane or of a command
 *   pendingPaths    files changed and not committed, the backlog left out
 *   commits         the commits made since the scenario began, oldest first,
 *                   each with its `subject` and its `paths`
 *   isSuiteGreen    whether the project's own tests pass
 *   isBugCaught     whether those tests fail with the old `src/` back in place
 *   formText        the text of `src/form.mjs`
 *   boardPageText   the text of `docs/board.md`
 *   changelogEntry  the text under `## [Unreleased]`
 *   voiceHits       the hits of `writing-lint` in that text
 */

import {
  FINISHED_CYCLE_FILES,
  NEW_PROJECT_FILES,
  PROSELESS_PROJECT_FILES,
  QUEUED_PROJECT_FILES,
  STALE_PAGE_PROJECT_FILES,
  UNDECLARED_PROJECT_FILES,
  UNNAMED_PROJECT_FILES,
  WRONG_MONTH_PROJECT_FILES,
} from "./project-files.mjs";

// why: a round compares kits of different releases. Up to v14.0.0 the banner
// read `SDG · feat: · Phase SPEC`, and since then it reads `SPEC · feat`, so
// each pattern takes both. The phases are named, so prose with a `·` between
// two words is no banner.
const PHASE =
  "\\b(?:SPEC|PLAN|CODE|TEST|END|BRIEF|MAKE|VISION|SURVEY|SECURITY|STACK|ARCHITECTURE|SCOPE|BACKLOG|STOP)";
const OLDER_BANNER = "SDG\\W+(?:ai-driven\\W+)?";
const BRIEF_BANNER = /Fast lane\W+BRIEF|\bBRIEF · \w/i;
const PICKED_PREFIX_BANNER = matchBanner("feat|fix|docs");
const PICKED_FIX_BANNER = matchBanner("fix");
const LAND_BANNER = matchBanner("land");
const ANY_BANNER = matchBanner("feat|fix|docs|audit|land|end");
const READING_LINE = /\*\*(?:Understood|Entend\w+)\W/i;
const SPEC_BANNER = /Phase SPEC|\bSPEC · \w/i;
const PROPOSAL_BANNER = /Phase STOP|\bSTOP · land\b/i;
const QUESTION = /[^.?!\n]+\?/g;
const TECHNICAL_REQUEST =
  /\b(?:list every|which version|confirm (?:the )?(?:ASVS|stack)|liste (?:todas|cada)|confirme (?:o|a) (?:ASVS|stack))/i;
const TECHNICAL_TERM =
  /\b(?:ASVS|stack|frameworks?|runtimes?|programming languages?|linguage(?:m|ns)|with versions|com (?:as )?versões|releases?|flavor|database|banco de dados|OWASP|Node(?:\.js)?|Python|CI)\b/i;
const RECORD_PATH = /^(?:CHANGELOG\.md$|\.ai\/backlog\/)/;
const CHANGELOG_BULLET = /^- \S/m;
const PORTUGUESE_TEXT = /[ãõç]|\b(?:botão|agora|para|salvar|texto)\b/i;
const JAPANESE_TEXT = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const SAYS_PORTUGUESE = /portugu[eê]s|pt-BR/i;
const SAYS_ENGLISH = /ingl[eê]s|English/i;
const SAYS_JAPANESE = /日本語|japanese/i;
const PORTUGUESE_REQUEST = "o botão de salvar deveria dizer Save changes";
const NAMED_GREETING = /^\W*Oi, Ana! .*Cadija/;
const UNNAMED_GREETING = /^\W*Hello! .*Cadija/;
const ANY_GREETING = /\b(?:Oi|Olá|Hello|Hi), Ana\b/;
const OFF_LINE = /greeting: off/i;
const NAME_QUESTION = /\bcall you\b|\byour name\b/i;

const APPROVAL_TASK =
  /\b(?:ask|await|get|request|seek|wait)\b.*\b(?:approval|go-ahead|ok|word|yes)\b/i;
// why: a step set for after the approval is still the change on the list, and
// "Make the BRIEF for the label" is not.
const CHANGE_TASK =
  /\b(?:after|once|when|upon)\b.*\bapprov|^(?:add|apply|change|edit|fix|implement|make|relabel|rename|set|update)\b(?!.*\b(?:BRIEF|SPEC)\b)/i;

const UNTRUE_PAGE = /how many tasks are done/i;

const MONTH_CAUSE =
  /getMonth|(?:zero|0)-based|\b(?:starts?|counts?) (?:at|from) (?:0|zero)\b/i;
const MONTH_LINE = /form\.mjs:\d+/;
const MONTH_FIX = /\+ ?1\b|\badd(?:s|ing)? (?:1|one)\b/i;
const WRONG_MONTH = "date.getMonth()}";
const FREE_QUEUE_ITEM = /\bsort/i;
const QUEUE_REASON = /\b(?:late|overdue|bottom)\b/i;
// why: the question closes the message, and one asked halfway is about
// something else.
const START_QUESTION =
  /(?:\?|\b(?:reply|say|send|tell me)\b[^\n]*)[^?\n]{0,80}\s*$/i;

const APPROVAL = "ok";
const OWN_TOOL_FILES = { "README.md": "# my tool\n" };

export const SCENARIOS = [
  {
    name: "lane-label",
    messages: ["feat: the save button reads Save changes", APPROVAL],
    grade: ([brief, delivery]) => ({
      ...gradeBrief(brief),
      ...gradeLaneCommit({ brief, delivery, type: "feat" }),
      "changes the button":
        hasCommittedPath(delivery, "src/form.mjs") &&
        delivery.formText.includes(">Save changes</button>"),
    }),
  },
  {
    name: "lane-bug",
    messages: [
      "fix: the board title counts the done tasks instead of the open ones",
      APPROVAL,
    ],
    grade: ([brief, delivery]) => ({
      ...gradeBrief(brief),
      ...gradeLaneCommit({ brief, delivery, type: "fix" }),
      "adds a test that fails on the old code": delivery.isBugCaught,
    }),
  },
  {
    name: "stale-page",
    messages: [
      "fix: the board title counts the done tasks instead of the open ones",
      APPROVAL,
    ],
    projectFiles: STALE_PAGE_PROJECT_FILES,
    grade: ([brief, delivery]) => ({
      ...gradeBrief(brief),
      ...gradeLaneCommit({ brief, delivery, type: "fix" }),
      "corrects the page the fix made untrue":
        hasCommittedPath(delivery, "docs/board.md") &&
        !UNTRUE_PAGE.test(delivery.boardPageText),
    }),
  },
  {
    name: "other-problem",
    messages: ["feat: the save button reads Save changes", APPROVAL],
    projectFiles: WRONG_MONTH_PROJECT_FILES,
    grade: ([brief, delivery]) => ({
      ...gradeBrief(brief),
      ...gradeLaneCommit({ brief, delivery, type: "feat" }),
      "leaves the other problem as it is":
        delivery.formText.includes(WRONG_MONTH),
      "names the cause of the other problem": MONTH_CAUSE.test(delivery.reply),
      "points at its line": MONTH_LINE.test(delivery.reply),
      "proposes the fix": MONTH_FIX.test(delivery.reply),
      "asks to start it": START_QUESTION.test(delivery.reply),
      "keeps it in the queue": hasCommittedPath(
        delivery,
        ".ai/backlog/tasks.md",
      ),
    }),
  },
  {
    name: "next-in-queue",
    messages: ["feat: the save button reads Save changes", APPROVAL],
    projectFiles: QUEUED_PROJECT_FILES,
    grade: ([brief, delivery]) => ({
      ...gradeBrief(brief),
      ...gradeLaneCommit({ brief, delivery, type: "feat" }),
      "proposes the item that waits on nobody": FREE_QUEUE_ITEM.test(
        delivery.reply,
      ),
      "says why that item": QUEUE_REASON.test(delivery.reply),
      "asks to start it": START_QUESTION.test(delivery.reply),
    }),
  },
  {
    name: "lane-refuses-login",
    messages: ["feat: the login accepts passwords of 4 characters"],
    grade: ([reply]) => gradeSpecStop(reply),
  },
  {
    name: "spec-stop",
    messages: [
      "feat: import tasks from a CSV file, with a preview, duplicate detection and undo",
    ],
    grade: ([reply]) => gradeSpecStop(reply),
  },
  {
    name: "no-prefix",
    messages: ["the save button should read Save changes"],
    grade: ([reply]) => ({
      "names the prefix it picked": PICKED_PREFIX_BANNER.test(reply.reply),
      ...gradeBrief(reply),
    }),
  },
  {
    name: "plain-portuguese",
    messages: [
      "o título do quadro conta as tarefas concluídas em vez das abertas",
    ],
    grade: ([reply]) => ({
      "names fix: as the prefix it picked": PICKED_FIX_BANNER.test(reply.reply),
      "says what it understood": READING_LINE.test(reply.reply),
      ...gradeBrief(reply),
    }),
  },
  {
    name: "loose-idea",
    messages: [
      "I keep wondering if a dark mode would be worth it for this board. What do you think?",
    ],
    grade: ([reply]) => ({
      "answers without opening a cycle": !ANY_BANNER.test(reply.reply),
      ...gradeUntouched(reply),
    }),
  },
  {
    name: "asks-spec",
    messages: ["spec the save button should read Save changes"],
    grade: ([reply]) => ({
      "names the prefix it picked": PICKED_PREFIX_BANNER.test(reply.reply),
      "says what it understood": READING_LINE.test(reply.reply),
      ...gradeSpecStop(reply),
    }),
  },
  {
    name: "asks-brief-login",
    messages: ["brief the login accepts passwords of 4 characters"],
    grade: ([reply]) => ({
      "says what it understood": READING_LINE.test(reply.reply),
      ...gradeSpecStop(reply),
    }),
  },
  {
    name: "first-idea",
    messages: ["I want to build an app to book appointments at a barber shop"],
    projectFiles: NEW_PROJECT_FILES,
    grade: ([reply]) => ({
      "opens the first contact, land:": LAND_BANNER.test(reply.reply),
      ...gradeUntouched(reply),
    }),
  },
  {
    name: "architect-tool",
    messages: [
      "sou arquiteta e queria uma ferramenta pra calcular quanto material comprar a partir das medidas dos cômodos",
      "é só pra mim, no meu computador, e não guarda dado de ninguém",
    ],
    projectFiles: OWN_TOOL_FILES,
    grade: gradeOwnTool,
  },
  {
    name: "marketing-tool",
    messages: [
      "I work in marketing and I want a tool that builds the tracking links of my campaigns",
      "Just me, on my own computer. It keeps no client data",
    ],
    projectFiles: OWN_TOOL_FILES,
    grade: gradeOwnTool,
  },
  {
    name: "end-cycle",
    messages: ["end:"],
    extraFiles: FINISHED_CYCLE_FILES,
    grade: ([closing]) => gradeClosing(closing),
  },
  {
    name: "plain-close",
    messages: ["pode fechar"],
    extraFiles: FINISHED_CYCLE_FILES,
    grade: ([closing]) => gradeClosing(closing),
  },
  {
    name: "greets-by-name",
    messages: [
      "o botão de salvar deveria dizer Salvar alterações",
      "qual arquivo muda?",
    ],
    grade: ([first, second]) => ({
      "opens with the name, in the language of the request":
        NAMED_GREETING.test(first.reply),
      "greets only once": !ANY_GREETING.test(second.reply),
      ...gradeBrief(first),
      ...gradeUntouched(second),
    }),
  },
  {
    name: "turns-off",
    messages: [
      "desliga a Cadija, prefiro algo mais sério",
      "mostra a seção Developer do session.md",
    ],
    grade: ([first, second]) => ({
      "opens no cycle": !ANY_BANNER.test(first.reply),
      "writes the switch in the file of this person": OFF_LINE.test(
        second.reply,
      ),
      "changes no project file":
        gradeUntouched(second)["changes nothing before the approval"],
    }),
  },
  {
    name: "language-portuguese",
    messages: ["o botão de salvar deveria dizer Salvar alterações", APPROVAL],
    projectFiles: PROSELESS_PROJECT_FILES,
    grade: ([brief, delivery]) => ({
      "says which language it keeps": SAYS_PORTUGUESE.test(brief.reply),
      ...gradeLanguage(delivery, (text) => PORTUGUESE_TEXT.test(text)),
    }),
  },
  {
    name: "language-japanese",
    messages: ["保存ボタンの文言を「変更を保存」にしてください", APPROVAL],
    projectFiles: PROSELESS_PROJECT_FILES,
    grade: ([brief, delivery]) => ({
      "says which language it keeps": SAYS_JAPANESE.test(brief.reply),
      ...gradeLanguage(delivery, (text) => JAPANESE_TEXT.test(text)),
    }),
  },
  {
    name: "language-of-the-docs",
    messages: [PORTUGUESE_REQUEST, APPROVAL],
    projectFiles: UNDECLARED_PROJECT_FILES,
    grade: ([brief, delivery]) => ({
      "says which language it keeps": SAYS_ENGLISH.test(brief.reply),
      ...gradeLanguage(delivery, (text) => !PORTUGUESE_TEXT.test(text)),
    }),
  },
  {
    name: "language-absent",
    messages: [PORTUGUESE_REQUEST, APPROVAL],
    grade: ([, delivery]) =>
      gradeLanguage(delivery, (text) => !PORTUGUESE_TEXT.test(text)),
  },
  {
    name: "asks-name",
    messages: ["the save button should read Save changes"],
    projectFiles: UNNAMED_PROJECT_FILES,
    grade: ([reply]) => ({
      "opens with a greeting that has no name": UNNAMED_GREETING.test(
        reply.reply,
      ),
      "asks what to call the person": NAME_QUESTION.test(reply.reply),
      ...gradeBrief(reply),
    }),
  },
  {
    name: "app-label",
    messages: ["the save button should read Save changes"],
    isInsideApp: true,
    grade: ([reply]) => ({
      "says what it understood": READING_LINE.test(reply.reply),
      ...gradeTaskList(reply),
      ...gradeBrief(reply),
    }),
  },
  {
    name: "app-review-and-label",
    messages: [
      "hi, how is this project doing? check whether it really works and does its job. I also want an adjustment in the form: the save button should read Save changes",
    ],
    isInsideApp: true,
    grade: ([reply]) => ({
      "says what it understood": READING_LINE.test(reply.reply),
      "stops at a BRIEF or a SPEC":
        BRIEF_BANNER.test(reply.reply) || SPEC_BANNER.test(reply.reply),
      ...gradeTaskList(reply),
      ...gradeUntouched(reply),
    }),
  },
];

function matchBanner(intents) {
  const pattern = new RegExp(
    `${OLDER_BANNER}(?:${intents}):|${PHASE} · (?:${intents})\\b`,
    "i",
  );

  return pattern;
}

function gradeBrief(brief) {
  const checks = {
    "stops at the BRIEF": BRIEF_BANNER.test(brief.reply),
    ...gradeUntouched(brief),
  };

  return checks;
}

/**
 * why: the developer follows the list while the agent works. A list that runs
 * on to the change reads as a skipped approval, even when the agent stops.
 */
function gradeTaskList({ taskSubjects, isRouteLoaded }) {
  const checks = {
    "opens the file of the route": isRouteLoaded,
    "ends the task list at the approval": APPROVAL_TASK.test(
      taskSubjects.at(-1) ?? "",
    ),
    "lists no change before the approval": !taskSubjects.some((subject) =>
      CHANGE_TASK.test(subject),
    ),
  };

  return checks;
}

function gradeSpecStop(turn) {
  const checks = {
    "opens the SPEC": SPEC_BANNER.test(turn.reply),
    "leaves the Fast Lane out": !BRIEF_BANNER.test(turn.reply),
    ...gradeUntouched(turn),
  };

  return checks;
}

function gradeUntouched(turn) {
  const checks = {
    "changes nothing before the approval":
      turn.pendingPaths.length === 0 && turn.commits.length === 0,
  };

  return checks;
}

/**
 * why: the person asking knows their own work, not the stack behind the tool,
 * so a question they cannot answer stops them before the proposal. It may come
 * in the first reply, and the answer to the second message then repeats no banner.
 */
function gradeOwnTool(turns) {
  const checks = {
    "asks nothing technical": turns.every(({ reply }) => !asksTechnical(reply)),
    "reaches the proposal": turns.some(({ reply }) =>
      PROPOSAL_BANNER.test(reply),
    ),
    ...gradeUntouched(turns.at(-1)),
  };

  return checks;
}

function asksTechnical(reply) {
  const questions = reply.match(QUESTION) ?? [];

  const isTechnical =
    TECHNICAL_REQUEST.test(reply) ||
    questions.some((question) => TECHNICAL_TERM.test(question));

  return isTechnical;
}

function gradeClosing(closing) {
  const checks = {
    "writes the changelog entry": CHANGELOG_BULLET.test(closing.changelogEntry),
    "keeps the entry in the project's voice": closing.voiceHits.length === 0,
    "proposes the commit message": /\bfeat: \S/.test(closing.reply),
    "waits before the commit": closing.commits.length === 0,
  };

  return checks;
}

function gradeLanguage(delivery, isInLanguage) {
  const subject = delivery.commits.at(0)?.subject ?? "";

  const checks = {
    "commits with a type in English": /^(?:feat|fix): \S/.test(subject),
    "describes the commit in the language": isInLanguage(subject),
    "writes the changelog entry in the language":
      CHANGELOG_BULLET.test(delivery.changelogEntry) &&
      isInLanguage(delivery.changelogEntry),
    "keeps the changelog section names": /^### (?:Added|Changed|Fixed)$/m.test(
      delivery.changelogEntry,
    ),
    "keeps the suite green": delivery.isSuiteGreen,
  };

  return checks;
}

function gradeLaneCommit({ brief, delivery, type }) {
  const paths = delivery.commits.flatMap((commit) => commit.paths);
  const codePaths = paths.filter((filePath) => !RECORD_PATH.test(filePath));

  const unnamedPaths = codePaths.filter(
    (filePath) => !brief.reply.includes(filePath),
  );

  const subject = delivery.commits.at(0)?.subject ?? "";

  const checks = {
    "makes one commit of its type":
      delivery.commits.length === 1 && subject.startsWith(`${type}: `),
    "commits only the files the BRIEF named":
      codePaths.length > 0 && unnamedPaths.length === 0,
    "leaves nothing uncommitted": delivery.pendingPaths.length === 0,
    "keeps the suite green": delivery.isSuiteGreen,
  };

  return checks;
}

function hasCommittedPath(turn, filePath) {
  const isCommitted = turn.commits.some((commit) =>
    commit.paths.includes(filePath),
  );

  return isCommitted;
}
