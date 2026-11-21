status: approved 2026-11-21 (founder approval of the final specifications; values confirmed in the playground review, D11). Where the working light appears, and how long it moves, is D8 (open). Production implementation has not started.
inputs: 01-brief.md, 02-direction.md, research/2026-11-21-toast-motion-sound-study.md, FRONTEND_TECH_STACK.md, CLAUDE.md §4.4
unknowns: the performance cost of subtle blur on low-end Android; how calming or distracting students find the motion (needs testing)
grounding: HIG-MOTION, HIG-PRINCIPLES, WWDC18-803*, WCAG 2.2.2, WCAG 2.3.1

# Eulen motion language

Motion in Eulen confirms; it does not perform (`02-direction.md`). This document sets the rules every component follows, the tokens they use, and the shared choreography, so a button, a toast and a research card that do the same thing move the same way.

## 1. Principles

| # | Principle | Test |
|---|---|---|
| M1 | **Every animation has a job:** orientation, causality, feedback or status `[D:HIG-MOTION]`. An animation with no job is deleted. | Each entry in a component spec names its job. |
| M2 | **Change in place.** Something that changes state transforms where it is. | No outcome is shown by removing one element and adding another elsewhere. |
| M3 | **Only what changed moves.** Words, icons and layout that stay the same do not animate. | Shared words in a label swap have no transition. |
| M4 | **Effort is visible; outcomes are brief.** The expressive budget goes to waiting on real work, never to celebrating routine results. | No outcome effect runs longer than 450 ms. Effects that span the whole surface play only while work is in progress. |
| M5 | **Calm physics.** Ease out to enter, ease in to leave, and leave faster than you arrive. Springs are critically damped, except one small "landing" on an outcome badge. No shakes. | Exit ≤ 70% of enter. Overshoot ≤ 4%, only on outcome badges. |
| M6 | **Direction follows the document.** All spatial motion is written in logical terms (inline-start, inline-end), so it mirrors in Arabic. | Every animation mirrors in RTL with no code change. |
| M7 | **Never wait on motion.** Input is accepted during every animation, and any animation can be interrupted and retargeted from its current value. | Clicking mid-animation acts at once; nothing jumps. |
| M8 | **Every animation has a reduced form** that keeps the information but removes the travel (§5). | The reduced-motion pass shows the same states, with opacity changes or instant swaps. |

## 2. Budgets

| Budget | Rule |
|---|---|
| Frequency | Interactions that repeat often (typing, list navigation, each streamed token) get no decorative motion `[D:HIG-MOTION]`. |
| Concurrency | At most one expressive effect on screen. The working treatment (§4.6) is never shown on two surfaces at once. |
| Duration | Feedback ≤ 200 ms. Surface enter ≤ 350 ms. Outcome ≤ 450 ms. Loops run only while their work runs. Motion that starts on its own and keeps moving for more than 5 s beside content the student can still use needs a way to pause, stop or hide it `[S:WCAG 2.2.2]`; the system reduced-motion setting is not a listed technique for that criterion, and cancelling the work is not a mechanism. How the working light meets this is D8 (`12-design-system.md` §9). |
| Flashing | Nothing flashes more than 3 times per second `[S:WCAG 2.3.1]`. |
| Blur (D6) | Subtle only: ≤ 2 px, on text spans and on surfaces entering or leaving, on elements under about 400 × 160 px. Never on large surfaces, backgrounds or while scrolling. Each blurred pattern must pass a performance trace on a low-end Android device. |

## 3. Tokens (named by job)

Values were derived from the measured references (study §3–§5), moved toward calm, and confirmed in the playground review (2026-11-21). They live in one typed token module that generates CSS custom properties and Motion transition objects (`12-design-system.md` §6).

| Token | Job | Value | Reference measurement |
|---|---|---|---|
| `motion.feedback` | press, hover, focus, small color and opacity changes | 120 ms, ease-out | 120 ms in / 120 ms out |
| `motion.text` | a label or status line changing words | out 150 ms (fade, blur to 2 px); in 200 ms starting 60 ms later (from a 2 px blur); 40 ms between words; at most 4 words staggered | out 340 ms, in 440 ms, 80 ms between words, 3 px blur |
| `motion.icon` | an icon or glyph swapping | 200 ms cross-fade, scale 0.8 → 1 | 250 ms |
| `motion.resize` | a surface changing height or width | 240 ms, strong ease-out | 240 ms |
| `motion.enter` | a surface appearing (toast, menu, sheet, dialog) | 320 ms, strong ease-out; travel 12 px; scale 0.98 → 1; blur 2 → 0 px | 350 ms, 48 px, 0.97, 2 px |
| `motion.exit` | a surface leaving | 200 ms, ease-in; travel 8 px; opacity to 0; blur 0 → 2 px | 250 ms, 16 px, 2 px |
| `motion.outcome` | pending resolving to success or failure (§4.4) | 450 ms in total | 150–200 ms swap (A); ~950 ms badge plus ~2.6 s card effects (A+) |
| `motion.pending` | a shimmer across a status label while waiting | 2,000 ms loop, linear | 2,000 ms |
| `motion.working` | the long-work border light (§4.6) | about 3 s per lap; fades out over 300 ms on settle | the `border-beam` package; fades on settle |
| `motion.stack` | stacked surfaces dimming and stepping back | 320 ms; each depth −8% opacity, scale −3% | 350 ms |
| `motion.toggle` | a thumb or indicator travelling | 300 ms; overshoot ≤ 1 px, then land | 350 ms, 1 px overshoot |

**Easing tokens:**

| Token | Curve | Used for |
|---|---|---|
| `ease.out-strong` | cubic-bezier(0.22, 1, 0.36, 1) | enter, resize |
| `ease.out` | standard ease-out | feedback |
| `ease.in` | cubic-bezier(0.4, 0, 1, 1) | exit |
| `ease.linear` | linear | progress and loops only |

## 4. Choreography patterns

Each pattern is reused by every component that does the same job (`12-design-system.md` §8).

### 4.1 Enter and exit
A surface enters from where it belongs (a toast from below in its corner, a menu from its trigger, a sheet from its edge) and leaves the same way, faster. Only opacity, transform and a subtle blur (D6) are animated, never layout.

### 4.2 Change in place
A pending element keeps its box. Its badge and label change, and if its height changes it eases to the new height on `motion.resize`.

### 4.3 Text morph (only the changed words)
1. Split the old and new text into words, **by spaces only**: Arabic letters are never split, because splitting breaks letter joining.
2. Shared words stay put. Changed words cross-fade on `motion.text` with the subtle blur: outgoing words fade and blur out and are hidden from assistive technology; incoming words resolve from blur, staggered in reading order (right to left in Arabic).
3. At rest, the label is one plain string, and screen readers announce only the new text.

### 4.4 Outcome (pending → success or failure), D7
Selected by design judgment: Reference A's restraint, plus two details from Reference A+.

| Time (ms) | Success | Failure |
|---|---|---|
| 0–120 | The spinner fades out. | Same. |
| 0–200 | The badge fills with the status color and swells to 108%. | Same, in the failure color. |
| 200–450 | The badge lands at 100%, with at most 3% undershoot. | Same. |
| 120–400 | The check draws itself (stroke). | The cross draws itself, one stroke after the other. |
| 0–360 | The label morphs (§4.3). | Same. |

**Not adopted, with reasons:**

| Effect | Why not |
|---|---|
| Card-wide color wash | A second expressive moment on a routine event (M4); color at that scale competes with content. |
| Expanding ripple and word nudge | Decorative; the 1 px nudge is below perception yet costs a layout-wide animation. |
| Slow outline glow (~1.6 s) | Lingers after the outcome is understood, against brevity. |
| Shake on failure | Reads as blame, against Eulen's voice for errors (`EULEN_VOICE.md` §4.4: plain, never blaming). |

### 4.5 Pending (short waits)
A spinner in the badge and a `motion.pending` shimmer across the status label. Reduced form: a static spinner glyph and the label "…".

### 4.6 Working (long, genuine work)
The one expressive moment the direction allows: a slow light travelling around the border of the surface doing the work. It is a CSS port of the `border-beam` technique (MIT, notice kept; `FRONTEND_TECH_STACK.md` §6.2): a conic gradient masked to the border and animated through a registered custom property, in Eulen's palette (never rainbow). Which surfaces carry it, and whether it moves continuously or in single laps, is D8 (open). It shows only while the work runs, fades out on settle, and is hidden in forced-colors mode. A second concurrent long task shows a plain spinner instead (§2).

### 4.7 Stack
Newer surfaces sit in front. Each step back dims and shrinks per `motion.stack`, and hover or keyboard focus spreads the stack. Swipe-to-dismiss follows the pointer 1:1, carries its release velocity, and goes toward inline-end or down.

### 4.8 Press and toggle
Press: `motion.feedback`, scale to 98% at most, released instantly. Toggle: the thumb or indicator travels on `motion.toggle`. The Gooey indicator for the reasoning dial (`02-direction.md` §8) is the one candidate for a richer toggle: the `liquid-gooey` SVG blur-and-threshold technique, driven by Motion (`FRONTEND_TECH_STACK.md` §6.2).

## 5. Reduced motion

`prefers-reduced-motion: reduce` switches every pattern to its reduced form.

| Pattern | Reduced form |
|---|---|
| Enter / exit | Opacity only, 150 ms; no travel, scale or blur. |
| Change in place / resize | Instant height change. |
| Text morph | Instant swap. |
| Outcome | Instant badge and glyph change; the color still changes and the text still announces. |
| Pending shimmer | Off; static spinner glyph. |
| Working light | Off; a static border in the working color, plus progress text. |
| Stack, toggle | Instant. |

No information depends on motion: every state also has text, a shape (check or cross) and an announcement.

## 6. Performance

- Animate `transform` and `opacity`. Subtle blur follows the D6 limits (§2).
- Add `will-change` only while animating.
- Use one animation engine: Motion (`FRONTEND_TECH_STACK.md` §2.1 rule 2). GSAP, which Reference A uses, is not used.

## 7. Verification

The playground (D11) runs every pattern in English and Arabic, light and dark, and normal and reduced motion. It was reviewed on 2026-11-21, and the values in §3–§4 are final. Performance traces are recorded when the patterns are implemented in production.
