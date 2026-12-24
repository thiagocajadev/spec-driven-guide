/**
 * Guard Vocabulary: the tools the guard knows by name, the grammar of a command
 * line that more than one reader needs, and how an executable is recognized.
 */

const EXECUTABLE_SUFFIX = /\.(?:exe|cmd)$/;

const GIT = "git";
const PACKAGE_MANAGER = "package manager";
const GITHUB_CLI = "gh";

const TOOL_EXECUTABLES = new Map([
  [GIT, new Set(["git"])],
  [PACKAGE_MANAGER, new Set(["npm", "pnpm", "yarn"])],
  [GITHUB_CLI, new Set(["gh"])],
]);

const DIRECTORY_CHANGE_MENTION =
  /(?<![\w.-])(?:cd|chdir|pushd|popd|set-location|push-location|pop-location|sl)(?![\w.-])/i;

const ARGUMENT_TOKEN = /"[^"]*"|'[^']*'|\S+/g;
const LEADING_GROUPING = /^[({]+/;

function readExecutableName(token) {
  const baseName = token.split(/[\\/]/).pop().toLowerCase();

  const executableName = baseName.replace(EXECUTABLE_SUFFIX, "");
  return executableName;
}

function findToolOf(executable) {
  const toolEntry = [...TOOL_EXECUTABLES].find(([, executables]) =>
    executables.has(executable),
  );

  const tool = toolEntry?.[0] ?? null;
  return tool;
}

export const GuardVocabulary = {
  GIT,
  PACKAGE_MANAGER,
  GITHUB_CLI,
  TOOL_EXECUTABLES,
  DIRECTORY_CHANGE_MENTION,
  ARGUMENT_TOKEN,
  LEADING_GROUPING,
  readExecutableName,
  findToolOf,
};
