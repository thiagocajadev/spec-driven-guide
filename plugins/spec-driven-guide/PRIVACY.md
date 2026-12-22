# Privacy

This page covers the Spec-Driven Guide plugin for Claude. Last change: December 21, 2026.

## The plugin

- **Collection**: none. The plugin is text that Claude reads. It has no script, no server and no analytics.
- **Use and sharing**: none. It sends nothing to its author or to anyone else.
- **Retention**: none. It keeps no data, on your machine or outside it.

What you write to Claude is handled by Anthropic, under [its privacy policy](https://www.anthropic.com/legal/privacy).

## The full guide, if you install it

The plugin mentions `npx spec-driven-guide` and does not run it. If you run it, that is another program, and this is what it does with data:

- **Your name**: it reads your first name from your git settings to greet you, or asks you for it. The name is saved only on your machine. Your agent reads it to greet you, so the company behind your agent receives it with the conversation.
- **The npm registry**: it asks which releases of `spec-driven-guide` exist, and downloads one when it applies.
- **The registry of your language**: a check that you turn on sends the name of each package you add, to refuse one that does not exist.

It sends neither your code nor your files, and its author receives nothing.

## Contact

[Open an issue](https://github.com/thiagocajadev/spec-driven-guide/issues).
