# Component spec: Messages (student's message, Eulen's answer, status line, notice, versions)

status: built 2026-12-05 for founder review, in `src/components/message/`, live in the design playground at `/preview#message` and inside the Message list (`/preview#message-list`).
inputs: `eulen-backend` `MessageResponse` (`branch_position`, `branch_total`, `stopped_by_user_id`), `TurnKind` (`send`, `edit`, `regenerate`), the turn's stream (`src/features/conversation/turn.ts`: phases, `truncated`, `withdrawnCode`, failures) and `turnNotice` (`failures.ts`); `components/Answer.md`; `12-design-system.md` §2 and §8 ("Chat status line", "Chat answer completion"); `15-sound.md` §4
unknowns: choosing an older version is a backend addition in progress, so the navigator's steps are props that may be absent; editing's own surface is the chat screen's

## Purpose and admission

**Members:** `UserMessage`, `AssistantMessage`, `TurnStatus` (the status line), `TurnNotice` (how a turn ended), `BranchNavigator` (versions).
**Not for:** rendering model output itself: that is the Answer (`src/features/answer`), which the caller passes in as `children`; components never import features.

## Anatomy

| Part | What it is |
|---|---|
| Student's message | at the inline end: the files it carried, then the words in a quiet bubble (`color.fill`, 14 px corners, body text, at most 32 rem), then Edit and versions |
| Eulen's answer | a column of reading text: the status line, the answer, a notice, then (once finished) the footer (its sources) and the actions |
| Status line | subhead, secondary, the phrase morphing in place under the pending shimmer |
| Notice | an inline notice (10 px corners, 12 px padding): the tone's icon, the words, the reference, then Try again and Dismiss |
| Actions | ghost icon buttons: Copy, Answer again; versions |
| Versions | previous, "2 / 3" in the interface's digits, next |

## API

| Member | Props |
|---|---|
| `UserMessage` | `content`, `attachments?` (a node: an `AttachmentList` without remove), `onEdit?`, `branch?` |
| `AssistantMessage` | `children` (the Answer), `running?`, `status?` (the phrase), `notice?`, `copyText?`, `onRegenerate?`, `branch?`, `footer?` |
| `TurnStatus` | `label` |
| `TurnNotice` | `tone: "failure" \| "stopped" \| "info"`, `message`, `reference?`, `onRetry?`, `onDismiss?` |
| `BranchNavigator` | `position`, `total`, `onPrevious?`, `onNext?` |

## States

| State | Shown as |
|---|---|
| Waiting, preparing | the status line with the caller's phrase ("Searching your sources"); no actions |
| Answering | the status line and the answer as it arrives (`aria-busy` on the Answer) |
| Finished | the answer; the footer; Copy, Answer again, versions; the status line gone |
| Failed | the notice in the failure tone, with the reference and Try again |
| Stopped | the notice in the neutral tone, with Dismiss; what was written stays above |
| Withdrawn, truncated | the notice in the information tone, with the caller's words |
| One version | no navigator |
| A step not available | that step off (`disabled`): at an end, or without its callback |

## Behavior

- **Words come from the caller:** status phrases describe what the student brings and gets, never internal systems (CLAUDE.md §6); notices use `turnNotice` (the backend's words where it sent them). `turnNotice` returns nothing for a stopped turn, so its words are the caller's.
- **Actions wait for the finish:** Copy and Answer again appear only when the turn is not running.
- **Copy** writes the answer as written (`copyText`) and says "Answer copied"; where the clipboard is refused, it selects the answer to copy by hand.
- **Each line of the student's words** takes its own direction (`unicode-bidi: plaintext`).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| The status phrase changes | the text morph (`motion.text`), only the changed words | instant |
| The status line while the turn runs | the pending shimmer, `loop` (the student started it) | the words held still |
| The answer | none: words arrive in place and settle (12 §8, "Chat answer completion") | — |
| Copy's icon | the button family's content change | instant |

## Sound

The status line is silent: a run sounds once, when it ends. Finishing here plays `ready`, subtle; an answer read again is silent. A notice appearing: a failure `error`; an information notice `warning`, subtle; a stop has already sounded (`close`, the Stop button). Copy: `success`, subtle. Dismiss: `close`, subtle. Versions: `navigate`, subtle, back or forward. Edit and Answer again: the button's `tap`, subtle.

## Accessibility contract

- **Status line:** an `output` (polite), read as one plain string when the phrase changes.
- **Notice:** `alert` for a failure, `status` otherwise; its reference copyable (`ReferenceId`).
- **Versions:** a group named "Version 2 of 3"; buttons "Previous version", "Next version"; the visible "2 / 3" is hidden from assistive technology, which hears the group's name.
- **Copy:** "Copy answer", then "Answer copied", also said through a polite `output`.
- **Forced colors:** the bubble and the notice keep a `CanvasText` edge.

## RTL

The student's bubble sits at the inline end (left in Arabic). The version arrows point the way the reading goes, so they mirror; the copy and refresh icons do not.

## Copy keys

`message.mine`, `message.answer`, `message.edit`, `message.copy`, `message.copied`, `message.regenerate`, `message.branch`, `message.branch.short`, `message.branch.previous`, `message.branch.next`, `message.notice.retry`, `message.notice.dismiss`.

## Tests

`Message.test.tsx` (Edit and versions, digits in Arabic, actions after the finish, `ready` only for a finish seen here, a failure's alert, reference and retry, Copy, Dismiss). `e2e/chat.spec.ts` (the status line morphing through three phrases, the stream, the actions and sources after it; mirrored arrows in Arabic).

## Open items

- **Choosing an older version** (`onPrevious`, `onNext`): waits on the backend addition in progress.
- **Words for a stopped turn**, and for the status phrases of each phase: the chat screen's, with `ux-writing`.
