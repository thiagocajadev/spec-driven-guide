# UI states and copy

> Opened from `ui-ux.md` when a task designs states or writes interface text. `writing-soul.md` owns the voice; this file owns the keys, the templates and what changes with the language.

A state has a stable key, `<component>.<state>`. The same key names the test, the translation and the line in review, so a state designed in one place is not forgotten in another.

## State keys

| Component    | Keys                                                                                                                        |
| :----------- | :-------------------------------------------------------------------------------------------------------------------------- |
| Page         | `page.loading`, `page.error`, `page.forbidden`, `page.notFound`, `page.offline`                                             |
| List, table  | `list.loading`, `list.empty` (first use), `list.noResults` (filtered), `list.error`, `list.partial`, `list.stale`           |
| Field        | `field.idle`, `field.focus`, `field.invalid`, `field.disabled` (with a reason), `field.readOnly`                            |
| Form         | `form.dirty`, `form.submitting`, `form.submitError`, `form.success`, `form.dirtyGuard` (leaving with unsaved changes)       |
| Action       | `action.idle`, `action.pending`, `action.success`, `action.error`, `action.disabled` (with a reason), `action.undo`         |
| Setting      | `setting.on`, `setting.off`, `setting.pending`, `setting.failed` (rolled back), `setting.locked` (with a reason)            |
| Disclosure   | `section.collapsed`, `section.expanded`, `section.hasError` (opens by itself)                                               |
| Upload       | `upload.idle`, `upload.dragOver`, `upload.progress`, `upload.error`, `upload.done`                                          |
| Dialog       | `dialog.open`, `dialog.confirming`, `dialog.error` (the dialog stays open)                                                  |
| Saved status | `status.saving`, `status.saved`, `status.stale`, `status.conflict` (show the difference, never overwrite), `status.offline` |

- Every container has at least loading, empty, ready and error.
- Feedback goes to the nearest place: the object itself, then the page, then a toast. A dialog only when the person must decide now.
- Live regions announce politely and never move focus.
- For each key the change touches there is a capture or a test. A key with neither is unverified, and the report says so.

## Templates

| Key                | Template                                                                                                   |
| :----------------- | :--------------------------------------------------------------------------------------------------------- |
| `list.empty`       | "No [things] yet", one sentence on what a [thing] is for, action "Add [thing]"                             |
| `list.noResults`   | `No [things] match "[query]"`, action "Clear filters"                                                      |
| `list.error`       | "We couldn't load your [things].", action "Try again"                                                      |
| `field.invalid`    | The fix: "Enter an email like name@example.com", "Use at least 12 characters". Never "Invalid input"       |
| `action.disabled`  | "[Requirement] to use this": "Turn on Sync to use this", "Add an API key first"                            |
| `setting.failed`   | "Couldn't change [setting]. It's still [state]. Try again."                                                |
| `action.undo`      | "[Thing] deleted.", action "Undo"                                                                          |
| `form.submitError` | "[N] fields need attention.", then focus the first                                                         |
| `page.forbidden`   | "You don't have access to [place]. Ask [owner] for access."                                                |
| Confirm deletion   | Title "Delete [name]?", text with what is lost and whether it can be undone, "Cancel" and "Delete [thing]" |

## Screen text in the project's language

The templates above are the base. The text on the screen is written in the `language` of `context.md`, the way good products in that language write it.

- **Use the forms its products use**: the verb form of a button, the way to address the person, the capitals of a title. A template translated word for word sounds foreign.
- **Leave room.** Many languages run 20 to 30 percent longer than English. Size buttons, tabs and table headers for the longest text.
- **Its accents and script everywhere**, test fixtures and toasts included, and check that the display font has them.
- **Dates, numbers and money through `Intl`**, with the locale of the reader.
- **Terms the reader uses in English stay in English** (token, log, API, dashboard). The rest takes the word the reader would say.

## Before shipping the text

- A newcomer can act on the sentence without asking anyone.
- The same concept has the same word on every screen, in the toast and in the error.
- No error blames the person, and no sentence is there only to sound friendly.
- Declining is as easy to find as accepting, and no consent comes checked.
