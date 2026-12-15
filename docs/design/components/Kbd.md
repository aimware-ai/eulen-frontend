# Component spec: Kbd

status: approved and built on 2026-12-09 under the founders' delivery assignment of that day (`29-flashcards.md` B12), in `src/components/kbd/`, live in the design playground at `/preview#kbd`.
inputs: `29-flashcards.md` §4.4, §6, B5, B12; `28-flashcards-architecture.md` F15; `components/Button.md` (the drawing style); `components/Badge.md`; 04-type.md; 06-color.md; CLAUDE.md §4.3 ("Shortcuts vs. minimal surface"), §4.4, §5
unknowns: a shortcut made of several keys (⌘ K): no screen needs one yet, so a cap holds one key
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.1.4), WAI-ARIA 1.2 (`aria-keyshortcuts`)

## Purpose and admission

**Used for:** showing the key that does what a control does, inside that control's label: "Show answer `Space`", "Got it `2`", "Next `Enter`". Accelerators are additive and discoverable, never required, and never take room from a touch layout (CLAUDE.md §4.3).
**Not for:** a list of shortcuts (write the keys in text), teaching a key that has no control on screen, a key the student must press to go on (every shortcut has its control).
**Primitive:** a `kbd`, `aria-hidden`. Three study screens need it (B12), so it is a component rather than a style each one draws.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `children` | node | — | the key as printed on a keyboard: "Space", "Enter", "Esc", "1" |
| `className` | string | — | kept beside its own class |

The control that holds it states the same shortcut in `aria-keyshortcuts` ("Space", "Enter", "Escape", "1"), and its own handler presses it: the cap draws a shortcut, it does not make one.

## Anatomy and measurements

At the default text size (rem, so the cap grows with the reader's text size): 22 px tall, at least 22 px wide, so one key is a square; 5 px inline padding; a 1 px `color.border.control` border on `color.fill`, the link radius; the caption size at weight 600, line height 1, tabular digits. It sits after the label, separated by a space, and takes `color.text.secondary`.

## Direction and language

Keys keep their keyboard names in either language: the legends printed on the keys are the same on an Arabic keyboard, and the shortcut is read by physical key (`KeyboardEvent.code`, F15). The cap isolates its text left to right, so "Esc" never reorders inside an Arabic label, and moves with the label in the row (it mirrors by place, never by its letters). Digits are Western, as printed on the key.

## Color

| Part | Token |
|---|---|
| Ground | `color.fill` |
| Edge | `color.border.control` |
| Text | `color.text.secondary` |

Inside a filled button the cap keeps its own ground and text, so it reads as a key on any variant. **Forced colors:** `Canvas` ground, `CanvasText` edge and text.

## States

None of its own: it is part of its control's label, and is disabled, pressed or busy with it. Where a pointer is coarse and nothing hovers (`(hover: none) and (pointer: coarse)`: a phone or tablet without a keyboard) it is not drawn at all; the control's words carry the meaning alone.

## Sound

None. The control it sits in sounds as its own job does (15-sound.md §4).

## Accessibility contract

- **Hidden from assistive technology** (`aria-hidden`): the control announces its shortcut from `aria-keyshortcuts`, so a screen reader hears it once, in the reader's own words, and the control's accessible name stays its visible words with the key (WCAG 2.5.3 is kept: the name contains the label).
- **Never the only way:** every shortcut has a visible control with a 44 px target. Shortcuts are single keys, ignored while focus is in a text field (Enter to Check excepted), and never override a screen reader's keys (WCAG 2.1.4; `29-flashcards.md` §13).
- **Contrast:** the same pairing as code comments on code's surface (`color.text.secondary` on `color.fill`, 06-color.md); the edge is decorative, the words carry the key. Measured in the visual-QA matrix.

## Tests

`Kbd.test.tsx`: a `kbd` hidden from assistive technology, its class kept beside a caller's. The playground section is covered by the playground's axe pass in both languages (`e2e/surfaces.spec.ts`, `appearance.spec.ts`).

## Owner and version introduced

Introduced on 2026-12-09 with Flashcards (B12); owned by the frontend design system.
