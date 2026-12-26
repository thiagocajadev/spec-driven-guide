# UI components and recipes

> Opened from `ui-ux.md` when a task needs the code behind a rule. Tailwind, shadcn/ui and React where they help, native HTML first where it exists. Rename to the project's own components and tokens, and read the project's copy of a component before passing props: shadcn/ui ships the same component over different primitives.

## Theme: one declaration, both themes

`light-dark()` puts the two values on the same line, so a role cannot exist in one theme only.

```css
:root {
  color-scheme: light dark;
  --neutral: 250; /* replace: the hue of the subject's quietest material */
  --accent: 30; /* replace: the hue of the one thing that calls attention */

  --background: light-dark(
    oklch(96.5% 0.008 var(--neutral)),
    oklch(17% 0.012 var(--neutral))
  );
  --card: light-dark(
    oklch(99% 0.004 var(--neutral)),
    oklch(21.5% 0.014 var(--neutral))
  );
  --popover: light-dark(
    oklch(99.5% 0.002 var(--neutral)),
    oklch(26% 0.016 var(--neutral))
  );
  --muted: light-dark(
    oklch(94% 0.01 var(--neutral)),
    oklch(14.5% 0.012 var(--neutral))
  );
  --border: light-dark(
    oklch(88.5% 0.012 var(--neutral)),
    oklch(31% 0.016 var(--neutral))
  );
  --input: light-dark(
    oklch(61% 0.02 var(--neutral)),
    oklch(55% 0.02 var(--neutral))
  );
  --foreground: light-dark(
    oklch(24% 0.02 var(--neutral)),
    oklch(93% 0.01 var(--neutral))
  );
  --muted-foreground: light-dark(
    oklch(47% 0.02 var(--neutral)),
    oklch(74% 0.015 var(--neutral))
  );
  --primary: light-dark(
    oklch(50% 0.16 var(--accent)),
    oklch(76% 0.13 var(--accent))
  );
  --primary-foreground: light-dark(
    oklch(98.5% 0.01 var(--accent)),
    oklch(19% 0.03 var(--accent))
  );
  --link: light-dark(
    oklch(46% 0.15 var(--accent)),
    oklch(80% 0.11 var(--accent))
  );
  --ring: light-dark(
    oklch(55% 0.16 var(--accent)),
    oklch(72% 0.14 var(--accent))
  );
}

:root[data-theme="light"] {
  color-scheme: light;
}

:root[data-theme="dark"] {
  color-scheme: dark;
}

::selection {
  background: var(--primary);
  color: var(--primary-foreground);
}
```

- A project already on a `.dark` class keeps it: declare every role under `:root` and again under `.dark`.
- Apply a saved choice before first paint, from an inline script in `<head>`, or the page flashes the wrong theme:

```html
<script>
  const savedTheme = localStorage.getItem("theme");

  if (savedTheme === "light" || savedTheme === "dark") {
    document.documentElement.dataset.theme = savedTheme;
  }
</script>
```

- The control offers System, Light and Dark. System removes the saved value.
- A raised surface in dark may carry a top edge, `inset 0 1px 0 oklch(100% 0 0 / 0.06)`. In light, two soft layers read as depth better than one wide blur: `0 1px 2px oklch(24% 0.02 var(--neutral) / 0.06), 0 4px 12px oklch(24% 0.02 var(--neutral) / 0.06)`.
- A dark logo on a transparent background needs a version per theme, through `<picture>` with a `prefers-color-scheme` source, or `currentColor` in an inline SVG.

## Type and space that scale

```css
:root {
  --text-display: clamp(2.5rem, 1.2rem + 5.2vw, 6rem);
  --text-title: clamp(1.75rem, 1.3rem + 1.8vw, 3rem);
  --text-lead: clamp(1.125rem, 1.05rem + 0.4vw, 1.375rem);
  --space-section: clamp(6rem, 3rem + 8vw, 10rem);
}

h1,
h2,
h3 {
  text-wrap: balance;
}

p {
  max-width: 65ch;
  text-wrap: pretty;
}
```

- `rem` inside `clamp()` keeps browser zoom working; a size in `vw` alone does not grow with it.
- Tighten letter spacing a little as display type grows (`-0.02em`), and leave body text alone.
- `text-box: trim-both cap alphabetic` centers a label inside a button or a badge by its letters instead of its line box.

## Motion that degrades well

```css
@media (prefers-reduced-motion: no-preference) {
  .panel {
    transition:
      opacity 200ms cubic-bezier(0.16, 1, 0.3, 1),
      transform 200ms cubic-bezier(0.16, 1, 0.3, 1),
      display 200ms allow-discrete,
      overlay 200ms allow-discrete;
  }

  .panel:not([open]) {
    opacity: 0;
    transform: translateY(8px);
  }

  @starting-style {
    .panel[open] {
      opacity: 0;
      transform: translateY(8px);
    }
  }

  @supports (animation-timeline: view()) {
    .figure {
      animation: settle linear both;
      animation-timeline: view();
      animation-range: entry 0% cover 30%;
    }
  }
}

@keyframes settle {
  from {
    transform: scale(0.96);
  }
}
```

- The `.figure` case moves and never hides: a browser without scroll timelines shows the finished state.
- Between pages: `@view-transition { navigation: auto; }` in both documents, and a `view-transition-name` on the one element that persists, such as the thumbnail that becomes the hero. Between states of one page: `document.startViewTransition(updateView)`, guarded by a check that the method exists.

## Settings row: a switch with a reason when locked

```tsx
type SettingRowProps = {
  id: string;
  label: string;
  description: string;
  isOn: boolean;
  isSaving?: boolean;
  lockedReason?: string;
  onChange: (isOn: boolean) => void;
};

export function SettingRow(props: SettingRowProps) {
  const { id, label, description, isOn, isSaving, lockedReason, onChange } =
    props;

  const descriptionId = `${id}-description`;
  const isLocked = Boolean(lockedReason);

  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0 space-y-1">
        <Label htmlFor={id}>{label}</Label>
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {lockedReason ?? description}
        </p>
      </div>
      <Switch
        id={id}
        className="mt-0.5 shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        checked={isOn}
        onCheckedChange={isLocked ? undefined : onChange}
        aria-describedby={descriptionId}
        aria-disabled={isLocked || undefined}
        aria-busy={isSaving || undefined}
      />
    </div>
  );
}
```

- `aria-disabled` keeps the switch focusable, so a keyboard user reaches the reason. It blocks nothing: the controlled value with no handler is what stops the change.
- The reason takes the description's slot: no extra row, and no explanation that exists only in a tooltip.
- Rows in a card: `divide-y`, at most 7, then split into named groups.

## Advanced options behind a disclosure

```html
<details name="settings">
  <summary>Advanced <span>Proxy off, timeout 30 s, normal log</span></summary>
  …
</details>
```

- The same `name` on several `<details>` makes an exclusive accordion with no script. `::details-content` styles the panel.
- The summary repeats the current values and changes with them. Render the section `open` when it holds an error, a required field or a changed value.

## Field

```tsx
<div className="grid gap-1.5">
  <Label htmlFor="email">Email</Label>
  <Input
    id="email"
    type="email"
    autoComplete="email"
    enterKeyHint="next"
    aria-invalid={error ? true : undefined}
    aria-describedby="email-hint"
    className="max-w-sm"
  />
  <p
    id="email-hint"
    className={
      error ? "text-sm text-destructive" : "text-sm text-muted-foreground"
    }
  >
    {error ?? "We'll send the receipt here."}
  </p>
</div>
```

- One slot under the control, so the form does not jump when an error appears.
- `:user-invalid` styles an error only after the person interacted, with no script.
- Sign-in fields use `username`, `current-password`, `new-password` and `one-time-code`, and accept paste, including code inputs split into one box per digit.
- Between fields 16, between fieldsets 24 to 32. Related fields go in a `fieldset` with a `legend`.

## Buttons

```tsx
<Button
  type="submit"
  aria-busy={isSaving || undefined}
  aria-disabled={isSaving || undefined}
>
  {isSaving && <Spinner aria-hidden />}
  {isSaving ? "Saving…" : "Save changes"}
</Button>
```

- The submit handler returns early while `isSaving`: `aria-disabled` announces the state and keeps focus, and blocks nothing by itself.
- Heights 32, 36 and 40 on desktop, 44 on touch. One primary per view. In a dialog the primary sits last on the right with Cancel before it; on a page it aligns with the fields' left edge.
- An icon button is a 36px box with a 16px glyph, an `aria-label`, and a tooltip with the same words that also opens on focus.

## Empty state

```tsx
<div className="flex flex-col items-start gap-3 p-6">
  <div className="space-y-1">
    <h3 className="text-sm font-medium">No keys yet</h3>
    <p className="text-sm text-muted-foreground">
      Keys let the app call your providers. They stay on this machine.
    </p>
  </div>
  <Button size="sm">Add key</Button>
</div>
```

- Same footprint as the filled view. With filters on, the message becomes `No keys match "openai"` and the action "Clear filters".

## Dialog and popover

```html
<button commandfor="confirm-delete" command="show-modal">Delete project</button>

<dialog id="confirm-delete" aria-labelledby="confirm-title">
  <form method="dialog">
    <h2 id="confirm-title">Delete "Atlas"?</h2>
    <p>The project and its 12 runs are removed. This can't be undone.</p>
    <button value="cancel" autofocus>Cancel</button>
    <button value="delete">Delete project</button>
  </form>
</dialog>

<button popovertarget="row-menu">More actions</button>
<div id="row-menu" popover>…</div>
```

- A modal `<dialog>` makes the page behind it inert, closes on Esc and returns focus to its trigger. A click outside must not close one that holds a form.
- `popover` gives the top layer, Esc and outside click, and no role: add the semantics.
- At phone width a dialog takes the full screen, with stacked buttons.

## Card that answers to its container

```tsx
<div className="@container">
  <article className="grid gap-3 @md:grid-cols-[1fr_auto] @md:items-center">
    …
  </article>
</div>
```

The same card works in a sidebar, a dialog and a full page, because it reads the width it was given.
