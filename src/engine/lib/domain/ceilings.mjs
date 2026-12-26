import { execFileSync } from "node:child_process";

const BASELINE_REF = "origin/main";
const APPROVAL_TRAILER = /^Ceiling-Approved:\s*([A-Z0-9_]+)\b/gm;
// why: `git log` over a long branch outgrows execFileSync's 1 MB default,
// and a truncated log would read as no approval at all.
const GIT_OUTPUT_LIMIT_BYTES = 64 * 1024 * 1024;
const LINE_FEED = 0x0a;

/**
 * why: a ceiling is a constant a test holds the canon under, so the commit
 * that outgrows it can raise it in the same diff. Listing every ceiling here
 * lets one test compare each with the branch it will merge into, and refuse a
 * raise the developer did not approve by name in a commit trailer.
 */
const GUARDED_CEILINGS = [
  {
    file: "src/engine/lib/domain/context-budget.test.mjs",
    constant: "PHASE_CODE_BUDGET_BYTES",
  },
  {
    file: "src/engine/lib/domain/instruction-assembler.test.mjs",
    constant: "TOKEN_BUDGET_BYTES",
  },
  {
    file: "src/assets/tooling/scripts/recall-backlog.mjs",
    constant: "OUTPUT_BUDGET_BYTES",
  },
  ...["AUDIT", "DOCS", "END", "FAST_LANE", "FEAT", "FIX", "LAND", "UPDATE"].map(
    (prefix) => ({
      file: "src/engine/lib/domain/routed-load-budget.test.mjs",
      constant: `${prefix}_LOAD_BUDGET_BYTES`,
    }),
  ),
];

function readCeilingValue(text, constant) {
  const match = text?.match(new RegExp(`\\bconst ${constant} = (\\d+);`));

  const ceilingValue = match ? Number(match[1]) : null;
  return ceilingValue;
}

/**
 * why: pure, so the rule is tested without a repository. A ceiling with no
 * baseline (a file or constant new on this branch) passes: there is nothing
 * it could have been raised from.
 */
function judgeRatchet({ ceilings, readHeadText, readBaselineText, approved }) {
  const gaps = ceilings.flatMap(({ file, constant }) => {
    const headValue = readCeilingValue(readHeadText(file), constant);
    const baselineValue = readCeilingValue(readBaselineText(file), constant);

    const isRaised =
      headValue !== null && baselineValue !== null && headValue > baselineValue;

    const isApproved = approved.includes(constant);

    const ceilingGaps =
      isRaised && !isApproved
        ? [
            `${constant} rose from ${baselineValue} to ${headValue} without a "Ceiling-Approved: ${constant}" trailer`,
          ]
        : [];

    return ceilingGaps;
  });

  return gaps;
}

/**
 * why: on a push `origin/main` is already the commit under test, so each ceiling
 * was compared with itself and passed (2026-12-26). The CI names the commit
 * before the push in `CEILING_BASELINE`.
 */
function readBaselineRef(environment) {
  const baselineRef = environment.CEILING_BASELINE || BASELINE_REF;
  return baselineRef;
}

/**
 * why: a shallow clone holds `origin/main` without the history between it
 * and HEAD, so neither the baseline nor the trailers can be trusted there.
 */
function hasBaseline(repositoryRoot, baselineRef = BASELINE_REF) {
  const refOutput = readGitOutput(repositoryRoot, [
    "rev-parse",
    "--verify",
    "--quiet",
    `${baselineRef}^{commit}`,
  ]);

  const shallowOutput = readGitOutput(repositoryRoot, [
    "rev-parse",
    "--is-shallow-repository",
  ]);

  const hasRef = refOutput !== null && shallowOutput?.trim() === "false";
  return hasRef;
}

/**
 * why: the ratchet judges what is committed, the text that reaches the
 * baseline on a push, so a raise in the working tree waits for the commit
 * that carries its trailer instead of turning the suite red before it. One
 * `cat-file --batch` reads every file at the ref: ten ceilings sit in four
 * files, and two git calls per ceiling and ref were most of the ratchet's time.
 */
function readCommittedFiles(repositoryRoot, files, ref = "HEAD") {
  const fileWithLineBreak = files.find((file) => file.includes("\n"));

  if (fileWithLineBreak !== undefined) {
    throw new Error(
      `cannot read ${JSON.stringify(fileWithLineBreak)}: cat-file --batch takes one path per line`,
    );
  }

  // why: a ref that does not resolve throws here, as it did before the batch,
  // instead of reading every file as absent and passing the ratchet.
  const commit = runGit(repositoryRoot, [
    "rev-parse",
    "--verify",
    "--quiet",
    `${ref}^{commit}`,
  ]).trim();

  const batchOutput = execFileSync("git", ["cat-file", "--batch"], {
    cwd: repositoryRoot,
    input: files.map((file) => `${commit}:${file}\n`).join(""),
    maxBuffer: GIT_OUTPUT_LIMIT_BYTES,
    stdio: ["pipe", "pipe", "ignore"],
  });

  const committedTexts = parseBatchOutput(batchOutput, files);
  return committedTexts;
}

/**
 * why: each answer is a header, `<oid> <type> <size>`, then that many bytes
 * and a line break, or `<request> missing` for a path absent at the ref.
 */
function parseBatchOutput(batchOutput, files) {
  const fileTexts = [];
  let offset = 0;

  for (const file of files) {
    const headerEnd = batchOutput.indexOf(LINE_FEED, offset);

    if (headerEnd === -1) {
      throw new Error(`cat-file --batch stopped before answering for ${file}`);
    }

    const header = batchOutput.toString("utf8", offset, headerEnd);
    offset = headerEnd + 1;

    if (header.endsWith(" missing")) {
      fileTexts.push([file, null]);
      continue;
    }

    const [, objectType, size] = header.split(" ");

    if (objectType !== "blob") {
      throw new Error(`${file} is a ${objectType} at the ref, not a file`);
    }

    const contentEnd = offset + Number(size);
    fileTexts.push([file, batchOutput.toString("utf8", offset, contentEnd)]);
    offset = contentEnd + 1;
  }

  const committedTexts = new Map(fileTexts);
  return committedTexts;
}

function readApprovedCeilings(repositoryRoot, baselineRef = BASELINE_REF) {
  const messages =
    readGitOutput(repositoryRoot, [
      "log",
      "--format=%B",
      `${baselineRef}..HEAD`,
    ]) ?? "";

  const approved = [...messages.matchAll(APPROVAL_TRAILER)].map(
    (match) => match[1],
  );

  return approved;
}

/**
 * why: a file present at the ref that git still cannot show is a failure to
 * report, not a missing baseline, or the ratchet would pass in silence.
 */
function runGit(repositoryRoot, gitArguments) {
  const output = execFileSync("git", gitArguments, {
    cwd: repositoryRoot,
    encoding: "utf8",
    maxBuffer: GIT_OUTPUT_LIMIT_BYTES,
    stdio: ["ignore", "pipe", "ignore"],
  });

  return output;
}

function readGitOutput(repositoryRoot, gitArguments) {
  try {
    const output = runGit(repositoryRoot, gitArguments);
    return output;
  } catch {
    const noOutput = null;
    return noOutput;
  }
}

export const Ceilings = {
  GUARDED_CEILINGS,
  readCeilingValue,
  judgeRatchet,
  readBaselineRef,
  hasBaseline,
  BASELINE_REF,
  readCommittedFiles,
  readApprovedCeilings,
};
