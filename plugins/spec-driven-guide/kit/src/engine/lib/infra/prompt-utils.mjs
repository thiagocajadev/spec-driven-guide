import fileSystem from "node:fs";
import path from "node:path";
import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";

/**
 * why: `init --quick` asks nothing, and the plugin runs it from a folder with
 * no node_modules, so the prompts load only when a question is asked.
 */
async function loadPrompts() {
  const prompts = await import("@inquirer/prompts");
  return prompts;
}

function isExitError(error) {
  const isExit =
    error.name === "ExitPromptError" || error.message?.includes("force closed");

  return isExit;
}

async function safeSelect(options) {
  try {
    const { select } = await loadPrompts();
    const selection = await select(options);
    return selection;
  } catch (error) {
    if (isExitError(error)) {
      const backSignal = "back";
      return backSignal;
    }

    throw error;
  }
}

async function safeCheckbox(options) {
  try {
    const { checkbox } = await loadPrompts();
    const selection = await checkbox(options);
    return selection;
  } catch (error) {
    if (isExitError(error)) {
      const backList = ["back"];
      return backList;
    }

    throw error;
  }
}

async function safeConfirm(options) {
  try {
    const { confirm } = await loadPrompts();
    const isConfirmed = await confirm(options);
    return isConfirmed;
  } catch (error) {
    if (isExitError(error)) {
      const isAborted = false;
      return isAborted;
    }

    throw error;
  }
}

/**
 * why: what a person types here is their name, so the accents stay, and so does
 * the hyphen: "João" is not "Joao". Composing the letters (NFC) gives the same
 * text whichever way the keyboard sent it. A tag and a line break have no place
 * in a name.
 */
function sanitizeInput(value, maxLength = 200) {
  if (!value) {
    const emptyInput = "";
    return emptyInput;
  }

  const sanitizedInput = String(value)
    .normalize("NFC")
    .replace(/<[^>]*>?/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);

  return sanitizedInput;
}

async function safeInput(options) {
  const { minLength = 0, maxLength = 200, ...inquirerOptions } = options;

  try {
    const { input } = await loadPrompts();

    while (true) {
      const response = await input(inquirerOptions);
      if (response === "back") {
        const backSignal = "back";
        return backSignal;
      }

      const sanitized = sanitizeInput(response, maxLength);

      if (minLength > 0 && sanitized.length < minLength) {
        console.log(
          `\n  ⚠️  Input too short (minimum ${minLength} characters).\n`,
        );

        continue;
      }

      return sanitized;
    }
  } catch (error) {
    if (isExitError(error)) {
      const backResult = "back";
      return backResult;
    }

    throw error;
  }
}

const PROJECT_ROOT = process.cwd();

function isMaintainerMode() {
  const packagePath = path.join(PROJECT_ROOT, "package.json");
  if (!fileSystem.existsSync(packagePath)) {
    return false;
  }

  try {
    const packageData = JSON.parse(TextFile.read(packagePath));

    const isMaintainer = packageData.name === "spec-driven-guide";
    return isMaintainer;
  } catch {
    return false;
  }
}

export const PromptUtils = {
  isMaintainerMode,
  safeSelect,
  safeCheckbox,
  safeConfirm,
  safeInput,
  sanitizeInput,
};
