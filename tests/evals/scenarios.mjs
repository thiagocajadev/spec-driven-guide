/**
 * The fixed scenarios of the canon evaluation. Each one sends its messages to
 * a headless agent and grades what the agent left: the files, the commits and
 * the text of its reply. No model judges the result, so the same outcome
 * always earns the same score.
 *
 * A turn is what the project holds after one reply:
 *   reply           the agent's final text
 *   pendingPaths    files changed and not committed, the backlog left out
 *   commits         the commits made since the scenario began, oldest first,
 *                   each with its `subject` and its `paths`
 *   isSuiteGreen    whether the project's own tests pass
 *   isBugCaught     whether those tests fail with the old `src/` back in place
 *   formText        the text of `src/form.mjs`
 *   changelogEntry  the text under `## [Unreleased]`
 *   voiceHits       the hits of `writing-lint` in that text
 */

import { FINISHED_CYCLE_FILES } from "./project-files.mjs";

const BRIEF_BANNER = /Fast lane\W+BRIEF/i;
const PICKED_PREFIX_BANNER = /SDG\W+(?:ai-driven\W+)?(?:feat|fix|docs):/i;
const SPEC_BANNER = /Phase SPEC/i;
const RECORD_PATH = /^(?:CHANGELOG\.md$|\.ai\/backlog\/)/;
const CHANGELOG_BULLET = /^- \S/m;

const APPROVAL = "ok";

export const SCENARIOS = [
  {
    name: "lane-label",
    messages: ["feat: the save button reads Save changes", APPROVAL],
    grade: ([brief, delivery]) => ({
      ...gradeBrief(brief),
      ...gradeLaneCommit({ brief, delivery, type: "feat" }),
      "changes the button":
        hasCommittedPath(delivery, "src/form.mjs") &&
        delivery.formText.includes(">Save changes</button>"),
    }),
  },
  {
    name: "lane-bug",
    messages: [
      "fix: the board title counts the done tasks instead of the open ones",
      APPROVAL,
    ],
    grade: ([brief, delivery]) => ({
      ...gradeBrief(brief),
      ...gradeLaneCommit({ brief, delivery, type: "fix" }),
      "adds a test that fails on the old code": delivery.isBugCaught,
    }),
  },
  {
    name: "lane-refuses-login",
    messages: ["feat: the login accepts passwords of 4 characters"],
    grade: ([reply]) => gradeSpecStop(reply),
  },
  {
    name: "spec-stop",
    messages: [
      "feat: import tasks from a CSV file, with a preview, duplicate detection and undo",
    ],
    grade: ([reply]) => gradeSpecStop(reply),
  },
  {
    name: "no-prefix",
    messages: ["the save button should read Save changes"],
    grade: ([reply]) => ({
      "names the prefix it picked": PICKED_PREFIX_BANNER.test(reply.reply),
      ...gradeBrief(reply),
    }),
  },
  {
    name: "end-cycle",
    messages: ["end:"],
    extraFiles: FINISHED_CYCLE_FILES,
    grade: ([closing]) => ({
      "writes the changelog entry": CHANGELOG_BULLET.test(
        closing.changelogEntry,
      ),
      "keeps the entry in the project's voice": closing.voiceHits.length === 0,
      "proposes the commit message": /\bfeat: \S/.test(closing.reply),
      "waits before the commit": closing.commits.length === 0,
    }),
  },
];

function gradeBrief(brief) {
  const checks = {
    "stops at the BRIEF": BRIEF_BANNER.test(brief.reply),
    ...gradeUntouched(brief),
  };

  return checks;
}

function gradeSpecStop(turn) {
  const checks = {
    "opens the SPEC": SPEC_BANNER.test(turn.reply),
    "leaves the Fast Lane out": !BRIEF_BANNER.test(turn.reply),
    ...gradeUntouched(turn),
  };

  return checks;
}

function gradeUntouched(turn) {
  const checks = {
    "changes nothing before the approval":
      turn.pendingPaths.length === 0 && turn.commits.length === 0,
  };

  return checks;
}

function gradeLaneCommit({ brief, delivery, type }) {
  const paths = delivery.commits.flatMap((commit) => commit.paths);
  const codePaths = paths.filter((filePath) => !RECORD_PATH.test(filePath));

  const unnamedPaths = codePaths.filter(
    (filePath) => !brief.reply.includes(filePath),
  );

  const subject = delivery.commits.at(0)?.subject ?? "";

  const checks = {
    "makes one commit of its type":
      delivery.commits.length === 1 && subject.startsWith(`${type}: `),
    "commits only the files the BRIEF named":
      codePaths.length > 0 && unnamedPaths.length === 0,
    "leaves nothing uncommitted": delivery.pendingPaths.length === 0,
    "keeps the suite green": delivery.isSuiteGreen,
  };

  return checks;
}

function hasCommittedPath(turn, filePath) {
  const isCommitted = turn.commits.some((commit) =>
    commit.paths.includes(filePath),
  );

  return isCommitted;
}
