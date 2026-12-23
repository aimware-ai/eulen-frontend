# Component spec: Messages (student's message, Eulen's answer, status line, notice, versions)

status: approved by the founders on 2026-12-06 (D33). Built 2026-12-05, in `src/components/message/`, live in the design playground at `/preview#message` and inside the Message list (`/preview#message-list`). Extended on 2026-12-06 for the Chat brief (`20-chat.md` §5.4, D34): editing in place, the waiting message, authors in shared threads, thinking and skills.
inputs: `eulen-backend` `MessageResponse` (`branch_position`, `branch_total`, `stopped_by_user_id`), `TurnKind` (`send`, `edit`, `regenerate`), the turn's stream (`src/features/conversation/turn.ts`: phases, `truncated`, `withdrawnCode`, failures) and `turnNotice` (`failures.ts`); `components/Answer.md`; `12-design-system.md` §2 and §8 ("Chat status line", "Chat answer completion"); `15-sound.md` §4; `20-chat.md` §5.4, §10, §11 (Q1, A1); eulen-backend `MessageResponse.author_user_id`, `reasoning_content` (the turn's author only), `skills`; `TurnRequestPatch` (`content` only); `PATCH /v1/messages/{id}` `{ content, mode }`
unknowns: none. The navigator's steps are props: the screen passes them from eulen-backend #152's `branch_previous_id` and `branch_next_id`, and a step without one is off.

## Purpose and admission

**Members:** `UserMessage`, `AssistantMessage`, `QueuedMessage` (waiting in the queue), `MessageEditor` (editing in place), `TurnStatus` (the status line), `TurnNotice` (how a turn ended), `BranchNavigator` (versions), and the parts `AuthorLine`, `SkillsLine`, `ReasoningDisclosure`.
**Not for:** rendering model output itself: that is the Answer (`src/features/answer`), which the caller passes in as `children`; components never import features.

## Anatomy

| Part | What it is |
|---|---|
| Student's message | at the inline end: the files it carried, then the words in a quiet bubble (`color.fill`, 0.875 rem corners, body text, at most 32 rem), then Edit and versions |
| Eulen's answer | a column of reading text: the status line, the answer, a notice, then (once finished) the footer (its sources) and the actions |
| Status line | Eulen's character at the inline size at the line's start (`thinking` or `working`, from the caller's `activity`; `17-character.md` §4), then subhead, secondary, the phrase changing in place under the pending shimmer |
| Notice | an inline notice (0.625 rem corners, 0.75 rem padding): the tone's icon, the words, the reference, then Try again and Dismiss |
| Actions | ghost icon buttons: Copy, Make flashcards, Answer again; versions |
| Versions | previous, "2 / 3" in the interface's digits, next |
| Editor | the Textarea growing to 10 lines in the bubble's place, then a bar: the send mode while an answer runs, Cancel and the primary action |
| Waiting message | the bubble quieter: secondary text on Ivory with a hairline instead of the fill; then a clock, "Waiting · 2nd in line", Reword and Withdraw (a back arrow that mirrors) |
| Author line | in shared threads, at the start of a member's run: the avatar and the name ("You" for the reader), footnote SemiBold, secondary |
| "Answer for" | in shared threads, above an answer: "Answer for Omar", footnote, secondary |
| Thinking | above the answer: the Disclosure (`Disclosure.md`) with a brain; open, the thinking at the reading size in the secondary color behind a 2 px hairline rule |
| Skills | under an answer: "Skills: APA 7" in the secondary footnote with the shapes icon; under the student's message: small outline chips |
| Memory (§Memory) | in the answer's footer, after its sources: the Disclosure with a notebook, "Used 2 memories", closed by default; open, each fact in the callout size, secondary, in its own direction, behind a 2 px hairline rule, then "Manage memory" (a secondary LinkButton) |

## API

| Member | Props |
|---|---|
| `UserMessage` | `content`, `attachments?` (a node: an `AttachmentList` without remove), `onEdit?(content, mode)`, `running?`, `branch?`, `author?`, `skills?`, `onDelete?` (Delete; the screen offers Undo, `20-chat.md` D35), `onReport?` (Report to the group's owner, `24-study-groups.md` §4.6) |
| `AssistantMessage` | `children` (the Answer), `running?`, `status?` (the phrase), `notice?`, `copyText?`, `feedback?` (an `AnswerFeedback` after Copy, `components/AnswerFeedback.md`, 2026-12-14), `onRegenerate?`, `branch?`, `footer?`, `reasoning?: { text, streaming? }`, `skills?`, `answeredFor?`, `after?` (a `ResearchSuggestion`, `FollowUps` under the newest answer), `onExport?(format)` with `exporting?` (a report's Export menu, `20-chat.md` C16), `onMakeCards?` (Make flashcards from this answer, `28-flashcards-architecture.md` §11), `onSave?` with `saving?` (Save to Writer, `32-writer.md` §4.7) |
| `MemoryReferences` | `facts: { id, content }[]` (nothing is drawn for none), `manageHref` (Settings' Memory section), `renderLink?` (the router's link). Passed in `AssistantMessage`'s `footer` (2026-12-09, `20-chat.md` §17) |
| `QueuedMessage` | `content`, `position`, `author?`, `onReword?(content)`, `onWithdraw?`, `withdrawing?` |
| `MessageEditor` | `value`, `label`, `submitLabel`, `onSubmit(content, mode)`, `onCancel`, `running?` |
| `TurnStatus` | `label` |
| `TurnNotice` | `tone: "failure" \| "stopped" \| "info"`, `message`, `reference?`, `onRetry?`, `onDismiss?` |
| `BranchNavigator` | `position`, `total`, `onPrevious?`, `onNext?` |

## States

| State | Shown as |
|---|---|
| Waiting, preparing | the status line with the caller's phrase ("Searching your sources"); no actions |
| Answering | the status line and the answer as it arrives (`aria-busy` on the Answer) |
| Finished | the answer; the footer; Copy, Make flashcards (where given), Answer again, versions; the status line gone |
| Failed | the notice in the failure tone, with the reference and Try again |
| Stopped | the notice in the neutral tone, with Dismiss; what was written stays above |
| Withdrawn, truncated | the notice in the information tone, with the caller's words |
| One version | no navigator |
| A step not available | that step off (`disabled`): at an end, or without its callback |
| Editing | the editor in the bubble's place; Enter or Send sends the new words (forking), Escape or Cancel restores; unchanged words are a cancel |
| Waiting | its place in line, or, waiting for its author's allowance (`resumes`), when it sends; Reword (in place) and Withdraw for its author; read-only for another member; no "send now" (Q1) |
| Thinking streaming / done | "Thinking" shimmering / "Show thinking", closed by default |
| Deletable | Delete (a bin) after Edit, named "Delete message and its answer"; the screen hides the exchange and offers Undo (`20-chat.md` D35) |
| Reportable | Report (a flag) last, named "Report to the group's owner": another student's message in a shared thread; the screen opens the report (`24-study-groups.md` §4.6) |
| A report | Export (a download glyph) after Answer again, opening "Word document (.docx)" and "PDF (.pdf)" (`20-chat.md` C16) |
| Make flashcards | a ghost icon button (Lucide `GalleryVerticalEnd`, the rail's Flashcards glyph) after Copy, on a finished answer with words only, given by the screen; it leads to `/cards/new?from=message&id=<message>`, where the answer is the set's source (`29-flashcards.md` §4.7) |
| Exporting | Export shows the button family's spinner, keeps focus, is `aria-busy` and does not open; "Exporting report…" is said once; how it ends is said by what ends it (the download, or the screen's failure toast) |

## Behavior

- **Words come from the caller:** status phrases describe what the student brings and gets, never internal systems (CLAUDE.md §6); notices use `turnNotice` (the backend's words where it sent them). `turnNotice` returns nothing for a stopped turn, so its words are the caller's.
- **Actions wait for the finish:** Copy and Answer again appear only when the turn is not running.
- **Copy** writes the answer as written (`copyText`) and says "Answer copied"; where the clipboard is refused, it selects the answer to copy by hand.
- **Each line of the student's words** takes its own direction (`unicode-bidi: plaintext`).
- **Editing** returns focus to Edit when it ends, sent or not; a send hands the new words to the screen, which shows them as the new branch.
- **Skills** under an answer wait for its finish; the student's show with the message.
- **Authors** show only in shared threads, once per run of one member's messages (A1); names are isolated so a name in the other direction cannot reorder the words.

### Words the screen passes (decided 2026-12-06 with `ux-writing`)

| Moment | English | Arabic |
|---|---|---|
| Preparing | Searching your sources | يبحث في مصادرك |
| Preparing, files still being read (`attachments_pending`) | Reading your files | يقرأ ملفاتك |
| Answering | no phrase: the words arriving are the progress | — |
| Stopped by the reader | You stopped this answer. | توقفت هذه الإجابة بطلب منك. |
| Stopped by another member (`stopped_by_user_id`) | {name} stopped this answer. | توقفت هذه الإجابة بطلب من {name}. |

The Arabic for another member is phrased so no verb takes the member's gender (`CLAUDE.md` §6 item 2). The screen adds these keys to the catalog when it shows them.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| The status phrase changes | in place at once. Under the shimmer a morph could never be seen: its changed words were left unpainted, so a new phrase showed with words missing. Fixed 2026-12-13: they now appear at once (09-motion.md §4.3, item 5) | instant |
| The status line while the turn runs | the pending shimmer, `loop` (the student started it); the character's motion, `loop`, for the same reason | the words held still; the character in its still pose |
| The answer | none: words arrive in place and settle (12 §8, "Chat answer completion") | — |
| Copy's icon | the button family's content change | instant |

## Sound

The status line is silent: a run sounds once, when it ends. Finishing here plays `ready`, subtle; an answer read again is silent. A notice appearing: a failure `error`; an information notice `warning`, subtle; a stop has already sounded (`close`, the Stop button). Copy: `success`, subtle. Dismiss: `close`, subtle. Versions: `navigate`, subtle, back or forward. Edit and Answer again: the button's `tap`, subtle. Showing or hiding the thinking: `toggle`, subtle, forward or back. Withdraw: `close`, subtle. The editor's send mode: the Dropdown's.

## Accessibility contract

- **Status line:** an `output` (polite), read as one plain string when the phrase changes.
- **Notice:** `alert` for a failure, `status` otherwise; its reference copyable (`ReferenceId`).
- **Versions:** a group named "Version 2 of 3"; buttons "Previous version", "Next version"; the visible "2 / 3" is hidden from assistive technology, which hears the group's name.
- **Copy:** "Copy answer", then "Answer copied", also said through a polite `output`.
- **Make flashcards:** an icon button named "Make flashcards from this answer", with that tooltip; it navigates, so it says nothing more.
- **Editor:** a text field named "Edit your message" or "Reword your waiting message", focused at its end.
- **Waiting:** its status in words, not only the clock; Reword and Withdraw named, with tooltips.
- **Thinking:** a button with `aria-expanded` that names what pressing does.
- **Skills:** a group named "Skills" (chips) or a line of text.
- **Forced colors:** the bubble and the notice keep a `CanvasText` edge.

## RTL

The student's bubble sits at the inline end (left in Arabic). The version arrows point the way the reading goes, so they mirror; the copy, flashcards and refresh icons do not.

## Copy keys

`message.mine`, `message.answer`, `message.edit`, `message.copy`, `message.copied`, `message.regenerate`, `message.makeCards`, `message.delete`, `message.export`, `message.exporting`, `message.export.docx`, `message.export.pdf`, `message.branch`, `message.branch.short`, `message.branch.previous`, `message.branch.next`, `message.notice.retry`, `message.notice.dismiss`, `message.editor.label`, `.editor.send`, `.editor.cancel`, `message.author.you`, `message.answeredFor`, `message.answeredForYou`, `message.skills.label`, `message.skills.followed`, `message.reasoning.streaming`, `.reasoning.show`, `.reasoning.hide`, `message.queued.status`, `.queued.editLabel`, `.queued.save`, `.queued.reword`, `.queued.withdraw`, `message.memory.used` (ICU plural), `message.memory.manage`.

## Memory

Added 2026-12-09 (`20-chat.md` §17). The facts the backend names on an answer (`MessageResponse.memories`: in its context and touched by its question, as the panel holds them now). The trigger names the count, "Used 2 memories", in the interface's plural and digits; the disclosure is the WAI-ARIA disclosure pattern of `Disclosure.md`, so it opens with Enter or Space and sounds `toggle`, subtle. Each fact is a list item with `dir="auto"`, since a fact is the student's or Eulen's words in any language; the link leads to where memory is managed. Nothing is drawn while an answer streams (the footer waits for the finish), nor for an answer that names none.

## Tests

`Message.test.tsx` (Edit and versions, digits in Arabic, actions after the finish, `ready` only for a finish seen here, a failure's alert, reference and retry, Copy, Make flashcards on a finished answer only in both languages, Dismiss; editing in place with Enter, Escape, unchanged words and the send mode; author and skills; the waiting message in both languages, reworded and withdrawn; thinking closed by default and streaming; "Answer for" isolated). `MemoryReferences.test.tsx` (the count, closed by default, the facts in their own direction, the link; Arabic's plural forms and digits; nothing for none). `e2e/chat.spec.ts` (the status line morphing through three phrases, the stream, the actions and sources after it; mirrored arrows in Arabic).

## Open items

None.
