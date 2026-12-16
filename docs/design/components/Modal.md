# Component spec: Modal

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-03), in `src/components/modal/`, live in the design playground at `/preview#modal`.
inputs: founder instruction of 2026-12-03; `research/2026-12-03-data-table-modal-study.md`; `components/Button.md`, `Input.md`, `Select.md`, `Toast.md`; 06-color.md §4; 09-motion.md §2–§5; 15-sound.md §4; CLAUDE.md §4–§6
unknowns: which product flows open a modal (03-ia-map.md); the blur backdrop's cost on a low-end Android phone (09-motion.md §2 asks for a trace there)
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.10, 1.4.11, 2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.5.8, 4.1.2), WAI-ARIA dialog and alertdialog, HIG-MATERIALS

## Purpose and admission

**Used for:** a focused task that needs the page set aside (a short form), content read on its own (a guide), and a confirmation of an action that cannot be undone.
**Not for:** feedback on an action (a `Toast`); a short list of actions (a `Dropdown`); anything that could be undone instead of confirmed (CLAUDE.md §4.3: prefer undo); a modal opening another modal.
**Primitive:** Base UI Dialog (focus moved in and kept there, returned on close, Escape, the page made inert and locked without losing its scrollbar's room); Base UI AlertDialog for `ConfirmModal`.

## Anatomy

A backdrop over the page · the surface: a header (title, description, and the close button at the inline end) · a body · a footer of actions at the inline end, the primary last.

## API

| Part | Props | Intent |
|---|---|---|
| `Modal` | `open`, `defaultOpen`, `onOpenChange`, `disablePointerDismissal`, and Base UI Dialog's own | always modal; a press on the backdrop closes it unless `disablePointerDismissal` (a form with typed input) |
| `ModalTrigger` | `variant` (`outline`), `size`, `leadingIcon`, or `render` | an Eulen button that opens it |
| `ModalContent` | `size`: `sm`, `md`, `lg`, `full` (`md`); `placement`: `center`, `top`, `bottom` (`center`); `backdrop`: `dim`, `blur`, `none` (`dim`); `showClose` (`true`); `closeLabel`; `initialFocus`, `finalFocus` | the surface over its backdrop |
| `ModalHeader`, `ModalTitle`, `ModalDescription` | — | the title names the dialog (a level 2 heading), the description describes it |
| `ModalBody` | — | the content; scrolls on its own when it is taller than the screen |
| `ModalFooter`, `ModalClose` | `variant` (`outline`) | the actions; `ModalClose` closes without acting ("Cancel", "Done") |
| `ConfirmModal` | `title`, `description`, `confirmLabel`, `pendingLabel`, `cancelLabel`, `onConfirm` (a promise keeps it open and pending), `trigger`, `open`, `defaultOpen`, `onOpenChange`, `finalFocus` (a ref to where focus goes as it closes, when what opened it is gone: a deleted row's menu) | a destructive confirmation on AlertDialog |

## Sizes and placement

| | Value |
|---|---|
| `sm`, `md`, `lg` | at most 24, 32 and 44 rem wide (345.6, 460.8 and 633.6 px at the default text size), so a modal grows with the reader's text |
| `full` | the whole window inside its margin |
| Margin | 1 rem from the window's edges (0.75 rem on a viewport below 36 rem, 576 px; `05-layout.md` §1.1), plus the safe areas |
| `center` | in the middle; when taller than the window, the body scrolls |
| `top` | 8 vh (at most 4 rem) from the top, for content that grows downward |
| `bottom` | the sheet: at the bottom edge; below a 36 rem viewport it spans the width, rests on the edge with square lower corners, and keeps the home indicator's room inside it |

## Measurements

The one background, a hairline edge, `--elevation-float`, `--radius-dialog` (1.25 rem) with continuous corners. Padding 1.5 rem (1 rem below a 36 rem viewport). Title `title-2` 600 (Arabic one step larger); description `callout`, secondary; body `body`. The close button is the `sm` ghost IconButton: 2 rem drawn, a 44 px target, lined up with the title's first line. Footer buttons gap 0.5 rem; below a 27 rem viewport they share the width. The backdrop is `--color-scrim` (Ivory's ink at 32% in light, black at 56% in dark, stronger with more contrast); `blur` is the scrim at 60% with a 0.375 rem backdrop blur.

## Long content

The surface never grows past the window: the body scrolls between a header and footer that stay. While it scrolls, hairlines mark both edges and the body takes a tab stop, as a region named by the modal's title, so the keyboard can scroll it.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Opening | the surface scales from 0.98 and fades in from where it sits (`motion.enter`: 320 ms, `ease.out-strong`); a top dialog also comes 0.75 rem down, the sheet 0.75 rem up with no scale; the backdrop fades on the same timing | a 150 ms fade (`motion.reduced-fade`) |
| Closing | back the same way, quicker (`motion.exit`: 200 ms, `ease.in`, 0.5 rem of travel for top and sheet) | a 150 ms fade |

No blur on the surface (09-motion.md §2: blur only on small elements); the blur backdrop never animates its blur, only its layer's opacity. Input is accepted throughout; a close during the opening reverses from where it is (M7).

## Sound

`open` when the student opens it, `close` when they close it (Escape, the close button, Cancel, the backdrop); nothing when the app closes it (`actions.close()`). A button that opens or closes it plays that cue in place of its tap. A confirmed destructive action closes with `close`, strong (15-sound.md §4).

## Confirmation

On Base UI AlertDialog (`role="alertdialog"`), small, with no close button: Cancel is the way out. Focus starts on Cancel. A press outside does not close it; Escape does. The confirm button is the destructive variant and names the action ("Delete set"). With a promise, the button shows its spinner and pending label, the dialog cannot be dismissed while the action runs, it closes when the promise resolves and stays open when it rejects (the caller says what went wrong, usually with a failure toast).

## Accessibility contract

- **Role and name:** `dialog` (or `alertdialog`), named by the title, described by the description.
- **Focus:** moves into the dialog when it opens (the first control, or `initialFocus`: a form's first field, a confirmation's Cancel), stays inside while it is open, and returns to what opened it (or `finalFocus`).
- **Keys:** Escape closes; Tab and Shift+Tab move within it.
- **Page:** inert to pointer, keyboard and assistive technology while open, and locked without a layout shift (Base UI keeps the scrollbar's gutter).
- **Close:** a visible close button in the header (or Cancel), so touch screen readers always find a way out.
- **Forced colors:** the surface keeps a `CanvasText` edge; the shadow is dropped.
- **Direction:** the close button sits at the inline end; text resolves its own direction.

## Copy keys

`modal.close` ("Close", "إغلاق"), `modal.cancel` ("Cancel", "إلغاء").

## Tests

`Modal.test.tsx`: name and description; focus in, Escape, focus back, and the cues; the Arabic close name, closing without a tap; a footer close and no corner button; controlled; `ConfirmModal` as an alert dialog starting on Cancel, its strong `close`, its pending state that ignores Escape and survives a rejection, and focus handed to `finalFocus` when its opener is gone. `e2e/data-table-modal.spec.ts`: focus, the scroll lock without a shift, Escape and focus return; the close button's 44 px target; the reduced fade; the long body between a fixed header and footer; the form's validation, pending and toast; the confirmation; controlled; the sheet at 390 px; axe in both languages and with dialogs open in light and dark.

## Owner and version introduced

Introduced on 2026-12-03; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
