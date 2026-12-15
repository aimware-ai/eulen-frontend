# Component spec: Research trail

status: built 2026-12-15, in `src/components/run-status/ResearchTrail.tsx` (with the Run status card's surface, `RunCard.tsx`), live in the design playground at `/preview#research-trail`; decided by the lead under the founders' approved feature brief (D39). Used by the conversation for a Deep research run's own student (`src/features/research/ResearchRun.tsx`, `20-chat.md` §20).
inputs: eulen-backend PR #195 (`eulen/agent/trail.py`: `research_trail`, `research_trail_reset`, `GET /v1/deep-research/{id}/trail`) and its stacked PR #196 (`MessageResponse.research_run_id`); `RunStatus.md` and D8 (the working light); `Disclosure.md`; `09-motion.md` §2, §4.1, §4.3, §4.6; `12-design-system.md` §2; `CLAUDE.md` §4.2, §5, §6
unknowns: none for Chat. Council keeps its own card (`RunStatus.md`).

## Purpose and admission

**Used for:** a Deep research run seen by the student who started it: its work as it happens, grouped by the parts of the question, and, folded, above the report it wrote.
**Not for:** a member watching another member's run in a shared conversation (they are not given the trail: the Run status card, `RunStatus.md`); Council; an agent task; a chat turn.

**Admission:** one consumer, the conversation; a library component because it is the Run status card's research form (D8, D33: one surface for long work, not a second visual language), and because a future Deep research page would show the same thing.

## Why it looks like this

A run takes minutes. "2 rounds done" told the student nothing they could picture. The trail shows what the backend actually does in the student's terms: the parts it split the question into, what it is searching for now, which sources it read, and how each look ended. It is grouped by part, never a log: tasks run at once, and a log of their searches interleaved would be noise to read and to hear. Each part is one row with one line that changes in place.

## Anatomy

| Part | What it is |
|---|---|
| Card | the Run status card's surface (`RunStatus.md`): hairline, 14 px corners, 16 px padding, the still working edge and the working light |
| Header | the badge, "Deep research" and the student's question, as the card's |
| Status line | where the run stands, in words (below) |
| Detail | a quiet footnote line, only while the stream reconnects |
| Summary | once folded: "Looked into 3 questions, read 7 sources." in the secondary color |
| Steps disclosure | "Show the research steps" / "Hide the research steps" (the Disclosure, 44 px trigger) |
| Row | one part: a 20 px icon, the part's words (callout, SemiBold), one secondary line (subhead), and its sources behind a Disclosure ("2 sources") |
| Announcer | a visually hidden `output` that says a part's look ended |
| Cancel | as the card's, while it waits or runs |

## API

`ResearchTrailProps`: `status` (`queued | running | completed | cancelled | failed`), `question`, `questions: ResearchTrailQuestion[]`, `planned`, `writing`, `sources`, `reading?`, `reconnecting?`, `cancelling?`, `onCancel?`, `failureMessage?`, `away?`, `expanded?`, `onExpandedChange?`.

`ResearchTrailQuestion`: `{ id: string | null, text: string | null, state, query: string | null, sources: string[], note: string | null }`, built from the steps by `features/research/trail.ts` (`trailView`). `id` null is the question as a whole.

## States

### The run

| Situation | Status line |
|---|---|
| Queued | "Waiting to start" |
| Running, nothing yet | "Planning the research" |
| Running, its steps still being read (a page opened mid-run, `reading`) | "Researching your question": never "Planning", which it may be long past |
| Running, planned | "Looking into 3 questions" (the parts the plan set so far; a later plan can add parts, so it is never a fraction or a total) |
| Running, no plan (the backend could not set sub-questions) | "Researching your question" |
| Writing (the `writing` step, or the report arriving) | "Writing the report"; the steps fold |
| Completed | "Finished"; folded |
| Cancelled | "Stopped"; folded, the steps kept |
| Failed | the caller's words, default "Didn't finish"; folded |
| Reconnecting | the detail "Reconnecting. The research goes on meanwhile." (the run continues on the server whatever the page does) |

### A part (row)

| State | Icon | Secondary line | Said to a screen reader after the part |
|---|---|---|---|
| `waiting` (planned, no step yet) | dashed circle | "Up next" | "Up next." |
| `working` (searching or reading) | magnifier, in `color.brand` | "Searching for “{query}”", the query isolated (`bdi`, `dir="auto"`) and in the primary color | "Working on it." |
| `supported` | circled check, in `color.status.success` | the backend's sentence, or "Found sources that support this." | "Supported." |
| `open` | circled question mark | the sentence, or "Nothing solid yet. It may be looked at again." | "Still open." |
| `unresolved` | circled slash | the sentence, or "No solid support found. The report will say so." | "No support found." |
| `settled` (a look at the whole question; a state this client does not know) | circled dot | the sentence, or "Nothing solid from this look." | "Looked into." |

A part's sentence is withheld by the backend whenever a finding failed its quotation check, so the client's own words for a null sentence are the common case and say "nothing solid yet", never an error (`CLAUDE.md` §6 item 3: nothing the sources do not support is shown). A part's state is never shown by color alone: each has its own shape and words.

A part the plan did not name (the question as a whole, which can appear in a planned run too) reads "Your question as a whole"; a part with an id no plan named reads "Another part of your question".

## Behavior

1. **Expanded while it researches, folded once it writes.** Uncontrolled, the steps are shown while the run researches and fold into the summary when the report starts being written or the run ends. The student's choice wins once made; the conversation keeps it per run (`expanded`, `onExpandedChange`), since a virtualized row can be drawn again.
2. **One line per part changes in place.** A new search replaces the line; a look's end replaces it with its sentence. The searches before are not listed: the line is where the part stands now.
3. **Sources by request.** "2 sources" opens the titles, exactly as citations name them (no address: the backend gives none).
4. **Parts added later come in** (a later round's plan), at the end of the list.
5. **Cancel** as the card's: the button keeps focus while cancelling; the run ends "Stopped" and keeps its steps.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| The working light | D8, unchanged: a lap when the run starts and one per step of real progress — the plan, each part whose look ends, the writing — at most every 15 s, never two on the page | none |
| A part arriving after the trail was drawn | `motion.enter` (320 ms, strong ease-out), 4 px travel and opacity, `backwards` only | none |
| A part's line changing | the line fades in on `motion.text` (200 ms); only a change seen here, never the first draw | none |
| Folding and unfolding | the Disclosure's `motion.resize` | instant |

Nothing loops. Searches arrive several a minute and change one line each; the light is reserved for real progress, so it never runs for searches.

## Sound

The card's (`RunStatus.md`): `loading` when it starts, `success` (or `ready`, strong, when away) when it finishes, `error` when it fails, `close` on Cancel. Nothing for steps.

## Accessibility contract

- **Card:** a `section` named by the question; the status line is the card's polite `output`, read at the start, as the phases change and at the end.
- **Steps:** an ordered list named "Research steps"; each row is a list item whose state is said after its words.
- **Announcements:** a part's look ending is said once, politely ("Found support: {part}"), the part isolated; searches and sources are never announced; what was already there when the page opened is not announced.
- **Disclosures:** the WAI-ARIA disclosure pattern (`Disclosure.md`), 44 px triggers.
- **Forced colors:** `CanvasText` for icons and lines; shapes and words carry every state.
- **Large text:** rows wrap; nothing is truncated; the card keeps its 40 rem measure and fits 320 px.

## RTL and mixed direction

Logical sides only; no icon is directional, so nothing mirrors. The part's words, the query, each title and each sentence take their own direction (`dir="auto"`, `bdi`); an English query inside the Arabic line stays whole and in order.

## Copy keys

`trail.*` in `src/components/run-status/trail-messages.ts`, merged over the app's catalog by `TrailI18n`, so the words load with the component and never with the first page.

## Tests

`ResearchTrail.test.tsx` (status words for every phase; rows and their lines for every state; the query isolated; sources on request; folding and unfolding; the summary's plurals; one announcement per settled look and none for searches or on arrival; reconnecting; stopped; unplanned; Arabic plurals and digits; only later parts enter; no light when motion is reduced). `features/research/trail.test.ts` (reading steps, unknown kinds and states, the resume protocol, resets, grouping). `e2e/chat.spec.ts` (the playground specimen in both languages, the appearance matrix's axe scans, reduced motion) and `e2e/backend/research-trail.spec.ts` (the trail, a reload mid-run, Cancel and the report against a real backend).
