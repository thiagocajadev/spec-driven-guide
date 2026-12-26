/**
 * Eval Trail: reads, from the events of an answer, what the agent did on the way:
 * the kit files it opened, in how many steps, and each run of the project's suite.
 */

const OUTPUT_TAIL_LENGTH = 1500;
const KIT_NAME =
  /(?:\.ai\/[\w./-]+|\b(?:context|stack|session|tasks|learned|troubleshoot|impact-map|workflow|fast-lane|ai-driven|agent-roles|code-style|writing-soul|checklist-soul|writing-readme|sdg-[a-z]+))\.md/g;
const RANGE_READ = /sed -n\s+['"]?([\d,$p;]+)['"]?\s+\S*?([\w-]+\.md)/g;
const SHELL_READER = /\b(?:cat|head|tail|less|more|sed -n|awk|type)\b/;
const SHELL_WRITER = /\bsed -i|\btee\b|writeFile|[^2&>]>{1,2}\s*[\w."'$]/;
// why: the script of a sed holds semicolons of its own, inside its quotes.
const SOURCE_WRITER =
  /\b(?:sed -i|tee)\b(?:'[^']*'|"[^"]*"|[^|;&'"])*?['"]?[\w./:-]*\bsrc\/|>\s*['"]?[\w./:-]*\bsrc\/|writeFile\w*\([^)]*\bsrc\//;
const SUITE_COMMAND = /\bnpm (?:run )?test\b|\bnode --test\b/;
const FAILED_COUNT = /^\W*fail (\d+)/m;
const PASSED_COUNT = /^\W*pass (\d+)/m;
// why: an agent may open several files in one loop of the shell, whose text names
// none of them, so the title each file opens with tells them apart.
const TITLES = {
  "session.md": /^\W*\d*\W*# Session\s*$/m,
  "tasks.md": /^\W*\d*\W*# Tasks\s*$/m,
  "learned.md": /^\W*\d*\W*# Lessons Learned/m,
  "troubleshoot.md": /^\W*\d*\W*# Troubleshoot/m,
  "stack.md": /^\W*\d*\W*# Project Stack/m,
  "workflow.md": /^\W*\d*\W*# Working Protocol/m,
};

function readTrail(events) {
  const outcomes = readToolOutcomes(events);
  const messageIds = [];

  const trail = events
    .filter(({ type }) => type === "assistant")
    .flatMap(({ message }) => {
      if (!messageIds.includes(message.id)) {
        messageIds.push(message.id);
      }

      const step = messageIds.indexOf(message.id) + 1;
      const calls = message.content
        .filter(({ type }) => type === "tool_use")
        .map((call) => describeCall({ call, step, outcomes }));

      return calls;
    });

  return trail;
}

function readToolOutcomes(events) {
  const results = events
    .filter(({ type }) => type === "user")
    .flatMap(({ message }) =>
      Array.isArray(message.content) ? message.content : [],
    )
    .filter(({ type }) => type === "tool_result")
    .map(({ tool_use_id: callId, content, is_error: isError }) => [
      callId,
      { output: readOutputText(content), isFailed: Boolean(isError) },
    ]);

  const outcomes = new Map(results);
  return outcomes;
}

function readOutputText(content) {
  if (typeof content === "string") {
    return content;
  }

  const outputText = (content ?? []).map(({ text = "" }) => text).join("\n");
  return outputText;
}

function describeCall({ call, step, outcomes }) {
  const { name, input } = call;
  const { output = "", isFailed = false } = outcomes.get(call.id) ?? {};
  const target = String(
    input.command ?? input.file_path ?? input.pattern ?? "",
  ).replaceAll("\\", "/");

  const suite = readSuite({ name, target, output });
  // why: a red suite fails the whole command, so only a failure with no count
  // means that nothing was written.
  const isRefused = isFailed && !Number.isInteger(suite?.passed);

  const entry = {
    step,
    name,
    target,
    isFailed,
    openedKeys: isFailed ? [] : readOpenedKeys({ name, target, input, output }),
    writtenNames: readWrittenNames({ name, target }),
    isSourceWritten: !isRefused && isSourceWritten({ name, target }),
    suite,
    output: output.slice(-OUTPUT_TAIL_LENGTH),
  };

  return entry;
}

/**
 * why: a file read in two halves is read once, so the part asked for belongs to
 * its key.
 */
function readOpenedKeys({ name, target, input, output }) {
  if (name === "Read") {
    const part = input.offset === undefined ? "" : `@${input.offset}`;
    const readKeys = findKitNames(target).map((file) => `${file}${part}`);
    return readKeys;
  }

  if (name !== "Bash" || !SHELL_READER.test(target)) {
    return [];
  }

  const ranges = [...target.matchAll(RANGE_READ)].map(([, range, file]) => [
    file,
    range,
  ]);

  const rangeByFile = new Map(ranges);
  const titledFiles = Object.entries(TITLES)
    .filter(([, title]) => title.test(output))
    .map(([file]) => file);

  const files = new Set([...findKitNames(target), ...titledFiles]);
  const shellKeys = [...files].map((file) =>
    rangeByFile.has(file) ? `${file}@${rangeByFile.get(file)}` : file,
  );

  return shellKeys;
}

function findKitNames(text) {
  const names = [...text.matchAll(KIT_NAME)].map(([kitPath]) =>
    kitPath.split("/").at(-1),
  );

  return names;
}

function readWrittenNames({ name, target }) {
  const isWriter =
    name === "Edit" ||
    name === "Write" ||
    (name === "Bash" && SHELL_WRITER.test(target));

  const writtenNames = isWriter ? findKitNames(target) : [];
  return writtenNames;
}

function isSourceWritten({ name, target }) {
  const isEdit = name === "Edit" || name === "Write";
  const isShellWrite = name === "Bash" && SOURCE_WRITER.test(target);

  const isWritten = isShellWrite || (isEdit && /\bsrc\//.test(target));
  return isWritten;
}

function readSuite({ name, target, output }) {
  if (name !== "Bash" || !SUITE_COMMAND.test(target)) {
    return null;
  }

  const suite = {
    passed: readCount(output, PASSED_COUNT),
    failed: readCount(output, FAILED_COUNT),
  };

  return suite;
}

function readCount(output, pattern) {
  const count = output.match(pattern)?.[1];
  const parsedCount = count === undefined ? null : Number(count);
  return parsedCount;
}

/**
 * why: a step is one message of the agent, whatever it holds, and each one reads
 * the whole conversation again. A file opened twice counts as repeated unless it
 * changed in between.
 */
function measureReading(turns) {
  const trails = turns.map(({ trail = [] }) => trail);
  const seenKeys = new Set();
  let repeatedCount = 0;

  for (const { openedKeys, writtenNames } of trails.flat()) {
    repeatedCount += openedKeys.filter((key) => seenKeys.has(key)).length;
    openedKeys.forEach((key) => seenKeys.add(key));

    [...seenKeys]
      .filter((key) => writtenNames.includes(key.split("@").at(0)))
      .forEach((key) => seenKeys.delete(key));
  }

  const reading = {
    stepCount: sum(trails.map((trail) => countSteps(trail))),
    readingStepCount: sum(
      trails.map((trail) =>
        countSteps(trail.filter(({ openedKeys }) => openedKeys.length > 0)),
      ),
    ),
    repeatedCount,
    firstReplyFiles: listOpenedFiles(trails.at(0) ?? []),
  };

  return reading;
}

function countSteps(trail) {
  const stepCount = new Set(trail.map(({ step }) => step)).size;
  return stepCount;
}

function sum(counts) {
  const total = counts.reduce((subtotal, count) => subtotal + count, 0);
  return total;
}

function listOpenedFiles(trail) {
  const files = trail.flatMap(({ openedKeys }) =>
    openedKeys.map((key) => key.split("@").at(0)),
  );

  const uniqueFiles = [...new Set(files)];
  return uniqueFiles;
}

/**
 * why: the suite is red before the first change and may run twice on the same
 * code, so a try is a red run that follows a change to the source.
 */
function countFailedTries(turns) {
  let isChanged = false;
  let failedTries = 0;

  for (const { isSourceWritten: isWritten, suite } of turns.flatMap(
    ({ trail = [] }) => trail,
  )) {
    isChanged = isChanged || isWritten;

    if (isChanged && suite?.failed > 0) {
      failedTries += 1;
      isChanged = false;
    }
  }

  return failedTries;
}

function findLastSuite(turns) {
  const lastSuite = turns
    .flatMap(({ trail = [] }) => trail)
    .findLast(({ suite }) => suite !== null && suite.passed !== null)?.suite;

  return lastSuite;
}

export const EvalTrail = {
  readTrail,
  measureReading,
  countFailedTries,
  findLastSuite,
};
