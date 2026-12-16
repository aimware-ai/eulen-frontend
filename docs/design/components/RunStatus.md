# Component spec: Run status card (Deep research, Council)

status: approved by the founders on 2026-12-06 (D33). Built 2026-12-05, in `src/components/run-status/`, live in the design playground at `/preview#run-status`; its in-thread suggestion (`ResearchSuggestion`, added 2026-12-06 for the Chat brief, D34) at `/preview#message`.
inputs: `eulen-backend` `DeepResearchStatus` and `DeepResearchResponse` (`batches_completed`, `cancel_requested`), the `research_progress` event (`batches_completed`, `status`), `CouncilStatus`, `CouncilStage` (`take`, `review`, `synthesis`) and, since D40, the thread's `council_progress` event (`{session_id, status, stage}`, a stage whose calls all finished; until D40 the account's `council_stage` event) in `eulen/agent/models.py`, `schemas.py` and `eulen/chat/streaming.py`; `09-motion.md` §4.6 and D8; `12-design-system.md` §2 and §8 ("Deep research run, Council session"); `15-sound.md` §4
unknowns: none.

## Purpose and admission

**Used for:** a Deep research run's and a Council session's own surface, wherever the work is shown. Since 2026-12-15 (D39) a research run's own student sees it as the **Research trail** (`ResearchTrail.md`), the same surface holding the run's steps; this card's research form stays for a member watching another member's run in a shared conversation, who is not given the trail, and for a run whose trail cannot be read. Likewise since D40 a Council session's own student sees it as the **Council trail** (`CouncilTrail.md`) in the thread; this card's Council form is what a member watching the shared thread sees (with the detail "The answer will appear here when it’s ready.", no Cancel), and what the student sees while their trail cannot be read.
**Not for:** an agent task (a still working state, no light), an upload, an export, a chat turn (D8).

## Anatomy

| Part | What it is |
|---|---|
| Card | a card's drawing: hairline, 0.875 rem corners, flat, 1 rem padding, at most 40 rem |
| Edge | while the work runs, the still working edge in `color.brand` |
| Light | one lap of the working light: a conic gradient masked to the border, 2 px |
| Eulen | the character at its small size (3 rem), at the header's start, in the state the work is in (`17-character.md` §9): waiting to start or stopped `idle`, running `working` (or the trail's more exact state), finished `completed`, didn't finish `failed`; decorative, the words beside it saying the same; it moves only with a lap or a change of state seen here (§5.5 there) |
| Heading | the kind ("Deep research", "Council") above the student's question |
| Progress | where it stands, in words; the Council trail adds "Step 2 of 3" at the inline end (`CouncilTrail.md`) |
| Actions | Cancel while it waits or runs; the caller's action once it has ended |

## API

`RunStatusCardProps` is one of:
- `{ kind: "research", rounds: number, …common }`;
- `{ kind: "council", …common }`: a member watching another's session (the backend tells members that it started and ended, nothing more; its student sees the Council trail, `CouncilTrail.md`);

with `status: "queued" | "running" | "completed" | "cancelled" | "failed"`, `question`, `cancelling?`, `onCancel?`, `failureMessage?`, `action?`, `away?`, `detail?` (a quiet footnote line under the status, added 2026-12-15: for a watching member, "The report will appear here when it’s ready.").

**One surface (2026-12-15).** The card's drawing, header, status line, light, sounds, Cancel and action are `RunCard` (`RunCard.tsx`); the Run status card and the Research trail are both drawn on it, so the trail extends this card rather than adding a second look for long work.

## States

| Status | `data-status` | Words |
|---|---|---|
| `queued` | `pending` | "Waiting to start" |
| `running`, research | `working` | "Starting the research", "1 round done", "4 rounds done"; never a total, which the backend does not know |
| `running`, Council | `working` | "Weighing the question", no step (D40: members are told no stage). Titled "{name}’s question" (`run.council.asked`): the question is its student's alone |
| `completed` | `success` | "Finished after 6 rounds"; "Finished" |
| `cancelled` | `idle` | "Stopped after 2 rounds"; "Stopped" |
| `failed` | `failure` | the caller's words (default "Didn't finish") |
| Cancelling | — | Cancel shows "Cancelling…" with its spinner |

## Behavior: the working light (D8)

1. One lap when the run starts (queued to running) and one each time real progress arrives (`rounds` rises; for the Council trail, its steps).
2. At most one lap every 15 s on a card: progress inside that gap changes the words only.
3. Never two laps on the page: a lap due while another card's runs is skipped (`working-light.ts`, one lap per page).
4. A card that appears with its work already running (a page opened again) holds still until real progress arrives.
5. Between laps, the still edge; on settle, the edge fades over 300 ms.
6. No laps when motion is reduced (the device's setting or Eulen's), and none in forced colors; the edge and the words carry it.

A lap lasts `motion.working` (3 s), under WCAG 2.2.2's 5 s.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| A lap | `motion.working`: 3 s, linear, fading in and out over its first and last 12% | none |
| The edge settling | `motion.working-settle`, 300 ms | instant |
| Eulen | paced by the lap: its state's motion with a lap or a change of state seen on the card, under 5 s; still between (`17-character.md` §5.5) | its state's still pose |
| The words | the text morph (`motion.text`) | instant |

## Sound

`loading`, subtle, when it starts (queued to running); `success` when it finishes, or `ready`, strong, when the student is elsewhere in Eulen (`away`); `error` when it fails. Cancel plays `close`. A card that appears settled is silent.

## Accessibility contract

- **Card:** a `section` named by the question.
- **Progress:** an `output` (polite), read at the start, at each step and at the end.
- **Light, edge and Eulen** are decoration of words that already say the state; meaning is never color, pose or motion alone. Eulen is hidden from assistive technology.
- **Cancel:** a button that stays focused while cancelling (`aria-busy`).
- **Forced colors:** `CanvasText` edges; no light; Eulen in the system's two colors (`17-character.md` §3).

## RTL

Logical sides; the lap runs counter-clockwise in Arabic (it mirrors). Numbers are in the interface's digits.

## Copy keys

`run.research`, `run.council`, `run.queued`, `run.research.running`, `run.research.done`, `run.research.stopped`, `run.council.running`, `run.council.asked`, `run.council.step`, `run.council.done`, `run.council.stopped`, `run.failed`, `run.cancel`, `run.cancelling`.

## Tests

`RunStatusCard.test.tsx` (rounds with no total; Council's steps in Arabic; laps at the start and per progress, at most every 15 s, never on arrival; one lap per page; sounds; cancel and outcome; failure words; the lap's length in both units a stylesheet writes). `e2e/chat.spec.ts` (a lap drawn and gone within about 3 s, words only inside 15 s; no light when motion is reduced; Council's step in Arabic).

## Suggestion (`ResearchSuggestion`)

When a turn's stream reports `deep_research_suggested` (eulen-backend `streaming.deep_research_suggested`, sent only on a plan that has deep research, while the answer goes on regardless), the screen passes a `ResearchSuggestion` as the answer's `after`: a line behind a hairline in the callout size and the secondary color, with a telescope, "This looks like it needs more than a quick answer: a few minutes of deeper research across more sources.", and "Go deeper" (outline) and "Not now" (ghost). Go deeper opens the confirmation that names the cost (`DeepResearchControl`, `open`); Not now removes it. It is read politely (`output`) and silent: the answer's own finish is the moment's cue. It fades in on `motion.feedback`; reduced, instant. Keys: `researchSuggestion.text`, `.accept`, `.dismiss`. Tests: `ComposerControls.test.tsx`.

## In a shared conversation (2026-12-15, D39)

A member who did not start the run sees this card while it works: the question, "2 rounds done" ("Starting the research" before the first) in the backend’s terms (`research_progress`), no Cancel, and the detail "The report will appear here when it’s ready." Once the report is in the thread the card leaves; a stopped or failed run stays with how it ended. It never shows an empty trail: the trail is the run's student's alone (eulen-backend #195).

## Open items

None for Chat: a run shows in its thread (`20-chat.md` §5.4), and `away` is true while the tab is hidden or the run's thread is not on screen (`19-workspace-architecture.md` §11). A Council session shows in its thread too (`20-chat.md` §21, D40).
