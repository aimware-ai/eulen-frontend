# Component spec: Answer feedback

status: built 2026-12-14, in `src/components/answer-feedback/`, live in the design playground at `/preview#answer-feedback`; approved by the founders 2026-12-14 (D37). Used by every finished answer in a conversation (`src/features/chat/Conversation.tsx`), through the Message's `feedback` slot (`components/Message.md`).
inputs: `research/2026-12-14-sources-feedback-follow-ups-study.md` (TUFFUI's Response Feedback); 20-chat.md §18.2 (the founders' decision); `eulen-backend` `PUT/DELETE /v1/messages/{id}/feedback`, `AnswerFeedbackRequest`, `AnswerFeedbackResponse`, `FeedbackReason`; `components/Chip.md`, `Textarea.md`, `Button.md`; 09-motion.md; 15-sound.md §4; CLAUDE.md §4.2, §5, §6
unknowns: none
grounding: WCAG 2.2 (1.3.1, 1.4.1, 2.1.1, 2.4.3, 2.5.8, 3.3.2, 4.1.2, 4.1.3); WAI-ARIA toggle buttons (`aria-pressed`), disclosure (`aria-expanded`, `aria-controls`)

## Purpose and admission

**Used for:** saying whether one answer helped, and, when it did not, what went wrong.
**Not for:**
- **a safety report** about an answer: that is not a judgment of quality (Open items);
- **reporting a member's message** in a study group: the group's report (`ReportModal`, 24-study-groups.md §4.6);
- **rating anything other than an answer** (a flashcard, a document): each would need its own reasons and backend.

**Admission:** the founders' decision of 2026-12-14 (20-chat.md §18.2); nothing in the library rated content.

## API

| Prop | Type | Default | Job |
|---|---|---|---|
| `value` | `FeedbackValue \| null` | required | the reader's own rating, as the backend holds it (`MessageResponse.feedback`), or none |
| `onRate` | `(rating: "helpful" \| "not_helpful" \| null) => void` | required | rates the answer or takes the rating back (`null`); the screen saves it and shows the new value at once, putting the old one back if saving fails |
| `onDetails` | `({ reasons, note }) => Promise<unknown>` | required | sends what went wrong; the form waits while it runs, closes when it resolves, and stays open with what was written when it rejects |
| `reasons` | `readonly { id, label }[]` | required | the reasons offered, by the backend's identifiers, in order; the words are the caller's catalog messages |

`FeedbackValue` is `{ rating, reasons, note }`. A stored reason this client does not list is kept and shown as nothing, since the backend's list may grow. `FEEDBACK_NOTE_MAX` (1,000) is the backend's limit on a note.

## Anatomy and measurements

The root draws no box (`display: contents`), so its two parts sit in the row of actions around it (`.eulen-message-bar`):

| Part | Element | Drawn as |
|---|---|---|
| Toggles | a `group` named "Rate this answer", two `IconButton`s (ghost, xs) with tooltips | the thumbs at the actions' size, 0.25 rem apart; the chosen one fills and takes the text color |
| Form | a `form`, a whole-row item of the actions (`flex: 0 0 100%`, `order: 1`) with nothing drawn | after every action, on its own line |
| Panel | inside the form | `color.fill`, `radius.card`, 0.75 rem padding, 0.75 rem between parts, up to the reading measure |
| Title | `p`, labels the reasons' group | subhead, SemiBold |
| Reasons | `ChipGroup` of outline toggle chips | as the Chip |
| Note | `Textarea`, labeled "Anything else? (optional)", 2 rows growing to 6, counter | as the Textarea |
| Who reads it | `p` | footnote, `color.text.secondary` |
| Actions | Send (outline, sm), Not now (ghost, sm) | 0.5 rem apart |
| Announcer | `output`, visually hidden | read politely |

Both thumbs answer to 44 px targets, the button family's hit area (measured in `e2e/answer-tools.spec.ts`).

## Color and states

| State | Visual | Read as |
|---|---|---|
| Not rated | both thumbs outlined, secondary color | two toggles, neither pressed |
| Rated | the chosen thumb filled, in the text color | that toggle pressed |
| Not helpful, form open | the form under the actions | Not helpful expanded, controlling the form |
| Sending | Send shows its spinner; reasons, note and Not now disabled | Send busy, "Sending" |
| Sent | the form closes | "Thanks for telling us." |
| Failed to send | the form stays, as written; the screen's toast says why | the toast |

The fill means the choice reads by shape as well as by color (WCAG 1.4.1). In forced colors the panel keeps an edge and a chosen thumb fills in `ButtonText`.

## Behavior

- **Helpful** rates at once; pressing it again takes the rating back. **Not helpful** rates at once and opens the form, focus on its first reason. Pressing it again takes the rating back and closes the form.
- **Send** waits for a reason or a note, and for a change from what was sent; the note is trimmed, and a blank note is none.
- **Not now**, and Escape in the note, close the form and keep the rating; focus returns to Not helpful.
- The form goes when the rating changes elsewhere (another tab, a save that failed), and focus that was in it returns to Not helpful; it does not reopen by itself if the rating comes back.
- **The screen** (`useAnswerFeedback`) writes the rating into every reading of the thread at once and keeps what the backend stored. Saves run one at a time, so the backend keeps the last choice, and only the newest save of an answer writes what it got back. On failure the rating the backend last held comes back, with a toast and Try again; offline, a save fails at once rather than waiting unseen.

## Words

| Key | English | Arabic |
|---|---|---|
| `answerFeedback.label` | Rate this answer | قيّم هذه الإجابة |
| `answerFeedback.helpful` / `.notHelpful` | Helpful / Not helpful | مفيدة / غير مفيدة |
| `answerFeedback.savedHelpful` / `.savedNotHelpful` / `.removed` | Marked as helpful. / Marked as not helpful. / Rating removed. | عُلِّمت الإجابة بأنها مفيدة. / عُلِّمت الإجابة بأنها غير مفيدة. / أُزيل التقييم. |
| `answerFeedback.title` | What went wrong? | ما المشكلة في الإجابة؟ |
| `answerFeedback.reason.*` | Incorrect · Not what I asked · Hard to follow · Sources don’t back it up · Too long · Unsafe or harmful | غير صحيحة · ليست ما سألت عنه · يصعب فهمها · المصادر لا تدعمها · أطول من اللازم · غير آمنة أو مؤذية |
| `answerFeedback.note` | Anything else? (optional) | هل من شيء آخر؟ (اختياري) |
| `answerFeedback.privacy` | Only the Eulen team reads this, to make answers better. | لا يطّلع على هذا إلا فريق Eulen، لتحسين الإجابات. |
| `answerFeedback.send` / `.sending` / `.skip` | Send / Sending / Not now | إرسال / جارٍ الإرسال / ليس الآن |
| `answerFeedback.sent` | Thanks for telling us. | شكرًا لإخبارنا. |
| `answerFeedback.failed` | Couldn’t save your rating | تعذّر حفظ تقييمك |
| `answerFeedback.detailsFailed` | Couldn’t send that. What you wrote is still there. | تعذّر الإرسال. ما كتبته ما زال هنا. |

The privacy line is true to the backend: the rating is returned only to its writer and kept for Eulen's own review of answers.

## Motion

The panel fades in (`motion.feedback`, `ease.out`); the thumb's fill follows the press (`motion.control-color`). Under reduced motion (`prefers-reduced-motion`, the app's setting, or `data-reduced-motion`) the form appears at once.

## Sound

| Moment | Cue |
|---|---|
| A thumb pressed / pressed again | `toggle`, subtle / `toggle`, subtle, back |
| A reason chosen | the Chip's own |
| Sent | `success`, subtle |
| Not now, Escape | `close`, subtle |

## Accessibility contract

- The toggles are a named group of real buttons with `aria-pressed`; Not helpful has `aria-expanded` and `aria-controls` while the form shows; closed, pressing it takes the rating back, so it does not claim to expand.
- Each change of rating is said through the polite `output`.
- The reasons' group is named by the form's title; the note has a visible label.
- Focus moves to the first reason when the form opens, and back to Not helpful when it closes.
- Keyboard: Tab through every part; Space or Enter presses; Escape in the note closes.

## RTL

Every side is logical; the thumbs are not directional and do not mirror. The note resolves its own direction.

## Tests

- Unit: `AnswerFeedback.test.tsx` (toggling, the form, sending, failure, Not now and Escape, a rating changed elsewhere, Arabic); `conversation.test.tsx` (a rating shown at once, the stored one kept, the old one put back on failure).
- End to end, in Chromium, Firefox and WebKit: `e2e/answer-tools.spec.ts` (targets, the form's place under the actions, sending, failure, WCAG scans with the form open, Arabic); `e2e/appearance.spec.ts` scans it at rest in every appearance.

## Decided

- **Where a safety concern about an answer goes** (founder decision, 2026-12-14, D37). Not helpful offers a sixth reason, "Unsafe or harmful" (`unsafe`, eulen-backend `FeedbackReason.UNSAFE`), last in the list and sent to the Eulen team with the answer like the others; the form's privacy line already says who reads it. Outside study groups this is the one way to flag an answer as unsafe; inside them, a member's message is still reported to the owner (`24-study-groups.md`).

## Open items

None.
