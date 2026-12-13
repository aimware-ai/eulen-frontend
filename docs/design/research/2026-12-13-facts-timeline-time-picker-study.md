# Study: TUFFUI's Stat Grid, Checkpoint Timeline and Slot Picker

status: complete 2026-12-13
inputs: TUFFUI (tuffui.com), its components index (`/components`, the whole sidebar, surveyed in `2026-12-13-progress-drop-popover-study.md` §1) and the pages of its Stat Grid (`/components/stat-grid`), Checkpoint Timeline (`/components/checkpoint-timeline`) and Slot Picker (`/components/slot-picker`), each read as text on 2026-12-13 (description, usage example, props table and the preview's visible words); Eulen's component library and the screens that had built each job by hand
unknowns: **TUFFUI's source was not read, and nothing was installed.** Only what its pages state is known: its timings, measurements and keyboard behavior beyond the stated props were not observed. Eulen's three components are written anew on Base UI, Eulen's tokens, CSS and catalog; no code was copied

Evidence behind `components/Facts.md`, `Timeline.md` and `TimePicker.md`. Nothing became a dependency. The pages' content was read as data.

## 1. Why these three

The survey of TUFFUI's 108 components (previous study, §1) found every general-purpose control already in Eulen's library. Of the remaining gaps, three matched work Eulen's screens were already doing by hand:

- **Stat Grid** ("KPI cards with rolling numbers, deltas and sparklines"): five screens each built a description list of labeled facts (a task's page, the invitation to join a group, the dashboard's recap, the institution's totals, a plan's includes), with five sets of CSS.
- **Checkpoint Timeline** (checkpoints to scrub through and restore): the Writer's history was a hand-built list of versions with restore.
- **Slot Picker** (picking a proposed time): the Tasks form picked a time from Selects of 48 rows.

Others considered and not taken this time (Prompt Suggestions, Response Feedback) need a backend source and a product decision first; the founders chose the Slot Picker as the third (2026-12-13), and that every screen doing these jobs adopts the components in the same change.

## 2. What was observed

| TUFFUI | Stated on its page |
|---|---|
| Stat Grid | two to four stat cards; values are preformatted strings that roll when they change; optional delta (% change with an arrow and "better/worse" words, `higherIsBetter`), sparkline (`trend`), goal (striped progress, ratio and label), hint; optional `onSelect` making each card a button; a `locale` for percentages; translatable screen-reader strings; RTL under `dir="rtl"`, with sparklines still left to right |
| Checkpoint Timeline | checkpoints oldest first, the last treated as current; a `timeline` variant (a scrubber with a preview of the hovered or selected checkpoint) and a `compact` one (one row with previous / next); selection on click, focus or ← → Home End; restore after an inline confirmation, later checkpoints trimmed from the track; each checkpoint a label, a display time ("4m ago") and per-file additions and deletions; RTL runs from the right |
| Slot Picker | candidate slots (day, start, end, busy, suggested) in a time zone, optionally shown in an attendee's zone through a switch; a `week` variant (day columns, up to five days) and a `day` one (one day with durations); picking shows a confirm row, confirming switches to a summary with "Pick another time"; busy slots striped and disabled, suggested ones marked with a dot; times shown as "09:30"; RTL under `dir="rtl"` |

## 3. Taken, and how Eulen writes it

- **Numbers that roll** (Stat Grid): Eulen's `RollingNumber` already does this (`motion.number`); Facts uses it for number values, silently, with the exact value read. Values are numbers formatted in the interface's digits, not preformatted strings, so Arabic-Indic digits come from the locale (FRONTEND_TECH_STACK.md §5.4).
- **Labeled facts at a glance** (Stat Grid): kept as Eulen's screens already drew them, a description list of footnote labels and values, with a `figures` layout for the large numbers the institution's totals used.
- **Points to choose between, keyboard-reachable** (Checkpoint Timeline): a vertical list of versions, newest first, as the Writer's history already was, with what made each point in its bead; one tab stop with arrow keys, Home and End (TUFFUI's ← → become ↑ ↓ for a vertical list); the chosen point marked `aria-current`.
- **Times as a grid, not a long list** (Slot Picker): the day's times four to a row, grouped under the part of the day, on the Date Picker's surface and keyboard model, so the whole day is on screen.

## 4. Not taken, and why

- **Deltas, "better/worse", sparklines and goals** (Stat Grid): Eulen's backend reports none of these for the facts shown, and inventing a trend or a target would fabricate insight (CLAUDE.md §6, honesty). Facts shows what the backend reports.
- **Cards and a grid of tiles** (Stat Grid): Eulen groups facts by spacing (CLAUDE.md §4.2, grouping); the screens had no cards around them.
- **A horizontal scrubber, a preview on hover and a compact variant** (Checkpoint Timeline): the Writer previews the chosen version beside the list already; a hover preview would be a second, pointer-only path. One variant serves the one job.
- **Restore inside the component, with an inline confirmation and per-file diff stats** (Checkpoint Timeline): restoring is the Writer's action (Restore this version), and it can be undone by restoring again, so it needs no confirmation (CLAUDE.md §4.3, undo vs confirmation); documents have no files to count.
- **Relative times ("4m ago")** (Checkpoint Timeline): versions are told apart by date and time in the account's zone; a relative time changes while read and needs refreshing.
- **Proposed slots with an end, busy and suggested marks, two zones, a week of days and a confirm step** (Slot Picker): Eulen's job is one time of day in a form, saved with the form. There are no calendars to compare and no attendee; a "suggested" mark would claim a recommendation nothing makes; the backend decides which times are valid (30-council-and-tasks.md B1).
- **"09:30" on a 24-hour clock everywhere** (Slot Picker): times follow the locale's clock and digits ("9:30 AM", "٩:٣٠ ص"); the form receives `HH:MM`.

## 5. Places that keep their own markup, and why

- A card's parts and a short-answer card's comparison (`src/features/cards/`: `AttemptScreen.tsx`, `SetScreen.tsx`, `StudyScreen.tsx`): their description lists hold content (a front and a back; the student's answer beside the expected one, each a paragraph in its own direction), not facts about a thing.
- The Library's reference: a citation, ordered and punctuated by its style.
- The dashboard's streak figure: one sentence.
- A task's run history: records with outcomes and links in a paged list, not points to choose between.

## 6. Found on the way

- **A name must hold every word shown.** A first version named each point by its title and time (`aria-label`) and gave the rest as its description; axe's label-content-name-mismatch (WCAG 2.5.3) refused it in English, as the whole-playground scans showed, because the detail and note are seen but not in the name. Each point is now named by its own content, with real spaces between its lines. The rule looks only at Latin script, so a section's scan in Arabic alone does not catch it.
- **Values read left to right sat at the far edge in Arabic.** A `dd` carrying `dir="ltr"` aligned an address or time zone to the left of an Arabic page, away from its column. Facts isolates direction in a span inside the cell, so the cell keeps the page's alignment.
- **A grid of four times did not fit a phone.** At 320 px "12:00 AM12:30 AM" ran together; the Time Picker drops to three and two columns by container width, and the keys move by the row drawn.

## 7. What Eulen adds

The sliding highlight (D31) on the Timeline and the Time Picker; Eulen's sounds (`select`, `close`, `navigate`) and their silence where nothing happened; Arabic as an equal language, with Arabic-Indic digits, the Arabic comma in names and mirrored keys; forced-colors forms; 44 px targets throughout.
