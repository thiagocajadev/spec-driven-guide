/**
 * Build Plugin: writes the Fast Lane into the skill of the Claude Code plugin.
 *
 * `plugins/spec-driven-guide/` teaches the two lanes in text and installs
 * nothing. Its project has no kit, so every passage of `fast-lane.md` that
 * names a file of the kit gets a version that stands alone. `fast-lane.md`
 * stays the one source: a test fails when the skill is not what this writes. The
 * lane sits inside `SKILL.md`, between two marks, because an agent may not read a
 * second file of the plugin, which is outside the project.
 *
 * The two notices are copied from the root. The rest is written by hand, the
 * version of `plugin.json` included: it is the plugin's own, not the package's.
 *
 *   npm run build:plugin
 */

import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const PLUGIN_ROOT = path.join(REPOSITORY_ROOT, "plugins", "spec-driven-guide");
const COPIED_NOTICES = ["LICENSE", "CHARACTERS.md"];

const LANE_SOURCE = "src/assets/instructions/templates/fast-lane.md";
const SKILL_PATH = "skills/plan-first/SKILL.md";
const LANE_BLOCK =
  /(?<=<!-- fast-lane:start -->\n)[\s\S]*(?=<!-- fast-lane:end -->)/;

const LINE_HEADING = /^#+ /gm;

// why: no command here, since the Claude directory refuses a skill that names one.
const GENERATED_NOTICE = `<!-- Written from ${LANE_SOURCE}. Edit the source, not this block. -->\n\n`;

/**
 * Each entry is a passage of `fast-lane.md` that needs the kit, or holds a word
 * the Claude directory refuses, and the text the plugin carries instead.
 */
const STANDALONE_PASSAGES = [
  // why: the record is a file only the kit brings.
  [
    "Before you show it, record it: one `- [IN_PROGRESS] fast lane: <change>. phase: BRIEF` line under `## Active` in `.ai/backlog/session.md`. Look at the `edit` row of `.ai/backlog/guardrails.md`: on `free`, show the BRIEF and go on, with no ok to wait for.\n\n",
    "",
  ],
  ["a simple form field, a setting,", "a simple form field, an option,"],
  [
    "no security (auth, secrets, permissions, input validation)",
    "no security (sign-in, access rights, private values, input validation)",
  ],
  ["(a hook, CI, a lint config)", "(CI, a lint config, a commit check)"],
  [
    "takes one approval and this file, in place of `workflow.md`, the command file and the END skills. Three steps",
    "takes one approval. Three steps",
  ],
  ["it takes the Spec Lane, `workflow.md`.", "it takes the Spec Lane above."],
  [
    " `land:` and `audit:` never enter. A stricter rule in `AGENTS.md` or `context.md` wins over this lane.",
    " A stricter rule in the project's own instructions wins over this lane.",
  ],
  [
    "every path the change touches, each in full and decided, the test and changelog included.",
    "every path the change touches.",
  ],
  [
    "1. **Scope**: before any code or test changes, in a step of its own, write the paths under `## Changed` in `.ai/backlog/impact-map.md` and move the line in `session.md` to `phase: MAKE`.",
    "1. **Scope**: touch only the files the BRIEF named.",
  ],
  [
    " From `.ai/kit/skills/`, load only what applies: `code-style.md` for new logic, `ui-ux.md` for a color or a component the project lacks, `writing-soul.md` and `checklist-soul.md` for public text longer than a label.",
    "",
  ],
  [
    "run the `lint` and `test` commands from `context.md`, and its `gate` where declared.",
    "run the project's own lint and tests, where it has them.",
  ],
  [
    "look once more at the files you opened. A problem outside this change stays unfixed and goes to `## Backlog` in `.ai/backlog/tasks.md`, with its `file:line`, its cause and the fix. A security hole or a loss of data is said at the next stop, the BRIEF included. Stage only the named files, the changelog and the backlog, as `<type>: <description>`. When `release` in `context.md` is `manual`, or absent, any type but `chore:` and `test:` adds one line under `## [Unreleased]` in `CHANGELOG.md`; on `derived`, none does. The version waits",
    "stage only the named files, as `<type>: <description>`. Where the project writes `CHANGELOG.md` by hand, add one line under `## [Unreleased]` and stage it too. The version waits",
  ],
  [
    "2. **Close**: clear `## Active` and the impact map. Report in three lines",
    "2. **Close**: report in three lines",
  ],
  // why: the plugin brings no queue, and its text stays as the directory took it.
  [
    " End with one next step and a question to start it: that problem, with its `file:line`, its cause and what the fix changes, or else the first item of `## Backlog` that waits on nobody, and why. Nothing left: say so.",
    "",
  ],
  [
    "load `.ai/kit/instructions/templates/workflow.md` and the command file, and open its SPEC.",
    "and open the Spec Lane above, from its plan.",
  ],
];

// why: the choice is kept in `session.md`, a file only the kit brings.
const SPEC_LANE_SECTION =
  /\n## Spec Lane by choice\n[\s\S]*?<\/rule>\n(?=\n<\/ruleset>)/;

function run() {
  buildPlugin();
}

function buildPlugin() {
  for (const notice of COPIED_NOTICES) {
    fileSystem.copyFileSync(
      path.join(REPOSITORY_ROOT, notice),
      path.join(PLUGIN_ROOT, notice),
    );
  }

  const laneText = fileSystem.readFileSync(
    path.join(REPOSITORY_ROOT, LANE_SOURCE),
    "utf8",
  );

  const skillPath = path.join(PLUGIN_ROOT, SKILL_PATH);
  const skillText = fileSystem.readFileSync(skillPath, "utf8");
  const builtSkill = buildSkill(skillText, laneText);

  fileSystem.writeFileSync(skillPath, builtSkill);
  console.log(`Wrote the Fast Lane into ${SKILL_PATH}.`);
}

function buildSkill(skillText, laneText) {
  if (!LANE_BLOCK.test(skillText)) {
    throw new Error("SKILL.md lost the marks that hold the Fast Lane.");
  }

  const standaloneLane = buildLane(laneText);

  const builtSkill = skillText.replace(LANE_BLOCK, () => standaloneLane);
  return builtSkill;
}

function buildLane(laneText) {
  const passages = [...STANDALONE_PASSAGES, [SPEC_LANE_SECTION, ""]];
  const standaloneText = passages.reduce(replaceOnce, laneText);

  const nestedText = standaloneText.replace(
    LINE_HEADING,
    (heading) => `#${heading}`,
  );

  const standaloneLane = `${GENERATED_NOTICE}${nestedText}\n`;
  return standaloneLane;
}

/**
 * why: a passage reworded in `fast-lane.md` would leave a path of the kit in
 * the plugin without a word, so a passage that is not found stops the build.
 */
function replaceOnce(text, [passage, standalonePassage]) {
  const pieces = text.split(passage);

  if (pieces.length !== 2) {
    throw new Error(
      `fast-lane.md holds this passage ${pieces.length - 1} times, not once: ${passage}`,
    );
  }

  const replacedText = pieces.join(standalonePassage);
  return replacedText;
}

export const BuildPlugin = {
  REPOSITORY_ROOT,
  PLUGIN_ROOT,
  LANE_SOURCE,
  SKILL_PATH,
  buildLane,
  buildSkill,
};

const isDirectRun = process.argv[1] === fileURLToPath(import.meta.url);
if (isDirectRun) {
  run();
}
