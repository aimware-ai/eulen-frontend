# Component spec: Council trail

status: built 2026-12-15, in `src/components/run-status/CouncilTrail.tsx` (with the Run status card's surface, `RunCard.tsx`, and the Perspective row, `PerspectiveRow.md`), live in the design playground at `/preview#council-trail`; decided by the lead under the founder's decision D40. Used by the conversation for a Council session's own student (`src/features/council/CouncilRun.tsx`, `20-chat.md` §21).
inputs: eulen-backend #198 (D40: `POST /v1/threads/{id}/council`, `council_trail`, `GET /v1/council/sessions/{id}/trail`, `council_progress`, `MessageResponse.council_session_id`, `council_question`); `ResearchTrail.md` (the same surface, engine and behaviour); `RunStatus.md` and D8; `Disclosure.md`; `09-motion.md` §4.6; `CLAUDE.md` §4.2, §5, §6
unknowns: none (the client ignores unknown kinds and fields, and a missing sentence is said neutrally).

## Purpose and admission

**Used for:** a Council session seen by the student who asked it: its deliberation as it happens, one row per view, and, folded, above the answer it wrote, each view's full take a disclosure away.
**Not for:** a member watching another member's session in a shared conversation (the Run status card, `RunStatus.md`: the trail is the asker's alone); Deep research (`ResearchTrail.md`); an agent task.

**Admission:** one consumer, the conversation; a library component because it is the Run status card's Council form (D8, D33: one surface for long work), as the Research trail is its research form.

## Why it looks like this

Council takes minutes, and said only "Step 2 of 3". What the student can picture is four views of their question forming, then checking each other, then one answer weighed from them. The trail shows exactly that, in the student's terms, one row per view: never a log, never the views' reasoning, never a prompt or a role (`CLAUDE.md` §6 item 1).

## Anatomy

| Part | What it is |
|---|---|
| Card | the Run status card's surface (`RunStatus.md`), with Eulen at its header's start: convening `thinking`, the views forming `listening`, reviewing and writing `working` (`17-character.md` §9) |
| Header | "Council" and the student's question |
| Status line | where it stands, in words, with "Step N of 3" at the inline end while it runs |
| Detail | a quiet footnote line, only while the stream reconnects |
| Summary | once folded: "Weighed 4 views and their reviews."; stopped early, "One view formed." or "No view formed." (never "Weighed 1 view") |
| Views disclosure | "Show the views" / "Hide the views" (44 px trigger) |
| Row | a Perspective row (`PerspectiveRow.md`) per view, in the order convened |
| Announcer | a visually hidden `output` that says a view formed |
| Cancel | as the card's, while it waits or runs |

## API

`CouncilTrailProps`: `status` (`queued | running | completed | cancelled | failed`), `question`, `phase` (`starting | forming | reviewing | writing`), `perspectives: CouncilTrailPerspective[]`, `milestones?`, `reading?`, `reconnecting?`, `cancelling?`, `onCancel?`, `away?`, `expanded?`, `onExpandedChange?`, `stored?`, `renderFullView?(perspective)`.

`CouncilTrailPerspective`: `{ id, label: "precision" | "lateral" | "practical" | "skeptic" | null, position, formed, conclusion: string | null, reviewed, note: string | null }`, built from the steps by `features/council/trail.ts` (`trailView`). Also exported: `CouncilTrailI18n` (its words over the app's) and `perspectiveName(intl, perspective)`.

## States

| Status / phase | Status line | Rows |
|---|---|---|
| queued | "Waiting to start" | none yet |
| running, starting | "Bringing the views together", Step 1 of 3 | none yet |
| running, forming | "Forming independent views", Step 1 of 3 | each "Taking shape" until its view lands |
| running, reviewing | "Reviewing each other’s views", Step 2 of 3 | each formed view "Reviewing the other views", then its note |
| running, writing | "Writing the answer", Step 3 of 3 | folded into the summary |
| completed | "Finished" | folded; each formed view offers "Read the full view" |
| cancelled | "Stopped" | folded, kept; a view never formed "Didn’t take shape." |
| failed | "Didn’t finish" | folded, kept |
| stored, no steps kept | "Finished" | "The steps of this Council weren’t kept.", nothing to open |

## Behavior

1. **Expanded while it deliberates, folded once it writes,** as the Research trail; the student's choice wins once made, kept per session by the conversation.
2. **One row per view, changing in place:** its conclusion replaces "Taking shape"; its review attaches under it.
3. **The full view on request, once finished:** read with the session when first opened (`GET /v1/council/sessions/{id}`), shown as an answer is (`Answer`, diagrams included); loading, failure with Try again, and a view not kept each say so in place.
4. **Cancel** as the card's.
5. **Hand-over keeps focus,** exactly as the Research trail's (Behavior 6 there), through `sessionFocusAtHandOver`.
6. **Loading:** the stored answer's folded session keeps its place from the first frame with `ResearchTrailPlaceholder kind="council"` (busy, the question from `council_question`), line for line the folded card's geometry.
7. **The working light's progress only rises:** the convening, each view formed, each review and the writing, kept at its highest.

## Motion

As the Research trail's: the working light per D8 on real progress only, with Eulen paced by it (`17-character.md` §5.5); a view's or a review's line coming in on `motion.text` (only a change seen here); folding on the Disclosure's `motion.resize`. Reduced motion: none of it (both the device's setting and Eulen's).

## Sound

The card's (`RunStatus.md`). Nothing for views or reviews.

## Accessibility contract

- **Card:** a `section` named by the question; the status line is the card's polite `output` (the stage, and "Step N of 3" read with it).
- **Views:** an ordered list named "Council’s views"; each row a list item.
- **Announcements:** a view forming is said once, politely ("The skeptical view is formed."), several at once in one plural-correct message; reviews are not said one by one; nothing on arrival or on a reopened page.
- **Full views:** each disclosure is drawn "Read the full view" and named "Read the full view: {view}", so the rows' disclosures can be told apart by ear.
- **Forced colors, large text, 320 px:** as the Research trail's.

## RTL and mixed direction

Logical sides only; no icon is directional. The question, each conclusion and each note take their own direction (`dir="auto"`, `bdi`); Arabic digits are Arabic-Indic ("الخطوة ٢ من ٣"); no letter-spacing.

## Copy keys

`council.trail.*`, `council.view.*`, `council.announce.*` in `src/components/run-status/council-trail-messages.ts`, merged over the app's by `CouncilTrailI18n` (`MergedMessages`), loading with the component. The card's ends ("Finished", "Stopped") are the Run status card's own keys (`run.council.done`, `run.council.stopped`), one term each everywhere; the placeholder's `run.council.loading` and `run.council.unreadable` are in the app's catalog, since it loads with the conversation.

## Tests

`CouncilTrail.test.tsx` (status and step for every phase; rows forming, formed with and without a sentence, reviewing and reviewed; announcements; folding; the full view once finished; stopped; an unknown label; a stored session without steps; Arabic), `council-trail-messages.test.ts` (key and placeholder parity, formatting), `features/council/trail.test.ts`, `follow.test.tsx`, `CouncilRun.test.tsx`, and `e2e/council-trail.spec.ts` (WCAG 2.2 AA in both languages, the walk through, cancel, RTL, 320 px, reduced motion, the kept place).
