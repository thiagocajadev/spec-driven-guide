/**
 * Guard Read Only: knows the few forms of a refused command that only read, or
 * only touch the index. It reads the line word by word, and a word it cannot read
 * for certain leaves the command refused.
 */

// why: a bare word holds nothing a shell expands, groups, comments out or splits.
// Curly quotes are quotes to PowerShell. Text glued after a closing quote is a
// second word to PowerShell and the same one to bash, so it is no word here.
const BARE_CHARACTER = String.raw`[^\s"'\\\x60$()<>#,;|&\u2018-\u201E]`;
const QUOTED_TEXT = String.raw`"[^"\\\x60]*"|'[^']*'`;
const WORD = String.raw`(?:${QUOTED_TEXT}|(?![@{])${BARE_CHARACTER}(?:${QUOTED_TEXT}|${BARE_CHARACTER})*)`;
const REDIRECTION = String.raw`(?:\d|&)?>{1,2}(?:&\d|[ \t]*${WORD})`;
const WORD_OR_REDIRECTION = new RegExp(
  String.raw`[ \t]*(?:(${REDIRECTION})|(${WORD}))(?=[ \t]|$)`,
  "y",
);
const QUOTES = /["']/g;
// why: a leading variable may hold an option, and `$@` or `${list[@]}` becomes many
// words even inside quotes.
const HIDDEN_WORD = /^\$|\$@|\$\{[^}]*@/;

const FIELD_OPTIONS = new Set(["-f", "-F", "--field", "--raw-field"]);
const VALUE_OPTIONS = new Set([
  ...FIELD_OPTIONS,
  "-H",
  "-q",
  "-t",
  "-p",
  "--header",
  "--jq",
  "--template",
  "--preview",
  "--hostname",
  "--cache",
]);
const METHOD_OPTIONS = new Set(["-X", "--method"]);
const PLAIN_OPTION =
  /^(?:-i|-[fFHqtp][^\s]+|--(?:include|paginate|slurp|silent|verbose)|--(?:field|raw-field|header|jq|template|preview|hostname|cache)=.*)$/s;
const GLUED_METHOD = /^(?:-X=?|--method=)(.+)$/s;

const QUIET_OPTIONS = new Set(["-q", "--quiet"]);
const STAGED_OPTIONS = new Set(["-S", "--staged"]);
const CONFIG_READ_OPTIONS = new Set([
  "--global",
  "--local",
  "--system",
  "--worktree",
  "--show-origin",
  "--show-scope",
  "--all",
]);

/**
 * why: with the method named as GET, gh sends the fields in the query and writes
 * nothing. The last method named wins, so each one has to be GET, and an option
 * this list does not know may hide another (`-iXPOST`).
 */
function isFieldRead(argumentsText) {
  const words = readWords(argumentsText);

  if (words === null) {
    const isUnread = false;
    return isUnread;
  }

  const methods = [];

  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    const gluedMethod = word.match(GLUED_METHOD);

    if (METHOD_OPTIONS.has(word) || VALUE_OPTIONS.has(word)) {
      index += 1;
      methods.push(...(METHOD_OPTIONS.has(word) ? [words[index] ?? ""] : []));
      continue;
    }

    if (gluedMethod) {
      methods.push(gluedMethod[1]);
      continue;
    }

    if (word.startsWith("-") && !PLAIN_OPTION.test(word)) {
      const isUnknownOption = false;
      return isUnknownOption;
    }
  }

  const isRead =
    methods.length > 0 && methods.every((method) => /^GET$/i.test(method));

  return isRead;
}

// why: a restore of the index alone keeps every file on disk.
function isIndexRestore(subcommand) {
  const [verb, ...operands] = readWords(subcommand) ?? [];
  const separatorIndex = operands.indexOf("--");
  const optionWords =
    separatorIndex === -1 ? operands : operands.slice(0, separatorIndex);

  const isKnown = (word) =>
    !word.startsWith("-") ||
    word === "--" ||
    QUIET_OPTIONS.has(word) ||
    STAGED_OPTIONS.has(word);

  const isIndexOnly =
    verb === "restore" &&
    optionWords.some((word) => STAGED_OPTIONS.has(word)) &&
    operands.every(isKnown);

  return isIndexOnly;
}

// why: `git config <key>` prints the value, and a word after the key writes one.
function isHooksPathRead(subcommand) {
  const words = readWords(subcommand) ?? [];
  const [verb, ...keyWords] = words.filter(
    (word) => !CONFIG_READ_OPTIONS.has(word),
  );

  const key = keyWords[0] === "get" ? keyWords.slice(1) : keyWords;

  const isRead =
    verb === "config" &&
    key.length === 1 &&
    key[0].toLowerCase() === "core.hookspath";

  return isRead;
}

function readWords(commandText) {
  const words = [];
  const text = commandText.trimEnd();
  let offset = 0;

  while (offset < text.length) {
    WORD_OR_REDIRECTION.lastIndex = offset;
    const match = WORD_OR_REDIRECTION.exec(text);
    const word = match?.[2]?.replace(QUOTES, "") ?? "";

    if (match === null || HIDDEN_WORD.test(word)) {
      const unreadable = null;
      return unreadable;
    }

    offset = WORD_OR_REDIRECTION.lastIndex;
    words.push(...(match[2] === undefined ? [] : [word]));
  }

  return words;
}

export const GuardReadOnly = {
  isFieldRead,
  isIndexRestore,
  isHooksPathRead,
};
