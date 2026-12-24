# UI checks

## `scripts/check-ui.mjs`

Computes what a UI change hides in its source. Run by `ui-ux.md`,
`ScreenshotLoop`, or by hand; with no path it reads the UI files of the repository that git does not ignore:

```
node .ai/kit/tooling/scripts/check-ui.mjs [<file or folder>...]
```

- **Errors, exit 1**: a text role under 4.5:1 on its surface in either theme,
  and a color role declared in one theme while the project has the other.
- **Warnings, exit 0**: a control boundary or focus color under 3:1, a card
  with the color of the page, a project with one theme, and the tells a text
  search finds (gradient text, violet gradients, tracked uppercase labels, side
  stripes, overused fonts, `transition: all`, text under 12px, `bg-white`).
- It reads the role names of `ui-ux.md`, which are shadcn/ui's, from root
  selectors, `.dark`, `data-theme`, `prefers-color-scheme` and
  `light-dark()`. Other names are not judged, and the output then says the
  contrast was skipped. A pair it cannot compute, such as a translucent color,
  is listed as not computed.
- Stylesheets and components count as one palette, and each `.html` page as its
  own. In a repository with several apps, pass one app's folder at a time.
- `check-ui-ignore` in a comment on the line silences a tell there.

## `scripts/capture-ui.mjs`

Photographs a running page at 1440x900 and 390x844, in light and in dark:

```
node .ai/kit/tooling/scripts/capture-ui.mjs <url>... [--out <folder>]
```

- It uses the project's own `playwright`, `@playwright/test` or
  `playwright-core`, with the bundled Chromium, Chrome or Edge. With none it
  says skipped, installs nothing and exits 0.
- The images go to `tmp/ui-captures`. A project that does not ignore `tmp/`
  passes `--out` with a folder it does.
- It prints sideways scroll, invisible text, script errors, and a dark theme
  that renders the same as the light one. Whether the page looks right is for
  whoever reads the images.
- A sticky bar appears once, in the middle of a full-page image; check it in a
  capture of the viewport before calling it an overlap.
- A theme that ignores the system setting is captured with the `dark` class and
  `data-theme="dark"` on the root element. A page that does not load exits 1.
