# Web platform facts for UI work

> Opened from `ui-ux.md` before relying on a WCAG criterion or a recent browser feature. Support was read from the web-features dataset (`api.webstatus.dev`) on 2026-12-15. A status ages: for a feature marked "newly" or "limited", check [webstatus.dev](https://webstatus.dev) again.

**Baseline** means current Chrome, Edge, Firefox and Safari all have it: "widely" for at least 30 months, "newly" for less. Use "widely" freely. Use "newly" with a fallback that still works. "Limited" is an enhancement the screen must not need.

## Visual and layout

| Feature                                   | Status  | Use it for                                                  |
| :---------------------------------------- | :------ | :---------------------------------------------------------- |
| `light-dark()`, `color-scheme`            | widely  | Both themes in one declaration; native controls that follow |
| `color-mix()`, OKLCH                      | widely  | Hover and tint steps derived from one role                  |
| Relative colors, `oklch(from …)`          | newly   | A whole ramp from one token                                 |
| `contrast-color()`                        | newly   | Black or white text over a color chosen by the person       |
| Container size queries, `:has()`, subgrid | widely  | Components that answer to their space; shared lines         |
| Container style queries                   | newly   | Variants switched by a custom property                      |
| `text-wrap: balance`                      | widely  | Headings                                                    |
| `text-wrap: pretty`                       | limited | Paragraphs; harmless where missing                          |
| `text-box: trim-both cap alphabetic`      | newly   | Labels centered by their letters                            |
| `corner-shape`, grid lanes (masonry)      | limited | Enhancement only                                            |
| `dvh`, `svh`                              | widely  | Full height on phones                                       |
| `scrollbar-gutter: stable`                | newly   | No jump when a scrollbar appears                            |

## Motion

| Feature                                  | Status  | Use it for                                            |
| :--------------------------------------- | :------ | :---------------------------------------------------- |
| `linear()` easing                        | widely  | Curves a cubic Bezier cannot draw                     |
| `@starting-style`, `allow-discrete`      | newly   | Entry and exit of dialogs, popovers and details       |
| View transitions in one document         | newly   | A list that becomes a detail                          |
| View transitions between documents       | newly   | The same across pages, with no framework              |
| Scroll-driven animations                 | newly   | Progress and reveal tied to scroll, without a library |
| `interpolate-size`, scroll-state queries | limited | Animating to `height: auto`; others open at once      |

## Interaction

| Feature                                               | Status  | Use it for                                                  |
| :---------------------------------------------------- | :------ | :---------------------------------------------------------- |
| `<dialog>` with `showModal()`, `inert`                | widely  | Tasks that block the page                                   |
| `<details name>`, `::details-content`                 | newly   | Exclusive accordion, and its styling                        |
| `popover`, `command` and `commandfor`                 | newly   | Menus and dialogs opened with no script                     |
| Anchor positioning                                    | newly   | Popovers pinned to their trigger; keep the library fallback |
| `:user-invalid`                                       | widely  | Error style only after interaction                          |
| `field-sizing: content`                               | newly   | Text areas that grow, with a minimum and a maximum          |
| Customizable `<select>`, `closedby`, `popover="hint"` | limited | Enhancement over the native or library version              |

## WCAG 2.2, the criteria UI work meets most

AA is the floor. WCAG 3 is a draft and does not replace it.

| Criterion                       | In practice                                                                                    |
| :------------------------------ | :--------------------------------------------------------------------------------------------- |
| 1.4.3 Contrast                  | Text 4.5:1; from 24px, or bold from 18.7px, 3:1                                                |
| 1.4.11 Non-text contrast        | 3:1 for what identifies a control, its states, focus and meaningful icons                      |
| 1.4.10 Reflow                   | No two-direction scroll at 320 CSS pixels, except tables, maps and code                        |
| 1.4.12 Text spacing             | Text survives line height 1.5 and wider letter and word spacing: no fixed height on text boxes |
| 1.3.5 Input purpose             | Valid `autocomplete` tokens on personal data                                                   |
| 2.4.11 Focus not obscured       | Sticky bars and chat widgets never hide the focused element: `scroll-padding-top`              |
| 2.5.7 Dragging                  | Every drag has a single-pointer alternative                                                    |
| 2.5.8 Target size               | 24 by 24 CSS pixels, or enough spacing around a smaller target                                 |
| 3.2.6 Consistent help           | Help sits in the same place on every page                                                      |
| 3.3.7 Redundant entry           | What was typed once in a flow is not asked again                                               |
| 3.3.8 Accessible authentication | Paste and password managers work; no memory test without an alternative                        |

Automated checks find part of this. Keyboard order, focus return and whether a label makes sense need a person or an agent using the page.

## Sources

[WCAG 2.2](https://www.w3.org/TR/WCAG22/), [What's new in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/), [ARIA switch pattern](https://www.w3.org/WAI/ARIA/apg/patterns/switch/), [MDN: light-dark()](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/light-dark), [MDN: View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API), [MDN: scroll-driven animations](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations).
