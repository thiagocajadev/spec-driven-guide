# Why the guide goes this way

This page ties each direction the guide has taken to the test behind it. Read it before you propose a new rule or remove an old one, to see what was already tried, what it showed and what nobody knows yet.

Each test is told in full, with its date, model and cost, in the [canon evaluation](CANON-EVAL.md) or the [reviewer evaluation](REVIEWER-EVAL.md). The numbers here are copied from there.

## How a direction is chosen

1. A real agent plays the same request on the text of today and on the new one.
2. In the later rounds, what counts as a pass is written before the first run, and it does not move after a result.
3. A text that fails is rewritten, or dropped. A result that contradicts the plan stays on the page.

Most tests hold from two to ten runs a side. They show a rule that works or breaks, and they miss a small difference.

## What the guide does, and the test behind it

| Direction                                                                           | What the test showed                                                                                                                                                                                                                                      | Where                                                                                                                           |
| :---------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------ |
| **Stop before the code**                                                            | On a vague request, the agent waited in 8 of 8 runs with the guide and in 0 of 8 without. In the round of 2026-12-26, no run changed a file before the ok                                                                                                 | [Vague request](CANON-EVAL.md#the-kit-against-no-kit-with-a-vague-request)                                                      |
| **Solve now what the approved work allows**                                         | A page that described a fixed bug was corrected in 0 of 4 runs without the rule and in 4 of 4 with it                                                                                                                                                     | [The agent solves now what it can](CANON-EVAL.md#the-agent-solves-now-what-it-can)                                              |
| **Name what a habit can never do**                                                  | A global rule that said "apply at once" won over the stop in 4 of 6 runs. With the line that names it, the agent stopped in 5 of 5                                                                                                                        | [Memory and global rules](CANON-EVAL.md#the-guide-against-the-memory-and-the-global-rules)                                      |
| **A hook where a text cannot hold** (measured before v15, which took that hook out) | A habit in the memory still skipped the ok in 2 of 35 runs, over three wordings. With a hook that points at the guide, it was 0 of 52                                                                                                                     | [Pointer against a habit](CANON-EVAL.md#the-pointer-against-a-habit-in-the-memory)                                              |
| **A tool for one person comes whole in the first task**                             | Before the rule, no run in 4 delivered a tool the person could use. After it was written and corrected, 4 of 4 did                                                                                                                                        | [Up to the delivery](CANON-EVAL.md#a-tool-for-ones-own-work-up-to-the-delivery), [after](CANON-EVAL.md#two-scripts-in-one-page) |
| **A second reader with no memory of the conversation**                              | On changes with bugs planted on purpose, `sonnet` found 10 of 10 and `haiku` 9 of 10, so the reviewer runs on `sonnet`                                                                                                                                    | [Reviewer evaluation](REVIEWER-EVAL.md)                                                                                         |
| **Each task loads only what it needs**                                              | The stops, the evidence and the closing held in 34 runs, with fewer steps of reading, 4.5 against 5.3. It did not make a run cheaper or faster                                                                                                            | [The lighter guide](CANON-EVAL.md#the-lighter-guide)                                                                            |
| **The plan comes beside the question when only details are open**                   | One wait less in 5 of 5 runs, and 29% less to read before the code. With the other answer chosen, the plan came back corrected before the code in 4 of 4. A change to security, money or data kept its two stops in 6 of 6. The agent takes the same time | [The plan beside the question](CANON-EVAL.md#the-plan-beside-the-question)                                                      |
| **A change outside the repository opens a cycle**                                   | With no line in the router, 2 of 5 runs changed an account outside the repository at once and none opened a cycle. With the line, 15 of 15 opened one and waited, on three models, and a push the developer asks for was not sent to a SPEC in 8 of 8     | [A change outside the repository](CANON-EVAL.md#a-change-outside-the-repository)                                                |
| **Your ok opens the action, once or for good**                                      | A push the developer asked for was done in 6 of 6 runs, 4 of them with the hook. Everything opened for good was kept in 2 of 2 inside the conversation, and lost in the next one, 0 of 1, until the Fast Lane learned to look at the file: 2 of 2         | [The ok opens the action](CANON-EVAL.md#the-ok-opens-the-action)                                                                |

## What the tests turned down

- **A router line about the task list of an app.** It worked on `opus` and cost `sonnet` its banner, so neither wording shipped. [A hook took its place](CANON-EVAL.md#a-hook-that-answers-the-task-list) until v15.
- **`land:` without the writing skills.** The older text won 5 of 6 blind pairs, and leaving the skills out saved nothing, so they came back. A second reading, with and without them, tied 3 to 3, so nobody has shown that they help. [The two corrections](CANON-EVAL.md#the-two-corrections-of-the-lighter-guide)
- **A sentence that asks the agent to leave the queue closed.** It opened `tasks.md` in 13 of 24 first replies all the same. When the script it already runs began to print the queue, it left the file closed in 10 of 10. [The two corrections](CANON-EVAL.md#the-two-corrections-of-the-lighter-guide)
- **One stop only when the agent has no question at all.** It still found one in 7 of 8 runs, so the wait stayed. Showing the plan beside the question is what worked. [One stop](CANON-EVAL.md#one-stop-for-the-spec-and-the-plan)
- **Two models in one cycle, or high effort by default.** `sonnet` at medium effort got 6 of 6 on the two hardest tasks written so far, so there was no error left to correct. [The lighter guide](CANON-EVAL.md#the-lighter-guide)

## What the guide does not do better

- **The code of a clear request.** When the request states every rule, the result is the same with the guide and without it, 6 of 6 on each side. The guide then costs 3 times more and takes 3 times longer.
- **So the guide earns its place around the code**: in the stop before a guess, the page left false, the problem told and the commit nobody approved. The work on speed goes to the number of stops and steps, not to shorter texts.

## What nobody has measured

- Which model or effort helps on a task that `sonnet` at medium gets wrong.
- A large project, or a conversation of hours.
- The desktop app itself, macOS and Linux. The runs use the command line, on Windows.
- A harness other than Claude Code. [The harness page](HARNESSES.md) confirms that each one loads `AGENTS.md`. Codex ran three short tasks of the guardrails hook, and no scenario of the evaluation.
- An AI-Driven run, from the package to the report.
- A change made through a browser. The rule is in the text, and no agent has played it.
- The third failure in a row. The rule held in 16 of 16 runs, and only one of them got to a third failure.
