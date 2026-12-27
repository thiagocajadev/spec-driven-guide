/**
 * Backlog Files: writes the starting files of `.ai/backlog/`. A file that exists
 * stays as it is, but a `context.md` with no `## Partner` gains that section.
 */

import fileSystem from "node:fs";
import path from "node:path";

import { TextFile } from "../../../assets/tooling/scripts/text-file.mjs";
import { KitSources } from "./instruction-assembler-sources.mjs";

const { SOURCE_INSTRUCTIONS } = KitSources;

const PARTNER_LANGUAGE =
  "Write to each developer in the language they write in.";

/**
 * Writes `.ai/backlog/{context,stack,tasks,learned,troubleshoot,guardrails}.md` at the project root.
 * Only writes each file if it does not already exist, and never overwrites user content.
 */
function writeBacklogFiles(targetDirectory) {
  const backlogDirectory = path.join(targetDirectory, ".ai", "backlog");
  fileSystem.mkdirSync(backlogDirectory, { recursive: true });

  writeContextFile(backlogDirectory, targetDirectory);
  writeStackFile(backlogDirectory);
  writeTasksFile(backlogDirectory);
  writeSessionFile(backlogDirectory);
  writeLearnedFile(backlogDirectory);
  writeTroubleshootFile(backlogDirectory);
  writeGuardrailsFile(backlogDirectory);

  /**
   * why: only a new `context.md` turns Cadija on, through its template. An
   * existing one belongs to a project whose developer never asked for her.
   */
  function writeContextFile(backlogDirectoryPath, projectDirectory) {
    const contextPath = path.join(backlogDirectoryPath, "context.md");

    if (fileSystem.existsSync(contextPath)) {
      injectPartnerSection(contextPath);
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "context.md",
    );

    const projectName = path.basename(projectDirectory);
    let contextContent = TextFile.read(templatePath);
    contextContent = contextContent
      .replace("{{PROJECT_NAME}}", projectName)
      .replace(
        "{{STACK}}",
        "declared in .ai/backlog/stack.md (run `land:` to populate)",
      );

    fileSystem.writeFileSync(contextPath, contextContent);
  }

  function injectPartnerSection(contextPath) {
    const existingContent = TextFile.read(contextPath);
    if (existingContent.includes("## Partner")) {
      return;
    }

    const separator = existingContent.endsWith("\n") ? "" : "\n";
    const injection = `\n## Partner\n\n${PARTNER_LANGUAGE}\n`;
    TextFile.rewrite(contextPath, `${existingContent}${separator}${injection}`);
  }

  function writeStackFile(backlogDirectoryPath) {
    const stackPath = path.join(backlogDirectoryPath, "stack.md");
    if (fileSystem.existsSync(stackPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "stack.md",
    );

    if (!fileSystem.existsSync(templatePath)) {
      return;
    }

    fileSystem.copyFileSync(templatePath, stackPath);
  }

  function writeTasksFile(backlogDirectoryPath) {
    const tasksPath = path.join(backlogDirectoryPath, "tasks.md");
    if (fileSystem.existsSync(tasksPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "tasks.md",
    );

    fileSystem.copyFileSync(templatePath, tasksPath);
  }

  function writeSessionFile(backlogDirectoryPath) {
    const sessionPath = path.join(backlogDirectoryPath, "session.md");
    if (fileSystem.existsSync(sessionPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "session.md",
    );

    fileSystem.copyFileSync(templatePath, sessionPath);
  }

  function writeLearnedFile(backlogDirectoryPath) {
    const learnedPath = path.join(backlogDirectoryPath, "learned.md");
    if (fileSystem.existsSync(learnedPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "learned.md",
    );

    fileSystem.copyFileSync(templatePath, learnedPath);
  }

  function writeTroubleshootFile(backlogDirectoryPath) {
    const troubleshootPath = path.join(backlogDirectoryPath, "troubleshoot.md");
    if (fileSystem.existsSync(troubleshootPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "troubleshoot.md",
    );

    fileSystem.copyFileSync(templatePath, troubleshootPath);
  }

  function writeGuardrailsFile(backlogDirectoryPath) {
    const guardrailsPath = path.join(backlogDirectoryPath, "guardrails.md");
    if (fileSystem.existsSync(guardrailsPath)) {
      return;
    }

    const templatePath = path.join(
      SOURCE_INSTRUCTIONS,
      "templates",
      "backlog",
      "guardrails.md",
    );

    fileSystem.copyFileSync(templatePath, guardrailsPath);
  }
}

export const BacklogFiles = {
  writeBacklogFiles,
};
