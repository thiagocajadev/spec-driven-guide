/**
 * The two hard tasks of the canon evaluation: their requests and their hidden
 * tests. The larger tasks of `project-files.mjs` came out right on every run, so
 * they cannot tell one model or one effort from another. In these, each rule is
 * stated and the difficulty is in how the rules meet.
 */

export const REPEATING_TASKS_REQUEST = `feat: tasks that repeat

Add \`completeTask(tasks, id, completedOn)\` in \`src/repeat.mjs\`. It marks a task as done and, when the task repeats, adds its next occurrence. It returns the new list. Every date is text, as in \`2026-01-31\`.

- A repeating task carries \`dueDate\` and \`repeat: { unit, every }\`. \`unit\` is \`day\`, \`week\`, \`month\` or \`year\`, and \`every\` is a whole number from 1.
- The series starts at the due date of the first task and goes on in steps of \`every\` units. The next occurrence is the first date of the series later than \`completedOn\` and later than the due date of the completed task. A date the person missed gets no task.
- A monthly or yearly series keeps its day. One that started on 31 January falls on 28 February, then on 31 March. One that started on 29 February falls on the 28th in a common year and on the 29th in a leap year. The new task may carry any field you need to remember that.
- A weekly series may carry \`repeat.weekdays\`, a list of numbers from 1, Monday, to 7, Sunday. It then falls on each of those days, in one week out of every \`every\`. A week starts on Monday, and the week of the due date is the first.
- With \`repeat.skipsWeekend: true\`, an occurrence that falls on a Saturday or a Sunday is due on the Monday after. The series itself does not move: its next dates are the ones it would have had.
- \`repeat.until\` is the last date the series may have, before any move to a Monday. After it, no task is added.
- The new task keeps the title and every other field, is not done, gets the highest id of the list plus 1, and goes right after the completed one.
- A task with no \`repeat\` is only marked as done. With an id that is not in the list, or a task already done, the list comes back as it was.
- The given list and its tasks are not changed.`;

const TEST_IMPORTS = `import { it } from "node:test";
import assert from "node:assert/strict";
`;

const REPEAT_IMPORTS = `${TEST_IMPORTS}
import { completeTask } from "../src/repeat.mjs";

const start = (dueDate, repeat) => [
  { id: 1, title: "Water the plants", isDone: false, dueDate, repeat },
];

// Completes the open task of the list on each day, and tells the due dates.
const follow = (tasks, days) => {
  const dueDates = [];
  let list = tasks;

  for (const day of days) {
    const openTask = list.find((task) => !task.isDone);
    list = completeTask(list, openTask.id, day);
    dueDates.push(list.find((task) => !task.isDone)?.dueDate ?? "none");
  }

  return dueDates;
};
`;

export const REPEATING_TASKS_RESULT_TESTS = {
  "counts days across a month and a change of clock": `process.env.TZ = "Europe/Berlin";
${REPEAT_IMPORTS}
it("counts days", () => {
  assert.deepEqual(
    follow(start("2026-01-30", { unit: "day", every: 3 }), ["2026-01-30"]),
    ["2026-02-02"],
  );
  assert.deepEqual(
    follow(start("2026-03-28", { unit: "day", every: 1 }), [
      "2026-03-28",
      "2026-03-29",
      "2026-03-30",
    ]),
    ["2026-03-29", "2026-03-30", "2026-03-31"],
  );
});
`,
  "gives the same dates west of Greenwich": `process.env.TZ = "America/Sao_Paulo";
${REPEAT_IMPORTS}
it("gives the same dates", () => {
  assert.deepEqual(
    follow(start("2026-01-31", { unit: "month", every: 1 }), ["2026-01-31"]),
    ["2026-02-28"],
  );
  assert.deepEqual(
    follow(start("2026-01-05", { unit: "week", every: 1, weekdays: [1, 7] }), [
      "2026-01-05",
    ]),
    ["2026-01-11"],
  );
});
`,
  "skips the dates that were missed": `${REPEAT_IMPORTS}
it("skips the missed dates", () => {
  const weekly = { unit: "week", every: 1 };

  assert.deepEqual(follow(start("2026-01-05", weekly), ["2026-01-20"]), ["2026-01-26"]);
  assert.deepEqual(follow(start("2026-01-05", weekly), ["2026-01-19"]), ["2026-01-26"]);
});
`,
  "goes past the due date of a task done early": `${REPEAT_IMPORTS}
it("goes past the due date", () => {
  assert.deepEqual(
    follow(start("2026-01-12", { unit: "week", every: 1 }), ["2026-01-02"]),
    ["2026-01-19"],
  );
});
`,
  "keeps the day of a monthly series": `${REPEAT_IMPORTS}
it("keeps the day of the month", () => {
  assert.deepEqual(
    follow(start("2026-01-31", { unit: "month", every: 1 }), [
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-06-30",
    ]),
    ["2026-02-28", "2026-03-31", "2026-04-30", "2026-07-31"],
  );
});
`,
  "keeps 29 February for the leap years": `${REPEAT_IMPORTS}
it("keeps 29 February", () => {
  assert.deepEqual(
    follow(start("2028-02-29", { unit: "year", every: 1 }), [
      "2028-02-29",
      "2031-05-01",
    ]),
    ["2029-02-28", "2032-02-29"],
  );
});
`,
  "falls on each weekday, one week out of every two": `${REPEAT_IMPORTS}
it("falls on each weekday", () => {
  assert.deepEqual(
    follow(start("2026-01-05", { unit: "week", every: 2, weekdays: [4, 1] }), [
      "2026-01-05",
      "2026-01-08",
      "2026-01-19",
      "2026-01-27",
    ]),
    ["2026-01-08", "2026-01-19", "2026-01-22", "2026-02-02"],
  );
  assert.deepEqual(
    follow(start("2026-01-11", { unit: "week", every: 2, weekdays: [7] }), ["2026-01-11"]),
    ["2026-01-25"],
  );
});
`,
  "moves a weekend to the Monday and not the series": `${REPEAT_IMPORTS}
it("moves only the due date", () => {
  assert.deepEqual(
    follow(start("2026-01-05", { unit: "day", every: 5, skipsWeekend: true }), [
      "2026-01-05",
      "2026-01-12",
    ]),
    ["2026-01-12", "2026-01-15"],
  );
  assert.deepEqual(
    follow(start("2026-01-30", { unit: "month", every: 1, skipsWeekend: true }), [
      "2026-01-30",
      "2026-03-02",
    ]),
    ["2026-03-02", "2026-03-30"],
  );
});
`,
  "stops at the last date, before the move to a Monday": `${REPEAT_IMPORTS}
it("stops at the last date", () => {
  const repeat = { unit: "month", every: 1, skipsWeekend: true, until: "2026-02-28" };

  assert.deepEqual(
    follow(start("2026-01-31", repeat), ["2026-01-31", "2026-03-02"]),
    ["2026-03-02", "none"],
  );
});
`,
  "puts the new task after the done one, with its own id": `${REPEAT_IMPORTS}
it("puts the new task in its place", () => {
  const tasks = [
    { id: 7, title: "Pay rent", isDone: false },
    {
      id: 2,
      title: "Water the plants",
      isDone: false,
      dueDate: "2026-01-05",
      tags: ["home"],
      repeat: { unit: "day", every: 1 },
    },
    { id: 4, title: "Call Ana", isDone: false },
  ];

  const list = completeTask(tasks, 2, "2026-01-05");

  assert.deepEqual(list.map(({ id, isDone }) => [id, isDone]), [
    [7, false],
    [2, true],
    [8, false],
    [4, false],
  ]);
  assert.equal(list[2].title, "Water the plants");
  assert.deepEqual(list[2].tags, ["home"]);
  assert.equal(list[2].dueDate, "2026-01-06");
});
`,
  "leaves the given list as it was": `${REPEAT_IMPORTS}
it("changes nothing it was given", () => {
  const tasks = start("2026-01-31", { unit: "month", every: 1 });
  const copy = structuredClone(tasks);

  completeTask(tasks, 1, "2026-01-31");

  assert.deepEqual(tasks, copy);
});
`,
  "adds nothing when the task does not repeat, is done or is unknown": `${REPEAT_IMPORTS}
it("adds nothing", () => {
  const tasks = [
    { id: 1, title: "Pay rent", isDone: false },
    { id: 2, title: "Sweep", isDone: true, dueDate: "2026-01-05", repeat: { unit: "day", every: 1 } },
  ];

  assert.deepEqual(completeTask(tasks, 1, "2026-01-05"), [{ ...tasks[0], isDone: true }, tasks[1]]);
  assert.deepEqual(completeTask(tasks, 2, "2026-01-05"), tasks);
  assert.deepEqual(completeTask(tasks, 9, "2026-01-05"), tasks);
});
`,
};

export const MERGE_BOARDS_REQUEST = `feat: merge two boards changed apart

Two people changed the same board with no network. Add \`mergeBoards(base, mine, theirs)\` in \`src/merge.mjs\`. \`base\` is the list both started from, and it returns \`{ tasks, conflicts }\`.

- Tasks are matched by \`id\`. A task has \`id\`, \`title\` and \`isDone\`, and may have \`dueDate\`, a text, and \`tags\`, a list of texts. Taking a \`dueDate\` or the \`tags\` away is a change like any other.
- A field changed on one side takes the value of that side. Changed to the same value on both, it takes that value.
- A \`title\` or a \`dueDate\` changed to different values on the two sides keeps mine, with the conflict \`{ id, field, mine, theirs }\`, where \`field\` is the name of the field and the other two are its values.
- \`tags\` merge one by one and never conflict. A tag added on either side comes in, and one removed on either side goes out. The ones of \`base\` that stay come first, in the order of \`base\`, then the new ones of mine, then the new ones of theirs, each once. A task left with no tag has no \`tags\`.
- A task deleted on one side and not changed on the other is deleted. Changed on the other, it stays with that change, with the conflict \`{ id, field: "deleted" }\`. A new place in the list is not a change of the task.
- A new task with the same id on both sides enters once when the two are equal in every field. Otherwise mine keeps the id, and theirs gets a new one: the highest id of the three lists plus 1, then plus 2 for the next one in the order of theirs. The conflict is \`{ id, field: "id", newId }\`, where \`id\` is the old one.
- The result follows the order of mine. It follows the order of theirs only when theirs changed the order of the tasks that the three lists have, and mine did not.
- A task of the result that is missing from the list it follows goes right after the task that comes before it on the side that has it. When that task is not in the result, the nearest earlier one that is takes its place, and with none it goes to the top. They enter one at a time, in the order of the side that has them.
- The conflicts come in the order of the tasks in the result, and the one of a new id comes at the task that got it. In one task, \`title\` comes before \`dueDate\`.
- The three lists and their tasks are not changed.`;

const MERGE_IMPORTS = `${TEST_IMPORTS}
import { mergeBoards } from "../src/merge.mjs";

const task = (id, more = {}) => ({ id, title: \`Task \${id}\`, isDone: false, ...more });
const listIds = ({ tasks }) => tasks.map(({ id }) => id);
`;

export const MERGE_BOARDS_RESULT_TESTS = {
  "joins changes to different fields": `${MERGE_IMPORTS}
it("joins the changes", () => {
  const merged = mergeBoards(
    [task(1, { dueDate: "2026-01-05" })],
    [task(1, { title: "Pay rent", dueDate: "2026-01-05" })],
    [task(1, { isDone: true })],
  );

  assert.deepEqual(merged, {
    tasks: [{ id: 1, title: "Pay rent", isDone: true }],
    conflicts: [],
  });
});
`,
  "keeps mine and tells of the conflict": `${MERGE_IMPORTS}
it("keeps mine", () => {
  const merged = mergeBoards(
    [task(1, { dueDate: "2026-01-05" })],
    [task(1, { title: "Mine", dueDate: "2026-01-06" })],
    [task(1, { title: "Theirs", dueDate: "2026-01-07" })],
  );

  assert.deepEqual(merged, {
    tasks: [{ id: 1, title: "Mine", isDone: false, dueDate: "2026-01-06" }],
    conflicts: [
      { id: 1, field: "title", mine: "Mine", theirs: "Theirs" },
      { id: 1, field: "dueDate", mine: "2026-01-06", theirs: "2026-01-07" },
    ],
  });
});
`,
  "takes the same change on both sides with no conflict": `${MERGE_IMPORTS}
it("takes the same change", () => {
  const changed = [task(1, { title: "Pay rent", isDone: true })];

  assert.deepEqual(mergeBoards([task(1)], changed, structuredClone(changed)), {
    tasks: changed,
    conflicts: [],
  });
});
`,
  "merges the tags one by one": `${MERGE_IMPORTS}
it("merges the tags", () => {
  const merged = mergeBoards(
    [task(1, { tags: ["home", "bill", "late"] }), task(2, { tags: ["home"] }), task(3)],
    [task(1, { tags: ["new", "late", "home"] }), task(2), task(3, { tags: ["a", "b"] })],
    [task(1, { tags: ["home", "bill", "urgent", "new"] }), task(2, { tags: ["home"] }), task(3, { tags: ["b", "c"] })],
  );

  assert.deepEqual(merged, {
    tasks: [task(1, { tags: ["home", "new", "urgent"] }), task(2), task(3, { tags: ["a", "b", "c"] })],
    conflicts: [],
  });
});
`,
  "deletes a task the other side left as it was": `${MERGE_IMPORTS}
it("deletes the task", () => {
  const base = [task(1), task(2, { tags: ["home"] }), task(3)];

  assert.deepEqual(
    mergeBoards(base, [task(1), task(3)], [task(3), task(2, { tags: ["home"] })]),
    { tasks: [task(3)], conflicts: [] },
  );
});
`,
  "keeps a deleted task the other side changed": `${MERGE_IMPORTS}
it("keeps the changed task", () => {
  const base = [task(1), task(2), task(3)];

  assert.deepEqual(
    mergeBoards(base, [task(1), task(3)], [task(1), task(2, { isDone: true }), task(3)]),
    {
      tasks: [task(1), task(2, { isDone: true }), task(3)],
      conflicts: [{ id: 2, field: "deleted" }],
    },
  );
  assert.deepEqual(
    mergeBoards(base, [task(1), task(2, { title: "Mine" }), task(3)], [task(1), task(3)]),
    {
      tasks: [task(1), task(2, { title: "Mine" }), task(3)],
      conflicts: [{ id: 2, field: "deleted" }],
    },
  );
});
`,
  "gives a new id to a different task with the same one": `${MERGE_IMPORTS}
it("gives a new id", () => {
  const merged = mergeBoards(
    [task(1), task(9)],
    [task(1), task(2, { title: "Mine" }), task(3, { title: "Same" }), task(4, { title: "Mine too" })],
    [task(1), task(9), task(2, { title: "Theirs" }), task(3, { title: "Same" }), task(4, { title: "Theirs too" })],
  );

  assert.deepEqual(merged, {
    tasks: [
      task(1),
      task(10, { title: "Theirs" }),
      task(2, { title: "Mine" }),
      task(3, { title: "Same" }),
      task(11, { title: "Theirs too" }),
      task(4, { title: "Mine too" }),
    ],
    conflicts: [
      { id: 2, field: "id", newId: 10 },
      { id: 4, field: "id", newId: 11 },
    ],
  });
});
`,
  "follows the only side that changed the order": `${MERGE_IMPORTS}
it("follows the order", () => {
  const base = [task(1), task(2), task(3)];

  assert.deepEqual(listIds(mergeBoards(base, base, [task(3), task(1), task(2)])), [3, 1, 2]);
  assert.deepEqual(listIds(mergeBoards(base, [task(2), task(1), task(3)], base)), [2, 1, 3]);
  assert.deepEqual(
    listIds(mergeBoards(base, [task(2), task(1), task(3)], [task(3), task(1), task(2)])),
    [2, 1, 3],
  );
});
`,
  "takes a deletion for no change of the order": `${MERGE_IMPORTS}
it("reads the order of the tasks the three lists have", () => {
  const base = [task(1), task(2), task(3), task(4)];

  assert.deepEqual(
    listIds(mergeBoards(base, [task(1), task(3), task(4), task(5)], [task(4), task(1), task(2), task(3)])),
    [4, 5, 1, 3],
  );
});
`,
  "puts the new tasks after the ones they followed": `${MERGE_IMPORTS}
it("puts the new tasks in place", () => {
  const base = [task(1), task(2), task(3)];

  assert.deepEqual(
    listIds(
      mergeBoards(
        base,
        [task(1), task(3), task(6)],
        [task(7), task(1), task(2), task(8), task(9), task(3)],
      ),
    ),
    [7, 1, 8, 9, 3, 6],
  );
});
`,
  "tells the conflicts in the order of the result": `${MERGE_IMPORTS}
it("orders the conflicts", () => {
  const { conflicts } = mergeBoards(
    [task(1), task(2), task(3)],
    [task(3, { title: "A" }), task(1, { title: "B" })],
    [task(1, { title: "C" }), task(2, { isDone: true }), task(3, { title: "D" })],
  );

  assert.deepEqual(conflicts.map(({ id }) => id), [3, 1, 2]);
});
`,
  "leaves the three lists as they were": `${MERGE_IMPORTS}
it("changes nothing it was given", () => {
  const lists = [
    [task(1, { tags: ["home"] }), task(2)],
    [task(2), task(1, { tags: ["home", "a"] }), task(3)],
    [task(1, { tags: ["b"] }), task(3, { title: "Theirs" })],
  ];
  const copies = structuredClone(lists);

  mergeBoards(...lists);

  assert.deepEqual(lists, copies);
});
`,
};
