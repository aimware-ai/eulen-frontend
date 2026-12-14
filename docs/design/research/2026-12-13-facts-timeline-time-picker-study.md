# Study: TUFFUI's Stat Grid, Checkpoint Timeline and Slot Picker, and ReUI's Time Picker

status: complete 2026-12-13; the Time Picker's model revised 2026-12-14 (§1)
inputs: TUFFUI (tuffui.com), its components index (`/components`, the whole sidebar, surveyed in `2026-12-13-progress-drop-popover-study.md` §1) and the pages of its Stat Grid (`/components/stat-grid`), Checkpoint Timeline (`/components/checkpoint-timeline`) and Slot Picker (`/components/slot-picker`), each read as text on 2026-12-13 (description, usage example, props table and the preview's visible words); ReUI (reui.io), the page of its Time Picker (`/components/time-picker`), read as text on 2026-12-14 (its description, features, accessibility notes and agent notes), with one example opened (a field whose popover shows Hour and Minute columns, five rows each, with Now, Clear and OK); Eulen's component library and the screens that had built each job by hand
unknowns: **Neither library's source was read, and nothing was installed.** Only what their pages state, and the one ReUI example opened shows, is known: their timings, measurements and keyboard behavior beyond that were not observed. Eulen's three components are written anew on Base UI, Eulen's tokens, CSS and catalog; no code was copied

Evidence behind `components/Facts.md`, `Timeline.md` and `TimePicker.md`. Nothing became a dependency. The pages' content was read as data.

## 1. Why these three

The survey of TUFFUI's 108 components (previous study, §1) found every general-purpose control already in Eulen's library. Of the remaining gaps, three matched work Eulen's screens were already doing by hand:

- **Stat Grid** ("KPI cards with rolling numbers, deltas and sparklines"): five screens each built a description list of labeled facts (a task's page, the invitation to join a group, the dashboard's recap, the institution's totals, a plan's includes), with five sets of CSS.
- **Checkpoint Timeline** (checkpoints to scrub through and restore): the Writer's history was a hand-built list of versions with restore.
- **Slot Picker** (picking a proposed time): the Tasks form picked a time from Selects of 48 rows.

Others considered and not taken this time (Prompt Suggestions, Response Feedback) need a backend source and a product decision first; the founders chose the Slot Picker as the third (2026-12-13), and that every screen doing these jobs adopts the components in the same change.

The Time Picker was first built from the Slot Picker's idea, as the day's times in a grid under the parts of the day. Reviewing it, the founders found that popup too large for one time in a form and chose ReUI's column picker as the model (2026-12-14), with minutes in fives: the backend keeps a task's time to the minute, the form had offered half hours.

## 2. What was observed

| TUFFUI | Stated on its page |
|---|---|
| Stat Grid | two to four stat cards; values are preformatted strings that roll when they change; optional delta (% change with an arrow and "better/worse" words, `higherIsBetter`), sparkline (`trend`), goal (striped progress, ratio and label), hint; optional `onSelect` making each card a button; a `locale` for percentages; translatable screen-reader strings; RTL under `dir="rtl"`, with sparklines still left to right |
| Checkpoint Timeline | checkpoints oldest first, the last treated as current; a `timeline` variant (a scrubber with a preview of the hovered or selected checkpoint) and a `compact` one (one row with previous / next); selection on click, focus or ← → Home End; restore after an inline confirmation, later checkpoints trimmed from the track; each checkpoint a label, a display time ("4m ago") and per-file additions and deletions; RTL runs from the right |
| ReUI Time Picker | hour, minute, second and AM/PM columns, each a listbox named by its header, five rows tall with the chosen row centered, the choice following the arrow keys, Left and Right between columns, two digits typed within a second to jump; in a popover or in place; a value of `HH:mm` on the 24-hour clock whatever the display; minute and second steps, min and max (overnight included) and single times disabled; Now, Clear and an optional OK that keeps picks as a draft; a typable field ("930", "2:30 pm", Arabic-Indic digits); every list described by the whole time; columns always left to right, in right-to-left text too; labels in four languages, Arabic among them |
| Slot Picker | candidate slots (day, start, end, busy, suggested) in a time zone, optionally shown in an attendee's zone through a switch; a `week` variant (day columns, up to five days) and a `day` one (one day with durations); picking shows a confirm row, confirming switches to a summary with "Pick another time"; busy slots striped and disabled, suggested ones marked with a dot; times shown as "09:30"; RTL under `dir="rtl"` |

## 3. Taken, and how Eulen writes it

- **Numbers that roll** (Stat Grid): Eulen's `RollingNumber` already does this (`motion.number`); Facts uses it for number values, silently, with the exact value read. Values are numbers formatted in the interface's digits, not preformatted strings, so Arabic-Indic digits come from the locale (FRONTEND_TECH_STACK.md §5.4).
- **Labeled facts at a glance** (Stat Grid): kept as Eulen's screens already drew them, a description list of footnote labels and values, with a `figures` layout for the large numbers the institution's totals used.
- **Points to choose between, keyboard-reachable** (Checkpoint Timeline): a vertical list of versions, newest first, as the Writer's history already was, with what made each point in its bead; one tab stop with arrow keys, Home and End (TUFFUI's ← → become ↑ ↓ for a vertical list); the chosen point marked `aria-current`.
- **A column for each part of a time** (ReUI): hour, minute and, on a 12-hour clock, AM or PM, five rows tall with the chosen row in the middle, the choice following the arrow keys and Left and Right moving between columns; each column a listbox described by the whole time; the form receives `HH:MM` on the 24-hour clock whatever is shown. Eulen draws them on the Date Picker's trigger and surface, with its ink for the chosen rows, its 44 px pills and its sliding highlight; pads each column so even the first and last rows sit in the middle, so the three chosen rows always read across as one time; and reads the clock from the interface's own formatting rather than a setting.
- **Minute steps** (ReUI): minutes in fives, the founders' choice (2026-12-14). A time already saved between two steps keeps its minute in the column, as ReUI keeps a value set in code as given.

## 4. Not taken, and why

- **Deltas, "better/worse", sparklines and goals** (Stat Grid): Eulen's backend reports none of these for the facts shown, and inventing a trend or a target would fabricate insight (CLAUDE.md §6, honesty). Facts shows what the backend reports.
- **Cards and a grid of tiles** (Stat Grid): Eulen groups facts by spacing (CLAUDE.md §4.2, grouping); the screens had no cards around them.
- **A horizontal scrubber, a preview on hover and a compact variant** (Checkpoint Timeline): the Writer previews the chosen version beside the list already; a hover preview would be a second, pointer-only path. One variant serves the one job.
- **Restore inside the component, with an inline confirmation and per-file diff stats** (Checkpoint Timeline): restoring is the Writer's action (Restore this version), and it can be undone by restoring again, so it needs no confirmation (CLAUDE.md §4.3, undo vs confirmation); documents have no files to count.
- **Relative times ("4m ago")** (Checkpoint Timeline): versions are told apart by date and time in the account's zone; a relative time changes while read and needs refreshing.
- **Proposed slots with an end, busy and suggested marks, two zones, a week of days and a confirm step** (Slot Picker): Eulen's job is one time of day in a form, saved with the form. There are no calendars to compare and no attendee; a "suggested" mark would claim a recommendation nothing makes; the backend decides which times are valid (30-council-and-tasks.md B1).
- **"09:30" on a 24-hour clock everywhere** (Slot Picker): times follow the locale's clock and digits ("9:30 AM", "٩:٣٠ ص"); the form receives `HH:MM`.
- **The day as a grid of times** (the Slot Picker's idea, Eulen's first version): 48 times on screen, under four parts of the day, made the popup larger than the job of one time in a form; columns hold any time in three short lists.
- **Now and Clear** (ReUI): a task's time is in the account's zone, which can differ from the device's, so the device's "now" would set the wrong time; every task needs a time, so there is nothing to clear to.
- **OK, with picks held as a draft** (ReUI): each choice applies at once and can be changed again before the form is saved, as a native time field's does; a confirm step would add a press to every time.
- **Seconds, min and max, disabled times, typed times and type-ahead digits** (ReUI): a task runs to the minute; which times are valid is the backend's (30-council-and-tasks.md B1); a typed time in either digit system and clock needs its own normalizing (`TimePicker.md` unknowns); two digits typed to jump would accelerate lists of twelve rows that the arrow keys, Home and End already cross in a few presses.
- **Visible column headers and columns always left to right** (ReUI): the chosen rows read across as a time, and screen readers hear each column's name; in Arabic the hour and minute read left to right, as a time's digits do, but AM or PM go where Arabic writes them, at the end of the line, on the left.

## 5. Places that keep their own markup, and why

- A card's parts and a short-answer card's comparison (`src/features/cards/`: `AttemptScreen.tsx`, `SetScreen.tsx`, `StudyScreen.tsx`): their description lists hold content (a front and a back; the student's answer beside the expected one, each a paragraph in its own direction), not facts about a thing.
- The Library's reference: a citation, ordered and punctuated by its style.
- The dashboard's streak figure: one sentence.
- A task's run history: records with outcomes and links in a paged list, not points to choose between.

## 6. Found on the way

- **A name must hold every word shown.** A first version named each point by its title and time (`aria-label`) and gave the rest as its description; axe's label-content-name-mismatch (WCAG 2.5.3) refused it in English, as the whole-playground scans showed, because the detail and note are seen but not in the name. Each point is now named by its own content, with real spaces between its lines. The rule looks only at Latin script, so a section's scan in Arabic alone does not catch it.
- **Values read left to right sat at the far edge in Arabic.** A `dd` carrying `dir="ltr"` aligned an address or time zone to the left of an Arabic page, away from its column. Facts isolates direction in a span inside the cell, so the cell keeps the page's alignment.
- **A chosen item's words vanished in forced colors.** Chromium draws a `Canvas` backplate behind text in forced colors, so `HighlightText` on a `Highlight` fill showed a blank bar: the Time Picker's chosen rows, and before them the Date Picker's chosen day, a Data Table's selected row and a menu's chosen segment. Each now keeps its own system colors (`forced-color-adjust: none`), as Chips, Tabs and Action Cards already did; `e2e/appearance.spec.ts` pins all four.

## 7. What Eulen adds

The sliding highlight (D31) on the Timeline and the Time Picker; Eulen's sounds (`select`, `close`, `navigate`) and their silence where nothing happened; Arabic as an equal language, with Arabic-Indic digits, the Arabic comma in names, keys that follow what is drawn and AM or PM where Arabic writes them; forced-colors forms; 44 px targets throughout.
