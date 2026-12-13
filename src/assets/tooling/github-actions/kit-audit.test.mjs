import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKFLOW_PATH = path.join(__dirname, "kit-audit.yml");
const REPOSITORY_ROOT = path.resolve(__dirname, "..", "..", "..", "..");
const CI_WORKFLOW_PATH = path.join(
  REPOSITORY_ROOT,
  ".github",
  "workflows",
  "ci.yml",
);

const AUDIT_ARGUMENTS = "audit --skip-hygiene --require kit,router";

// why: anchored at the indent, so a commented step (`# - uses:`) never matches.
const USES_LINE = /^\s*(?:-\s+)?uses:\s*([^@\s]+)@(\S+)(.*)$/;
const COMMIT_REFERENCE = /^[0-9a-f]{40}$/;
const TAG_COMMENT = /#\s*v\d+(?:\.\d+)*\s*$/;
const STEP_START = /^\s*- (?:name|uses):/;

/**
 * why: the workflow ships inert and runs only in a consumer's repository, so
 * its shape is the one thing this repository can check. It is read as text,
 * as `release-config.test.mjs` reads its neighbours, so no YAML parser joins
 * the dependencies.
 */
function readWorkflow(workflowPath) {
  const workflowText = fileSystem.readFileSync(workflowPath, "utf8");
  return workflowText;
}

function listActions(workflowText) {
  const actions = workflowText
    .split(/\r?\n/)
    .map((line) => line.match(USES_LINE))
    .filter((match) => match !== null)
    .map(([, name, reference, comment]) => ({ name, reference, comment }));

  return actions;
}

function readStep(workflowText, stepName) {
  const lines = workflowText.split(/\r?\n/);
  const start = lines.findIndex((line) =>
    line.trim().startsWith(`- name: ${stepName}`),
  );

  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => STEP_START.test(line));
  const stepLines = end === -1 ? rest : rest.slice(0, end);

  const stepText = start === -1 ? "" : [lines[start], ...stepLines].join("\n");
  return stepText;
}

function stripComments(workflowText) {
  const uncommentedText = workflowText
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("#"))
    .join("\n");

  return uncommentedText;
}

describe("kit-audit workflow", () => {
  it("runs on pull requests, never on pull_request_target", () => {
    const workflowText = readWorkflow(WORKFLOW_PATH);

    const expectedTrigger = /^on:\r?\n {2}pull_request:\s*$/m;
    const expectedHasTarget = false;
    const actualHasTarget = stripComments(workflowText).includes(
      "pull_request_target",
    );

    assert.match(workflowText, expectedTrigger);
    assert.equal(actualHasTarget, expectedHasTarget);
  });

  it("grants nothing at the top and read access to the job alone", () => {
    const workflowText = readWorkflow(WORKFLOW_PATH);

    const expectedTopLevel = /^permissions: \{\}\s*$/m;
    const expectedJobLevel = /^ {4}permissions:\r?\n {6}contents: read\s*$/m;
    const expectedWrites = false;
    const actualWrites = /:\s*write\b/.test(stripComments(workflowText));

    assert.match(workflowText, expectedTopLevel);
    assert.match(workflowText, expectedJobLevel);
    assert.equal(actualWrites, expectedWrites);
  });

  /**
   * why: a pin read from the pull request's own manifest lets the pull request
   * choose its auditor (finding 2 of the v12 audit). The base ref reaches the
   * script through `env:`, so a branch name is never spliced into shell.
   */
  it("reads the pin from the base branch, with the base ref passed through env", () => {
    const pinStep = readStep(
      readWorkflow(WORKFLOW_PATH),
      "Read the pin from the base branch",
    );

    const expectedEnv = /^\s+BASE_REF: \$\{\{ github\.base_ref \}\}\s*$/m;
    const expectedRead = 'git show "origin/$BASE_REF:$MANIFEST_PATH"';
    const expectedInterpolations = 1;
    const actualInterpolations = pinStep.split("${{").length - 1;
    const actualReadsBase = pinStep.includes(expectedRead);
    const expectedReadsBase = true;

    assert.match(pinStep, expectedEnv);
    assert.equal(actualReadsBase, expectedReadsBase);
    assert.equal(actualInterpolations, expectedInterpolations);
  });

  it("falls back to the pull request's pin only when the base branch has no manifest, and says so", () => {
    const pinStep = readStep(
      readWorkflow(WORKFLOW_PATH),
      "Read the pin from the base branch",
    );

    const expectedProbe = 'git cat-file -e "origin/$BASE_REF:$MANIFEST_PATH"';
    const expectedNotice = /::notice::.*installs the kit/;
    const expectedFallback = "BASE_PIN=$HEAD_PIN";
    const actualHasProbe = pinStep.includes(expectedProbe);
    const actualHasFallback = pinStep.includes(expectedFallback);
    const expectedHasBoth = [true, true];
    const actualHasBoth = [actualHasProbe, actualHasFallback];

    assert.deepEqual(actualHasBoth, expectedHasBoth);
    assert.match(pinStep, expectedNotice);
  });

  it("refuses a pin that is not a plain x.y.z version before it reaches npm", () => {
    const pinStep = readStep(
      readWorkflow(WORKFLOW_PATH),
      "Read the pin from the base branch",
    );

    const versionCheck = pinStep.match(/\[\[ ! "\$CANDIDATE" =~ (\S+) \]\]/);
    const versionPattern = new RegExp(versionCheck?.[1] ?? "(?!)");
    const samplePins = [
      "12.0.0",
      "12.0.0-beta.1",
      "1.0.0; rm -rf /",
      "",
      "^12",
    ];

    const expectedAccepted = [true, false, false, false, false];
    const actualAccepted = samplePins.map((pin) => versionPattern.test(pin));

    assert.deepEqual(actualAccepted, expectedAccepted);
  });

  it("refuses a pin older than v12 on every path, the first install included", () => {
    const pinStep = readStep(
      readWorkflow(WORKFLOW_PATH),
      "Read the pin from the base branch",
    );

    const expectedFloor =
      /if \(\( \$\{PIN%%\.\*\} < 12 \)\); then\s+echo "::error::/;

    const floorAt = pinStep.search(expectedFloor);
    const auditAnnounceAt = pinStep.indexOf('echo "Auditing with');
    const expectedFloorFirst = true;
    const actualFloorFirst = floorAt !== -1 && floorAt < auditAnnounceAt;

    assert.match(pinStep, expectedFloor);
    assert.equal(actualFloorFirst, expectedFloorFirst);
  });

  /**
   * why: an update moves the pin forward and its kit matches the new release,
   * so the base's release would fail every update; a pin moved back or below
   * v12, whose audit compares the kit with its own manifest only, is refused.
   */
  it("audits a pin moved forward to v12 or later with that release, and refuses any other move", () => {
    const pinStep = readStep(
      readWorkflow(WORKFLOW_PATH),
      "Read the pin from the base branch",
    );

    const moveScript = pinStep.match(
      /node -e "(const \[base, head\][^"]+)"/,
    )?.[1];

    const judgeMove = (basePin, headPin) => {
      const verdict = new Function(
        "process",
        moveScript.replace("process.stdout.write", "return "),
      );

      const actualVerdict = verdict({ argv: ["node", basePin, headPin] });
      return actualVerdict;
    };

    const expectedVerdicts = [
      "forward",
      "forward",
      "refused",
      "refused",
      "refused",
    ];

    const actualVerdicts = [
      judgeMove("12.0.0", "12.1.0"),
      judgeMove("11.8.0", "12.0.0"),
      judgeMove("12.1.0", "12.0.0"),
      judgeMove("12.0.0", "11.9.0"),
      judgeMove("10.0.0", "11.8.0"),
    ];

    const expectedNotice = /::notice::The pin moves from/;

    assert.deepEqual(actualVerdicts, expectedVerdicts);
    assert.match(pinStep, expectedNotice);
  });

  /**
   * why: `npx` run inside the checkout resolves a package the pull request
   * commits under node_modules/, or a package.json that names itself, before
   * the registry, and reads the pull request's .npmrc. The pinned release is
   * installed under the runner's temporary directory and run from there.
   */
  it("installs the pinned release outside the checkout and runs the exact audit command", () => {
    const workflowText = readWorkflow(WORKFLOW_PATH);
    const installStep = readStep(
      workflowText,
      "Install the pinned release outside the checkout",
    );

    const auditStep = readStep(
      workflowText,
      "Audit the kit against the pinned release",
    );

    const expectedWorkingDirectory =
      /^\s+working-directory: \$\{\{ runner\.temp \}\}\s*$/m;

    const expectedInstall =
      'npm install --prefix "$RUNNER_TEMP/sdg-cli" --no-save --ignore-scripts --no-audit --no-fund "spec-driven-guide@$PIN"';

    const expectedAudit = `"$RUNNER_TEMP/sdg-cli/node_modules/.bin/spec-driven-guide" ${AUDIT_ARGUMENTS}`;
    const actualHasInstall = installStep.includes(expectedInstall);
    const actualHasAudit = auditStep.includes(expectedAudit);
    const actualRunsNpx = /\bnpx\b/.test(stripComments(workflowText));
    const expectedShape = { install: true, audit: true, npx: false };
    const actualShape = {
      install: actualHasInstall,
      audit: actualHasAudit,
      npx: actualRunsNpx,
    };

    assert.match(installStep, expectedWorkingDirectory);
    assert.deepEqual(actualShape, expectedShape);
  });

  /**
   * why: an action pinned by tag runs whatever the tag points to next. The
   * workflow reuses the commits this repository's own CI runs, so one
   * Dependabot bump moves both.
   */
  it("pins its actions to the commits this repository's CI pins, each with its tag", () => {
    const shippedActions = listActions(readWorkflow(WORKFLOW_PATH));
    const ciActions = listActions(readWorkflow(CI_WORKFLOW_PATH));

    const expectedActions = ciActions.map(({ name, reference }) => ({
      name,
      reference,
    }));

    const actualActions = shippedActions.map(({ name, reference }) => ({
      name,
      reference,
    }));

    const expectedUnpinned = [];
    const actualUnpinned = shippedActions
      .filter(
        ({ reference, comment }) =>
          !COMMIT_REFERENCE.test(reference) || !TAG_COMMENT.test(comment),
      )
      .map(({ name }) => name);

    assert.deepEqual(actualActions, expectedActions);
    assert.deepEqual(actualUnpinned, expectedUnpinned);
  });
});
