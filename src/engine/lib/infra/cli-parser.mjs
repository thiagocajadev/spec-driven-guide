function parseCliArgs(argv) {
  const subcommand = argv[0] && !argv[0].startsWith("-") ? argv[0] : null;

  const parsedArgs = {
    subcommand,
    // why: targetDirectory resolution (path.resolve) is caller's job, which keeps the parser pure.
    targetDirectory:
      argv.slice(subcommand ? 1 : 0).filter(isPositionalArg)[0] || null,
    help: argv.includes("--help") || argv.includes("-h"),
    version: argv.includes("--version") || argv.includes("-v"),
    quick: argv.includes("--quick"),
    isDryRun: argv.includes("--dry-run"),
    flavor: getArgValue(argv, "--flavor"),
    mode: getArgValue(argv, "--mode"),
    track: getArgValue(argv, "--track"),
    bump: !argv.includes("--no-bump"),
    // why: null means unstated, so a re-install keeps what the manifest recorded.
    autoUpdate: argv.includes("--no-auto-update") ? false : null,
    prompt: argv.includes("--prompt"),
    check: argv.includes("--check"),
    isStrict: argv.includes("--strict"),
    isHygieneSkipped: argv.includes("--skip-hygiene"),
    requiredChecks: parseListArg(argv, "--require"),
    isApproved: argv.includes("--yes"),
    isAuto: argv.includes("--auto"),
  };

  const finalArgs = parsedArgs;
  return finalArgs;
}

function isPositionalArg(arg, index, tokens) {
  if (arg.startsWith("-")) {
    return false;
  }

  const precedingToken = tokens[index - 1];
  const flagsThatConsumeNextArg = [
    "--flavor",
    "--mode",
    "--track",
    "--require",
  ];

  const isPositional =
    !precedingToken || !flagsThatConsumeNextArg.includes(precedingToken);

  return isPositional;
}

function getArgValue(argv, flag) {
  const flagPosition = argv.indexOf(flag);
  const value =
    flagPosition !== -1 && flagPosition + 1 < argv.length
      ? argv[flagPosition + 1]
      : null;

  return value;
}

/**
 * why: a flag given with no value keeps one empty name instead of vanishing,
 * so the caller can refuse it rather than run as if nothing was asked.
 */
function parseListArg(argv, flag) {
  const inlinePrefix = `${flag}=`;
  const inlineArgument = argv.find((argument) =>
    argument.startsWith(inlinePrefix),
  );

  if (!argv.includes(flag) && inlineArgument === undefined) {
    const unstatedList = [];
    return unstatedList;
  }

  // why: `--require=kit,router` is the form many CI files write; read silently
  // as absent, it would turn the required checks back into optional ones.
  const rawList =
    inlineArgument === undefined
      ? getArgValue(argv, flag)
      : inlineArgument.slice(inlinePrefix.length);

  const listedNames = (rawList ?? "").split(",").map((name) => name.trim());
  return listedNames;
}

function validateInit(args) {
  const isQuickMode = args.quick || args.mode === "quick";
  if (isQuickMode) {
    return null;
  }

  const isNonInteractive = args.mode || args.flavor;
  if (!isNonInteractive) {
    return null;
  }

  if (!args.flavor) {
    const missingFlavorError =
      "  ⚠️  --flavor is required for non-interactive mode.\n  Available: lite, vertical-slice, mvc, hexagonal, legacy";

    return missingFlavorError;
  }

  return null;
}

export const CliParser = {
  parseCliArgs,
  validateInit,
};
