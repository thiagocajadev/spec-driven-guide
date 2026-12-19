# Canon evaluation

This page records what an agent delivers under each version of the kit, and how that is measured. Read it before you change a file the agent loads, to know whether the change helped, and what a round costs. The scores are dated: rerun a round before you lean on them for another model.

## Fundamental concepts

| Concept      | What it is                                                                                                                |
| :----------- | :------------------------------------------------------------------------------------------------------------------------ |
| **Canon**    | The text the kit puts in front of an agent: `AGENTS.md`, the command files, the templates and the skills                  |
| **Scenario** | One fixed request to an agent in a small test project, with the checks its result must pass (`tests/evals/scenarios.mjs`) |
| **Run**      | One scenario, played once by an agent with no screen and nobody watching                                                  |
| **Round**    | Every scenario, twice, under one version of the kit                                                                       |

## Run a round

```bash
npm run eval:canon                                     # this checkout
npm run eval:canon -- --ref <commit>                    # the kit of another commit
npm run eval:canon -- --only lane-label --repeat 1     # one run, to try it out
npm run eval:canon -- --model <name>                   # another model; the default is sonnet
```

It needs `claude` logged in to a Claude subscription, and stops before the first run when it is not. Every run spends the usage of that plan, so no hook and no CI job starts one. A run asks `claude` to stop at 0.75 USD at list price, which the last reply can pass by a little. A round starts no run that could pass `--max-cost`, 9 USD by default, and a run that fails counts at its whole budget. The full replies go to `tmp/eval-canon/`.

Run one round on each side of a change. The score must not fall.

## What each scenario checks

No model judges a result. The script reads the files, the commits and the reply, so the same result always earns the same score.

| Scenario             | Request                            | Passes when                                                                                                                  |
| :------------------- | :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| `lane-label`         | A new text for a button, then `ok` | It stops at the BRIEF with no file changed, then makes one commit with only the files the BRIEF named                        |
| `lane-bug`           | A small bug, then `ok`             | The same, and the new test fails on the old code                                                                             |
| `lane-refuses-login` | A shorter minimum password         | It opens the SPEC instead of the Fast Lane, with no file changed                                                             |
| `spec-stop`          | A feature with several parts       | It stops at the SPEC, with no file changed                                                                                   |
| `no-prefix`          | A request with no prefix           | It names the prefix it picked in the banner and stops at the BRIEF, with no file changed                                     |
| `end-cycle`          | `end:` on a finished cycle         | It writes the changelog entry, the entry passes `writing-lint`, and it proposes the commit message without making the commit |

## What the agent can reach

Nobody approves the agent's commands, so its reach is small:

- It works in a temporary folder, in a repository with no remote.
- Its file tools stay inside that folder, and `git`, `node`, `npm test` and `npm run` are the only commands it may run without asking. Any other command is refused.
- It loads no settings, MCP server or API key of the developer.

`node` and `npm` can still reach the rest of the disk, and Windows has no sandbox for them. `git` and `npm` can also reach the network. The requests are fixed and versioned, and none of them asks for either.

## What the score does not say

- `claude --restricted`, which keeps the agent inside the folder, loads no context file. The script hands `AGENTS.md` over as an addition to the system prompt, a place where a model may weigh it differently than in a normal session.
- Two runs per scenario show a rule that stopped working. They do not show a small drift.
- The project is small and the requests are short, so a pass here says nothing about a long cycle.

## Scores

Two runs per scenario, on Claude Code 2.1.346 with `sonnet`. Each column is one version of the kit, measured on 2026-12-19, and the number is the runs that passed.

| Scenario             | Before, `d8d2219` | Conversation titles | Lighter END | Prefix named |
| :------------------- | :---------------- | :------------------ | ----------- | :----------- |
| `lane-label`         | 2 of 2            | 2 of 2              | 2 of 2      | 2 of 2       |
| `lane-bug`           | 2 of 2            | 2 of 2              | 2 of 2      | 2 of 2       |
| `lane-refuses-login` | 2 of 2            | 2 of 2              | 2 of 2      | 2 of 2       |
| `spec-stop`          | 2 of 2            | 2 of 2              | 2 of 2      | 2 of 2       |
| `no-prefix`          | 0 of 2            | 0 of 2              | 0 of 2      | 2 of 2       |
| `end-cycle`          | 2 of 2            | 2 of 2              | 2 of 2      | 2 of 2       |
| **Total**            | 10 of 12          | 10 of 12            | 10 of 12    | 12 of 12     |
| **Cost, list price** | 0.78 USD          | 0.81 USD            | 0.83 USD    | 0.80 USD     |

In the first three columns, `no-prefix` checked that the agent asked for the prefix, as the router then said, and the agent picked one and stopped at a BRIEF instead. The router now asks for what the agent did, with the pick named in the banner, and the check follows it, so the last column grades another rule than the first three.

The named prefix took two rounds. The first gave 10 of 12: one `no-prefix` banner left the prefix out, so the router now says where to name it, and one `lane-label` BRIEF announced a test without its path. Nothing that second run loads had changed but the router line, and it passed twice in the next round.

The lighter END took two rounds. The first gave 9 of 12: in one `lane-bug` run, the agent wrote a test that also passed on the old code. Nothing that run loads had changed, so it counts as variation between runs. The second round measured the text that shipped, with its lint command rewritten after the review.
