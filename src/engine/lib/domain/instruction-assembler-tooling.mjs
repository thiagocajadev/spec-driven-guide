/**
 * Tooling Assets: copies the scripts and hooks of the kit, wires the `bump` script
 * and the `pre-push` hook, and takes out of `package.json` a script whose file left.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { ManifestUtils } from "./manifest-utils.mjs";
import { FsUtils } from "../core/fs-utils.mjs";
import { TextDedent } from "../core/text-dedent.mjs";
import { KitEmission } from "./kit-emission.mjs";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { KitSources } from "./instruction-assembler-sources.mjs";

const { dedent } = TextDedent;
const { isPackageOnlyAsset } = ManifestUtils;
const { writeJsonAtomic, safeReadJson } = FsUtils;
const { resolveKitPath } = KitEmission;
const { SOURCE_TOOLING } = KitSources;

const NPM_TEST_PLACEHOLDER = "no test specified";

/**
 * Injects automation scripts and configurations (Bump, Husky) if enabled.
 * Idempotent: skips if scripts/bump.mjs exists or if selections.bump is false.
 */
function writeAutomationScripts(targetDirectory, selections) {
  if (!selections.bump) {
    return;
  }

  const scriptsDir = path.join(targetDirectory, "scripts");
  const bumpScriptPath = path.join(scriptsDir, "bump.mjs");

  const packagePath = path.join(targetDirectory, "package.json");
  const packageData = safeReadJson(packagePath);
  if (!packageData) {
    return;
  }

  const hasExistingBump =
    packageData.scripts &&
    (packageData.scripts.bump ||
      packageData.scripts.release ||
      packageData.scripts.version);

  if (hasExistingBump && !fileSystem.existsSync(bumpScriptPath)) {
    return;
  }

  writeBumpCopy(scriptsDir, bumpScriptPath);

  if (!packageData.scripts) {
    packageData.scripts = {};
  }

  if (!packageData.scripts.bump) {
    packageData.scripts.bump = "node scripts/bump.mjs";
    writeJsonAtomic(packagePath, packageData, TextFile.read(packagePath));
  }

  const huskyDirectory = path.join(targetDirectory, ".husky");
  if (fileSystem.existsSync(huskyDirectory) && hasTestToRun(packageData)) {
    const prePushPath = path.join(huskyDirectory, "pre-push");
    const nvmShim = dedent`
      # NVM Shim (Essential for projects Staff in Linux/NVM)
      export NVM_DIR="$HOME/.nvm"
      [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
    `;

    const bumpCmd = "# Pre-push check (non-mutating)\nnpm test";

    if (fileSystem.existsSync(prePushPath)) {
      const content = TextFile.read(prePushPath);
      if (!content.includes("npm test")) {
        const separator = content.endsWith("\n") ? "" : "\n";
        const newPrePushContent = `${content}${separator}\n${nvmShim}\n${bumpCmd}\n`;
        TextFile.rewrite(prePushPath, newPrePushContent);
      }
    } else {
      const prePushContent = dedent`
        #!/usr/bin/env sh

        ${nvmShim}

        ${bumpCmd}
      `;

      fileSystem.writeFileSync(prePushPath, prePushContent, { mode: 0o755 });
    }
  }
}

// why: `npm test` fails with no script, and with the one `npm init` writes, so the
// line would refuse every push. The next update adds it once there is a test.
function hasTestToRun({ scripts }) {
  const testScript = String(scripts.test ?? "").trim();

  const isRunnable =
    testScript !== "" && !testScript.includes(NPM_TEST_PLACEHOLDER);

  return isRunnable;
}

const BUMP_COPY_MARKER = "The release bump of the `manual` mode";

/**
 * why: the same file the kit ships in tooling/scripts/, so a fix to the bump
 * reaches the project's scripts/ too. A copy the kit wrote carries the
 * module's header and is refreshed on every init and update, which a copy
 * written once and never again did not; a bump the developer wrote has no
 * such header and is never touched.
 */
function writeBumpCopy(scriptsDir, bumpScriptPath) {
  const templateContent = TextFile.read(
    path.join(SOURCE_TOOLING, "scripts", "bump.mjs"),
  );

  if (!fileSystem.existsSync(bumpScriptPath)) {
    fileSystem.mkdirSync(scriptsDir, { recursive: true });
    fileSystem.writeFileSync(bumpScriptPath, templateContent);
    return;
  }

  const existingContent = TextFile.read(bumpScriptPath);
  const isKitCopy = existingContent.includes(BUMP_COPY_MARKER);
  if (!isKitCopy || existingContent === templateContent) {
    return;
  }

  TextFile.write(
    bumpScriptPath,
    templateContent,
    TextFile.readFormat(bumpScriptPath),
  );
}

// why: the kit moved from .ai/tooling/ to .ai/kit/tooling/, and a project may hold either path.
const PRUNE_SCRIPT_PATH = String.raw`(?:\.[\\/])?(\.ai[\\/](?:kit[\\/])?tooling[\\/]scripts[\\/]prune-backlog\.mjs)`;
const PRUNE_COMMAND = new RegExp(
  `^node\\s+${PRUNE_SCRIPT_PATH}(?:\\s+--keep[\\s=]+\\d+)?$`,
);
const PRUNE_MENTION = new RegExp(`(?:^|[\\s"'])${PRUNE_SCRIPT_PATH}`);

/**
 * why: `prune-backlog.mjs` left the kit, so a script the developer wired to it
 * fails from the next install on. Only a script that does nothing else goes: a
 * chained command may do work the project still needs, so it is named instead.
 * The file must be absent too, which keeps a copy the project put there itself.
 */
function removeDeadKitScripts(targetDirectory) {
  const packagePath = path.join(targetDirectory, "package.json");
  const packageData = safeReadJson(packagePath);
  const deadScripts = listDeadScripts(targetDirectory, packageData?.scripts);

  const removable = deadScripts.filter(({ isWholeCommand }) => isWholeCommand);
  const keptNames = deadScripts
    .filter(({ isWholeCommand }) => !isWholeCommand)
    .map(({ name }) => name);

  for (const { name } of removable) {
    delete packageData.scripts[name];
  }

  const isWritten =
    removable.length > 0 &&
    writeJsonAtomic(packagePath, packageData, TextFile.read(packagePath));

  const removedNames = isWritten ? removable.map(({ name }) => name) : [];
  const removalReport = { removedNames, keptNames };
  return removalReport;
}

function listDeadScripts(targetDirectory, scripts) {
  const deadScripts = Object.entries(scripts ?? {})
    .filter(([, command]) => typeof command === "string")
    .map(([name, command]) => ({
      name,
      prunePath: PRUNE_MENTION.exec(command)?.[1],
      isWholeCommand: PRUNE_COMMAND.test(command.trim()),
    }))
    .filter(
      ({ prunePath }) =>
        prunePath !== undefined &&
        !fileSystem.existsSync(
          path.join(targetDirectory, prunePath.replaceAll("\\", "/")),
        ),
    );

  return deadScripts;
}

function writeToolingAssets(targetDirectory) {
  const sourceToolingDir = SOURCE_TOOLING;
  const targetToolingDir = resolveKitPath(targetDirectory, "tooling");

  const hasSourceAssets = fileSystem.existsSync(sourceToolingDir);
  if (!hasSourceAssets) {
    return;
  }

  fileSystem.cpSync(sourceToolingDir, targetToolingDir, {
    recursive: true,
    force: true,
    filter: (sourcePath) =>
      !isPackageOnlyAsset(
        path.join("tooling", path.relative(sourceToolingDir, sourcePath)),
      ),
  });

  const executableHooks = ["pre-commit", "commit-msg"];
  for (const hookName of executableHooks) {
    const hookPath = path.join(targetToolingDir, "husky", hookName);
    const hookExists = fileSystem.existsSync(hookPath);
    if (hookExists) {
      fileSystem.chmodSync(hookPath, 0o755);
    }
  }
}

export const ToolingAssets = {
  writeAutomationScripts,
  removeDeadKitScripts,
  writeToolingAssets,
};
