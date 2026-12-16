# Component spec: Follow-up questions

status: built 2026-12-14, in `src/components/follow-ups/`, live in the design playground at `/preview#follow-ups`; approved by the founders 2026-12-14 (D37). Used under the newest answer in a conversation (`src/features/chat/Conversation.tsx`), in the Message's `after` slot.
inputs: `research/2026-12-14-sources-feedback-follow-ups-study.md` (TUFFUI's Prompt Suggestions); 20-chat.md §18.3 (the founders' decision); `eulen-backend` `MessageResponse.follow_ups` and the thread activity's `follow_ups` event; `components/RunStatus.md` (the research suggestion's quiet line); 09-motion.md; 15-sound.md §4; CLAUDE.md §4.2, §5, §6
unknowns: none
grounding: WCAG 2.2 (1.3.1, 1.4.10, 2.1.1, 2.5.8, 4.1.2)

## Purpose and admission

**Used for:** up to three questions the student might ask next, under the newest finished answer, each one press from being sent.
**Not for:**
- **starters in an empty chat**: the new chat has its own line (20-chat.md §3);
- **a suggestion with a cost or a choice** (deeper research): the research suggestion (`components/RunStatus.md`);
- **questions the client makes up**: only the backend's.

**Admission:** the founders' decision of 2026-12-14 (20-chat.md §18.3).

## API

| Prop | Type | Default | Job |
|---|---|---|---|
| `questions` | `readonly string[]` | required | the backend's questions, in its order; nothing is drawn for none |
| `onAsk` | `(question: string) => void` | required | sends the question as the student's next message |
| `disabled` | `boolean` | `false` | nothing can be sent now (offline): readable, not pressable |

## Anatomy and measurements

| Part | Element | Drawn as |
|---|---|---|
| Group | `div` `role="group"`, named by its label | up to the reading measure; 0.5 rem above, 0.25 rem between label and rows |
| Label | `p` "Ask next" | footnote, SemiBold, `color.text.secondary` |
| Rows | `ul` of `button`s | full width, at least 44 px tall (`--target-min`), 0.5 rem padding, `radius.control`; the question in callout, the send arrow (1 rem) at its end; their padding lines the words up with the label |

Grouped by spacing: rows draw nothing at rest, a fill on hover, a deeper fill and the press's settle on press, and the focus ring inside their edge.

## States

| State | Visual |
|---|---|
| No questions | nothing |
| Questions | as above |
| Offline (`disabled`) | the words in the secondary color, not pressable |

## Behavior

- Shown only under the newest item of the conversation, when it is a finished answer and nothing is running; another message sent hides them.
- Pressing a row sends the question through the composer's own send (on the branch being read), and focus returns to the composer: refused, the composer says why and holds the question. While the composer is blocked (a limit reached, an unverified address), the question goes into its empty field beside the reason rather than being sent to be refused.
- Not offered to a reader in a shared thread they did not start, who has no composer (24-study-groups.md G11).
- **The screen** writes the questions onto the cached answer when the thread's activity announces them (`follow_ups`); a malformed announcement is logged and ignored.

## Words

| Key | English | Arabic |
|---|---|---|
| `followUps.label` | Ask next | أسئلة للمتابعة |

The questions are the backend's, in the language of the conversation; each resolves its own direction (`dir="auto"`).

## Motion

The group fades in when it appears (`motion.feedback`, `ease.out`); rows change color on `motion.control-color` and settle on press (`motion.press-scale`). Under reduced motion the group appears at once and the press does not settle.

## Sound

| Moment | Cue |
|---|---|
| The questions appear | none: the answer's own `ready` was the moment's sound |
| A question sent | `tap`, subtle, as Send (15-sound.md §4) |

## Accessibility contract

- A named group of real buttons, each named by its question.
- Keyboard: Tab to each row, Enter or Space sends.
- Disabled rows are `disabled`, so they leave the tab order while nothing can be sent.

## RTL

Every side is logical; the arrow points up and does not mirror, and in Arabic it ends the row at its left.

## Forced colors

Each row keeps a `ButtonText` edge; a disabled row's words and edge are `GrayText`.

## Tests

- Unit: `FollowUps.test.tsx` (none, the group's name, sending with its sound, disabled, Arabic); `conversation.test.tsx` (the activity's questions written onto the answer; a malformed one ignored).
- End to end, in Chromium, Firefox and WebKit: `e2e/answer-tools.spec.ts` (44 px rows, sending, offline, WCAG scans, Arabic order).

## Open items

None.
