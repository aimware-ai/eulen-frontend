# Component spec: Facts

status: built 2026-12-13, in `src/components/facts/`, live in the design playground at `/preview#facts`; approved by the founders 2026-12-14 (D37). Used by a task's page (`src/features/tasks/TaskScreen.tsx`), an invitation to join a study group (`src/features/study-groups/JoinScreen.tsx`), the dashboard's weekly recap (`src/features/dashboard/DashboardScreen.tsx`), the institution's totals (`src/features/institution/InstitutionScreen.tsx`) and each plan's includes on Plans (`src/features/billing/PlansScreen.tsx`), replacing the five description lists each had built by hand and their CSS (`.eulen-tasks-facts*`, `.eulen-groups-facts*`, `.eulen-dashboard-fact*`, `.eulen-institution-totals*`, `.eulen-plan-include*`).
inputs: `research/2026-12-13-facts-timeline-time-picker-study.md` (TUFFUI's Stat Grid); the five hand-built lists above, whose look it keeps; `src/components/rolling-number/` (`motion.number`); 04-typography.md (the footnote, title 2); 05-layout.md (spacing, container queries); 09-motion.md §4.4; 15-sound.md; FRONTEND_TECH_STACK.md §5.4 (Arabic-Indic digits); CLAUDE.md §4.2, §5, §6
unknowns: none
grounding: WCAG 2.2 (1.3.1, 1.3.2, 1.4.4, 1.4.10, 1.4.12), HTML description lists (`dl`, `dt`, `dd`; roles `term` and `definition`)

## Purpose and admission

**Used for:** labeled facts about one thing, read at a glance: a task's schedule, page, style, time zone and creation date; who owns a group and how many are in it; a week's days studied and turns; an institution's actions and credits; what a plan includes.
**Not for:**
- **content made of parts** (a card's front and back, a comparison of two answers): the parts are content, not facts about a thing;
- **a citation** (the Library's reference): it has its own order and punctuation, set by the citation style;
- **one sentence** ("A 4-day streak"): write the sentence;
- **records with actions** (a task's runs, with links to their answers): a list or a table;
- **a metric dashboard with deltas, trends and goals**: Eulen shows no such figures, and none would be honest without the backend reporting them (§Not taken in the study).

**Admission:** five screens had each built the same list by hand, with five sets of CSS that had drifted in label size and column width.

## API

| Prop | Type | Default | Job |
|---|---|---|---|
| `facts` | `readonly (Fact \| null \| false)[]` | required | in reading order; a fact that does not apply is `null` or `false` (`cond && { … }`), so callers need no filtering |
| `layout` | `"rows" \| "figures"` | `"rows"` | `rows`: each label beside its value; `figures`: a few numbers set large, each under its label |
| `aria-label` | `string` | none | names the list where the page around it does not (one plan's includes among several: "Plus includes") |
| `className` | `string` | none | spacing from the page (`.eulen-dashboard-facts`, `.eulen-plan-includes`) |

`Fact` is `{ id, label, value, format?, dir? }`. `id` is stable while the fact is shown, so a changing number rolls rather than being redrawn. `label` is a whole catalog message. `value` is a `ReactNode`: a finite number is written by `format` (`Intl.NumberFormatOptions`) in the interface's language and digits and rolls when it changes; anything else (words, a date already formatted, a link, an inline list) is shown as given. `dir` is `"auto"` for words someone wrote (a group owner's name) and `"ltr"` for codes and addresses (a time zone, a page's address); the interface's own words need neither.

With no fact to show it renders nothing.

## Anatomy and measurements

| Part | Rows | Figures |
|---|---|---|
| List | `dl`, a grid 0.75 rem apart (`--space-3`), the full width it is given; it is the container its rows measure | `dl`, wrapping flex, 1 rem between lines and 1.5 rem between figures (`--space-4`, `--space-6`) |
| Fact | a two-column grid: the label column 8–12 rem, the value the rest, on one baseline, 0.5 × 1 rem gaps; under 24 rem of list, the label above its value, 0.25 rem apart | the label above its value, 0.25 rem apart |
| Label (`dt`) | `footnote`, `color.text.secondary` | same |
| Value (`dd`) | the text around it | `title-2`, SemiBold, tabular figures |

Grouped by spacing alone: no rules, cards, dividers or fills (CLAUDE.md §4.2, grouping). Long values wrap anywhere rather than overflow.

## Color and states

Text colors only: `color.text.secondary` for labels, the surrounding text color for values; every pairing is already checked on every surface it sits on, in all four appearances. Forced colors need nothing of their own.

| State | Visual |
|---|---|
| At rest | as above |
| A number changes while shown | only its changed digits roll (`motion.number`), silently |
| No fact applies | nothing rendered |

## Behavior and motion

A number value is a `RollingNumber` (`src/components/rolling-number/`): on first draw it shows the value at once; when it changes its changed digits roll, in the interface's digits; under reduced motion it changes at once. It is `silent`: one fact among several is not a moment of its own, and the action that changed it sounds for itself. Nothing else moves.

## Sound

None (15-sound.md §2: information that is read, not an event).

## Accessibility contract

- **Semantics:** a description list; screen readers announce it as a list of terms and definitions, and a list named by `aria-label` by its name.
- **Numbers:** a rolling number carries its exact value as text (visually hidden), so "1,204" or "١٬٢٠٤" is read, never the strips of digits.
- **Direction:** each label and value resolves its direction in a span of its own (`dir="auto"` or `ltr`), isolated from the text around it, while the cell keeps the page's direction: in Arabic an address reads left to right and still sits at the start of its column, on the right.
- **Reflow and text size:** sizes are rem; under 24 rem the rows stack, and values wrap, so nothing scrolls sideways at 320 px or at 200% text (WCAG 1.4.10).

## Copy

None of its own: labels and values are the callers', whole catalog messages in both languages.

## Tests

`src/components/facts/Facts.test.tsx` (4): description-list semantics, a named list, facts left out with `null` and `false`, nothing rendered when none applies; Arabic digits read exactly, and a changed number silent; directions in spans of their own inside cells in the page's direction. The screens' own tests cover each consumer (`InstitutionScreen.test.tsx` finds the totals by their term). `e2e/facts-timeline-time-picker.spec.ts` (Chromium, Firefox, WebKit): label beside value and above it when narrow, a figure rolled to its new value and read whole, Arabic-Indic digits. `e2e/backend/institution.spec.ts` reads the totals as the backend summed them.

## Owner and version introduced

Introduced on 2026-12-13; owned by the frontend design system.
