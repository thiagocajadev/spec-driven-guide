/**
 * Command Text: spells a command of the CLI for the developer to run.
 */

import { FsUtils } from "./fs-utils.mjs";

const { isSamePath } = FsUtils;

/**
 * why: without the folder it was given, a printed command would act on the
 * project the developer is standing in.
 */
function spellCommand({
  command,
  targetDirectory,
  version = null,
  flags = [],
}) {
  const packageName =
    version === null ? "spec-driven-guide" : `spec-driven-guide@${version}`;

  const folder = isSamePath(targetDirectory, process.cwd())
    ? []
    : [`"${targetDirectory}"`];

  const commandText = ["npx", packageName, command, ...folder, ...flags].join(
    " ",
  );

  return commandText;
}

// why: `audit` refuses a folder, since it reads the project it runs in.
function spellAudit(targetDirectory) {
  const isHere = isSamePath(targetDirectory, process.cwd());
  const auditCommand = "npx spec-driven-guide audit";

  const commandText = isHere
    ? auditCommand
    : `cd "${targetDirectory}" && ${auditCommand}`;

  return commandText;
}

export const CommandText = {
  spellCommand,
  spellAudit,
};
