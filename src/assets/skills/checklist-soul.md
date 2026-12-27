---
name: checklist-soul
description: The passes that check a draft against writing-soul.md before a checkpoint. Load with writing-soul.md for a README, a guide or a migration. A changelog entry follows sdg-end.md.
---

# Checklist Soul: the passes that check a draft

> Operational companion to `writing-soul.md`. The soul holds the rules; this file holds the passes that check a draft against them.
> Load both for: any `docs:` cycle, and any Phase CODE task that writes prose.

---

## Why this file exists

A model writing prose falls back on its training default: polished sentences, balanced rhythm, a closing line that sounds like a verdict. That default survives a single reading of the rules, because reading a rule is not the same as dropping a habit. The habit shows in the draft, so that is where this file catches it: Part 1 settles the three facts that shape a draft before its first line, and Part 2 re-reads the draft once per defect class before the checkpoint. Nothing here is recited; Part 2 is checked.

## Fundamental concepts

| Concept          | What it is                                                                                                  |
| :--------------- | :---------------------------------------------------------------------------------------------------------- |
| **Pass**         | One focused re-read of a draft hunting a single class of defect                                             |
| **Lexicon**      | `lexicon/<language>.md`, the concrete instances of each defect class in one language                        |
| **writing-lint** | The script that checks Markdown against the lexicon and prints the hits: `tooling/scripts/writing-lint.mjs` |

---

## Part 1: before the first line

Three facts shape every draft, and each is settled before writing starts:

- **Audience**: a senior engineer explaining to the colleague at the next desk. Plain sentence, concrete example.
- **Goal**: understanding on the first pass. Clarity outranks brevity, and clarity outranks elegance.
- **Delivery language**, and whether a lexicon exists for it. A document in a language with no lexicon gets no automated gate, and the manual passes in Part 2 carry the whole load.

### While writing

These are procedural, so they live here rather than in the soul.

- **Gloss coverage judged by the reader, not by the term's shape.** A term gets a gloss on first occurrence when it would stop a newcomer, acronym or not. Re-gloss when the term returns far from where it was introduced.
- **Link anchors are explicit and ASCII.** A heading that is a link target carries `<a id="ascii-slug"></a>` above it. An anchor generated from accented or renamed heading text breaks on the next edit.
- **Fenced code blocks stay byte-identical during a prose pass.** A prose revision that edits an example is a scope change, and it gets recorded before it happens.
- **Good examples dogfood the code style.** An example labeled Good obeys `code-style.md` in full: no logic in the `return`, no blank line inside `const` + `return`, boolean prefix, no framework abbreviations.

---

## Part 2: sweep before the checkpoint (blocking)

### Rule passes

Each item is one focused re-read of the draft against a section of `writing-soul.md`. Read the section, do not recall it.

- [ ] **Vocabulary pass** (§ Defect classes: vocabulary). Twelve classes, instances in the lexicon.
- [ ] **Voice pass** (§ Default voice, § How to write). Active sentences, one idea each, conclusion first, no em dash, peer tone.
- [ ] **Structure pass** (§ Default structure for perennial artifacts). Intro paragraph after the H1, concepts table at three or more technical terms. A README follows `writing-readme.md`, Part 2.
- [ ] **Shape pass** (§ How to write, § A shape for each content). No block past three lines, each content in its shape and at its level: the page, `<details>` or a linked document. Measure the longest block; do not judge it by eye.
- [ ] **Formatting pass** (§ Formatting rules). Emphasis marks, long examples inside `<details>`, counted lists ordered, links pointing at a verified anchor.

### Sweep order

Three process rules, each one earned by shipping the defect first.

- [ ] **The sweep runs after the last line of the cycle is written**, including passages the developer requests at the end. Two classes have reappeared in prose written after their first correction, because the sweep had run before that prose existed.
- [ ] **A class found once is swept across the whole file**, with `grep`, not fixed only where it was pointed out. Every defect a developer has pointed out had a sibling in the same file, and in one cycle the sibling sat 55 lines below.
- [ ] **Cutting a section is followed by a sweep for dangling references.** "above", "below", "next to", "as follows", plus any mention that now points at nothing. The text stays grammatical and turns false, so no banlist catches it.

### Automated

- [ ] **writing-lint reported no hits** on the files written this cycle. Run it on them; it exits zero, so a hit stops nothing: read each one.
- [ ] **writing-lint read a lexicon at all.** A warning that no lexicon resolved means the run proved nothing.
- [ ] **Project gates green**: whatever the repo runs for lint and tests. A prose cycle still touches files the build cares about.

### Manual: one pass per form class

The script matches instances. The classes below are shape, so they need eyes. One focused re-read each, and the first five are the ones that survived a banlist sweep that came back clean on the first pass.

- [ ] **Dramatic turn.** A sentence that exists to create a reversal. "Except that today there are two headers", "and it is the more interesting of the two". Test: does the fact it delivers fit in the previous sentence?
- [ ] **Binary contrast.** "Not X. Because Y." Appeared three times in one cycle, two of them in prose written after the first was fixed.
- [ ] **Coined jargon.** "question neighbors", "session copy", both invented while writing. Test: search the repository and the docs. Absent means invented. Defining it in the concepts table does not legitimize it.
- [ ] **Announcing clause.** "and the reason is honest", "the misunderstanding here is common", "notice that". Names that a reason follows without being the reason.
- [ ] **One concept explained three times.** `query fan-out` defined in the concepts table, re-explained in the callout, re-explained in the list item. **A concept is explained once**: definition in the table, plain use afterwards. Re-explaining reads as reinforcement while writing and as padding while reading.
- [ ] **Fresh metaphor.** Ask of each new paragraph: does this sentence inform, or does it only sound good? An unseen metaphor is exactly the one no lexicon holds.
- [ ] **False agency and personification.** A decision that emerges, code that speaks, a manual that builds itself. Name the actor and the mechanism.
- [ ] **Absolute without data.** "always", "never", "the first thing to go stale". Describe the mechanism instead.
- [ ] **Verbal crutch.** The same construction repeating across the file, found by counting rather than matching. One cycle carried "vale" four times in 125 lines.
- [ ] **Restated point.** The same idea in a second phrasing reads as emphasis while writing and as padding while reading. Keep one phrasing.
- [ ] **Editorializing and judging.** The text stating the conclusion the reader should draw, or ruling a project decision right or wrong. Recommendations carry the condition they apply under.
- [ ] **Preference attributed to the developer.** Valid only if he said it, the repository shows it, or he was asked. Never deduced from what would suit him.
- [ ] **Closers.** The last sentence of a section is where the training default reappears as a verdict. Cut it, and end on the last piece of information.

### Close the loop

- [ ] **Backlog updated**: what shipped, what the developer corrected along the way, what stayed open.
- [ ] **Findings promoted**: every class or instance learned this cycle went up into `## Decisions` in `.ai/backlog/context.md`, the targets of the Promotion table in `sdg-docs.md`, or, in the spec-driven-guide repository itself, into the source instead, `src/assets/skills/writing-soul.md` and `src/assets/skills/lexicon/`. A finding that stays in `learned.md` is a second source waiting to diverge, and `learned.md` keeps the evidence, not the canon.

---

## Language

What people read ships in the `language` of `context.md`, or in English with no such line (`writing-soul.md`, The language of the project). Switching language changes the words and the lexicon that loads, and nothing else, because every rule in the soul and every pass above applies unchanged.
