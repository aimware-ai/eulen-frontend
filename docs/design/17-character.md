status: built 2026-12-16 at the founders' instruction of that day: an original, interactive, animated character drawn from the mark, the product's one visual system for empty, waiting and working moments; awaiting the founders' review (§13). Amended 2026-12-18 (E6): every page's own empty view carries it, alike. Implemented in `src/components/eulen-character/`; live in the design playground at `/preview#character`.
inputs: founder instruction of 2026-12-16; 16-brand.md (the mark, `brand/source/eulen-character.svg`); 06-color.md; 09-motion.md; 15-sound.md; 20-chat.md; 30-council-and-tasks.md; components/StateMessage.md; EULEN_UX_BLUEPRINT.md §1.4 (not a companion product); CLAUDE.md §4.4, §5, §6; WCAG 2.2.2
unknowns: how students read the character's states in moderated tests; its cost on a low-end Android device (traced in Chromium only, §11)
grounding: HIG-MOTION, HIG-PRINCIPLES, WCAG 1.1.1, WCAG 1.4.11, WCAG 2.2.2, WCAG 2.3.1

# Eulen — the character

## 1. Concept

Eulen's character is the mark come to life: the founders' silhouette, unchanged, flat, with two eyes that look, blink, close and rest. Minimal and flat by design: one color for the body, the ground's color for the eyes, and nothing else. It is the only figure Eulen draws. It is there to make a calm, judgment-free place feel inhabited (`01-brief.md`, *approachable*), and to say, without a word of its own, what Eulen is doing while the words beside it say the same.

It is **quietly present, never performing**. It does not react to streaks, plead, sulk or celebrate (`16-brand.md` §2): it looks at the student, waits while they write, thinks, reads, rests, and is content when work finished. Nothing it shows is invented: each state is driven by the product's data (§4), and the character never carries meaning alone (§10).

What it is not: an "AI" orb, a sparkle, a glow, a mascot that dances. No gradients, highlights, shading or shadows (`02-direction.md` §7, item 3): it is Royal Blue, flat.

## 2. Anatomy

Drawn inline as one SVG, in the source's own coordinates (522 × 589), in a 602 × 700 box that leaves room for a hop and a lean (`geometry.ts`).

| Part | What it is |
|---|---|
| Body | The source silhouette, never redrawn, distorted or mirrored, in one flat color. |
| Eyes | Two upright bars with round ends (42 × 100 units, ×1.12 as drawn), where the source's eyes sit, in the ground's color, as the mark's eyes are openings onto the ground; the mark's openings are these same capsules (`16-brand.md` §2), so the logo and the character share one face. They move with the gaze; at the inline size they sit a little further apart (×1.3, 6 units) so they stay two. |
| Lids | Not drawn: each eye shows through a mask less its lid, so where a lid comes down the eye is simply not drawn and the body shows. A lid is always exactly the body's color. |
| Closed eyes | A line in the eyes' color where the lids meet: curving down at rest (sleeping, the bottom of a blink), curving up when content (`completed`). |

## 3. Color

Every color is a token (`src/styles/tokens-color.css`), so the character follows the appearance and the contrast without code. Two colors, flat: no gradient, highlight, shade or shadow.

| Token | Value | What it colors |
|---|---|---|
| `--color-character-body` | `color.brand`: `#0035D0` in light, `#4F90F5` in dark, `#869EFC` in dark with more contrast | the body |
| `--color-character-eye` | `color.background`: the ground of each appearance | the eyes and the closed-eye lines |

**Contrast (WCAG 1.4.11, 3:1 for a graphic).** Body and eyes are the mark's own pair, the brand color on the ground and the ground in it: 8.25:1 in light, 5.72:1 in dark and 7.88:1 in dark with more contrast (`16-brand.md` §3), for the figure against the page and the eyes against the figure alike.

**Forced colors.** The character takes the system's two colors and opts out of further forcing (`forced-color-adjust: none`), so its drawing stays whole: the body in `CanvasText`, the eyes and the closed-eye lines in `Canvas`.

**Increased contrast.** The brand color's own increased-contrast values; nothing else changes.

## 4. States

One source of truth, `states.ts`: each state's still pose, the motion it holds, its gesture on arrival, how far the pointer may steer it, and how fast it is reached. A state names something the data says; the caller maps its data to one and says the same in words.

| State | Pose | Motion while it holds (§5.2) | Arrival (§5.3) | Pointer (§6) | Driven by |
|---|---|---|---|---|---|
| `idle` | Open eyes, looking out, a little toward where the mark looks | breathe; blinks | — | follows, 90% | a page with nothing in it yet, or nothing that matches: the new chat before the student writes, the Dashboard for a new student, an empty Library or a filter nothing matches, no card sets, no notifications, no tasks, no study groups, nothing archived, a search not yet made or with no match; a run waiting to start or stopped by the student; an active task between runs |
| `waiting` | A little bored: lids heavy, the look low toward where the student writes, head tilted | wander: the look goes slowly aside, then across, then up as if wondering how much longer, the lids drooping as it rises, a small sigh on the way back; blinks | — | 25% | the new chat while the composer has focus and holds words (`useComposerWriting`) |
| `thinking` | Three round dots in the body's color, across the figure's middle: the figure gathers into them, shrinking and fading as they come in, and comes back out of them when the thinking ends, both on `motion.enter` | the dots rise and fall in turn, first, second, third, 0.22 s apart, each on an even in-and-out curve, then rest a moment: one unbroken 1.8 s loop until the thinking ends (thinking is always the student's own work under way); on a run's card, paced by the working light, they hold still | — | none | a turn sent or preparing before anything is read (`TurnPhase` `submitting`, `preparing` with no files or sources); Deep research planning (no step yet, "Planning the research"); Council convening (`starting`) |
| `working` | Looking down, lids a little lowered | scan: the eyes read line after line in the page's reading direction | — | none | a turn reading the student's files or finding sources (`chat.status.files`, `chat.status.sources`); Deep research looking into its parts and writing the report (planned, or reading a reopened run's steps, or `writing`); Council reviewing and writing (`reviewing`, `writing`); a run a member watches; a task's run under way (its newest run `running`) |
| `listening` | Level and attentive, eyes wide open | consult: the look rests on one place, then glances to the next, across four places in turn, the head leaning with it and nodding a little as it lands; on one of them, once a round, the eyes narrow in focus, leaning in, and open again | — | 40%: the look turns toward the pointer with interest | Council's views forming (`forming`): several views of the question, heard out in turn |
| `completed` | Eyes closed and content (the line curving up) | breathe | one small hop, 450 ms | none | a flashcards session saved (the session's summary); a Deep research run or Council session finished (`completed`); a task that finished its work (`completed`) |
| `sleeping` | Eyes closed (the line curving down), settled lower and wider | doze: a slower, deeper breath | reached slowly (springs at 45%) | none | nothing to do now: no cards due; a paused account's Dashboard; a task paused by the student or by the plan; a paused plan's Tasks, with none to show |
| `failed` | Looking up and away, lids a little lowered, head tilted: playfully innocent, as if it had nothing to do with it; never sad | innocent: the look held up and aside, then across, one quick peek back toward the student, and up and away again, the head swaying as if whistling; blinks | a slight sink and recovery, 420 ms (the "oops" before the innocent look) | 45%, turned away: the look goes to the other side of the pointer, and up | a page that could not be shown or loaded: a conversation, the Library, a Library item, a task, the Dashboard; a run that did not finish (`failed`); a task that could not run lately or that its failures paused (`consecutive_failures` above 0) |

States the product does not have are not drawn: there is no "blocked", "excited" or "sad", and no "scheduled": a task between runs has nothing under way, so it is `idle`, and its next run is said in words. A turn queued behind others (`TurnPhase` `waiting`) shows no character: it is waiting for others, not for the student. `listening` is Council's alone: it is the one step whose data is several voices at once, and no other reading of the existing states says that.

## 5. Motion

Motion is the character's whole personality and is held to `09-motion.md`: it confirms, it does not perform.

### 5.1 Springs and transitions

Every part of the pose moves on a critically damped spring (no overshoot, M5) toward its target, from where it is and with the speed it has, so a new state mid-way is taken up without a jump (M7). The eyes are quickest (ω 15), the lids quicker (18), the body slower (8–9), as a head turns after the eyes. A state's `tempo` scales them on the way in, for its first 1.8 s (falling asleep at 0.45); after it, every state moves at the standard pace. A frame after a stall is taken in steps of at most 1/30 s, and no frame counts for more than 0.1 s, so nothing is flung after a hidden tab.

### 5.2 A state's own motion

Very small: a breath is 0.9% of height over 3.6 s; the scan moves the look across a line in 1.5 s and back in 0.32 s. It runs **briefly by default**: for 4 s after the state arrives, easing to stillness over the last 0.7 s, and the springs, a little behind, come to rest inside 5 s (WCAG 2.2.2, `09-motion.md` §2), blinks included. A state shown beside work **the student started** (the chat's status line) runs as long as the work does (`ambient="loop"`), exactly as the pending shimmer's `loop` does (§4.5), and stops with it.

Blinks: the first 260 ms after a state arrives (the character looks up at the student), then every 2.6–5.4 s on a rhythm of its own; 190 ms each (closing in 70, held 30). A large glance made by the student's pointer comes with one blink, as a glance does.

### 5.3 Arrival gestures

One-time, inside the 450 ms outcome budget (M4): `completed` gathers, hops 26 units and lands with a small give; `failed` sinks slightly and recovers. No shake (M5).

### 5.4 One loop, and only while something moves

The character runs on **Motion's own frame loop** (`frame.read`, `frame.render`): no loop of its own, and no second animation engine (`FRONTEND_TECH_STACK.md` §2.1). It reads where it is in the read step and writes in the render step, so it never forces a layout. It writes only `transform` attributes and `opacity`: nothing is laid out. It subscribes only while there is something to move and stops the moment the figure is still, so a settled character costs nothing (measured: no attribute written over 1.5 s once still). It does not run off screen (an `IntersectionObserver`) or in a hidden tab (no frames are delivered), and it resumes from where it was.

### 5.5 Paced by the work

On the surfaces of long work, the character is **paced** (`beat`): it holds still on arrival, and plays its state's motion, briefly, only when the work moves on. A run's card passes its working light's lap as the beat, so the light going round the card and Eulen working at its corner are **one moment of real progress**, not two effects (`09-motion.md` §2, §4.6, D8): a lap at the start and on each step of real progress, at most one every 15 s, never two on the page; between laps both are still, and a card that appears with its work already running holds still until progress arrives. A state that changes while the card is shown (planning to reading, the views forming, the run finishing) is real progress too, and plays. A task's page passes no beat (`null`): it is read, not watched, so the character holds still on arrival and moves only when the task's state changes while the page is open. A paced character never loops.

### 5.6 Sound

None. The character makes no sound of its own: what led to each state has already sounded (`15-sound.md` §1, S5). Its timing is kin to the library's `bubble` material: rounded, short, soft landings.

## 6. The pointer

With a mouse or a pen, the eyes follow the pointer while it is over the page, where the state allows (§4), mixed with the state's own look by its attention. The pull is softly bounded: proportional near the character, approaching but never passing the edge of the eyes' travel far away (`x / √(1 + x²)`, two thirds of the way at 420 CSS px). The eyes travel most, the face less, and the figure leans up to 2.2° toward the look, so the head seems to turn. Springs smooth every movement: no jitter at any pointer speed. When the pointer leaves the window, the look returns to the state's own.

**Touch** has no pointer to follow: a tap is a brief point of interest the character glances at for 1.4 s, then lets go. A touch's moves (scrolls and drags) are ignored. One set of listeners serves every character on the page, and exists only while a character listens. The inline size never follows the pointer.

## 7. Direction (RTL)

- **The figure is never mirrored**: it is the logo (`16-brand.md` §3). Its rest gaze leans the same way in both languages.
- **The gaze is physical**: it looks at where the pointer really is.
- **The scan follows the page's reading direction**: right to left in Arabic, because the character is reading what the student reads (`working`).
- **Thinking's dots bounce in the reading direction**: from the inline start, so right to left in Arabic (`09-motion.md` M6).
- Everything else (the lean, the hop) is physical and the same in both directions.
- Beside a status line, the character sits at the line's start, which is the right in Arabic: the layout mirrors, the drawing does not.

## 8. Sizes

In rem, so the character follows the interface's scale (`html { font-size: 90% }`): `inline` 1.5 rem (beside a line of text), `small` 3 rem, `medium` 6 rem, `large` 9 rem. It is a drawing, not a control: it takes no pointer events and no focus, so no target size applies. Crisp at every size: it is vector and flat.

## 9. Placements

Restraint: one character per view at most, never in the reading column beside an answer's words, never where it would compete with the primary action (`CLAUDE.md` §4.2).

| Where | Size | State |
|---|---|---|
| The new chat (`/`), above the line for the time of day (`20-chat.md` §4.4) | large | `idle`; `waiting` while the student writes |
| The chat's status line, while a turn prepares (`TurnStatus`) | inline | `thinking`, or `working` while files and sources are read; gone once words arrive |
| A conversation that is not available or failed to open | medium | `failed` |
| The Dashboard: a new student's welcome; a paused account; a failed load | large; medium | `idle`; `sleeping`; `failed` |
| The Library: empty; a search or filter nothing matches; failed to load; an item not found or failed | large; large; medium | `idle`; `idle`; `failed` |
| Flashcards: no sets; nothing due (across the sets, or in one set, or no missed card to retake); a session's saved summary | large; large; inline | `idle`; `sleeping`; `completed` |
| Notifications: nothing yet (with the way to choose what arrives) | large | `idle` |
| Study groups: no groups yet | large | `idle` |
| Archived conversations: nothing archived | large | `idle` |
| Search: before a search is made; no conversation matches | large | `idle` |
| A task not found, ended or failed to load | medium | `failed` |
| A Deep research run's card or trail, at the header's start in place of a badge (`RunCard`) | small | waiting to start `idle`; planning `thinking`; looking into its parts and writing `working`; finished `completed`; stopped `idle`; didn't finish `failed`. Paced by the working light (§5.5) |
| A Council session's trail or card, the same place | small | convening `thinking`; the views forming `listening`; reviewing and writing `working`; then as research. A member watching sees `working` while it runs (the backend tells them no step) |
| A stored report's or answer's folded run, before its steps are read (`ResearchTrailPlaceholder`) | small | `completed`, still, so nothing moves when the trail takes its place |
| Tasks: nothing set up yet, or every task ended (an ended task leaves the list: `30-council-and-tasks.md` K17); on a paused plan, the same without the ways to set up | large | `idle`; `sleeping` |
| A task's page, beside its words (`/tasks/$taskId`) | small | from the task and its newest run (`features/tasks/character.ts`): a run under way `working`; could not run lately, or paused by failures `failed`; paused by the student or the plan `sleeping`; finished `completed`; between runs `idle`. Paced with no beat (§5.5) |

**One empty view.** A page's own empty view (what stands in the place of the page's content when it has none, or none that matches) is drawn the same way on every screen listed above: Eulen, large, above the line in the brand face, the sentence and the one action that moves the student on. The Writer is the one exception: it keeps words alone, even when empty (`32-writer.md` B10; E6).

**Not placed, deliberately:** the tasks list's rows and a task's run history, where one figure per row would be wallpaper and the badges and words already say each state; the task form, which is the student's own writing; panels, sections inside a page (a task's empty history, a group's empty list of shared conversations, a table's empty body) and the rail, where a figure would crowd; the Writer and the reader, which are reading surfaces. A research trail's parts and a Council trail's views keep their own icons: the character is the run's, once per card.

The State message draws the character above its heading when the caller names a state (`components/StateMessage.md`): large for an empty view, medium and quieter for a problem.

## 10. Accessibility

- **Decorative by default**: `aria-hidden`, no focus. The words beside it carry the state (WCAG 1.1.1): the heading of a state message, the status line's words, the summary's "Saved". Where the character alone must carry meaning, `label` makes it an image with that name.
- **Reduced motion** (the device's setting or Eulen's own, `09-motion.md` §5, D10): no frame loop at all, no pointer following, no blinks, no gestures, and thinking's dots appear at once and hold still. Each state is its still pose, applied at once when the state changes, and the reduced form takes effect immediately when either setting changes.
- **WCAG 2.2.2**: motion that starts on its own stops within 5 s (§5.2); pointer following is the student's own doing; a looping state runs only for work the student started.
- **WCAG 2.3.1**: nothing flashes; a blink is a 190 ms lid movement at most every 2.6 s.
- Meaning is never by color alone: each state is a pose (where the eyes look, whether they are open), and the words say it.

## 11. Performance budget

| Budget | Value |
|---|---|
| Frame loops | none of its own: Motion's one frame loop, subscribed only while moving |
| Work when still | none (no subscription; verified, no attribute written over 1.5 s) |
| Per frame while moving | one `getBoundingClientRect` in the read step (only while following the pointer), the springs over eight numbers, about a dozen attribute writes |
| Layout | none: transforms and opacity only, written after every read |
| Paint | the character's own box |
| Bytes | inline SVG and its code, in the chunks that show it |

## 12. API

`src/components/eulen-character/`:

```ts
<EulenCharacter
  state: CharacterState            // "idle" | "waiting" | "thinking" | "working" | "listening" | "completed" | "sleeping" | "failed"
  size?: "inline" | "small" | "medium" | "large"   // default "medium"
  label?: string                   // an accessible name; decorative without it
  trackPointer?: boolean           // default true; never at the inline size
  ambient?: "brief" | "loop"       // default "brief" (§5.2)
  beat?: number | null             // paced by the work (§5.5): still on arrival, its motion on a new beat or state
  className?: string
/>
```

Files: `states.ts` (the states, §4), `motion.ts` (springs, a state's motion, gestures, blinks, the pointer's pull: pure functions), `drawing.ts` (a pose turned into transforms, used for the first render and every frame), `animator.ts` (one character's motion on Motion's frame loop), `pointer.ts` (the shared pointer), `geometry.ts` (the source's shapes), `EulenCharacter.tsx`, `eulen-character.css`. Tests: `states.test.ts`, `motion.test.ts`, `drawing.test.ts`, `EulenCharacter.test.tsx`.

## 13. Decisions for the founders

| # | Decision | As built | Why |
|---|---|---|---|
| E1 | The character is flat, like the mark: one color for the body, no gradient, highlight, shade or shadow | Built (founders' instruction, 2026-12-16) | Minimal, flat, cute and elegant is the intended style; the character stays of a piece with the mark. |
| E2 | The eyes are upright bars in the ground's color, in every appearance | Built | The mark's eyes are openings onto the ground, so the ground's color is theirs and holds the mark's contrast in every appearance; bars that move with the gaze are what let a flat character look. |
| E3 | `completed` on a flashcards session's saved summary, whatever the score | Built, inline beside "Saved" | It acknowledges that the work was saved, not the score; one hop, then still. The founders may prefer no character there. |
| E4 | Eulen on Deep research, Council and tasks: at a run's card, in place of its badge, paced by the working light; on a task's page, beside its words; `listening` added for Council's views forming | As built (§5.5, §9) | The founders asked for Eulen where long work happens. Paced by the lap, the character and the light are one moment of real progress, so the concurrency budget holds and nothing moves between real steps or on a reopened page. The badge's kind icon was redundant with the card's words ("Deep research", "Council"), and the outcome glyphs are Eulen's own outcome poses, the words saying each. |
| E5 | Empty and failed views that carry the character (§9) | As built; amended by E6 | The new chat, the Dashboard, the Library, flashcards and notifications; failures of whole pages. Other views keep words alone. |
| E6 | Every page's own empty view carries the character, alike | Built (founder instruction, 2026-12-18) | The founders found Study groups without Eulen beside Flashcards with it, and asked for the empty views to be consistent across screens. Study groups, Archived conversations, Search (before and with no match), Tasks, and a set with nothing due now carry it as the Library, Flashcards and Notifications do; a search or filter nothing matches carries it too (it was "the words and Clear are enough"). The Writer is the one exception, kept at the founders' answer of the same day (`32-writer.md` B10, `02-direction.md` §6). Failed and not-available views stay as §9 lists them, at the founders' answer of the same day; extending Eulen to the rest of them is a separate decision. |

## 14. Verification

- **Unit tests** (`pnpm test`): the state table's ranges and rules; the springs (no overshoot, retargeting without a jump, no fling after a stall); the brief window under 5 s and the loop; the scan's direction; blinks' rhythm and shape; the pointer's bound; the drawing; the component's contract (decorative by default, a named image with `label`, its state and size, still poses before motion, Motion's frame loop entered and left, no loop under reduced motion, unique mask names).
- **Long work** (2026-12-16): `RunStatusCard.test.tsx`, `ResearchTrail.test.tsx` and `CouncilTrail.test.tsx` hold each run's state on its card; `features/tasks/character.test.ts` the task's; `EulenCharacter.test.tsx` the pacing (still on arrival, its motion on a new beat or state, then still within 5 s). Rendered in the playground's live research and Council trails (light and dark, English and Arabic) and on task pages against the local backend's sign-in, with the tasks' reads stood in, at 1280 and 390 px.
- **End to end** (`e2e/character.spec.ts`, Chromium, Firefox and WebKit): decorative in every state; the eyes follow the pointer, and not while thinking; still once settled, writing nothing; under reduced motion the still pose whatever the pointer does, and a new state at once; axe clean in English and Arabic.
- **Rendered** in Chromium on 2026-12-16 in the design playground: every state in light, dark and both increased-contrast appearances; following the pointer left, right, up, down and near; every transition from state to state; the sizes; the status line; English and Arabic; reduced motion; forced colors (emulated); small and large viewports.
- **Not yet verified:** a performance trace on a low-end Android device; WebKit and Firefox by eye (their end-to-end runs check behavior, not looks); a real forced-colors session (emulated only).
