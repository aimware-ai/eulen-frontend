# Component spec: Composer

status: built 2026-12-05 for founder review, in `src/components/composer/`, live in the design playground at `/preview#composer`. No screen uses it yet: the chat screen is designed under its own brief.
inputs: `eulen-backend` `TurnRequest` (`content` 1 to 2,000,000 characters after trimming, `scope`, `attachment_ids` at most 10, `mode`) and `TurnRequestMode` (`queue`, `steer`) in `eulen/chat/schemas.py` and `models.py`; `GET /v1/capabilities/attachments`; `components/Textarea.md` (the growth), `Input.md` (the field's shell), `Chip.md`, `Dropdown.md`, `Attachment.md`; `08-interaction.md`; `09-motion.md`; `15-sound.md` §4; CLAUDE.md §4–§6
unknowns: where drafts are kept (the screen's architecture decides; the Composer's draft is controlled); the chat screen's layout around it

## Purpose and admission

**Used for:** writing a message to Eulen in a chat, and later wherever a student asks something (Research, Council).
**Not for:** a form field (use the Input or the Textarea).
**Primitive:** a native `textarea` in the text field's shell; Base UI through the button family, the Chip and the Dropdown.

## Anatomy

| Part | What it is |
|---|---|
| Frame | the shell: the field's edge (`color.border.control`, 3:1), its focus ring (2 px `color.focus`, 3 px out), 24 px corners (the large field's, half its 48 px height), 8 px padding |
| Scope | an outline removable Chip, under the name "Answer only from", with a book (a Library item) or a paperclip (an attachment) |
| Attachments | the `AttachmentList` (`Attachment.md`) |
| Field | the textarea: body text (17 px English, Arabic's own size), one line at rest, growing to 10 lines, then scrolling; `dir="auto"` and `unicode-bidi: plaintext` through the text field control, so each line takes its own direction |
| Bar | attach (ghost icon button), the send mode (ghost small Dropdown trigger, only while an answer runs), then at the inline end Stop and Send (icon buttons, 36 px drawn, 44 px reach) |
| Drop hint | over the whole frame while files are held over it: "Drop files to attach them" |
| Reason | under the frame, when sending must wait: an icon, the words, and the caller's action |

## API

| Prop | Type | Intent |
|---|---|---|
| `value`, `onValueChange` | string, `(value) => void` | the draft; controlled |
| `onSend` | `() => void` | called by Enter or Send when the draft has words and nothing holds it |
| `label`, `placeholder` | string | default "Message", "Ask a question" |
| `running`, `onStop`, `stopping` | boolean, `() => void`, boolean | a turn of this thread runs; Stop is offered only with `onStop`; `stopping` shows it working |
| `mode`, `onModeChange` | `"queue" \| "steer"`, `(mode) => void` | the send mode, offered only while `running` and with `onModeChange` |
| `onAttach`, `accept`, `attachDisabled` | `(files) => void`, string, boolean | the picker and dropping; `accept` from the capabilities endpoint |
| `attachments`, `onRemoveAttachment`, `onRetryAttachment` | `AttachmentItem[]`, `(id) => void` | the files so far |
| `scope` | `{ label, kind, onRemove }` | the turn's narrowing |
| `blocked` | `{ reason, action? }` | sending is not possible now, for the caller's reason |
| `offline` | boolean | no connection |
| `maxRows` | number | default 10 |
| `ref` | `Ref<HTMLTextAreaElement>` | the field, to focus it |

## States

| State | Shown as |
|---|---|
| Empty | Send off (native `disabled`): a blank message is never sent (the backend refuses whitespace) |
| With words | Send on, primary |
| An answer running, empty draft | Stop is the one primary action; no Send |
| An answer running, with words | Send primary, Stop outline beside it; the send mode beside attach |
| Stopping | Stop shows its spinner and ignores presses (`aria-busy`) |
| Blocked | the draft stays editable; Send is off but focusable (`aria-disabled`), described by the reason; attach is off; the reason and its action under the frame |
| Offline | as blocked, with "You're offline. Your message stays here, ready to send when you're back." |
| Files held over it | the brand edge, a fill, the drop hint |
| Focus | the field's focus ring on the frame |

## Behavior

- **Enter sends; Shift+Enter is a new line.** An Enter that an input method is still composing with never sends: `isComposing`, or Safari's key code 229 on the Enter that ends a composition (essential for Arabic, and for every IME). `enterkeyhint="send"`.
- **One primary action** (CLAUDE.md §4.2): Send whenever there are words; Stop only while an answer runs and the draft is empty. Stop never disappears while an answer runs (Tesler: a needed control is never hidden).
- **The send mode** is disclosed only while an answer runs (it means nothing otherwise): "After this answer" (`queue`, the backend's default) or "Now, stopping this answer" (`steer`: the running answer stops, keeps what it wrote, and this runs next). The menu is the Dropdown's, with its sliding highlight (D31). Whether a thread allows steering is the backend's (`steer_not_permitted`, worded by `turnNotice`); the Composer does not guess it.
- **Attach** by the picker (the browser's own file dialog) or by dropping files on the frame; dropping is an accelerator, never the only way. The backend's ten-files limit and its accepted types are the caller's to apply (`attachDisabled`, `accept`).
- **The draft is never lost:** blocked, offline or refused, the words stay. Where the draft is kept between visits is the screen's decision.
- **Growth** is the Textarea's (`textarea/grow.ts`): measured before paint, refitted when the width or fonts change; no animation.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Edge and fill | `motion.control` | instant |
| Drop hint appearing | opacity over `motion.feedback` | none |
| Buttons, chip, menu | their own specs | theirs |

The field grows without animating (`Textarea.md`).

## Sound

Typing sounds `type` (`TYPING_FIELD_PROPS`; never during composition). Send by button: the button's `tap`; by Enter: `tap` with the keyboard input. Stop: `close` (15-sound.md §4, "Generation stopped"). Removing the scope: the chip's `close`, subtle. The menu: the Dropdown's. The turn's own `loading` and `ready` are the conversation's.

## Accessibility contract

- **Field:** a `textarea` named "Message" (or `label`), described by the reason while one shows.
- **Buttons:** named "Send", "Stop answering", "Attach files"; the mode trigger "When to send: After this answer", a name that contains its visible words and says what they choose (WCAG 2.5.3).
- **Blocked Send** stays a focus stop (`aria-disabled`) so its description is reachable; an empty draft's Send is natively disabled, as the platform's convention.
- **Scope:** a group named "Answer only from"; removing it returns focus to the field.
- **Keyboard:** Tab reaches every control in reading order; the menu by Enter, Space or the arrow keys; Escape closes it and returns focus.
- **Forced colors:** the frame keeps a `ButtonText` edge and a `Highlight` ring.
- **Large text:** nothing has a fixed height; the bar wraps.

## RTL

Logical sides throughout: attach at the inline start, Send at the inline end, the reason's icon at the start. The arrow on Send points up, so it does not mirror. Each line of the draft resolves its own direction.

## Copy keys

`composer.label`, `composer.placeholder`, `composer.send`, `composer.stop`, `composer.attach`, `composer.attachments`, `composer.drop`, `composer.scope`, `composer.offline`, `composer.mode.label`, `composer.mode.queue`, `composer.mode.steer`, `composer.mode.trigger` (`src/lib/i18n/messages.ts`, English and Arabic).

## Tests

`Composer.test.tsx` (Enter, Shift+Enter, composition and 229, blank drafts, Stop and Send as the one primary, the mode menu, blocked, offline, scope, picker and drop, Arabic). `e2e/chat.spec.ts` (growth to ten lines then scrolling, sending, the IME's Enter, the mode by keyboard, blocked and offline, the mirrored bar in Arabic, axe in both languages).

## Open items

- **Where drafts are kept** (per thread, across reloads): the chat screen's architecture.
- **Pasting files** into the field is not offered; it would be a second accelerator beside dropping.
