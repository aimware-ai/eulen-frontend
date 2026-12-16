# Component spec: Timeline

status: built 2026-12-13, in `src/components/timeline/`, live in the design playground at `/preview#timeline`; approved by the founders 2026-12-14 (D37). Used by the Writer's history (`src/features/writer/HistoryPanel.tsx`, the list of versions), replacing the list it had built by hand and its CSS (`.eulen-writer-history`, `.eulen-writer-history-*`).
inputs: `research/2026-12-13-facts-timeline-time-picker-study.md` (TUFFUI's Checkpoint Timeline); 32-writer.md §6, §7 (the history and its forced-colors form); `src/components/highlight/` (D31, 09-motion.md §4.10); 02-direction §7.3 (icons); 15-sound.md §4; CLAUDE.md §4.2, §5
unknowns: none
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.4.3, 2.4.7, 2.5.8, 4.1.2), WAI-ARIA 1.2 `aria-current`, the roving tabindex pattern (APG)

## Purpose and admission

**Used for:** the points something passed through, newest first, any of which can be chosen to look at: a document's versions, each made by the student's edits, Eulen's change, a restore or the creation.
**Not for:**
- **runs of a task** with their outcomes and links: records in a list (`src/features/tasks/`), not points to choose between;
- **steps of work in progress**: the run status card (`RunStatus.md`);
- **navigation between pages**: links.

**Admission:** one consumer today, the Writer's history, which 32-writer.md had kept feature-local for want of a second; admitted as a library component by founder instruction on 2026-12-13, so the next history (a set of cards, a conversation) starts from it.

**What it does not do:** restore. Choosing a point shows it; the page owns what follows (the Writer previews the version beside the list and offers Restore this version).

## API

| Prop | Type | Job |
|---|---|---|
| `points` | `readonly TimelinePoint[]` | newest first |
| `selected` | `string \| null` | the chosen point's id |
| `onSelect` | `(id) => void` | a press, Enter or Space on a point |
| `label` | `string` | names the list ("Versions") |
| `timeZone` | `string` | the zone times are written in: the account's; the browser's when absent |
| `className` | `string` | placement from the page |

`TimelinePoint` is `{ id, icon, title, at, detail?, note? }`: `icon` a Lucide icon for what made the point (never a sparkle, 02-direction §7.3); `title` a whole catalog message ("Eulen’s change"); `at` an ISO 8601 instant, written with `dateStyle: medium`, `timeStyle: short` in the interface's language and digits; `detail` one more line ("You asked: “…”", the student's words isolated); `note` a short mark of where the point stands ("Current version").

## Anatomy and measurements

| Part | Values |
|---|---|
| Point | a button, the full width, at least 44 px tall, 0.5 rem padding, 0.625 rem corners (`--radius-menu-item`, continuous), 0.75 rem between bead and text |
| Bead | 1.75 rem round, `color.background` with a hairline edge, the icon 1 rem in `color.text.primary`; its middle level with the title's first line |
| Line | 1 px `color.border.hairline`, from each bead's foot to the next bead's head; none after the oldest |
| Text | title in SemiBold; time, detail and note in `footnote`, `color.text.secondary`, 0.25 rem apart |
| Chosen point | `color.fill` behind the row; the bead filled in ink (`color.text.primary`) with the icon in `color.background` |
| Highlight | the sliding highlight (D31) under the rows, with the point's corners |

## Color and states

| State | Visual | Behavior |
|---|---|---|
| At rest | as above | |
| Pointed at / reached by the keyboard | the sliding highlight beneath | |
| Chosen | fill and ink bead; `aria-current="true"` | told apart by the bead's ink as well as the fill, never by fill alone |
| Focused | 2 px `color.focus` ring inside the row | |

**Forced colors:** the line and bead edges in `CanvasText`; the chosen point outlined in `Highlight` with its bead filled in `Highlight` (32-writer.md §7); focus in `CanvasText`.

## Behavior

- **One tab stop** (roving tabindex): the point the keyboard last reached while it is shown, otherwise the chosen one, otherwise the newest. ArrowDown and ArrowUp move by one point, Home and End to the newest and oldest; past either end focus stays. Moving focus chooses nothing.
- **Choosing:** a press, Enter or Space calls `onSelect`. The page decides what is shown.
- Paging older points in (the Writer's Show more) stays the page's, after the list.

## Motion

Colors change on `motion.feedback`; the sliding highlight moves with the values of 09-motion.md §4.10. Under reduced motion the colors change at once and the highlight lands without travelling. Nothing else moves.

## Sound

`select`, subtle, when a point other than the chosen one is chosen (15-sound.md §4); nothing when the chosen point is pressed again, and nothing for keyboard movement.

## Accessibility contract

- **Roles and names:** an ordered list named by `label`; each point a `button` named by every word it shows, title, time, detail and note in that order ("Eulen’s change Dec 13, 2026, 9:41 AM You asked: “…” Current version"), so the name holds what is seen (WCAG 2.5.3, which axe checks in Latin script); real spaces between the lines keep the words apart however a browser puts the name together. The chosen point is `aria-current="true"`.
- **Direction:** the bead and line sit at the reading start (on the right in Arabic); title, detail and note resolve their own direction; times are in Arabic-Indic digits in Arabic.
- **Targets and text size:** rows at least 44 px; sizes in rem; text wraps.

## Copy

None of its own: titles, details and notes are the caller's, whole catalog messages in both languages; times are `Intl`'s.

## Tests

`src/components/timeline/Timeline.test.tsx` (4): names that hold every word shown, the quiet `select` only on a change, the roving tab stop with the arrow keys, Home and End, Arabic time in the given zone. `e2e/facts-timeline-time-picker.spec.ts` (Chromium, Firefox, WebKit): one tab stop moved by the keys, Enter choosing, the names, axe (WCAG 2.2 AA) in English; in Arabic the line at the right, and axe (WCAG 2.2 AA). `e2e/backend/writer.spec.ts` restores a version from the history against the real backend.

## Owner and version introduced

Introduced on 2026-12-13; owned by the frontend design system.
