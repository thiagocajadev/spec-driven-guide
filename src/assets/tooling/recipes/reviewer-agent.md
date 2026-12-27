# The reviewer agent

## `agents/reviewer.md`

The fresh-context reviewer of `skills/review.md`, as one text for every app: what
it receives, how it reads and what it reports. It holds no tool list and no
model, since each app names those its own way.

## Activate reviewer agent

Nothing to install. At the Review Gate, the agent writes `tmp/review.diff`, opens
a subagent with this text and the approved SPEC, and gets the findings back on
two axes.

1. An app with no subagents runs the review in a new session, with the same
   payload: the text, the SPEC, `tmp/review.diff` and the new files.
2. Where the app keeps agents as files, you may copy this one into its folder and
   add what that app reads: read-only tools, and a model one tier below the
   author's. The copy is yours, and the guide never writes it.
3. Test by asking for the Review Gate on an [M] change.
