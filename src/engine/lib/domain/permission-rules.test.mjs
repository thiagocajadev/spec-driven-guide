import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";

import { TemporaryDirectory } from "../../../../tests/support/temporary-directory.mjs";
import { PermissionRules } from "./permission-rules.mjs";

const { inspectPermissions, isDroppedInAutoMode, holdsCredential } =
  PermissionRules;

function inspect({ files = {}, userSettings, platform = "linux" }) {
  const projectDirectory = TemporaryDirectory.make("sdg-permissions-");
  const userFolder = TemporaryDirectory.make("sdg-permissions-user-");

  for (const [relativePath, content] of Object.entries(files)) {
    const filePath = path.join(projectDirectory, relativePath);
    fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
    fileSystem.writeFileSync(filePath, content);
  }

  if (userSettings !== undefined) {
    const userPath = path.join(userFolder, "settings.json");
    fileSystem.writeFileSync(userPath, userSettings);
  }

  const inspection = inspectPermissions({
    projectDirectory,
    userFolder,
    platform,
  });

  return inspection;
}

function writeRules(permissions) {
  const settingsText = JSON.stringify({ permissions });
  return settingsText;
}

function judgeWith(permissions, commandLine, platform) {
  const { commands } = inspect({
    platform,
    files: {
      ".ai/backlog/context.md": `test: \`${commandLine}\`\n`,
      ".claude/settings.json": writeRules(permissions),
    },
  });

  const decisions = commands[0].tools.map(({ rule }) => rule?.kind ?? "none");
  return decisions;
}

describe("PermissionRules.inspectPermissions()", { concurrency: true }, () => {
  it("reads the rules of the three files, and says which one each came from", () => {
    const { settingsFiles } = inspect({
      files: {
        ".claude/settings.json": writeRules({ allow: ["Bash(npm test)"] }),
        ".claude/settings.local.json": writeRules({ ask: ["Bash(git *)"] }),
      },
      userSettings: writeRules({ deny: ["Read(.env)"] }),
    });

    const expectedRules = [
      { kind: "ask", text: "Bash(git *)", scope: "project-local" },
      { kind: "allow", text: "Bash(npm test)", scope: "project" },
      { kind: "deny", text: "Read(.env)", scope: "user" },
    ];

    const actualRules = settingsFiles.flatMap(({ rules }) => rules);

    assert.deepEqual(actualRules, expectedRules);
  });

  it("takes the command alone from a line that also explains it", () => {
    const contextLines = [
      "test: none, no suite yet",
      "build: npm run build (tsc)",
      "lint: nonesuch && (make all)",
    ];

    const { commands } = inspect({
      files: { ".ai/backlog/context.md": `${contextLines.join("\n")}\n` },
    });

    const expectedCommands = ["nonesuch", "(make all)", "npm run build"];

    const actualCommands = commands.map(({ commandLine }) => commandLine);

    assert.deepEqual(actualCommands, expectedCommands);
  });

  it("tells a file that is absent, one with no rules and one it cannot read apart", () => {
    const { settingsFiles } = inspect({
      files: { ".claude/settings.json": '{ "model": "sonnet" }' },
      userSettings: "{ broken",
    });

    const expectedStatuses = ["absent", "read", "unreadable"];
    const actualStatuses = settingsFiles.map(({ status }) => status);

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("does not read a list of rules with another shape as no rules", () => {
    const shapes = [
      "[]",
      '{ "permissions": [] }',
      '{ "permissions": { "deny": "Bash" } }',
      '{ "permissions": { "deny": [{}] } }',
    ];

    const expectedStatuses = shapes.map(() => "unreadable");
    const actualStatuses = shapes.map(
      (userSettings) => inspect({ userSettings }).settingsFiles.at(-1).status,
    );

    assert.deepEqual(actualStatuses, expectedStatuses);
  });

  it("reads the commands the project declares, and skips a template, a placeholder and none", () => {
    const { commands } = inspect({
      files: {
        ".ai/backlog/context.md": [
          "test: `npm test` (the whole suite)",
          "test one: `node --test <path>`",
          "lint: npm run lint",
          "build: none",
          "gate: [the full CI gate, if the project has one, or `none`]",
        ].join("\n"),
      },
    });

    const expectedCommands = ["npm test", "npm run lint"];
    const actualCommands = commands.map(({ commandLine }) => commandLine);

    assert.deepEqual(actualCommands, expectedCommands);
  });

  it("lets deny win over ask, and ask over allow, whatever the file", () => {
    const allow = ["Bash(npm test)"];
    const ask = ["Bash(npm *)"];
    const deny = ["Bash"];

    const expectedDecisions = [["allow"], ["ask"], ["deny"]];
    const actualDecisions = [
      judgeWith({ allow }, "npm test"),
      judgeWith({ allow, ask }, "npm test"),
      judgeWith({ allow, ask, deny }, "npm test"),
    ];

    assert.deepEqual(actualDecisions, expectedDecisions);
  });

  it("matches a wildcard the way Claude Code documents it", () => {
    const cases = [
      ["Bash(npm run *)", "npm run"],
      ["Bash(npm run:*)", "npm run lint"],
      ["Bash(ls *)", "lsof"],
      ["Bash(ls*)", "lsof"],
      ["Bash(npm test)", "npm test --watch"],
      ["Bash(npm.test)", "npm-test"],
      ["Read(npm test)", "npm test"],
    ];

    const expectedDecisions = [
      "allow",
      "allow",
      "none",
      "allow",
      "none",
      "none",
      "none",
    ];

    const actualDecisions = cases.map(
      ([rule, commandLine]) => judgeWith({ allow: [rule] }, commandLine)[0],
    );

    assert.deepEqual(actualDecisions, expectedDecisions);
  });

  it("judges PowerShell apart on Windows, where case does not matter", () => {
    const allow = ["PowerShell(NPM test)"];

    const expectedDecisions = [["none"], ["none", "allow"]];
    const actualDecisions = [
      judgeWith({ allow }, "npm test", "linux"),
      judgeWith({ allow }, "npm test", "win32"),
    ];

    assert.deepEqual(actualDecisions, expectedDecisions);
  });

  it("judges each part of a joined command, in one pair of backticks or in several", () => {
    const declarations = [
      "gate: `npm run lint && npm test; git push`",
      "gate: `npm run lint` && `npm test` ; `git push` (before a merge)",
    ];

    const expectedPart = [
      ["npm run lint", "none"],
      ["npm test", "allow"],
      ["git push", "deny"],
    ];

    const expectedParts = [expectedPart, expectedPart];
    const actualParts = declarations.map((declaration) => {
      const { commands } = inspect({
        files: {
          ".ai/backlog/context.md": declaration,
          ".claude/settings.json": writeRules({
            allow: ["Bash(npm test)"],
            deny: ["Bash(git push *)"],
          }),
        },
      });

      const parts = commands.map(({ commandLine, tools }) => [
        commandLine,
        tools[0].rule?.kind ?? "none",
      ]);

      return parts;
    });

    assert.deepEqual(actualParts, expectedParts);
  });

  it("names no rule for a command that no exact rule can stand for", () => {
    const token = ["ghp", "a".repeat(36)].join("_");

    const commandLines = [
      'echo "a && b" && npm test',
      "node --test src/*.test.mjs",
      "node report.mjs < in > out",
      "echo $(whoami)",
      `deploy ${token}`,
    ];

    const expectedStatuses = commandLines.map(() => "inexact");
    const actualStatuses = commandLines.map((commandLine) => {
      const { commands } = inspect({
        files: { ".ai/backlog/context.md": `test: \`${commandLine}\`\n` },
      });

      return commands[0].status;
    });

    assert.deepEqual(actualStatuses, expectedStatuses);
  });
});

describe("PermissionRules.isDroppedInAutoMode()", () => {
  it("names the broad allow rules, and leaves a narrow one and a deny alone", () => {
    const broadRules = [
      "Bash",
      "Bash(*)",
      "PowerShell(*)",
      "Bash(python*)",
      "Bash(node:*)",
      "Bash(* --version)",
      "Bash(npm run *)",
      "PowerShell(Node *)",
      "Agent",
    ].map((text) => ({ kind: "allow", text }));

    const keptRules = [
      { kind: "allow", text: "Bash(npm test)" },
      { kind: "allow", text: "Bash(node scripts/check.mjs)" },
      { kind: "allow", text: "Bash(git log *)" },
      { kind: "allow", text: "Read(*)" },
      { kind: "deny", text: "Bash(*)" },
    ];

    const expectedDropped = [...broadRules];
    const actualDropped = [...broadRules, ...keptRules].filter(
      isDroppedInAutoMode,
    );

    assert.deepEqual(actualDropped, expectedDropped);
  });
});

describe("PermissionRules.holdsCredential()", () => {
  it("finds a credential in the shapes a saved command carries, and passes a plain rule", () => {
    const token = ["npm", "a".repeat(36)].join("_");

    const secretRules = [
      `Bash(npm login ${token})`,
      "Bash(DB_PASSWORD=abc npm test)",
      'Bash(curl -H "Authorization: Bearer abc" x)',
      "Bash(git clone https://ana:abc@specdrivenguide.org/x)",
      "Bash(deploy --api-key abc)",
      "Bash(AWS_SECRET_ACCESS_KEY=abc aws s3 ls)",
      "Bash(SECRET_KEY=abc npm test)",
      "Bash(PGPASSWORD=abc psql)",
      "Bash(curl -u ana:abc https://specdrivenguide.org)",
      "Bash(mysql -uana -pabc)",
    ];

    const plainRules = [
      "Bash(npm test)",
      "Bash(node scripts/check-secrets.mjs)",
      "Bash(mkdir -p dist)",
      "Bash(NODE_ENV=test npm test)",
      "Bash(git clone https://specdrivenguide.org/x)",
      "WebFetch(domain:specdrivenguide.org)",
    ];

    const expectedFound = secretRules;
    const actualFound = [...secretRules, ...plainRules].filter(holdsCredential);

    assert.deepEqual(actualFound, expectedFound);
  });
});
