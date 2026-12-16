# Component spec: Message list

status: approved by the founders on 2026-12-06 (D33). Built 2026-12-05, in `src/components/message-list/`, live in the design playground at `/preview#message-list`.
inputs: `FRONTEND_TECH_STACK.md` §3.7 (TanStack Virtual for every unbounded list) and §2.3; `eulen-backend` cursor paging of a thread's messages; `Message.md`; WAI-ARIA Authoring Practices, feed pattern; `08-interaction.md` §3
unknowns: the thread's paging client (the screen's architecture); the chat screen's frame around the list

## Purpose and admission

**Used for:** a conversation of any length: a chat thread, including the Council answers it holds (D40; a session's takes are read in the Council trail, `CouncilTrail.md`).
**Not for:** a bounded list (render it whole).
**Primitive:** TanStack Virtual (`useVirtualizer`, 3.14), anchored at its end, writing positions to the page directly.

## Anatomy

| Part | What it is |
|---|---|
| Scroller | fills its container; `role="feed"`, named "Conversation"; a stable scrollbar gutter |
| Message | an `article` per item, placed by the virtualizer, 1.5 rem between messages, the column at most 46 rem and centered |
| Loading earlier | a small pill at the top of the view: a spinner and "Loading earlier messages…" |
| Jump to latest | a secondary round button, floating at the bottom center, with the float elevation |
| Announcement | a visually hidden polite `output` |

## API

| Prop | Type | Intent |
|---|---|---|
| `items` | `Item[]` | oldest first |
| `getKey` | `(item) => string` | stable (the message's id) |
| `renderItem` | `(item, index) => ReactNode` | a `UserMessage` or an `AssistantMessage` |
| `getItemLabel` | `(item) => string` | each article's name: "Your message", "Answer" |
| `hasOlder`, `loadingOlder`, `onLoadOlder` | boolean, boolean, `() => void` | cursor paging upward |
| `announcement` | string | said once whenever it changes to new words |
| `label` | string | default "Conversation" |
| `openAt` | string | the key of a message to open at instead of the latest (2026-12-09: where a search found it, `20-chat.md` §15); a key not in the list opens at the latest |

## Behavior

- **Opens at the latest message**, or at `openAt`'s: that message is scrolled to the top of the view, holds the feed's tab stop and takes focus, once, when the list opens.
- **Follows the end:** while the reader is within 8 px of the end, an answer that grows keeps its end in view, in the frame it grows (`anchorTo: "end"`, `directDomUpdates`); a message appended while there is followed. A reader who has scrolled up stays where they are.
- **Jump to latest** shows while the reader is more than 160 px from the end; it brings the view to the end and focus to the latest message.
- **Earlier messages** are asked for once each time the reader comes within 480 px of the top, or at once while the messages do not fill the view, or when Page Up passes the first message. Prepending them keeps the message the reader is looking at where it was.
- **Heights are measured**, each message by a `ResizeObserver`, so an answer that grows as it streams is re-measured; an unmeasured one is estimated at 160 px.
- **Only what is near the view is drawn** (6 messages beyond each edge).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Jump to latest appearing | `motion.enter` (opacity, 0.75 rem) | a fade, `motion.reduced-fade` |
| Jumping | a smooth scroll to the end | instant |
| Following the end | none: the view stays at the end | — |

## Sound

Jump to latest: `navigate`, subtle, forward. The list itself is silent; each message's sounds are its own.

## Accessibility contract

- **Feed** (WAI-ARIA): each message an `article` with `aria-posinset` and `aria-setsize` (`-1` while earlier messages remain, as the length is not known); `aria-busy` on the feed while earlier ones load.
- **Keys:** one tab stop among the messages (the last one focused, or the latest); Page Down and Page Up move focus to the next and previous message, scrolling it into view; inside a message, Tab reaches its controls.
- **Announcements:** only the caller's, once (for example "Answer ready" when a turn finishes); never each word as it streams. The Answer's `aria-busy` marks a message still arriving.
- **Focus:** a focused message shows the 2 px focus ring around its column.
- **Forced colors:** the loading pill keeps a `CanvasText` edge; the ring uses `Highlight`.

## RTL

Messages are placed by the virtualizer from the physical left at full width (its requirement), so nothing in the list mirrors except what each message mirrors itself. Jump to latest is centered in both directions.

## Copy keys

`messageList.label`, `messageList.jump`, `messageList.olderLoading`.

## Tests

`MessageList.test.tsx` (a named feed, articles with their place, the unknown length, one tab stop, the announcement). `e2e/chat.spec.ts` (opening at the end; scrolling up with the wheel loads earlier messages without moving the one being read; Jump to latest and its focus; Page Up; a streaming answer followed in the very frame it grows; a reader who scrolled up left in place).

## Open items

- **The words of the announcement** and when the screen says it: the chat screen's.
