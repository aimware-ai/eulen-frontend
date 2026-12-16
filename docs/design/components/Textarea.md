# Component spec: Textarea

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-01), in `src/components/textarea/`, on the Input's shell and the shared field parts, live in the design playground at `/preview#textarea`.
inputs: founder instruction of 2026-12-01; `research/2026-12-01-form-controls-study.md`; `components/Input.md`; 04-type.md, 06-color.md, 09-motion.md, 15-sound.md; CLAUDE.md §4–§6
unknowns: the chat composer (a separate surface with its own send behavior, not this field)
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.10, 1.4.11, 2.4.7, 2.5.8, 3.3.1, 3.3.2, 4.1.2, 4.1.3), HIG-PRINCIPLES

## Purpose and admission

**Used for:** several lines of text in a form: notes on a source, a summary, feedback.
**Not for:** one line (use `Input`), or the chat composer.
**Primitive:** a native `<textarea>` (Base UI has no textarea part; the native element carries every behavior a form needs).

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `label` or `aria-label` | string | — | one is required |
| `value` / `defaultValue` / `onValueChange` | string | — | controlled or not; `onValueChange(value)` takes the text alone (the Input's also passes Base UI's change details, which a native textarea has none of); the native `onChange` also runs |
| `size` | `sm`, `md`, `lg` | `md` | the Input's sizes |
| `rows` | number | 3 | lines at rest, and the least it shrinks to when it grows |
| `autoResize` | boolean | false | grows with its text, a line at a time, to `maxRows`, then scrolls |
| `maxRows` | number | 8 | never fewer than `rows` |
| `resize` | `vertical`, `none` | `vertical` | whether the student can drag it taller; `none` gives a fixed height that scrolls inside |
| `description`, `error`, `showCount` | — | — | as the Input |
| `ref` | `Ref<HTMLTextAreaElement>` | — | the native textarea |

## Anatomy and measurements

The Input, grown taller: the same edge, text sizes and insets; its corner radius is the Input's half-height at the same size (1 / 1.125 / 1.5 rem), so at one line it is exactly the Input, and the text sits a 0.25 rem inset from the curve. The grip is the browser's own, at the inline end. Hint, count and error as the Input.

## Color and states

The Input's, including read-only (dashed edge, no grip) and disabled (no grip).

## Behavior

- **Growing:** measured before paint after each change, so the text never lags the caret; the field holds its height while it is measured, so the page never jumps. It is measured again when its width changes the wrapping, when the fonts arrive, and after a form reset. Turning growth off hands the height back to `rows`. The growth is `useGrowingTextarea` (`src/components/textarea/grow.ts`), shared with the Composer (`Composer.md`), so a field that grows does so the same way everywhere.
- **Keys:** Enter starts a new line; Tab moves on (focus is never trapped).
- **Forms:** native, as the Input; reset clears it and its count.

## Motion

The height is not animated: an animated height would leave the text behind the caret. Colors as the Input.

## Sound

Keystrokes play `type` (the typing hook), as the Input.

## Accessibility contract

`textbox`, multi-line; named by its label and described by its hint, error and count; 44 px target floor; no scrollbar is drawn, as everywhere (`05-layout.md` §11); large text grows the lines (sizes in rem).

Read only: the native `readonly`, which browsers announce; nothing is added to the description (`12-design-system.md` §7, item 8).

## Tests

`Textarea.test.tsx`: name, rows and grip, typing with new lines, fixed height and states, growing line by line to `maxRows` then scrolling and shrinking, a controlled value fitted and growth turned off, form submission, the count and form reset, focus from the shell. `e2e/forms.spec.ts`: one line equal to the Input's inner height, growing to eight lines and back in real browsers, the form's error, clear and count.

## Owner and version introduced

Introduced on 2026-12-01; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
