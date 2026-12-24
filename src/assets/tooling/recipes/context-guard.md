# context-guard

## `hooks/context-guard.mjs`

Warning hook for conversations that grow too long. Every request sends the
whole conversation again, so a long one spends most of its tokens on being
reread. Measured on one conversation that reached 880 thousand tokens: 94% of
the tokens it reread came after the first 300 thousand.

It reads the size of the last answer from the end of Claude Code's transcript.
At 300 thousand tokens, and again at each 100 thousand above, it tells the agent
to finish the step in progress, write a handoff of at most 60 lines in
`session.md`, and continue in a new session that reads only what the handoff
names.

- `SDG_CONTEXT_LIMIT` changes the limit: a whole number of tokens, such as
  `150000`. Set it lower for a model with a smaller context window. Anything
  else reads as the default.
- A compaction that brings the conversation back under the limit arms the
  warning again.
- It ignores subagents, never blocks, and says nothing when it cannot read the
  transcript. The last warning of each conversation is kept in the system's
  temporary folder.
- Only Claude Code hands a hook the transcript in this format. In another
  harness, `workflow.md`, Task Handoff, is the rule the agent follows.

## `scripts/context-guard-suggestion.mjs`

The line `check-update` adds at session start to offer the `context-guard`
hook. It appears only inside Claude Code (`CLAUDECODE=1`), in an installed
project, with no task in progress, and while the answer is open: the hook is in
none of `.claude/settings.json`, `.claude/settings.local.json` and
`~/.claude/settings.json` (or the one in `CLAUDE_CONFIG_DIR`), and `## Mode` of `session.md` holds no
`context-guard: declined` line. A file it cannot read means no suggestion.

## Activate context-guard hook

The agent offers this recipe at session start while the hook is off. On a yes,
it takes step 1 and asks about the others. On a no, it writes
`context-guard: declined, <date>` under `## Mode` in `session.md` and does not
offer it again.

1. Register the hook in `.claude/settings.local.json` (yours, unversioned),
   because the limit is a personal choice. Merge it with the hooks already
   there. `.claude/settings.json` shares it with the team instead:

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": [
              "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/context-guard.mjs"
            ],
            "timeout": 10
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": [
              "${CLAUDE_PROJECT_DIR}/.ai/kit/tooling/hooks/context-guard.mjs"
            ],
            "timeout": 10
          }
        ]
      }
    ]
  }
}
```

2. Optional: keep long command outputs out of the conversation. Past the limit,
   Claude Code saves the output to a file and the agent gets a short preview and
   the path. The default is 30000 characters:

```json
{ "bashOutputMaxChars": 12000 }
```

3. Optional: compact the conversation when a warning goes unanswered. Set it
   above the hook's limit, so the handoff comes first. A window saved with
   `/autocompact` for one model wins over this one:

```json
{ "autoCompactWindow": 400000 }
```

4. Optional: turn off what this project does not use, before the conversation
   starts. A plugin takes `"enabledPlugins": { "<plugin>@<marketplace>": false }`
   in the same file, and an MCP server is toggled for the project in `/mcp`. A
   hook cannot do it halfway: what already loaded stays in the conversation, and
   a change to the tools sent up front discards the prompt cache.

The official pages: [hooks](https://code.claude.com/docs/en/hooks),
[settings](https://code.claude.com/docs/en/settings-reference),
[prompt caching](https://code.claude.com/docs/en/prompt-caching).

Test it with a limit any conversation passes: add `"env": {
"SDG_CONTEXT_LIMIT": "1000" }` to the same file, open a new session and send two
messages. The first has no answer to measure yet; on the second the agent
receives the warning and starts the handoff. Take the line out afterwards.

Or ask your agent: "wire the context-guard hook."
