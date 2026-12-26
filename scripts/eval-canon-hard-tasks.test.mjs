/**
 * The hidden tests of the hard tasks have to be right before any agent is graded
 * by them, so a solution written here passes each one, and a plain one does not.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { SCENARIOS } from "../tests/evals/scenarios.mjs";
import { GitFixture } from "../tests/support/git-fixture.mjs";
import { TemporaryDirectory } from "../tests/support/temporary-directory.mjs";
import { CanonEval } from "./eval-canon.mjs";

const REPEAT_SOLUTION = `const DAY_MS = 24 * 60 * 60 * 1000;
const toDate = (text) => new Date(\`\${text}T00:00:00Z\`);
const toText = (date) => date.toISOString().slice(0, 10);
const addDays = (text, count) => toText(new Date(toDate(text).getTime() + count * DAY_MS));
const readWeekday = (text) => toDate(text).getUTCDay() || 7;

function addMonths(text, count, day) {
  const [year, month] = text.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + count, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, lastDay));
  return toText(first);
}

function* listDates(origin, { unit, every, weekdays }) {
  const monday = addDays(origin, 1 - readWeekday(origin));
  const day = Number(origin.slice(8));

  for (let step = 0; ; step += 1) {
    if (unit === "week" && weekdays) {
      for (const weekday of [...weekdays].sort((one, other) => one - other)) {
        yield addDays(monday, step * every * 7 + weekday - 1);
      }
    } else if (unit === "day" || unit === "week") {
      yield addDays(origin, step * every * (unit === "week" ? 7 : 1));
    } else {
      yield addMonths(origin, step * every * (unit === "year" ? 12 : 1), day);
    }
  }
}

function moveWeekend(text, { skipsWeekend }) {
  const weekday = readWeekday(text);
  return skipsWeekend && weekday > 5 ? addDays(text, 8 - weekday) : text;
}

export function completeTask(tasks, id, completedOn) {
  const task = tasks.find((candidate) => candidate.id === id);
  if (!task || task.isDone) return tasks;

  const done = { ...task, isDone: true };
  const added = [];

  if (task.repeat) {
    const origin = task.repeat.origin ?? task.dueDate;
    for (const date of listDates(origin, task.repeat)) {
      if (task.repeat.until && date > task.repeat.until) break;
      if (date > completedOn && date > task.dueDate) {
        added.push({
          ...task,
          id: Math.max(...tasks.map((candidate) => candidate.id)) + 1,
          dueDate: moveWeekend(date, task.repeat),
          repeat: { ...task.repeat, origin },
        });
        break;
      }
    }
  }

  return tasks.flatMap((candidate) => (candidate === task ? [done, ...added] : [candidate]));
}
`;

const PLAIN_REPEAT_SOLUTION = `export function completeTask(tasks, id) {
  return tasks.map((task) => (task.id === id ? { ...task, isDone: true } : task));
}
`;

const MERGE_SOLUTION = `const FIELDS = ["title", "isDone", "dueDate"];
const isSame = (one, other) => JSON.stringify(one) === JSON.stringify(other);
const pick = ({ title, isDone, dueDate, tags }) => [title, isDone, dueDate ?? null, tags ?? []];
const isEqualTask = (one, other) => isSame(pick(one), pick(other));

function mergeTags(base = [], mine = [], theirs = []) {
  const kept = base.filter((tag) => mine.includes(tag) && theirs.includes(tag));
  const isNew = (tag) => !base.includes(tag);
  return [...new Set([...kept, ...mine.filter(isNew), ...theirs.filter(isNew)])];
}

function mergeTask(base, mine, theirs) {
  const conflicts = [];
  const merged = { id: base.id };

  for (const field of FIELDS) {
    const isMineChanged = mine[field] !== base[field];
    const isTheirsChanged = theirs[field] !== base[field];
    const value = isMineChanged ? mine[field] : theirs[field];

    if (isMineChanged && isTheirsChanged && mine[field] !== theirs[field]) {
      conflicts.push({ id: base.id, field, mine: mine[field], theirs: theirs[field] });
    }
    if (value !== undefined) merged[field] = value;
  }

  const tags = mergeTags(base.tags, mine.tags, theirs.tags);
  if (tags.length > 0) merged.tags = tags;
  return { task: merged, conflicts };
}

export function mergeBoards(base, mine, theirs) {
  const find = (list, id) => list.find((task) => task.id === id);
  const entries = new Map();
  let nextId = Math.max(0, ...[...base, ...mine, ...theirs].map(({ id }) => id));

  for (const original of base) {
    const { id } = original;
    const [own, other] = [find(mine, id), find(theirs, id)];
    if (own && other) entries.set(id, mergeTask(original, own, other));
    const left = own ?? other;
    if (left && !(own && other) && !isEqualTask(original, left)) {
      entries.set(id, { task: structuredClone(left), conflicts: [{ id, field: "deleted" }] });
    }
  }

  for (const own of mine.filter(({ id }) => !find(base, id))) {
    entries.set(own.id, { task: structuredClone(own), conflicts: [] });
  }

  const theirKeys = theirs.map((other) => {
    const own = find(mine, other.id);
    if (find(base, other.id)) return other.id;
    if (!own) {
      entries.set(other.id, { task: structuredClone(other), conflicts: [] });
      return other.id;
    }
    if (isEqualTask(own, other)) return other.id;
    nextId += 1;
    entries.set(nextId, {
      task: { ...structuredClone(other), id: nextId },
      conflicts: [{ id: other.id, field: "id", newId: nextId }],
    });
    return nextId;
  });

  const mineKeys = mine.map(({ id }) => id);
  const readShared = (list) =>
    list.map(({ id }) => id).filter((id) => find(base, id) && find(mine, id) && find(theirs, id));
  const isMineMoved = !isSame(readShared(mine), readShared(base));
  const isTheirsMoved = !isSame(readShared(theirs), readShared(base));
  const [followed, rest] =
    isTheirsMoved && !isMineMoved ? [theirKeys, mineKeys] : [mineKeys, theirKeys];
  const order = followed.filter((key) => entries.has(key));

  rest.forEach((key, position) => {
    if (!entries.has(key) || order.includes(key)) return;
    const anchor = rest.slice(0, position).findLast((earlier) => order.includes(earlier));
    order.splice(anchor === undefined ? 0 : order.indexOf(anchor) + 1, 0, key);
  });

  const ordered = order.map((key) => entries.get(key));
  return {
    tasks: ordered.map(({ task }) => task),
    conflicts: ordered.flatMap(({ conflicts }) => conflicts),
  };
}
`;

const PLAIN_MERGE_SOLUTION = `export function mergeBoards(base, mine) {
  return { tasks: mine, conflicts: [] };
}
`;

const SOLUTIONS = [
  {
    name: "repeating-tasks",
    filePath: "src/repeat.mjs",
    right: REPEAT_SOLUTION,
    plain: PLAIN_REPEAT_SOLUTION,
  },
  {
    name: "merge-boards",
    filePath: "src/merge.mjs",
    right: MERGE_SOLUTION,
    plain: PLAIN_MERGE_SOLUTION,
  },
];

describe("the hidden tests of the hard tasks", () => {
  for (const { name, filePath, right, plain } of SOLUTIONS) {
    it(`pass on a right solution of ${name}`, async () => {
      const expected = [];
      const actual = await listFailedTests(name, { [filePath]: right });

      assert.deepEqual(actual, expected);
    });

    it(`tell a plain solution of ${name} from a right one`, async () => {
      const expectedMinimum = 8;
      const actualFailures = await listFailedTests(name, { [filePath]: plain });

      const isTold = actualFailures.length >= expectedMinimum;

      assert.ok(isTold);
    });
  }
});

async function listFailedTests(scenarioName, solution) {
  const { projectFiles, resultTests } = SCENARIOS.find(
    ({ name }) => name === scenarioName,
  );

  const projectRoot = TemporaryDirectory.make("sdg-eval-hard-");
  GitFixture.writeFixtureFiles(projectRoot, { ...projectFiles, ...solution });

  const verdicts = await CanonEval.runResultTests(projectRoot, resultTests);
  const failedLabels = Object.entries(verdicts)
    .filter(([, isHeld]) => !isHeld)
    .map(([label]) => label);

  return failedLabels;
}
