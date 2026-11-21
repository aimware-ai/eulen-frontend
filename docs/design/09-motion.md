status: draft — proposed 2026-11-21 for founder review. Not implemented. Values marked "to tune" are validated in the review prototype before they become tokens.
inputs: 01-brief.md, 02-direction.md, research/2026-11-21-toast-motion-sound-study.md, FRONTEND_TECH_STACK.md, CLAUDE.md §4.4
unknowns: final values (they need an interactive prototype, judged by eye on real devices); performance cost of small blurs on low-end Android; how much motion students find calming as opposed to distracting (needs testing)
grounding: HIG-MOTION, HIG-PRINCIPLES, WWDC18-803*, WCAG 2.2.2, WCAG 2.3.1

# Eulen motion language

Motion in Eulen confirms; it does not perform (`02-direction.md`). This document sets the rules every component follows, the tokens they draw from, and the shared choreography patterns, so a button, a toast and a research card that do the same thing move the same way.

## 1. Principles

| # | Principle | Test |
|---|---|---|
| M1 | **Every animation has a job:** orientation, causality, feedback or status `[D:HIG-MOTION]`. An animation with no job is deleted. | Each entry in a component spec names its job. |
| M2 | **Change in place.** A thing that changes state transforms where it is (a pending toast becomes its outcome, a "Save" button becomes "Saved"). It is never replaced by a new element appearing elsewhere. | No outcome is shown by removing one element and adding another in a different place. |
| M3 | **Only what changed moves.** Words both texts share stay still; only changed words cross-fade. The same goes for icons, numbers and layout. | Shared words in a label swap have no transition. |
| M4 | **Effort is visible; outcomes are brief.** The expressive budget is spent on waiting for real work, never on celebrating routine results. | No outcome effect runs longer than 450 ms. Effects that span the whole surface play only while work is in progress. |
| M5 | **Calm physics.** Ease out to enter, ease in to leave, and leave faster than you arrive. Springs are critically damped, except one small "landing" on an outcome badge. No shakes, no bounces from rest. | Exit is ≤ 70% of enter. Overshoot is ≤ 4%, and only on outcome badges. |
| M6 | **Direction follows the document.** Every spatial motion (entering from, swiping away, a sweep's origin) is written in logical terms (inline-start, inline-end), so it mirrors in Arabic. | Run each animation in RTL; it mirrors with no code change. |
| M7 | **Never wait on motion.** Input is accepted during every animation, and any animation can be interrupted and retargeted from its current value. | Clicking mid-animation acts at once; nothing jumps. |
| M8 | **Every animation has a reduced form** that keeps the information but removes the travel (§5). | The reduced-motion pass shows the same states, with opacity changes or instant swaps. |

## 2. Budgets

| Budget | Rule |
|---|---|
| Frequency | Interactions that repeat often (typing, list navigation, each streamed token) get no decorative motion `[D:HIG-MOTION]`. |
| Concurrency | At most one expressive effect on screen at a time. Long-work treatments (§4.6) are never shown on two surfaces at once; the second shows a quiet spinner. |
| Duration | Feedback ≤ 200 ms. Surface enter ≤ 350 ms. Outcome ≤ 450 ms. Any looping effect runs only while its work is in progress, and ≥ 5 s loops need a pause path `[S:WCAG 2.2.2]` (stopping the work counts). |
| Flashing | Nothing flashes more than 3 times per second `[S:WCAG 2.3.1]`. |

## 3. Tokens (named by job)

Values are proposals, informed by the measured Morphin timings (study §3–§5) and moved toward calm. They live in one typed token module that generates CSS custom properties and Motion transition objects (`12-design-system.md` §6).

| Token | Job | Proposed value (to tune) | Morphin reference |
|---|---|---|---|
| `motion.feedback` | press, hover, focus, small color and opacity changes | 120 ms, ease-out | `highlight` 120 in / 120 out |
| `motion.text` | a label or status line changing words | out 150 ms, in 200 ms starting 60 ms later; 40 ms between words, at most 4 words staggered | text 150 ms; Max: 340 out, 440 in, 80 ms between words |
| `motion.icon` | an icon or glyph swapping | 200 ms cross-fade, scale 0.8 → 1 | icon 250 ms, scale 0.25 |
| `motion.resize` | a surface changing height or width | 240 ms, strong ease-out | resize 240 ms |
| `motion.enter` | a surface appearing (toast, menu, sheet, dialog) | 320 ms, strong ease-out; travel 12 px from inline-end or below, scale 0.98 → 1 | 350 ms, 48 px, 0.97 |
| `motion.exit` | a surface leaving | 200 ms, ease-in; travel 8 px, opacity to 0 | 250 ms, 16 px |
| `motion.outcome` | a pending state resolving to success or failure (§4.4) | 450 ms in total | core: 150–200 ms swap; Max: ~950 ms badge plus a ~2.6 s card effect |
| `motion.pending` | a shimmer across a status label while waiting | 2,000 ms loop, linear | shimmer 2 s |
| `motion.working` | the long-work border treatment (§4.6) | loop paced at about 3 s per lap; fades out over 300 ms on settle | `border-beam`, fades on settle |
| `motion.stack` | stacked surfaces dimming and stepping back | 320 ms; each depth −8% opacity, scale −3% | 350 ms, one step per depth |
| `motion.toggle` | a thumb or indicator travelling (switch, segmented control, the reasoning dial) | 300 ms; overshoot ≤ 1 px, then land | 350 ms, cubic-bezier(0.34, 1.35, 0.64, 1), 1 px overshoot |

Easing tokens: `ease.out-strong` cubic-bezier(0.22, 1, 0.36, 1) (the Morphin core curve) for enter and resize; `ease.out` for feedback; `ease.in` cubic-bezier(0.4, 0, 1, 1) for exit; `ease.linear` for progress and loops only.

## 4. Choreography patterns

Each pattern is reused by every component that does the same job (application map: `12-design-system.md` §7).

### 4.1 Enter and exit
A surface enters from the edge it belongs to: a toast from below in its corner, a menu from its trigger, a sheet from its edge. It leaves the same way, faster. Opacity, transform and (pending decision D6) a blur of at most 2 px are animated. Layout properties are never animated.

### 4.2 Change in place
A pending element keeps its box. Its badge and label change, and if its height changes, it eases to the new height on `motion.resize`. Applies to toasts, async buttons, attachment chips, research cards and save indicators.

### 4.3 Text morph (only the changed words)
1. Split the old and new text into words, **by spaces only**: Arabic letters are never split, because splitting breaks letter joining.
2. Shared words stay; changed words cross-fade on `motion.text`. Outgoing words fade out, optionally blurring to 2 px (D6), and are hidden from assistive technology. Incoming words fade in 60 ms later, staggered by 40 ms, in reading order (right to left in Arabic).
3. At rest the label is one plain string, and screen readers announce only the new text.

Morphin Max (measured): 343–683 ms out, 439–962 ms in, 80 ms stagger, 3 px blur. Eulen halves the duration and lowers the blur.

### 4.4 Outcome (pending → success or failure)
Adopted from the core toast's restraint, plus two Max details:

| Time (ms, to tune) | Success | Failure |
|---|---|---|
| 0–120 | The spinner fades out. | Same. |
| 0–200 | The badge fills with the status color and swells to 108%. | Same, in the failure color. |
| 200–450 | The badge settles to 100%, with at most 3% undershoot. | Same. |
| 120–400 | The check draws itself (stroke). | The cross draws itself, one stroke after the other. |
| 0–360 | The label morphs (§4.3). | Same. |

**Deliberately not adopted from Max:** the card-wide color wash (bloom), the expanding ripple (wave), the word nudge, the slow outline glow and the failure shake. Each is a second expressive moment on a routine event (M4). The shake also reads as blame, against Eulen's voice for errors (`EULEN_VOICE.md` §4.4: "plain, honest, humor-free, never blaming").

### 4.5 Pending (short waits)
While waiting for under about 2 s or for unknown work: a spinner in the badge and a `motion.pending` shimmer across the status label. Reduced form: a static spinner glyph and the label "…".

### 4.6 Working (long, genuine work)
The only expressive moment the direction allows: a slow light travelling around the border of the surface doing the work. It is reserved for deep research, agent tasks and file processing, and is a CSS port of the `border-beam` technique in Eulen's palette, never rainbow (`FRONTEND_TECH_STACK.md` §6.2). It shows only while the work runs, fades out on `motion.working` when the work settles, and hides in forced-colors mode. A second concurrent long task shows a plain spinner instead (§2).

### 4.7 Stack
Newer surfaces sit in front. Each step back dims and shrinks per `motion.stack`, and hover or keyboard focus spreads the stack. Swipe-to-dismiss follows the document direction: toward inline-end, or down.

### 4.8 Press and toggle
Press: `motion.feedback`, scale to 98% at most, released instantly on pointer-up. Toggle: the thumb or indicator travels on `motion.toggle`. The Gooey morphing indicator for the reasoning dial (`02-direction.md` §8) is the one candidate for a richer toggle, built on Motion.

## 5. Reduced motion

`prefers-reduced-motion: reduce`, or the in-app override (D10), switches every pattern to its reduced form:

| Pattern | Reduced form |
|---|---|
| Enter / exit | Opacity only, 150 ms, no travel, scale or blur. |
| Change in place / resize | Instant height change. |
| Text morph | Instant swap. |
| Outcome | Instant badge and glyph change (as in the core toast's reduced mode). The color still changes, and the text still announces. |
| Pending shimmer | Off. Static spinner glyph. |
| Working beam | Off. A static border in the working color, plus progress text. |
| Stack | Instant positions. |
| Toggle | Instant. |

The information never depends on motion: every state also has text, a shape change (check or cross) and an announcement.

## 6. Performance

- Animate `transform` and `opacity`. Small blurs (≤ 2 px, on elements under about 400 × 120 px) are pending decision D6 and must pass a performance trace on a low-end Android device first.
- Add `will-change` only on elements about to animate, and remove it after.
- Use one animation engine: Motion (`FRONTEND_TECH_STACK.md` §2.1 rule 2). GSAP, as used by Morphin, is not used.

## 7. Verification (once approved)

The review prototype runs each pattern in English and Arabic, light and dark, normal and reduced motion. A performance trace is recorded per pattern. Values that change in review are updated here before they become tokens.
