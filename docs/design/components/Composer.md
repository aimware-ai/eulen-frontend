# Component spec: Composer

status: approved by the founders on 2026-12-06 (D33). Built 2026-12-05, in `src/components/composer/`, live in the design playground at `/preview#composer` and `/preview#workspace`. Extended on 2026-12-06 for the Chat brief (`20-chat.md` §5.5, D34): the controls beside it, skills, the `/` and `@` lists, a suggestion line, floating at the conversation's foot, and its compact width.
inputs: `eulen-backend` `TurnRequest` (`content` 1 to 2,000,000 characters after trimming, `scope`, `attachment_ids` at most 10, `mode`) and `TurnRequestMode` (`queue`, `steer`) in `eulen/chat/schemas.py` and `models.py`; `GET /v1/capabilities/attachments`; `components/Textarea.md` (the growth), `Input.md` (the field's shell), `Chip.md`, `Dropdown.md`, `Attachment.md`; `08-interaction.md`; `09-motion.md`; `15-sound.md` §4; CLAUDE.md §4–§6; `20-chat.md` §5.5, §11 (C8); `ComposerControls.md`; blueprint §6.7, §7.5; eulen-backend `POST /v1/skills/match`
unknowns: none (drafts are kept by the screen, `19-workspace-architecture.md` §7)

## Purpose and admission

**Used for:** writing a message to Eulen in a chat, and later wherever a student asks something (Research, Council).
**Not for:** a form field (use the Input or the Textarea).
**Primitive:** a native `textarea` in the text field's shell; Base UI through the button family, the Chip and the Dropdown.

## Anatomy

| Part | What it is |
|---|---|
| Frame | the shell: a 2 px edge (`color.border.control`, 3:1), as every field the student writes to Eulen in has (`08-interaction.md` §5), the second pixel taken from the padding; the focus trace (`08-interaction.md` §2.1); 1.5 rem corners (the large field's, half its 3 rem height), 0.5 rem padding at the sides and 1 rem above and below, with 0.5 rem between the field and the bar |
| Suggestion | above the frame, when the caller offers one: a footnote line with the shapes icon, the words, Use (an `xs` outline button) and a close button |
| Chips | the scope (an outline removable Chip under the name "Answer only from", with a book or a paperclip) and the chosen skills (outline removable Chips with the shapes icon, under "Skills for this message"), sharing one wrapping row |
| Attachments | the `AttachmentList` (`Attachment.md`) |
| Field | the textarea: body text (1.0625 rem English, Arabic's own size; never under 16 px on a touch screen, so a phone does not zoom on focus), one line at rest with 0.45 rem of room above and below it, which with the frame's padding gives the composer its height (7.15 rem at one line in English), growing to 10 lines, then scrolling; its text starts at the frame's own padding; `dir="auto"` and `unicode-bidi: plaintext` through the text field control, so each line takes its own direction |
| Bar | attach (ghost icon button), the caller's controls (Thinking, Deep research, Council: `ComposerControls.md`), the send mode (ghost small Dropdown trigger, only while an answer runs), then at the inline end the caller's trailing controls (Skills, Sources), Stop and Send (icon buttons, 2.25 rem drawn, 44 px reach, each with a tooltip) |
| List | while a word starting with `/` or `@` is under the caret: the menu surface above the frame (at most 22 rem by 18 rem), its rows with a name and a description, on the sliding highlight; or the list's empty words |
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
| `scopes` | `readonly { id, label, kind, onRemove }[]` | the sources the turn is narrowed to, all of one kind, a chip each in the order chosen (several since 2026-12-14, `20-chat.md` §18.1; it was one `scope`); `kind` is `attachment` (a paperclip), `library_item` (a book) or `course_context` (a graduation cap, "My studies"), the group named "Answer only from" (a conversation chip for Council's page was removed with it, D40). Removing a chip moves focus to the chip that takes its place, and to the field once none is left |
| `skills` | `{ id, label, onRemove }[]` | the skills chosen for this message, one per category |
| `controls` | node | the capabilities in the bar, after attach |
| `trailingControls` | node | what goes with the message, at the bar's end before Stop and Send (2026-12-14) |
| `sendLabel` | string | Send's name and tooltip when the message goes another way ("Start deep research"); default "Send" |
| `note` | node | something true about this message that blocks nothing, said under the field where a block's reason is, and describing Send |
| `suggestion` | `{ key, message, acceptLabel, onAccept, onDismiss } | null` | a suggestion for what is typed (a skill `POST /v1/skills/match` found) |
| `menus` | `{ trigger: "/" | "@", label, items(query), onChoose(item), empty, onQuery?, pending? }[]` | the lists a word opens; a list fed by a search hears what follows its character (`onQuery(query)`, `null` once it closes) and says `pending` under its rows while the search runs, in place of `empty` (added 2026-12-08 for the Library's items, `26-library.md` §4.6) |
| `floating` | boolean | on the one elevation, at the conversation's foot |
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
| Files held over it | the ink edge (`color.text.primary`: 06-color.md §4 rule 1 keeps Royal Blue for Eulen itself; decided 2026-12-13), a fill, the drop hint |
| Focus | the frame's edge in `color.focus` while focus stays; the focus trace around it, once |
| A list open | the rows above the frame, the first highlighted; the field keeps focus |
| A suggestion | the line above the frame until accepted or closed; a closed one stays closed until a different one is offered |
| The labels would wrap the bar, or narrower than 30 rem | the controls show their icons only, named and with tooltips (`useComposerCompact`) |

## Behavior

- **Enter sends; Shift+Enter is a new line.** An Enter that an input method is still composing with never sends: `isComposing`, or Safari's key code 229 on the Enter that ends a composition (essential for Arabic, and for every IME). `enterkeyhint="send"`.
- **One primary action** (CLAUDE.md §4.2): Send whenever there are words; Stop only while an answer runs and the draft is empty. Stop never disappears while an answer runs (Tesler: a needed control is never hidden).
- **The send mode** is disclosed only while an answer runs (it means nothing otherwise): "After this answer" (`queue`, the backend's default) or "Now, stopping this answer" (`steer`: the running answer stops, keeps what it wrote, and this runs next). The menu is the Dropdown's, with its sliding highlight (D31). Whether a thread allows steering is the backend's (`steer_not_permitted`, worded by `turnNotice`); the Composer does not guess it.
- **Attach** by the picker (the browser's own file dialog) or by dropping files on the frame; dropping is an accelerator, never the only way. The backend's ten-files limit and its accepted types are the caller's to apply (`attachDisabled`, `accept`).
- **The draft is never lost:** blocked, offline or refused, the words stay. Where the draft is kept between visits is the screen's decision.
- **The lists (`/`, `@`)** open when the word under the caret starts with the list's character at the start of a word (never inside one, as in "and/or"); what follows is the query, filtered by the caller. ArrowUp and ArrowDown move, Enter or Tab chooses, Escape closes the list for that word. Choosing takes the typed word out of the draft and calls `onChoose`, which shows the choice as a chip; nothing is ever chosen on its own (C8).
- **A suggestion** is offered, never applied: Use applies it, the close button removes it.
- **Growth** is the Textarea's (`textarea/grow.ts`): measured before paint, refitted when the width or fonts change; no animation.
- **The bar's controls give way only when they must** (`20-chat.md` §5.5). They show their words while the bar holds them on one row, and their icons only, named and with tooltips (`useComposerCompact`), where the words would wrap it; always under 30 rem of width. The choice is made before the change is painted, so the bar is never seen on two rows. It is first made as the Composer is set up, before its first paint, not in its observer's first report. Changing the bar in that report resized what other observers on the page had just been told about: WebKit reported it as a ResizeObserver loop on the site's pages, which show several Composers (`40-site-moments.md` §4). The words are tried again when the frame grows wider than where they last wrapped, and when the bar's contents change (the send mode or Stop appears or goes).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Edge and fill | `motion.control` | instant |
| Drop hint appearing | opacity over `motion.feedback` | none |
| Its place: the new chat's middle and the conversation's foot | the Chat screen's shares of the free height, on `motion.dock` (`09-motion.md` §4.12, `20-chat.md` §4.2) | at once |
| Buttons, chip, menu | their own specs | theirs |

The field grows without animating (`Textarea.md`).

## Sound

Typing sounds `type` (`TYPING_FIELD_PROPS`; never during composition). Send by button: the button's `tap`; by Enter: `tap` with the keyboard input. Stop: `close` (15-sound.md §4, "Generation stopped"). Removing the scope or a skill: the chip's `close`, subtle. Choosing from a list: `select`, subtle. Closing a suggestion: `close`, subtle. The menu: the Dropdown's. The turn's own `loading` and `ready` are the conversation's.

## Accessibility contract

- **Field:** a `textarea` named "Message" (or `label`), described by the reason while one shows.
- **Reasons and notes are said:** going offline, a block and a note are also put in a polite status region that is always on the page (2026-12-14), so they are read when they appear or change, not only when the field or Send is reached.
- **Buttons:** named "Send", "Stop answering", "Attach files"; the mode trigger "When to send: After this answer", a name that contains its visible words and says what they choose (WCAG 2.5.3).
- **Blocked Send** stays a focus stop (`aria-disabled`) so its description is reachable; an empty draft's Send is natively disabled, as the platform's convention.
- **Scope and skills:** groups named "Answer only from" and "Skills for this message"; removing one returns focus to the field.
- **Lists:** the field keeps focus with `aria-autocomplete="list"`, `aria-controls` and `aria-activedescendant`; the list is a `listbox` named by its label, its rows `option`s with `aria-selected`; how many rows match is read politely.
- **Suggestion:** an `output`, read when it appears.
- **Keyboard:** Tab reaches every control in reading order; the menu by Enter, Space or the arrow keys; Escape closes it and returns focus.
- **Forced colors:** the frame keeps a `ButtonText` edge and a `Highlight` ring.
- **Large text:** nothing has a fixed height; the bar wraps.

## RTL

Logical sides throughout: attach at the inline start, Send at the inline end, the reason's icon at the start. The arrow on Send points up, so it does not mirror. Each line of the draft resolves its own direction.

## Copy keys

`composer.label`, `composer.placeholder`, `composer.send`, `composer.stop`, `composer.attach`, `composer.attachments`, `composer.drop`, `composer.scope`, `composer.offline`, `composer.mode.label`, `composer.mode.queue`, `composer.mode.steer`, `composer.mode.trigger`, `composer.skills`, `composer.suggestion.close`, `composer.menu.count` (`src/lib/i18n/messages.ts`, English and Arabic).

## Tests

`Composer.test.tsx` (Enter, Shift+Enter, composition and 229, blank drafts, Stop and Send as the one primary, the mode menu, blocked, offline, scope, picker and drop, Arabic, icons from the first frame under 30 rem and labels from the first frame where they fit, with no observer report); `ComposerControls.test.tsx` (skills chips, the suggestion, the `/` list by keys, filtering, the empty words, Escape, no list inside a word; labels while the bar holds them on one row, icons only where they would wrap it and under 30 rem). `e2e/workspace.spec.ts` (the `/` list in a real browser). `e2e/chat.spec.ts` (growth to ten lines then scrolling, sending, the IME's Enter, the mode by keyboard, blocked and offline, the mirrored bar in Arabic, axe in both languages).

## Open items

None. Pasting files into the field is not offered, by decision: it would be a second accelerator beside dropping, and the picker is the way every input reaches files.

## Attaching while sending waits (added 2026-12-06 with the Chat screen)

`blocked.allowAttach`: a block about the files on their way (one uploading, one that failed) holds sending but not attaching, so a second file can be added while the first uploads. Every other block holds both.
