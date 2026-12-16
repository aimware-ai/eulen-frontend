# Component spec: Perspective row

status: built 2026-12-15, in `src/components/run-status/PerspectiveRow.tsx`, drawn by the Council trail (`CouncilTrail.md`) and live in the design playground at `/preview#council-trail`; decided by the lead under D40.
inputs: `CouncilTrail.md`; `ResearchTrail.md` (its row's geometry and classes, `research-trail.css`); `Disclosure.md`; `CLAUDE.md` §5, §6
unknowns: none.

## Purpose and admission

**Used for:** one of Council's views of the student's question, inside the Council trail: its name, its conclusion in one sentence, its review of the others, and its full take behind a disclosure.
**Not for:** anything outside the Council trail, whose words it reads.

**Admission:** a part of the Council trail, specified on its own because its states and its disclosure are a contract of their own.

## Anatomy

| Part | What it is |
|---|---|
| Icon | 1.25 rem, non-directional: `CircleDashed` forming, `Lightbulb` formed, `MessagesSquare` reviewing, `CircleCheck` reviewed, `CircleSlash` unformed |
| Name | the view's name (callout, SemiBold): "The precise view", or "View 3" for a label the interface has no words for |
| Line | its conclusion as the backend gives it, in the primary color; "Taking shape", "Formed." or "Didn’t take shape." in the secondary |
| Review | under the line, set in from the start by a 2 px hairline: "On review" and its note, "Reviewing the other views", or "Reviewed the other views." |
| Full view | "Read the full view" (Disclosure, 44 px trigger), its panel mounted only while open |

## API

`PerspectiveRowProps`: `name`, `state` (`forming | formed | reviewing | reviewed | unformed`), `conclusion: string | null`, `note: string | null`, `entering?`, `renderFullView?()`.

## Behavior

1. A conclusion or a review landing after the row was drawn comes in quietly (`data-entering`, `motion.text`); never on the first draw, never under reduced motion.
2. A withheld sentence is said neutrally, never filled in (`CLAUDE.md` §6 item 3).
3. The full view is offered only when the trail gives `renderFullView` (once the session has finished).

## Accessibility contract

A list item of the trail's ordered list; its words are its content, read in order (name, line, review). The disclosure's name carries the view's name, hidden from sight: "Read the full view: {view}". Forced colors: `CanvasText` for icons, sentences, the review's label and its hairline.

## RTL and mixed direction

Logical sides only (the review's inset is `padding-inline-start` and `border-inline-start`); sentences in their own direction (`bdi dir="auto"`); the view's name isolated inside the disclosure's label.

## Copy keys

`council.view.*` in `council-trail-messages.ts`.

## Tests

Through `CouncilTrail.test.tsx`, `CouncilRun.test.tsx` and `e2e/council-trail.spec.ts`.
