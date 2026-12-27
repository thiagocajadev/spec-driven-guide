// why: `--mode` and `--track` choose nothing since the menu left. They stay, so
// an older script runs, and the word after each is not read as the folder.
const RETIRED_FLAGS = ["--mode", "--track"];
const VALUE_FLAGS = [
  "--flavor",
  "--require",
  "--each",
  "--for",
  ...RETIRED_FLAGS,
];
const SWITCHES = [
  "--help",
  "-h",
  "--version",
  "-v",
  "--quick",
  "--dry-run",
  "--no-bump",
  "--no-auto-update",
  "--strict",
  "--skip-hygiene",
  "--yes",
  "--auto",
  "--with-backlog",
  "--off",
];

const COMMANDS = new Set([
  "init",
  "review",
  "restore",
  "clear",
  "update",
  "hooks",
  "audit",
  "narrative",
]);

// why: a command that took this one in silence would install where the caller
// asked it not to, so beside a command it is named as not an option.
const BARE_SWITCH = "--new-only";
// why: beside another command it would vanish, and the command would act on
// the current folder instead of the one named.
const COMMAND_BY_FLAG = new Map([
  ["--each", "update"],
  ["--for", "hooks"],
]);

function parseCliArgs(argv) {
  const isDryRun = argv.some(isDryRunFlag);
  const positionals = argv.filter(isPositionalArg);
  const subcommand = findSubcommand(argv, positionals);

  const parsedArgs = {
    subcommand,
    // why: targetDirectory resolution (path.resolve) is caller's job, which keeps the parser pure.
    targetDirectory: positionals[subcommand ? 1 : 0] || null,
    help: argv.includes("--help") || argv.includes("-h"),
    version: argv.includes("--version") || argv.includes("-v"),
    unknownFlags: listUnknownFlags(argv, subcommand),
    quick: argv.includes("--quick"),
    isDryRun,
    isNewOnly: argv.includes(BARE_SWITCH),
    flavor: getArgValue(argv, "--flavor"),
    // why: null means unstated, so a re-install keeps what the manifest recorded.
    bump: argv.includes("--no-bump") ? false : null,
    autoUpdate: argv.includes("--no-auto-update") ? false : null,
    isStrict: argv.includes("--strict"),
    isHygieneSkipped: argv.includes("--skip-hygiene"),
    requiredChecks: parseListArg(argv, "--require"),
    // why: beside `--dry-run` an approval would delete or rewrite what the
    // caller asked only to see.
    isApproved: argv.includes("--yes") && !isDryRun,
    isBacklogIncluded: argv.includes("--with-backlog"),
    isAuto: argv.includes("--auto") && !isDryRun,
    parentDirectory: getArgValue(argv, "--each"),
    appName: getArgValue(argv, "--for"),
    isOff: argv.includes("--off"),
  };

  return parsedArgs;
}

/**
 * why: `--yes update` read "update" as a folder and installed the guide in it.
 * Behind an option the first word is the command when it names one; a folder of
 * that name is written `./update`.
 */
function findSubcommand(argv, [firstWord = null]) {
  const isCommand = firstWord === argv[0] || COMMANDS.has(firstWord);

  const subcommand = isCommand ? firstWord : null;
  return subcommand;
}

// why: whatever follows the `=`, the caller asked to look before writing.
function isDryRunFlag(argument) {
  const isDryRun =
    argument === "--dry-run" || argument.startsWith("--dry-run=");

  return isDryRun;
}

function listUnknownFlags(argv, subcommand) {
  const unknownFlags = argv
    .filter((argument) => argument.startsWith("-"))
    .filter((argument) => !SWITCHES.includes(argument))
    .filter((argument) => argument !== BARE_SWITCH || subcommand !== null)
    .filter((argument) => !isDryRunFlag(argument))
    .filter((argument) => !isValueFlag(argument.split("=").at(0), subcommand));

  return unknownFlags;
}

function isValueFlag(flag, subcommand) {
  const isKnown =
    VALUE_FLAGS.includes(flag) &&
    (!COMMAND_BY_FLAG.has(flag) || COMMAND_BY_FLAG.get(flag) === subcommand);

  return isKnown;
}

function isPositionalArg(arg, index, tokens) {
  if (arg.startsWith("-")) {
    return false;
  }

  const precedingToken = tokens[index - 1];
  const isPositional = !precedingToken || !VALUE_FLAGS.includes(precedingToken);
  return isPositional;
}

/**
 * why: a flag given with no value reads as empty instead of absent, so the
 * caller refuses it rather than install a default nobody asked for. The form
 * with `=` is the one many CI files write, and unread it would turn a required
 * check back into an optional one.
 */
function getArgValue(argv, flag) {
  const inlinePrefix = `${flag}=`;
  const inlineArgument = argv.find((argument) =>
    argument.startsWith(inlinePrefix),
  );

  if (inlineArgument !== undefined) {
    const inlineValue = inlineArgument.slice(inlinePrefix.length);
    return inlineValue;
  }

  const flagPosition = argv.indexOf(flag);

  if (flagPosition === -1) {
    return null;
  }

  const value = argv[flagPosition + 1] ?? "";
  return value;
}

/**
 * why: a flag given with no value keeps one empty name instead of vanishing,
 * so the caller can refuse it rather than run as if nothing was asked.
 */
function parseListArg(argv, flag) {
  const rawList = getArgValue(argv, flag);

  if (rawList === null) {
    const unstatedList = [];
    return unstatedList;
  }

  const listedNames = rawList.split(",").map((name) => name.trim());
  return listedNames;
}

export const CliParser = {
  parseCliArgs,
};
