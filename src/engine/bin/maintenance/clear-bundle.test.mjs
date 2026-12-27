import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const CLI_PATH = path.join(import.meta.dirname, "../index.mjs");
const SHIPPED_COMMIT_MSG_PATH = path.join(
  import.meta.dirname,
  "../../../assets/tooling/husky/commit-msg",
);
const SESSION_FILE = ".ai/backlog/session.md";
const KIT_FILE = ".ai/kit/skills/code-style.md";
const ROUTER_FILE = "AGENTS.md";
const OWN_FILE = "src/main.js";
const SETTINGS_FILE = ".claude/settings.json";
const LOCAL_SETTINGS_FILE = ".claude/settings.local.json";
const KIT_HOOK_SETTINGS =
  '{"hooks":{"PreToolUse":[{"hooks":[{"command":"node .ai/kit/a.mjs"}]}]}}';

const KIT_CALL = "node .ai/kit/a.mjs || exit 1";
// Each hook below ran in a shell with no kit: these exit with an error there.
const FAILING_HOOKS = {
  call: KIT_CALL,
  "and-last": "[ -f .ai/kit/a.mjs ] && node .ai/kit/a.mjs",
  "exit-1": "[ -f .ai/kit/a.mjs ] || exit 1",
  "bare-exit": `[ -f .ai/kit/a.mjs ] || exit\n${KIT_CALL}`,
  "exit-1-block": "if [ ! -d .ai/kit ]; then\n  echo none\n  exit 1\nfi",
  "from-the-hook":
    'sh "$(dirname -- "$0")/../.ai/kit/tooling/husky/pre-commit"',
  "after-and": "[ ! -d .ai/kit ] || npm test && node .ai/kit/a.mjs",
  "after-semicolon": `[ ! -d .ai/kit ] || npm test; ${KIT_CALL}`,
  variable: 'KIT=.ai/kit\nnode "$KIT/a.mjs" || exit 1',
  "wrong-branch": `if [ -d .ai/kit ]; then\n  npm test\nelse ${KIT_CALL}\nfi`,
  "after-the-block": `if [ -d .ai/kit ]; then echo ok; fi # note\n${KIT_CALL}`,
  "nested-exit": `if [ "$CI" ]; then\n  [ -d .ai/kit ] || exit 0\nfi\n${KIT_CALL}`,
  "subshell-exit": `( [ -d .ai/kit ] || exit 0 )\n${KIT_CALL}`,
  "quoted-brace": `if [ -d .ai/kit ]; then\n  echo a | awk '$1 != "D" { print $2 }'\nfi\n${KIT_CALL}`,
  "piped-loop": `if [ "$CI" ]; then\n  ls | while read -r f; do echo "$f"; done\n  [ -d .ai/kit ] || exit 0\nfi\n${KIT_CALL}`,
  "exit-with-another-condition": `if [ ! -d .ai/kit ] && [ "$CI" ]; then\n  exit 0\nfi\n${KIT_CALL}`,
  "exit-in-an-elif": `if true; then\n  npm test\nelif [ ! -d .ai/kit ]; then\n  exit 0\nfi\n${KIT_CALL}`,
  "exit-in-an-else": `if [ -d .ai/kit ] || true; then\n  npm test\nelse\n  exit 0\nfi\n${KIT_CALL}`,
  "or-condition": `if true || [ -d .ai/kit ]; then\n  ${KIT_CALL}\nfi`,
};
const PASSING_HOOKS = {
  prefix: `[ ! -d .ai/kit ] || ${KIT_CALL}`,
  "prefix-test": `test ! -f .ai/kit/a.mjs || ${KIT_CALL}`,
  block: `if [ -f .ai/kit/a.mjs ]\nthen\n  ${KIT_CALL}\nelse\n  npm test\nfi`,
  "one-line-block": `if [ -d "$(git rev-parse --show-toplevel)/.ai/kit" ]; then ${KIT_CALL}; fi`,
  "negated-block": `if ! [ -d .ai/kit ]; then\n  echo none\nelse\n  ${KIT_CALL}\nfi`,
  "early-exit": `[[ -d .ai/kit ]] || exit 0\n${KIT_CALL}`,
  "early-exit-block": `if [ ! -d .ai/kit ]; then\n  echo none\n  exit 0\nfi\n${KIT_CALL}`,
  "early-exit-else": `if [ -d .ai/kit ]; then\n  npm test\nelse\n  exit 0\nfi\n${KIT_CALL}`,
  "early-exit-braces": `[ -d .ai/kit ] || { echo none; exit 0; }\n${KIT_CALL}`,
  variable: 'KIT=.ai/kit\n[ ! -d "$KIT" ] || node "$KIT/a.mjs" || exit 1',
  continued: `[ ! -d .ai/kit ] || \\\n  ${KIT_CALL}`,
  "after-awk": `if [ -d .ai/kit ]; then\n  echo a | awk '{\n    print $1; }'\n  ls | while read -r f; do echo "$f"; done\n  ${KIT_CALL}\nfi`,
  "ignored-failure": "node .ai/kit/a.mjs || true",
  comment: `# ${KIT_CALL}\nnpm test # .ai/kit`,
};

let projectRoot;

function writeFile(relativePath, content) {
  const filePath = path.join(projectRoot, relativePath);
  fileSystem.mkdirSync(path.dirname(filePath), { recursive: true });
  fileSystem.writeFileSync(filePath, content);
}

function readFile(relativePath) {
  const content = fileSystem.readFileSync(
    path.join(projectRoot, relativePath),
    "utf8",
  );

  return content;
}

function callCli(cliArguments) {
  const outcome = spawnSync(process.execPath, [CLI_PATH, ...cliArguments], {
    cwd: projectRoot,
    encoding: "utf8",
  });

  return outcome;
}

function startRepository() {
  spawnSync("git", ["init", "--quiet"], { cwd: projectRoot });
}

function writeHooks(prefix, hooks) {
  for (const [name, text] of Object.entries(hooks)) {
    writeFile(`.githooks/${prefix}-${name}`, `${text}\n`);
  }
}

function namesHook(output, line) {
  const isNamed = output.includes(".husky/pre-commit") && output.includes(line);
  return isNamed;
}

function readPresence(relativePaths) {
  const presence = Object.fromEntries(
    relativePaths.map((relativePath) => [
      relativePath,
      fileSystem.existsSync(path.join(projectRoot, relativePath)),
    ]),
  );

  return presence;
}

describe("clear", () => {
  beforeEach(() => {
    projectRoot = fileSystem.mkdtempSync(path.join(os.tmpdir(), "sdg-clear-"));
    writeFile(OWN_FILE, "main();\n");
    callCli(["init"]);
  });

  afterEach(() => {
    fileSystem.rmSync(projectRoot, { recursive: true, force: true });
  });

  it("lists what would go and removes nothing without --yes", () => {
    const outcome = callCli(["clear"]);

    const expected = {
      status: 0,
      isListed: true,
      presence: { [KIT_FILE]: true, [SESSION_FILE]: true, [ROUTER_FILE]: true },
    };

    const actual = {
      status: outcome.status,
      isListed: outcome.stdout.includes("    .ai/kit\n"),
      presence: readPresence([KIT_FILE, SESSION_FILE, ROUTER_FILE]),
    };

    assert.deepEqual(actual, expected);
  });

  it("keeps a folder of the team that was empty before", () => {
    const emptyFolder = ".ai/prompts";
    fileSystem.mkdirSync(path.join(projectRoot, emptyFolder));
    callCli(["clear", "--yes", "--with-backlog"]);

    const expected = { [emptyFolder]: true, [KIT_FILE]: false };
    const actual = readPresence([emptyFolder, KIT_FILE]);

    assert.deepEqual(actual, expected);
  });

  it("keeps the kit, and says why, when a settings file cannot be written", () => {
    const settingsPath = path.join(projectRoot, SETTINGS_FILE);
    const keptSettings = { model: "opus", ...JSON.parse(KIT_HOOK_SETTINGS) };
    writeFile(SETTINGS_FILE, JSON.stringify(keptSettings));
    fileSystem.chmodSync(settingsPath, 0o444);
    const outcome = callCli(["clear", "--yes"]);
    fileSystem.chmodSync(settingsPath, 0o644);

    const expected = { status: 1, isNamed: true, hasStack: false, kit: true };
    const actual = {
      status: outcome.status,
      isNamed: outcome.stderr.includes(`${SETTINGS_FILE} calls the kit`),
      hasStack: outcome.stderr.includes("    at "),
      kit: readPresence([KIT_FILE])[KIT_FILE],
    };

    assert.deepEqual(actual, expected);
  });

  it("removes the guide with --yes and keeps the backlog and the project's own files", () => {
    callCli(["clear", "--yes"]);

    const expected = {
      [KIT_FILE]: false,
      [ROUTER_FILE]: false,
      ".ai/.sdg-manifest.json": false,
      [SESSION_FILE]: true,
      [OWN_FILE]: true,
    };

    const actual = readPresence(Object.keys(expected));

    assert.deepEqual(actual, expected);
  });

  it("removes the backlog only when --with-backlog says so", () => {
    callCli(["clear", "--yes", "--with-backlog"]);

    const expected = { ".ai": false, [ROUTER_FILE]: false, [OWN_FILE]: true };
    const actual = readPresence(Object.keys(expected));

    assert.deepEqual(actual, expected);
  });

  it("removes nothing when --dry-run, in any spelling, stands beside --yes", () => {
    const spellings = ["--dry-run", "--dry-run=true", "--dryrun"];

    for (const spelling of spellings) {
      callCli(["clear", "--yes", "--with-backlog", spelling]);
    }

    const expected = { [KIT_FILE]: true, [SESSION_FILE]: true };
    const actual = readPresence(Object.keys(expected));

    assert.deepEqual(actual, expected);
  });

  it("prints the folder it was given in the command that applies the plan", () => {
    const outcome = spawnSync(
      process.execPath,
      [CLI_PATH, "clear", projectRoot],
      {
        cwd: os.tmpdir(),
        encoding: "utf8",
      },
    );

    const expected = true;
    const actual = outcome.stdout.includes(`clear "${projectRoot}" --yes`);

    assert.equal(actual, expected);
  });

  it("clears each package of a monorepo, router included, and keeps its backlog", () => {
    callCli(["init", "packages/web"]);
    writeFile("packages/api/.ai/backlog/tasks.md", "# Tasks\n");
    writeFile("packages/api/.ai/skills/testing.md", "# old\n");
    writeFile("packages/api/.ai/skills/ours.md", "# ours\n");
    writeFile(
      "packages/api/.ai/.sdg-manifest.json",
      JSON.stringify({
        sdgAgentVersion: "9.4.0",
        contentHashes: { "skills/testing.md": "any-hash" },
      }),
    );

    callCli(["clear", "--yes"]);

    const expected = {
      "packages/web/.ai/kit": false,
      "packages/web/AGENTS.md": false,
      "packages/api/.ai/backlog/tasks.md": true,
      "packages/api/.ai/.sdg-manifest.json": false,
      "packages/api/.ai/skills/testing.md": false,
      "packages/api/.ai/skills/ours.md": true,
    };

    const actual = readPresence(Object.keys(expected));

    assert.deepEqual(actual, expected);
  });

  it("takes the kit's hooks out of the settings and leaves the project's own", () => {
    const ownHook = { type: "command", command: "node scripts/mine.mjs" };
    const kitHook = {
      type: "command",
      command: "node",
      args: ["${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/git-guard.mjs"],
      onFailure: "block",
    };

    const typedHook = {
      type: "command",
      command: "node .ai\\kit\\tooling\\hooks\\writing-lint.mjs",
    };

    writeFile(
      SETTINGS_FILE,
      JSON.stringify({
        model: "opus",
        hooks: {
          PreToolUse: [
            { matcher: "Bash", hooks: [kitHook, ownHook] },
            { matcher: "Edit", hooks: [kitHook] },
          ],
          PostToolUse: [{ matcher: "Write", hooks: [typedHook] }],
        },
      }),
    );

    writeFile(
      LOCAL_SETTINGS_FILE,
      JSON.stringify({ hooks: { SessionStart: [{ hooks: [kitHook] }] } }),
    );

    const plan = callCli(["clear"]);
    const settingsAfterPlan = readFile(SETTINGS_FILE);
    callCli(["clear", "--yes"]);

    const expected = {
      isPlanNamed: true,
      isPlanDry: true,
      settings: {
        model: "opus",
        hooks: { PreToolUse: [{ matcher: "Bash", hooks: [ownHook] }] },
      },
      presence: { [KIT_FILE]: false, [LOCAL_SETTINGS_FILE]: false },
    };

    const actual = {
      isPlanNamed: plan.stdout.includes(`From ${SETTINGS_FILE}`),
      isPlanDry: settingsAfterPlan.includes("git-guard"),
      settings: JSON.parse(readFile(SETTINGS_FILE)),
      presence: readPresence([KIT_FILE, LOCAL_SETTINGS_FILE]),
    };

    assert.deepEqual(actual, expected);
  });

  it("leaves a hook that only names the kit, and settings with no hooks", () => {
    const ownSettings = JSON.stringify({
      hooks: {
        PreToolUse: [
          { hooks: [{ type: "prompt", prompt: "Refuse edits in .ai/kit/" }] },
        ],
      },
    });

    const emptySettings = '{"hooks":null}';
    writeFile(SETTINGS_FILE, ownSettings);
    writeFile(LOCAL_SETTINGS_FILE, emptySettings);

    const outcome = callCli(["clear", "--yes"]);

    const expected = [0, ownSettings, emptySettings];
    const actual = [
      outcome.status,
      readFile(SETTINGS_FILE),
      readFile(LOCAL_SETTINGS_FILE),
    ];

    assert.deepEqual(actual, expected);
  });

  it("leaves no settings file, nor its folder, where only the kit's hooks were in it", () => {
    callCli(["hooks", "--for", "claude-code"]);
    const presenceBefore = readPresence([SETTINGS_FILE]);
    const plan = callCli(["clear"]);
    callCli(["clear", "--yes"]);

    const expected = [{ [SETTINGS_FILE]: true }, true, { ".claude": false }];
    const actual = [
      presenceBefore,
      plan.stdout.includes("and the file, which holds only them"),
      readPresence([".claude"]),
    ];

    assert.deepEqual(actual, expected);
  });

  it("takes the hooks out of a settings folder that is a link inside the project", () => {
    callCli(["hooks", "--for", "claude-code"]);
    fileSystem.renameSync(
      path.join(projectRoot, ".claude"),
      path.join(projectRoot, "agent"),
    );

    fileSystem.symlinkSync(
      path.join(projectRoot, "agent"),
      path.join(projectRoot, ".claude"),
      "junction",
    );

    const outcome = callCli(["clear", "--yes"]);

    const expected = { status: 0, settings: {} };
    const actual = {
      status: outcome.status,
      settings: JSON.parse(readFile("agent/settings.json")),
    };

    fileSystem.unlinkSync(path.join(projectRoot, ".claude"));

    assert.deepEqual(actual, expected);
  });

  it("takes the hooks out of the settings of a package too", () => {
    const packageSettings = "packages/api/.claude/settings.json";
    writeFile("packages/api/.ai/kit/a.mjs", "");
    writeFile(packageSettings, KIT_HOOK_SETTINGS);
    callCli(["clear", "--yes"]);

    const expected = { [packageSettings]: false };
    const actual = readPresence([packageSettings]);

    assert.deepEqual(actual, expected);
  });

  it("removes nothing while the settings that call the kit are not UTF-8", () => {
    const settingsPath = path.join(projectRoot, ".claude", "settings.json");
    const settingsText = KIT_HOOK_SETTINGS.replace("{", '{"note":"Jo\u00e3o",');
    const settingsBytes = Buffer.from(settingsText, "latin1");
    fileSystem.mkdirSync(path.dirname(settingsPath), { recursive: true });
    fileSystem.writeFileSync(settingsPath, settingsBytes);

    const { status } = callCli(["clear", "--yes"]);
    const expected = {
      status: 1,
      settingsBytes,
      presence: { [KIT_FILE]: true },
    };

    const actual = {
      status,
      settingsBytes: fileSystem.readFileSync(settingsPath),
      presence: readPresence([KIT_FILE]),
    };

    assert.deepEqual(actual, expected);
  });

  // why: a junction links a folder on Windows with no privilege.
  it("removes nothing while the settings that call the kit sit outside the project", () => {
    const outsideFolder = fileSystem.mkdtempSync(
      path.join(os.tmpdir(), "sdg-outside-"),
    );

    const outsidePath = path.join(outsideFolder, "settings.json");
    fileSystem.writeFileSync(outsidePath, KIT_HOOK_SETTINGS);
    fileSystem.symlinkSync(
      outsideFolder,
      path.join(projectRoot, ".claude"),
      "junction",
    );

    const outcome = callCli(["clear", "--yes"]);
    const outsideText = fileSystem.readFileSync(outsidePath, "utf8");
    fileSystem.unlinkSync(path.join(projectRoot, ".claude"));
    fileSystem.rmSync(outsideFolder, { recursive: true, force: true });

    const expected = {
      status: 1,
      outsideText: KIT_HOOK_SETTINGS,
      presence: { [KIT_FILE]: true },
    };

    const actual = {
      status: outcome.status,
      outsideText,
      presence: readPresence([KIT_FILE]),
    };

    assert.deepEqual(actual, expected);
  });

  // why: an earlier release removed the kit and left the hooks behind.
  it("frees a project whose kit is already gone", () => {
    callCli(["clear", "--yes"]);
    writeFile(SETTINGS_FILE, KIT_HOOK_SETTINGS);

    const outcome = callCli(["clear", "--yes"]);

    const expected = { status: 0, presence: { [SETTINGS_FILE]: false } };
    const actual = {
      status: outcome.status,
      presence: readPresence([SETTINGS_FILE]),
    };

    assert.deepEqual(actual, expected);
  });

  it("removes nothing while a settings file it cannot edit calls the kit", () => {
    const brokenSettings =
      '{ "hooks": node .ai/kit/tooling/hooks/git-guard.mjs';

    writeFile(SETTINGS_FILE, brokenSettings);

    const outcome = callCli(["clear", "--yes"]);

    const expected = {
      status: 1,
      isNamed: true,
      settings: brokenSettings,
      presence: { [KIT_FILE]: true, [ROUTER_FILE]: true },
    };

    const actual = {
      status: outcome.status,
      isNamed: outcome.stderr.includes(SETTINGS_FILE),
      settings: readFile(SETTINGS_FILE),
      presence: readPresence([KIT_FILE, ROUTER_FILE]),
    };

    assert.deepEqual(actual, expected);
  });

  it("removes nothing while a git hook would fail without the kit, and names it", () => {
    const bareLine = "sh .ai/kit/tooling/husky/pre-commit || exit 1";
    startRepository();
    writeFile(".husky/pre-commit", `#!/usr/bin/env sh\n${bareLine}\n`);

    const plan = callCli(["clear"]);
    const outcome = callCli(["clear", "--yes"]);

    const expected = {
      planStatus: 0,
      isPlanned: true,
      status: 1,
      isNamed: true,
      presence: { [KIT_FILE]: true, [ROUTER_FILE]: true },
    };

    const actual = {
      planStatus: plan.status,
      isPlanned: namesHook(plan.stdout, bareLine),
      status: outcome.status,
      isNamed: namesHook(outcome.stderr, bareLine),
      presence: readPresence([KIT_FILE, ROUTER_FILE]),
    };

    assert.deepEqual(actual, expected);
  });

  it("clears beside a git hook that checks for the kit, or that never calls it", () => {
    startRepository();
    writeFile(
      ".husky/pre-commit",
      [
        "#!/usr/bin/env sh",
        "# sh .ai/kit/tooling/husky/pre-commit || exit 1",
        "npm test",
        "[ ! -f .ai/kit/tooling/husky/pre-commit ] || sh .ai/kit/tooling/husky/pre-commit || exit 1",
        "if [ -d .ai/kit ]; then",
        "  node .ai/kit/tooling/scripts/check-scope.mjs || exit 1",
        "fi",
        "",
      ].join("\n"),
    );

    writeFile(
      ".husky/commit-msg",
      fileSystem.readFileSync(SHIPPED_COMMIT_MSG_PATH, "utf8"),
    );

    const outcome = callCli(["clear", "--yes"]);

    const expected = { status: 0, presence: { [KIT_FILE]: false } };
    const actual = {
      status: outcome.status,
      presence: readPresence([KIT_FILE]),
    };

    assert.deepEqual(actual, expected);
  });

  it("tells a hook that fails without the kit from one that does not", () => {
    startRepository();
    writeHooks("fails", FAILING_HOOKS);
    writeHooks("passes", PASSING_HOOKS);
    writeHooks("quotes", { "the-call.md": KIT_CALL });

    const { stdout } = callCli(["clear"]);

    const expectedNamed = Object.keys(FAILING_HOOKS).sort();
    const actualNamed = [...stdout.matchAll(/\.githooks\/(\S+) calls/g)]
      .map(([, fileName]) => fileName.replace(/^fails-/, ""))
      .sort();

    assert.deepEqual(actualNamed, expectedNamed);
  });

  it("tells the kit of a neighbor from this one", () => {
    const neighbor = `${projectRoot}-neighbor`;
    const neighborKit = `../${path.basename(neighbor)}/.ai/kit`;
    fileSystem.mkdirSync(path.join(neighbor, ".ai", "kit"), {
      recursive: true,
    });

    startRepository();
    writeHooks("neighbor", {
      check: `[ -d ${neighborKit} ] || exit 0\n${KIT_CALL}`,
      call: `node ${neighborKit}/a.mjs || exit 1`,
    });

    const { stdout } = callCli(["clear"]);
    fileSystem.rmSync(neighbor, { recursive: true });

    const expected = { isCheckNamed: true, isCallNamed: false };
    const actual = {
      isCheckNamed: stdout.includes("neighbor-check"),
      isCallNamed: stdout.includes("neighbor-call"),
    };

    assert.deepEqual(actual, expected);
  });

  it("takes the line it advises, and warns when the kit is already gone", () => {
    const bareLine = 'sh "$ROOT/.ai/kit/tooling/husky/pre-commit" || exit 1';
    startRepository();
    writeFile(".githooks/pre-commit", `${bareLine}\n`);
    fileSystem.rmSync(path.join(projectRoot, ".ai"), { recursive: true });
    const withoutKit = callCli(["clear"]);
    const [adviceOpening] = withoutKit.stdout.match(/if \[ -d .+; then(?=`)/);
    writeFile(".githooks/pre-commit", `${adviceOpening}\n${bareLine}\nfi\n`);

    const outcome = callCli(["clear", "--yes"]);

    const expected = { isWarned: true, status: 0 };
    const actual = {
      isWarned: withoutKit.stdout.includes(bareLine),
      status: outcome.status,
    };

    assert.deepEqual(actual, expected);
  });

  it("reads the hooks folder git is pointed at, and the default one", () => {
    const bareLine = "node .ai/kit/tooling/scripts/check-scope.mjs || exit 1";
    startRepository();
    writeFile(".git/hooks/pre-push", `${bareLine}\n`);

    const defaultOutcome = callCli(["clear", "--yes"]);

    spawnSync("git", ["config", "core.hooksPath", "tools/hooks"], {
      cwd: projectRoot,
    });

    writeFile("tools/hooks/commit-msg", `${bareLine}\n`);

    const configuredOutcome = callCli(["clear", "--yes"]);

    const expected = { isDefaultNamed: true, isConfiguredNamed: true };
    const actual = {
      isDefaultNamed: defaultOutcome.stderr.includes(".git/hooks/pre-push"),
      isConfiguredNamed: configuredOutcome.stderr.includes(
        "tools/hooks/commit-msg",
      ),
    };

    assert.deepEqual(actual, expected);
  });

  it("keeps and names what the guide did not write in .ai/", () => {
    writeFile(".ai/our-notes.md", "# Ours\n");
    const outcome = callCli(["clear", "--yes", "--with-backlog"]);

    const expected = {
      isNamed: true,
      presence: { ".ai/our-notes.md": true, ".ai/kit": false },
    };

    const actual = {
      isNamed: outcome.stdout.includes("did not write it: .ai/our-notes.md"),
      presence: readPresence([".ai/our-notes.md", ".ai/kit"]),
    };

    assert.deepEqual(actual, expected);
  });

  it("removes nothing from a project the guide never entered", () => {
    const strangerRoot = path.join(projectRoot, "stranger");
    writeFile("stranger/.ai/kit/prompt.md", "# Theirs\n");
    writeFile("stranger/.ia/model.txt", "theirs\n");

    const outcome = callCli(["clear", strangerRoot, "--yes"]);

    const strangerFiles = [
      "stranger/.ai/kit/prompt.md",
      "stranger/.ia/model.txt",
    ];

    const expected = {
      isNothing: true,
      presence: Object.fromEntries(strangerFiles.map((file) => [file, true])),
    };

    const actual = {
      isNothing: outcome.stdout.includes("Nothing to clear."),
      presence: readPresence(strangerFiles),
    };

    assert.deepEqual(actual, expected);
  });

  it("leaves a router the developer wrote", () => {
    writeFile(ROUTER_FILE, "# Ours\n");
    callCli(["clear", "--yes"]);

    const expected = { [ROUTER_FILE]: true };
    const actual = readPresence([ROUTER_FILE]);

    assert.deepEqual(actual, expected);
  });
});
