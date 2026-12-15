# Component spec: Toast

status: approved 2026-11-21 (founder approval of the final specifications; D1, D8 and D9 decided). Implemented (`src/components/toast/`, live in the design playground at `/preview#toast`); see §Implementation.
inputs: 12-design-system.md, 09-motion.md, 15-sound.md, research/2026-11-21-toast-motion-sound-study.md, FRONTEND_TECH_STACK.md §4.3, Base UI Toast documentation (v1.9.0), CLAUDE.md §4–§6
unknowns: none. Color and type values are in 06-color.md and 04-type.md, layout in 05-layout.md, interaction in 08-interaction.md.
grounding: HIG-PRINCIPLES, HIG-MOTION, WCAG 2.2 (2.2.1, 2.5.8, 4.1.3)

## Purpose and admission
**Used in:** feedback after an action ("Saved", "Copied"); async work that resolves (export, upload processing); the outcome of a long job that finishes while the student works elsewhere; failures that come with a next step.
**Not for:** field validation (show it beside the field), blocking confirmations (use a dialog), or messages that must stay on screen (use a banner).
**Primitive:** Base UI Toast (decided, D1, replacing Sonner): a manager callable from anywhere, one live region per toaster, priority for urgent messages, swipe, and F6 to reach the stack. These were observed working well in the study (§3).
**Why a component:** required by the design language. It is the reference implementation of change in place, the outcome motion and outcome sounds.

**Recreated from the study** (behavior and choreography, re-specified; no code copied): the in-place story pending → processing → resolved, the stack with hover/focus spread, the loading shimmer, the outcome badge with the check draw, and the changed-words morph.
**Deliberately different from the reference:** logical positions and swipe directions (RTL-safe); a 44 × 44 px close target; text slots with `dir="auto"`; no card wash, ripple, nudge, glow or shake; failure toasts that persist; Eulen tokens and palette, not the reference's look.

## Anatomy
| Part | Description | Tokens |
|---|---|---|
| Card | a surface floating above content, hairline border, soft shadow (it floats, `02-direction.md` §6, item 3) | `color.background`, `color.border.hairline`, `elevation.float`, `radius.card` |
| Status badge | a circle at inline-start: an icon by default, a spinner while pending, a check or cross on outcome | `color.status.*`, `toast.badge.size` |
| Title | one line, wraps when needed; while pending, it rests in `color.text.secondary` under the pending shimmer (`09-motion.md` §4.5), and settles to `color.text.primary` with the outcome | type role `label.strong` (04) |
| Description | optional, quieter | type role `body.small` |
| Action | optional single action ("Retry", "Open") | an outline `Button`, size `sm` (`components/Button.md`) |
| Close | a small glyph at block-start inline-end, with a 44 × 44 px hit area | `color.text.secondary` |
| Reference ID | failures only: the failing response's `X-Correlation-ID` (`FRONTEND_TECH_STACK.md` §4.1), small and copyable, in a secondary position (D9) | type role `caption` (04) |

## API (proposed)
| Call / prop | Type | Default | Intent |
|---|---|---|---|
| `toast(input)` | `string \| ToastInput` → id | — | Show a toast (`status: 'idle'`). |
| `toast.pending(input)` | → id | — | Show a pending toast; it never times out. |
| `toast.update(id, input)` | void | — | Change a toast in place; this is the only way to show an outcome for something already shown. |
| `toast.promise(promise, messages)` | Promise | — | Pending, then success or failure. |
| `toast.dismiss(id?)` | void | — | Close one toast, or all. |
| `ToastInput.id` | string | generated | A stable id for the same event on the same thing (for example, an export's failure keyed by the export's id). Showing it again updates the existing toast in place instead of stacking a new one (D9). |
| `ToastInput.status` | `'idle' \| 'pending' \| 'success' \| 'failure'` | `'idle'` | From the shared state model (12 §2). Toasts have no `working` state: long jobs show their progress on their own surface (D8). |
| `ToastInput.title` / `.description` | message key with values | — | Whole-message keys, or backend copy (FRONTEND_TECH_STACK §4.3). |
| `ToastInput.descriptionLanguage` | `"en"` \| `"ar"` | — | The description's language when it may differ from the interface's (the backend writes its messages in the account's language). The description then carries that `lang` and direction, isolated; without it, it resolves its own direction (`dir="auto"`). |
| `ToastInput.action` | `{ label, onAction }` | — | At most one action. |
| `ToastInput.sound` | `'auto' \| 'silent'` | `'auto'` | `auto` plays the cue for what the toast reports (15 §4); `silent` for a toast that repeats what a control on screen already sounded. |
| `<Toaster position>` | `'block-end inline-end' \| 'block-end center'` | `'block-end inline-end'` | Logical positions only. |
| `<Toaster limit>` | number | 3 | Older toasts wait out of sight. |

## States
| Status | Trigger | Visual | Timing | Sound (`auto`) |
|---|---|---|---|---|
| idle | `toast()` | default icon in the badge | closes after 5 s (paused while hovered or focused) | none |
| pending | `toast.pending()` or a promise | spinner badge, title shimmer | never closes on its own | `loading`, subtle |
| success | update or promise resolve | badge fills and the check draws; changed words morph | closes 5 s after it settles | `success`, subtle |
| failure | update or promise reject | badge fills and the cross draws; changed words morph; next step; copyable reference ID | **stays until the student dismisses it or the failure is resolved (D9); never closes on a timer.** A retry that succeeds turns it into a success in place, which then closes 5 s after it settles. | `error`, subtle |

All attributes are rendered as `data-status`. Failure toasts use Base UI Toast's `timeout: 0` and `priority: 'high'`.

**Long jobs (D8).** Deep research runs and Council sessions show their progress on their own surface, never in a toast. When one finishes while the student is elsewhere, its outcome arrives as a `success` or `failure` toast with an "Open" action.

## Motion
| Moment | Pattern (09 §4) | Tokens | Reduced form |
|---|---|---|---|
| Appear | enter, from block-end at inline-end | `motion.enter` | opacity 150 ms |
| Leave | exit | `motion.exit` | opacity 150 ms |
| Stack depth | stack | `motion.stack` | instant |
| Hover/focus spread | stack | `motion.stack` | instant |
| Pending | pending: the title's shimmer runs until the work settles (`data-shimmer="loop"`: the toast answers the student's own action) | `motion.pending` | the ring spinner held still; the title still, in `color.text.secondary` |
| Resolve | outcome | `motion.outcome` | instant badge and glyph change |
| Text change | text morph (changed words only) | `motion.text` | instant swap |
| Height change | change in place / resize | `motion.resize` | instant |
| Swipe dismiss | follows the pointer 1:1, releases with its velocity, toward inline-end or block-end | — | dismiss without travel |

## Sound
Only through `cue()` from the sound provider (15 §4–§5): `loading` when work starts, `success` or `error` when it settles, all subtle; an idle toast adds none, because the control that raised it already sounded. Dismissing a toast with its close button is `close`, subtle; closing on its timer is silent. Copying the reference is `success`, subtle. A toast never sounds twice for the same state, even if it re-renders or a second toaster mounts.

## Accessibility contract
- **Region:** the toaster is a labeled region ("Notifications", localized) with a polite live region. Failures are announced urgently, through Base UI Toast's `priority: 'high'`.
- **Each toast:** a non-modal dialog, labeled by its title and described by its description. Old words in a morph are hidden from assistive technology, and at rest the title is one plain string.
- **Keyboard:** F6 moves focus to the stack, which spreads it. Tab moves through toasts and their action and close. Escape dismisses the focused toast. Focus is always visible.
- **Timing:** a toast may close on a timer only when what it says stays available elsewhere, for example because the outcome is shown in place `[S:WCAG 2.2.1]` (the W3C Understanding text uses a toast as its example). Timers also pause while the stack is hovered or focused, but only as a convenience: pausing only under hover or focus is not an acceptable mechanism on its own `[S:WCAG 2.2.2]`. Failure toasts never close on a timer (D9), so a failure cannot disappear before the student has read it or acted on it.
- **Targets:** close and action are at least 44 × 44 px. A close button is never in the tab order while it is invisible: it is revealed on focus within the toast, or always shown on touch devices.
- **Forced colors:** the card has a border, and badges keep their shape (check, cross).
- **Large text:** the card grows in height, and the title and description wrap without truncating.

## RTL
The position is logical (inline-end means bottom-left in Arabic). The badge sits at inline-start, close at inline-end, and swipe goes toward inline-end. Every text slot sets `dir="auto"`, so mixed English and Arabic resolve per block (the reference's ".Stays until you close it" defect, study §3). Text morphs split on spaces and stagger in reading order.

## Copy
Backend `message` is shown when present. Stream and HTTP error codes map to catalog keys in both languages (FRONTEND_TECH_STACK §4.2–§4.3). Status text is in user terms (`CLAUDE.md` §4.3). No internal disclosure (`CLAUDE.md` §6, item 1).

## Variants verified
| Variant | Light | Dark | More contrast | Reduced motion | RTL | 200% text |
|---|---|---|---|---|---|---|
| idle / pending / success / failure | e2e exact colors and axe (all three browsers), Chromium screenshot | e2e exact colors and axe (all three browsers), Chromium screenshot | light and dark: e2e exact colors and axe (all three browsers), Chromium screenshot | e2e (all three browsers) and Chromium | e2e position and labels (all three browsers), Chromium screenshot | not yet |

Forced colors: Chromium screenshot. Accessibility scans (axe, WCAG 2.2 AA, including color contrast) pass in all four appearances, in English and Arabic, collapsed and expanded, in Chromium, Firefox and WebKit (`e2e/appearance.spec.ts`). Each appearance is chosen by the preview's controls with the device set to the opposite, so the checked colors come from the controls alone. The appearance is set on `<html>` as `data-appearance` (light or dark) and `data-contrast` (standard or more), which override the device; where they are absent, the device decides (`src/styles/tokens-color.css`). The full `visual-qa` matrix (200% text, visual baselines) runs when the baselines are added.

## Visual baseline
Not yet committed: the founders review the preview first. Review screenshots were taken on 2026-11-29.

## Implementation (2026-11-29)

**Files.** `src/components/toast/toast.ts` (the `toast()` API over a Base UI toast manager), `Toaster.tsx` (the stack and the card), `StatusBadge.tsx`, `toast.css`; the reference is the shared `src/components/reference-id/` (`ReferenceId`, `reference-id.css`); the text morph is the shared `src/components/morph-text/` (`MorphText`, whose `shimmer` prop marks the drawn words, never the announced copy, and `morph-text.css`); the shimmer itself is the shared `src/styles/shimmer.css`. Strings are in `src/lib/i18n/messages.ts` in both languages. Design values come from `src/styles/tokens.css`, a hand-written subset of 04, 06 and 09 that the Phase Two token module replaces.

**Base UI 1.9.0 behavior, confirmed against the installed version** (`FRONTEND_TECH_STACK.md` §3.10 asked for this):
- The viewport is a `region` with a polite live region; Eulen labels it "Notifications" / "الإشعارات".
- A failure (`priority: 'high'`) renders as an `alertdialog` and is announced through a separate `role="alert"` element; other toasts are `dialog`s announced politely.
- Until the reader moves into the stack (F6), Base UI keeps each toast and its close button `aria-hidden`, so screen readers hear the announcement and reach the controls through the region. F6 focuses the region, spreads the stack and exposes every control.
- Timers pause while the stack is hovered (end-to-end test).
- Showing an existing id updates that toast in place; an update that leaves out a field clears it (a retry's "Try again" disappears on success).

**Sound.** `toast()`, `toast.update()` and `toast.promise()` ask for `cue('loading')`, `cue('success')` or `cue('error')` (subtle) when a toast reaches that state, unless `sound: 'silent'`; idle toasts make no sound. The decision is made in the toast API, not while rendering, and remembered per toast id until the toast is removed, so a toast never sounds twice for the same outcome: not on re-render, not when the same failure is shown again, not when a second toaster mounts.

**Before the stack is drawn.** The app draws its toaster once the page is idle (`src/routes/__root.tsx`). A toast raised before then is held by the toast manager and shown, in order, as soon as a toaster listens (`toast.ts`, `heldUntilShown`): nothing raised early is lost. A new attempt (pending, then failure again) is a new outcome and sounds again. Whether a requested cue plays is decided by the sound module (`15-sound.md` §5).

**Notes:**
- **Text morph**: changed words animate in; outgoing words are replaced at once rather than fading out.
- **Close** is always visible, which the accessibility contract allows; Base UI keeps it out of the accessibility tree until the stack is entered.
- **Card radius, spacing and shadow** are `05-layout.md`'s (§3, §4).
- **Fonts** load with `font-display: swap` and metric-matched fallbacks (04-type §4).

**Action.** The action is the family's outline `Button` at size `sm`, rendered through Base UI's `Toast.Action`, so it has the same press, colors, focus ring and 44 px target as every other button.

**Tests.** `Toaster.test.tsx`, `toast.sound.test.ts`, `src/components/morph-text/MorphText.test.tsx` and `src/lib/i18n/messages.test.ts` (Vitest, jsdom); `e2e/toast.spec.ts` (Playwright with axe) and `e2e/sound.spec.ts` (cues synthesized through each browser's Web Audio), in Chromium, Firefox and WebKit.

## Owner and version introduced
Introduced on 2026-11-29 as the reference component; owned by the frontend design system.
