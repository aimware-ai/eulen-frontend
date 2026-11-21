status: draft — proposed 2026-11-21 for founder review. Not implemented. Nothing in this folder may be coded until the decisions in §9 are made.
inputs: 01-brief.md, 02-direction.md (accepted), 09-motion.md, 15-sound.md, components/Toast.md, research/2026-11-21-toast-motion-sound-study.md, FRONTEND_TECH_STACK.md, CLAUDE.md
unknowns: color values, including the status and evidence colors (06-color.md, not yet written); type scale and faces (04-type.md, not yet written); the IA and screen inventory (03-ia-map.md, not yet written)
grounding: HIG-PRINCIPLES, HIG-COLOR, HIG-MOTION, WWDC26-250

# Eulen design system: foundation and behavioral language

Eulen's components are built for Eulen, not adopted from a library. What makes them one family is a shared **behavioral language**: the same states, the same choreography, the same sounds and the same tokens, applied with the same restraint everywhere. This document defines that language. `09-motion.md` and `15-sound.md` detail two of its channels, and `components/Toast.md` is the first component specified in it.

**How this was derived.** Libraries were studied hands-on: Morphin's Toast and Toast Max, Cuelume, and earlier the 14 libraries in `FRONTEND_TECH_STACK.md` §6.2. Their patterns were then filtered through Eulen's accepted direction, "Quiet Editorial": calm, trustworthy, approachable; motion that confirms rather than performs; one expressive moment, reserved for genuine work. Patterns that passed were rewritten in Eulen's terms; patterns that failed are recorded with the reason.

## 1. Language principles

| # | Principle | What it means in practice |
|---|---|---|
| L1 | **One state vocabulary.** | Every surface that does work speaks the same states (§2), with the same names in code, copy, motion and sound. |
| L2 | **Change in place.** | Something that changes transforms where it is. A pending toast, button or card becomes its outcome; it is never swapped for a new element elsewhere. |
| L3 | **Only what changed moves.** | Shared words, icons and layout stay still; only the difference animates. |
| L4 | **Three channels, never one.** | Every state change is visible, announced in text to assistive technology, and (within the sound budget) heard. Removing any one channel loses no information. |
| L5 | **Spend expression on genuine work.** | The single expressive moment is a long job in progress. Outcomes are brief and clear. Nothing celebrates routine. |
| L6 | **Color has one meaning each.** | The accent means evidence (`02-direction.md`). Status colors mean status, and are always backed by shape (check, cross) and words. |
| L7 | **Direction-aware by construction.** | Every spatial rule is written in logical terms (inline-start or inline-end, block-start or block-end), so Arabic mirrors without special cases. |
| L8 | **Quiet in shared spaces.** | Interaction chatter (taps, typing, menus) is silent. Sound is for outcomes the student was waiting for. |
| L9 | **Same job, same component, same tokens.** | Tokens are named by job (`motion.enter`, `cue.success`, `color.status.failure`), never by value. Two things that look alike behave alike `[D:WWDC26-250]`. |
| L10 | **Every state is designed.** | Empty, loading, partial, error, offline, over-limit and success are specified for every surface (`CLAUDE.md` §4.1). |

## 2. The shared state model

All async and status-bearing components use this vocabulary, as a typed `status` prop rendered as `data-status`.

| Status | Meaning | Visual | Text / announcement | Motion | Sound |
|---|---|---|---|---|---|
| `idle` | nothing in progress | default | — | — | — |
| `pending` | short or unknown wait, over ~1 s (`CLAUDE.md` §4.2) | spinner in the status badge; shimmer on the status label | label in the progressive form ("Saving…"); polite announcement only if the student started it | `motion.pending` (09 §4.5) | none |
| `working` | a long, genuine job: over ~10 s, or a task type (deep research, agent task, file processing) | working border treatment; determinate progress where the backend reports it; a cancel action | progress in user terms ("Reading your file"; `CLAUDE.md` §4.3), announced politely at start and end | `motion.working` (09 §4.6), one surface at a time | `processing`, subtle, when started by the student (15 §4) |
| `success` | finished well | badge fills with the success color; the check draws | label in the past tense; polite announcement | `motion.outcome` (09 §4.4) | `success`, within budget |
| `failure` | did not finish; the student can act | badge fills with the failure color; the cross draws; a next step is shown | plain-language message with a concrete next step; a copyable reference ID in a secondary position (`CLAUDE.md` §4.3); urgent announcement | `motion.outcome`, no shake | `failure`, within budget |
| `attention` *(reserved)* | Eulen needs an answer to continue | to design when first needed | — | — | `attention` (reserved) |

Transitions: `idle → pending → success | failure`, with `pending → working` once the wait crosses the threshold or the job is a task type. Every transition follows L2 and L3.

## 3. Feedback ladder (Nielsen's budgets in `CLAUDE.md` §4.2)

| Elapsed | Response |
|---|---|
| ≤ 100 ms | Press feedback on the control (`motion.feedback`). |
| > 1 s | `pending`, shown in place. |
| > 10 s, or a known long job | `working`: determinate progress where possible, the student can keep working, and a cancel action. |
| Settled | `success` or `failure`, changed in place, with the outcome motion and a budgeted sound. |

## 4. Expressive budget

- **One** expressive treatment is allowed: `working`, on one surface at a time.
- Outcome effects stay within 450 ms, on the badge and label only.
- Rejected from the study, with reasons: card-wide color washes, ripples, word nudges and slow outline glows (a second expressive moment on routine events), and shakes (they read as blame). See `09-motion.md` §4.4.

## 5. Channels

- **Visual:** state carried by shape and words as well as color (passes the grayscale test, `02-direction.md` §10).
- **Text:** a live region per surface family (toasts share one), polite by default, urgent for failures. Text is backend copy where the backend supplies it (`FRONTEND_TECH_STACK.md` §4.3).
- **Motion:** `09-motion.md`.
- **Sound:** `15-sound.md`.

## 6. Token architecture

Three tiers, per `design-system-architecture`:

| Tier | Example | Who may use it |
|---|---|---|
| Primitive | `--paper-50`, `--ms-320`, a sine-glide recipe | only the semantic tier |
| Semantic (by job) | `--color-status-success`, `motion.enter`, `cue.success` | components |
| Component | `--toast-badge-size`, `toast.outcome` | that component only |

**Families:** color (06, pending), type (04, pending), space, radius, elevation, motion (09) and sound (15). One typed TypeScript module is the source of truth. A build step emits CSS custom properties and Tailwind v4 `@theme` entries, Motion transition objects for motion, and recipe data for sound (`FRONTEND_TECH_STACK.md` §3.3).

**Theming axes**, each expressed in tokens only, never in component code: appearance (light, dark), contrast (more), forced colors, direction (LTR, RTL), motion (system reduced motion, and decision D10) and sound (on or off).

**Rule:** components contain no raw colors, durations, easings, sizes or sound parameters, enforced by lint once code exists.

## 7. Component conventions

1. **Primitives:** Base UI only (`FRONTEND_TECH_STACK.md` §2.1).
2. **Status:** components that do work take `status` (the §2 union) or a promise, and render `data-status`. They never invent their own state names.
3. **Motion:** only through tokens and the shared patterns in `09-motion.md` §4. Each component spec lists every animation with its job, pattern, tokens and reduced form.
4. **Sound:** only through `useCue()`. Each spec lists its cues, or states "silent".
5. **Text:** every text slot sets `dir="auto"`. Labels are whole-message keys (`CLAUDE.md` §5). Text morphs split on spaces only, never inside Arabic words.
6. **Layout:** logical properties only. Targets are at least 44 × 44 px; a small visible glyph gets an extended hit area.
7. **Accessibility:** each spec carries an accessibility contract: role, name, live-region behavior, keyboard map and focus, forced colors, large text (`CLAUDE.md` §4.4).

**Spec template** for every component: anatomy · states (from §2) · behavior · motion table · sound mapping · accessibility contract · RTL notes · copy keys · open items.

## 8. Application map: the language beyond the toast

| Component | States used | Patterns | Sound |
|---|---|---|---|
| Toast | all | enter/exit, change in place, text morph, outcome, pending, working (task toasts), stack | per budget (`components/Toast.md`) |
| Async button (Save, Export, Send) | pending, success, failure | press, change in place (spinner replaces the icon), text morph ("Export" → "Exporting…" → "Exported"), outcome on the icon | silent unless it starts a long job |
| Deep research / agent task card | working, success, failure | working treatment, determinate progress, outcome, text morph on the status line | `processing` on start; `success` / `failure` on finish |
| Attachment chip | pending, working, success, failure | change in place, outcome on the chip icon, retry on failure | `success` / `failure`, subtle, when processing takes over 10 s |
| Writer autosave indicator | pending, success, failure | text morph only ("Saving…" → "Saved") | silent (too frequent) |
| Chat status line ("Searching sources") | pending, working | pending shimmer, text morph between status phrases | silent |
| Chat answer completion | success | none beyond the streamed text settling | silent (decision D3) |
| Usage meter / counters | idle | a number morph on `motion.text` (only changed digits move) | silent |
| Dialog, sheet, menu | idle | enter/exit from their origin, faster exit | silent |
| Switch, checkbox, segmented control, reasoning dial | idle (selected / unselected) | press, toggle (Gooey indicator candidate for the dial) | silent |
| Inline citation / source chip | idle | feedback highlight in the evidence accent | silent |
| Limits and connectivity banners | failure | enter in place; no shake | silent |

## 9. Decision register

### Decided by the founders
- Design direction "Quiet Editorial" (2026-11-21).
- Technology stack (2026-11-21).
- Study and recreate libraries; never buy them or depend on them (2026-11-21).
- Sounds on by default, with a clear setting to turn them off (direction given 2026-11-21; its budget and storage are D3 and D4).
- Continue documenting Morphin Max (2026-11-21).

### Recommendations (adopted unless you object)
- Language principles L1–L10, the state model (§2), the feedback ladder (§3) and the expressive budget (§4).
- Motion principles M1–M8, the pattern library and the reduced-motion forms (`09-motion.md`).
- Sound principles S1–S6 and the cue palette structure (`15-sound.md`).
- Token architecture and component conventions (§6, §7), and the application map (§8).

### Needs your approval before implementation

| # | Decision | Recommendation | Why it needs you |
|---|---|---|---|
| D1 | Toast foundation | **Base UI Toast**, replacing Sonner in the stack | Changes the approved stack (`FRONTEND_TECH_STACK.md` §3.10). It is the primitive layer we already use, and Morphin proves it supports this design. |
| D2 | Sound engine | **Option C:** own a sound module based on Cuelume's MIT engine, with Eulen's palette; propose a custom-palette API upstream | An architectural addition and a new entry in `FRONTEND_TECH_STACK.md` (`15-sound.md` §6). |
| D3 | Sound budget | Outcomes of long work only; chat answers, taps and validation errors silent; silent while the tab is hidden | Product behavior for every student. |
| D4 | Sound preference storage | A `sounds_enabled` field on `PATCH /v1/me/preferences`, built by a subagent under `CLAUDE.md` §1.3, with a device-level fallback before sign-in | A backend contract and database change. |
| D5 | Sound palette | Design from the measured morphin.dev glide reference, then choose by ear in the audition prototype | Identity, judged by ear. |
| D6 | Small blurs in motion | Allow ≤ 2 px on small elements (enter, text morph), subject to a performance trace | It bends a general rule (`motion-design`: never animate blur) for the look you liked. |
| D7 | Outcome effects | Adopt badge fill, check/cross draw and the changed-words morph; reject the wash, ripple, nudge, glow and shake | Defines the product's character. |
| D8 | Working treatment scope | Deep research, agent tasks and file processing only; one surface at a time | The single expressive moment, so where it appears matters. |
| D9 | Failure toasts | Stay until dismissed (no auto-close) when they carry a next step | Behavior on error, a peak moment (`CLAUDE.md` §4.2). |
| D10 | In-app "Reduce motion" setting | Not in the first release; follow the system setting | Adds a setting (Hick, parsimony). Revisit after testing. |
| D11 | Review prototype | Build a non-production prototype (motion patterns in EN/AR, light/dark, reduced motion, plus the sound audition) before any token values are locked | It is code, even though it is not product code. |

## 10. Order of work once approved

1. Decisions D1–D11.
2. The review prototype (D11); values in `09-motion.md` and `15-sound.md` updated from it.
3. `06-color.md` and `04-type.md`, which supply the color and type families.
4. The token module and generated CSS: the first production code.
5. Toast, as the reference component, via the full workflow in `CLAUDE.md` §10.
6. Async button, attachment chip and research card, each reusing the same patterns.
