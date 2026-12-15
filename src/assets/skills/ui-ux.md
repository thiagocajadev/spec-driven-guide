---
name: ui-ux
description: Design direction, light and dark color, space, type, motion, states, forms and the screenshot loop for any web UI. Load in Phase CODE when building, changing or reviewing a page, component, form, dashboard or dialog, and when writing UI copy.
---

# UI/UX: direction, correctness, evidence

<ruleset name="UI/UX">

A screen passes three tests, in this order:

1. **Direction**: it belongs to this product and would look wrong on another one.
2. **Correctness**: space, states, forms, focus, both themes and the phone layout all hold.
3. **Evidence**: someone looked at the rendered screen, in both themes and at two widths.

Generated UI fails the first by reaching for the same defaults every time, and the other two by never being looked at.

**The project wins.** Where the project has tokens, a component library or a brand, use them and skip the parts of this file they already answer. The values here fill what the project leaves open. Examples use Tailwind and shadcn/ui token names; the rules hold in any stack.

**Depth on demand.** Open one only when the task reaches it:

- `.ai/kit/skills/ui-ux/components.md`: theme tokens, type scale, motion and component code.
- `.ai/kit/skills/ui-ux/states-and-copy.md`: state keys and copy templates, English and pt-BR.
- `.ai/kit/skills/ui-ux/platform.md`: WCAG 2.2 criteria and which browser features are safe to use.

---

## Part 1: Direction, before any code

<rule name="Direction">

A new product, page or visual identity starts here. A change inside an existing design skips to Part 2 and follows what is there.

**Start from the subject, never from a style.** Name the product's world: its materials, tools, documents, places, vocabulary. A harbor logistics tool has container codes, tide tables and painted steel; a bakery has flour, paper and oven light. Palette, type and layout come out of that list. A style picked first ("glass", "bento", "minimal") fits any product, which is why it looks like every product.

**Choose the register.** It decides density, type size and motion for the whole surface:

|          | Brand surface                                   | Product surface                                                                |
| :------- | :---------------------------------------------- | :----------------------------------------------------------------------------- |
| Examples | Landing page, portfolio, docs home, launch      | App, dashboard, settings, admin, checkout                                      |
| Job      | Be remembered and understood in one visit       | Be used every day without friction                                             |
| Type     | Expressive display, wide jumps between sizes    | One family, tabular numbers, and one clear jump for the line that matters most |
| Space    | Generous and uneven, sections of unequal weight | Tight inside groups, clear between them                                        |
| Boldness | One large gesture; the subject in every section | One statement at full strength: the state of things, the number, the answer    |
| Motion   | One orchestrated moment                         | Feedback for what the person did                                               |

**Write the contract.** Short, and specific enough that swapping the product name would break it:

```
Design Contract
Subject:    [the product's world, 3 to 5 concrete things from it]
Audience:   [who, doing what, in which light and on which device]
Register:   [brand | product]
Color:      [neutral hue + accent hue, each with its reason in the subject; light and dark]
Type:       [display and body, or one family, and why these]
Layout:     [composition in one sentence, plus a small ASCII wireframe]
Signature:  [the one memorable element]
Left out:   [the default you would have reached for, and what replaces it]
```

**Then attack it.** Reread each line and ask whether the same line would come out for a different product. If yes, it is a default: replace it and say so under `Left out`. The contract goes into the SPEC, so the developer approves the direction before the code. When the developer gave a direction, it wins over everything in this part, including the list of tells.

**A signature does work.** It says, shows or lets someone try something that only this product has. A frame, a texture or a motif around ordinary content is decoration, and reads as applied. On a product screen it is usually the answer to the first question the person brings, given at full size.

**Loud once, present everywhere.** One element carries the boldness and the rest stays quieter, but the subject does not end at the first screen: each section holds something this product alone could show, and the palette travels down the page with it. A strong hero over generic sections is half a design.

</rule>

<rule name="Tells">

### Tells of a generated screen

Each is legitimate when the subject asks for it. Arriving at one without a reason is the defect.

- **Color**: purple or blue-to-violet gradients; cyan or acid green on near-black; a cream page with a serif and a terracotta accent; gradient text; colored glow behind cards or the hero.
- **Type**: the same handful of fonts (Inter, Roboto, Geist, Space Grotesk, Plus Jakarta Sans, Fraunces, Playfair); an oversized italic serif hero; one word of the headline in another color; monospace for labels that are not code.
- **Labels**: a small uppercase tracked label above every heading; a pill above the hero title; `01 / 02 / 03` on things that are not a sequence; a colored dot that pulses with nothing live behind it.
- **Layout**: a centered hero, then three identical cards, then three more; an icon in a rounded square on top of each card; a colored bar down one side of a rounded box; cards inside cards; the same radius and the same gap on everything.
- **Surface**: glass blur as decoration; a hairline border plus a wide soft shadow on every card; grid, stripe or dot backgrounds with no meaning.
- **Motion**: every section fading up on scroll; every card lifting on hover; marquees; bounce.
- **Content**: round invented numbers, "John Doe", totals that do not add up, buzzwords ("streamline", "supercharge"), emoji as icons, sparkles for anything with AI.

Remove decoration, never structure: a table that looks empty after the cleanup lost something it needed.

</rule>

---

## Part 2: Foundations

<rule name="Color">

### Color: two themes designed together

Light and dark are two designs over one set of roles, decided in the same sitting. Dark is not light inverted, and light is not the page before someone added dark. **No UI ships with one theme** unless the developer asked for one.

- **Components use roles, never raw colors.** A hex value or `bg-white` inside a component is a theme that breaks later.
- **Every color role is declared in both themes.** A role present in only one is a bug even if nobody sees it today.
- **Tint the neutrals.** Give every gray a trace of the palette's hue. Pure gray next to a chosen accent looks unfinished, and neither `#FFFFFF` nor `#000000` is a surface.
- **Choose the theme by the system, let the person override it**, remember the choice, apply it before first paint, and set `color-scheme` so native controls and scrollbars follow.

Starting values in OKLCH, lightness and chroma, with `H` the neutral hue and `A` the accent hue. Every text pair below passes 4.5:1 and every control boundary 3:1 at any hue, in both themes, so the hue can move freely, while a change of lightness or chroma needs a new check:

| Role (`--token`)                            | Light                              | Dark                               | Use                                          |
| :------------------------------------------ | :--------------------------------- | :--------------------------------- | :------------------------------------------- |
| `background`                                | `96.5% 0.008 H`                    | `17% 0.012 H`                      | Page                                         |
| `card`                                      | `99% 0.004 H`                      | `21.5% 0.014 H`                    | Raised surface: lighter than the page        |
| `popover`                                   | `99.5% 0.002 H`                    | `26% 0.016 H`                      | Menus and dialogs; shadow separates in light |
| `muted`                                     | `94% 0.01 H`                       | `14.5% 0.012 H`                    | Wells and tracks: darker than the page       |
| `border`                                    | `88.5% 0.012 H`                    | `31% 0.016 H`                      | Dividers and decorative edges only           |
| `input`                                     | `63% 0.02 H`                       | `55% 0.02 H`                       | Boundary of a control, 3:1                   |
| `foreground`                                | `24% 0.02 H`                       | `93% 0.01 H`                       | Text                                         |
| `muted-foreground`                          | `47% 0.02 H`                       | `74% 0.015 H`                      | Secondary text                               |
| `primary`                                   | `50% 0.16 A`                       | `76% 0.13 A`                       | The main action                              |
| `primary-foreground`                        | `98.5% 0.01 A`                     | `19% 0.03 A`                       | Text on it: dark text in the dark theme      |
| `link`                                      | `46% 0.15 A`                       | `80% 0.11 A`                       | Accent as text                               |
| `ring`                                      | `55% 0.16 A`                       | `72% 0.14 A`                       | Focus                                        |
| `destructive`, `success`, `warning`, `info` | text `42% 0.12` on fill `95% 0.03` | text `85% 0.09` on fill `27% 0.05` | Hues 25, 150, 75, 240                        |

- **Depth runs one way in each theme.** The page is the middle, raised surfaces get lighter, wells get darker. In light a soft shadow helps; in dark, shadow does little and lightness does the work. No two nested containers share a step; in light, a menu over a card separates by its shadow and border. Hover follows the theme: a little darker in light, a little lighter in dark.
- **Accent is rationed.** Count its uses on one screen: the main action, the current item, links, focus. If it also paints icons, borders and headings, nothing is primary.
- **Feedback colors stay out of the palette count** and never travel alone: each comes with an icon and a word.
- **Brand surfaces may go further**: a saturated page, two full hues, a photograph that sets the palette. The contrast floors still hold.

</rule>

<rule name="Space">

### Space: rhythm, not padding

Generated screens fail here most often, in both directions: elements glued together, or large holes with nothing holding them.

- **Scale**: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 160. No values between, except a fluid `clamp()` from one step to another.
- **Levels**:

| Level | Between                   | Product                           | Brand                                     |
| :---- | :------------------------ | :-------------------------------- | :---------------------------------------- |
| L1    | Parts of one control      | 4 to 8                            | 4 to 8                                    |
| L2    | Related items in a group  | 8 to 16                           | 12 to 16                                  |
| L3    | Groups                    | 24 to 32                          | 32 to 64                                  |
| L4    | Sections                  | 48 to 64                          | 96 to 160, fluid                          |
| Edge  | Content and its container | 16 to 24                          | 24 to 48                                  |
| Page  | Content and the screen    | 16 at phone width, 24 to 32 above | 16 to 24 at phone width, 48 or more above |

- **The gap between groups is at least twice the gap inside them.** One gap everywhere erases the grouping. A heading sits closer to its own content than to what came before it.
- **Empty space has a job**: it isolates the important thing or separates two groups. A hole beside a short column is a layout that did not balance; change the columns, not the padding.
- **Sections differ in weight.** Three sections of the same height and structure in a row read as a template. Vary the span, the density or the alignment, and keep one shared edge.
- **Group with space first**, then a divider, then a background, and a border last. A card is for an object the person can act on, not for every paragraph.
- **Radius**: inner radius = outer radius minus padding; once padding passes the outer radius, the inner element takes its own small radius. Larger objects get larger radii, controls smaller ones.
- **Density on product surfaces**: rows of 40 to 48px, 32 to 36 when dense. Text stays at least 12px from the edge of its container.
- **Use `gap` between siblings**, not margins, and one left edge per column.

</rule>

<rule name="Type">

### Type carries the personality

- **Choose for the subject**, outside the families named under Tells, and say why in the contract. One family with a wide range of weights or widths is often enough; two must be clearly different from each other. Check that the family has the accents of every language the product ships in.
- **Brand scale**: ratio 1.333 or more, display sizes fluid with `clamp()`, line height 0.95 to 1.1 on display. A long headline gets a smaller size, not four lines at full size.
- **Product scale**: 12, 14, 16, 18, 20, 24, 30. At most four sizes per screen. Nothing under 12, and table cells and values never at 12.
- **Hierarchy is size plus weight plus space**, one step of each. Three weights at most. Not color alone, and not capitals.
- **Reading**: 45 to 75 characters per line, line height 1.5 to 1.7 for prose, `text-wrap: balance` on headings and `pretty` on paragraphs.
- **Numbers that are compared** are right-aligned with `tabular-nums`.
- **Truncate only with a way to read the rest**: a tooltip, an expansion or the detail view.
- **Sentence case** on titles, buttons, labels and menus. Inputs are 16px on phones, or iOS zooms on focus.
- **Load fonts without a jump**: self-host, `font-display: swap`, a fallback with adjusted metrics, preload only the one above the fold.

</rule>

<rule name="Composition">

### Composition and richness

Richness comes from material and detail, not from effects.

- **One focal point per screen**, found in under a second with the page blurred. Then one secondary zone. Everything else steps back.
- **Asymmetry on a grid.** Place content on unequal columns (7/5, 8/4, 2/3/7) with shared lines. Symmetric and centered is for a page with one thing on it.
- **Show the product's real thing first**: the interface, the document, the object, the result. A headline, a paragraph and two buttons over a gradient is a hero with nothing in it.
- **Real, coherent content.** Plausible names, uneven numbers, totals that add up, dates in order, text of realistic length. Incoherent sample data is among the most common failures of generated UI.
- **Images are made or chosen for the subject**, sized, with `alt`, and they work in both themes.
- **With no photograph, draw what explains.** How the thing is built, how the work proceeds, what changes when someone acts on it: drawn with care, at one stroke and one scale, each earning its place by teaching something. Where nothing is worth drawing, type or data carries the space; clip art never does.
- **A page with one goal keeps its action in reach**: in the header, after the argument, and completed in place, without sending the person to another program.
- **Beside something tall, put something that helps with it.** A long form next to a short paragraph leaves a hole; the steps, the answers or the summary belong there.
- **Every mark adds information.** A bar beside the number it repeats, or uneven heights that measure nothing, is decoration that looks like data.
- **Detail is where elegance lives**: the product's own mark in the header; native parts such as a select's arrow at the same inset as the text; icons from one set at one stroke, aligned to the text's center line; hairlines that meet; selection, scrollbar and caret colored by the theme; a considered empty state, 404 and print view.

</rule>

<rule name="Motion">

### Motion explains a change

- **Every animation has a cause**: something opened, moved, arrived, was confirmed. Brand surfaces may add one orchestrated moment on load or scroll.
- **Timing**: 100 to 150ms for hover and press, 150 to 250ms for small surfaces, up to 400ms for a large one. Ease out on enter, faster on exit. No bounce on interface chrome. Items that move as one group share one clock, with 40 to 80ms between them.
- **Native first**: CSS transitions, `@starting-style`, view transitions and scroll-driven animations before a library. Status of each in `platform.md`.
- **Animate `transform` and `opacity`**, list the properties (never `transition: all`), and never move the neighbors on hover.
- **Content is visible without the animation.** Text that waits at `opacity: 0` for a script is text that may never appear.
- **`prefers-reduced-motion: reduce`** removes movement and keeps the meaning.

</rule>

---

## Part 3: Correctness

<rule name="States">

### States

Every view that shows data has these designed before it is done. Keys and copy in `states-and-copy.md`.

- **Loading**: under 100ms nothing; up to 1s a spinner inside the control that started it; past that a skeleton shaped like the final layout. Nothing shifts when content arrives.
- **Empty**: first use (what goes here, and the action that creates it), no results (and "Clear filters"), all done. Three different messages.
- **Error**: what happened and what to do, at the smallest scope: field, section, page. Keep what the person typed.
- **Success**: shown in place when the result is visible, a toast when it is not. Toasts stay 10 seconds or more and pause on hover and focus; error messages never vanish on their own.
- **Disabled, with a reason.** Prefer letting the person act and explaining on submit; hide what they can never use; otherwise disable and print the reason beside it. `aria-disabled` keeps the control focusable, and the code must then ignore the activation. Disabled text stays readable, because it is information.
- **Partial or stale** data says so ("Showing results from 10:42") instead of looking complete.
- **Destructive**: friction grows with the damage. Reversible: do it and offer Undo for 10 seconds. Serious: a dialog naming the object and the count. Rare and final: type the name. Never "Are you sure?" with Yes and No.

</rule>

<rule name="Forms">

### Forms, switches and disclosure

- **Field order**: label, control, help text. The error replaces the help text in the same slot, linked with `aria-describedby`, plus `aria-invalid`. A placeholder is an example, never the label.
- **Fields sit on a well or a visible boundary** (`input`, 3:1), and their width suggests the expected length. One column.
- **Validate on blur and on submit**, never on each keystroke. A failed submit focuses the first invalid field and keeps every value. Submit stays enabled, and while sending it shows progress and ignores a second press.
- **Right `type`, `autocomplete`, `inputmode`**, and paste allowed everywhere.
- **A switch acts now; a checkbox waits for Save.** The label names the setting, never the action, and does not change with the state. A failed switch rolls back and says so. A setting that depends on another sits indented under it.
- **Answers belong to the person**: nothing preselected that they did not say, and an "I don't know" where they may not.
- **One choice among a few**: radio buttons for 2 to 5 options, a segmented control for 2 to 4 view modes, a select for more.
- **Essentials visible, the rest one click away**, never two levels deep. The summary shows the current values ("Proxy off, timeout 30 s"), or names what is inside. A section holding an error, a required field or a changed value opens by itself, and a control that is locked stays outside it, in view, with its reason: someone will come looking for it. Past 7 rows, split the group.
- **Surface by task size**: one field edits in place; up to about six fields in a dialog or panel; more than that on a page with a URL. No dialog over a dialog. Tabs are peer views, steps are a sequence.

</rule>

<rule name="Accessibility">

### Keyboard, targets and structure

- WCAG 2.2 AA is the floor: text 4.5:1 (3:1 from 24px, or bold from 18.7px), control boundaries and focus 3:1.
- Native elements first. Tab follows reading order, focus is always visible (2px ring, 2px offset, `:focus-visible`), Esc closes what opened and focus returns to its trigger. A dialog opens with focus on its first field, or on Cancel when it destroys something. Sticky bars never cover the focused element.
- Targets: 24 by 24 CSS pixels everywhere, 44 by 44 on touch. Pad the hit area, not the glyph.
- Icon buttons carry an `aria-label` and a tooltip with the same words. Headings do not skip levels. Meaning never rides on color alone. Every drag has a click alternative.

</rule>

<rule name="Responsive">

### Responsive

- Design the phone layout, do not collapse into it: decide what comes first at 390px. No sideways scroll, no clipped text, down to 320px.
- Components answer to their container (`@container`), pages to the viewport. Full height uses `dvh` or `svh`, and fixed bars respect `env(safe-area-inset-*)`.
- Nothing lives only on hover, and hover styles sit inside `@media (hover: hover)`. A row shows one or two actions and keeps the rest in a visible menu.
- A form longer than the phone screen keeps its main action in a sticky bar, which reserves its own space and never sits over a field.
- Tables: keep the name and the main value at 390px, scroll inside their own container or become a list. From about 25 rows, paginate or virtualize, with filters in the URL.

</rule>

<rule name="Components">

### Component architecture

- **Components render.** Screen state, mapping and conditions live in a view model hook (`useXxxVM`), pure transformations outside it, business rules in services. A component under ten lines with no logic skips the hook.
- **State by kind**: local state for one component, context for theme and layout, a query library for server data, a store for client-wide state. Server data never goes into context, and components never call the API.
- **States are props** (`isLoading`, `error`, `isEmpty`, `isDisabled`), not branches added later.
- **Reuse before writing**: the project's component, then the library's, then a native element, then a new one. Same action, same component, same word, on every screen.

</rule>

<rule name="Copy">

### Copy

`writing-soul.md` owns the voice and `checklist-soul.md` the passes that check it. On an interface: buttons are verb plus object ("Save changes"), an action keeps its name through the flow (Publish, Publishing, Published), one term per concept, words and formats this audience uses (no file paths or log levels for someone who is not technical, unless they need them to act), errors say what happened and what to do, and the decline option is as easy to find as the accept one.

</rule>

---

## Part 4: Evidence, the screenshot loop

<rule name="ScreenshotLoop">

A UI change is done when someone has seen it. Code alone does not show overflow, imbalance or a border that vanished in dark.

1. **Check**: `node .ai/kit/tooling/scripts/check-ui.mjs <paths>` computes the contrast of the color roles in both themes, finds a role declared in only one, and lists common tells.
2. **Capture** each changed screen at 1440x900 and 390x844, in light and in dark, plus the states the change touched, with `node .ai/kit/tooling/scripts/capture-ui.mjs <url>` where the project has Playwright, or with the browser the harness provides.
3. **Look** at every image and answer the pass below from what is visible.
4. **Fix the largest fault first**: overflow and layout, then hierarchy, balance and empty holes, then states, then spacing, then polish. Capture again.
5. **Stop after two rounds**, or when a round changes nothing visible. Repeated self-correction gains the most on a weak first draft and close to nothing on a good one. Beyond that, hand the images and the contract to a fresh reviewer, without your reasoning.

**The pass**

- [ ] **Direction**: would this screen look wrong with another product's name on it? Does the signature do work, and is the subject present in every section?
- [ ] **Focus**: one thing is the most important, and it is the first thing seen.
- [ ] **Balance**: no hole without a job, beside tall elements above all, nothing glued, groups readable from spacing alone.
- [ ] **Edges**: columns share their left edge; nothing is 1 to 3px off; nothing overlaps or clips.
- [ ] **Both themes**: surfaces separate, borders and focus visible, muted text readable, images fit.
- [ ] **390px**: composed, not squeezed; the main action within reach.
- [ ] **Content**: real, coherent, with totals that match.
- [ ] **States**: loading, empty, error and disabled exist for what changed.
- [ ] **Keyboard**: reached, visible, in order.
- [ ] **Tells**: none present without a reason in the contract.

Report what was seen and name what was not. A screen judged from its code is unverified, and the report says so.

</rule>

</ruleset>
