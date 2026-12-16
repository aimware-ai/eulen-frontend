# Component spec: Attachment chip, list, trigger and preview

status: approved by the founders on 2026-12-06 (D33). Built 2026-12-05, in `src/components/attachment/`, live in the design playground at `/preview#attachment` and inside the Composer (`/preview#composer`).
inputs: `eulen-backend` `AttachmentResponse` and `IngestStatus` (`pending`, `processing`, `ready`, `failed` with `error_reason`), `GET /v1/capabilities/attachments` (`accepted` types and per-file caps), `POST /v1/attachments` (a presigned `PUT`, so the upload is the client's) in `eulen/chat/attachment_router.py` and `attachments.py`; `12-design-system.md` §2 and §8 ("Attachment chip"); `Chip.md`, `Card.md`; `15-sound.md` §4
unknowns: the upload's own client (the presigned `PUT` and its progress) is the screen's architecture; the copy for each `error_reason` is the caller's

## Purpose and admission

**Used for:** a file on its way into a message, in the Composer, and a file a sent message carries.
**Not for:** a Library item (its own surface, later), a tag (use a `Chip`).
**Members:** `AttachmentChip` (one file), `AttachmentList` (the row, with one live region), `AttachmentTrigger` (the button that opens the device's file picker), `AttachmentPreview` (a compact card for a file in a message).

## Anatomy

| Part | What it is |
|---|---|
| Chip | a 16 rem tile: 0.875 rem corners, a hairline, the page's ground; two lines beside a 2.25 rem badge; remove and retry at the inline end |
| Badge | the kind's Lucide icon (document, image, audio, video, spreadsheet, code, archive, other); a spinner while working without a known share; a determinate ring while uploading with one; a circled mark on failure |
| Name | SemiBold footnote; the stem is cut short with an ellipsis and the extension always stays (`Lecture 7 — memb….pdf`) |
| Second line | caption, secondary: where it is, changing in place (a text morph) |
| Row | chips side by side, wrapping, 0.5 rem apart, named "Attachments" |
| Preview | a small Card: the picture (4:3) or the kind's icon on the fill, the name as the card's one button, pages and size |

## A ready file that opens (added 2026-12-10)

`AttachmentItem.href`: where a ready file opens (the reader, `35-reader.md` §4.3). The name and details become one link whose reach is the chip (a stretched link); the chip's border darkens and the name is underlined under the pointer; focus rings the whole chip. `AttachmentList` and `AttachmentChip` take `renderLink` to render it with the router's anchor. A chip with no `href`, or not ready, is text as before.

## API

`AttachmentItem`: `{ id, name, size (bytes), mime, status: "pending" | "uploading" | "processing" | "ready" | "failed", progress?: number | null (0–1, while uploading), error?: string }`.

| Member | Props |
|---|---|
| `AttachmentChip` | `attachment`, `onRemove?`, `onRetry?` |
| `AttachmentList` | `items`, `onRemove?(id)`, `onRetry?(id)`, `onEmptied?()` (where focus goes when the last is removed), `label?` |
| `AttachmentTrigger` | `onFiles(files)`, `accept?`, `multiple?` (default true), `disabled?`, `label?`, `variant?`, `size?` |
| `AttachmentPreview` | `name`, `size`, `mime`, `src?` (a picture the caller holds: a `blob:` address), `pages?`, `onOpen?`, `onRemove?` |

## States (12-design-system.md §2)

| Status | `data-status` | Badge | Second line |
|---|---|---|---|
| `pending` | `pending` | the kind's icon | "Waiting to upload" |
| `uploading`, share known | `working` | a ring filling to the share | "Uploading, 45%" |
| `uploading`, share unknown | `working` | the spinner | "Uploading" |
| `processing` | `working` | the spinner | "Reading the file", under the pending shimmer |
| `ready` | `success` | the kind's icon, returning | its size, in the interface's digits ("2.4 MB", "٢٫٤ م.ب") |
| `failed` | `failure` | a circled mark on the failure fill | the caller's words (default "Couldn't be added"), in the failure color; Retry beside Remove, unless the item says trying again cannot help (`retryable: false`: too large, a type not read, or its bytes gone after a reload), when only Remove is offered |

The size is decimal (the backend's caps are), one decimal at most, through `Intl`'s units. A sent message's chips have no Remove.

## Behavior

- **Change in place:** a chip keeps its box from the first state to the last; only its badge and second line change.
- **Removing** moves focus to the next chip's Remove, or the one before, or (`onEmptied`) back to the Composer's field, never to the page. It moves on the next frame, and only if focus went with the removed button: a student who has already put focus elsewhere (clicked into the field to type) keeps it.
- **The picker** is the browser's own (a hidden file input the button opens); its value is cleared after each choice, so the same file can be chosen again. The `accept` list and the ten-file limit are the caller's, from the backend.
- **Previews never fetch:** a picture comes from the caller (`blob:` from the chosen file, or the API's presigned read URL once the screen has fetched it).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| The badge's glyph changes | `motion.icon`: 200 ms, from 80% | instant |
| The ring fills | `motion.resize` | instant |
| The second line changes | the text morph (`motion.text`), only the changed words | instant |
| Reading | the pending shimmer (`09-motion.md` §4.5), `loop`: the student started it | the words held still |

## Sound

`loading`, subtle, when work starts (uploading or reading, after a chip appeared waiting or was retried); `success`, subtle, when it becomes ready; `error` when it fails. A chip that appears already settled (a message read again) is silent; several files settling together are one sound (`15-sound.md` §5). Remove: `close`, subtle. Opening a preview: `open`, subtle.

## Accessibility contract

- **List:** a `ul` named "Attachments"; each chip a `li` whose text is the name and the second line.
- **Progress:** a visually hidden native `progress` named "Uploading {name}", 0–100.
- **Announcements:** one polite `output` per row says "{name} is ready." or "{name} couldn't be added. {reason}", once per change; starting work is not announced (the student just chose the file, and the chip says it).
- **Buttons:** "Remove {name}" (the Chip's key), "Try {name} again", "Attach files"; the preview's button is named by the file's name, its reach the whole card.
- **Color is never alone:** a failure has its mark, its words and its color.
- **Forced colors:** chips and badges keep `CanvasText` edges.

## RTL

Logical sides; the badge at the inline start, the buttons at the end. A name resolves its own direction (`dir="auto"`, isolated with `bdi`), so an Arabic name in the English interface reads right to left, extension included. The ring fills counter-clockwise in Arabic (progress follows the reading direction).

## Copy keys

`attachment.status.pending`, `.uploading`, `.uploadingProgress`, `.processing`, `.ready`, `.failed`, `attachment.progress`, `attachment.retry`, `attachment.open`, `attachment.announce.ready`, `attachment.announce.failed`, `attachment.pages`, `composer.attach`, `composer.attachments`, `chip.remove`.

## Tests

`Attachment.test.tsx` (the name split, kinds, sizes in both digit systems, each state, the sounds of changes only, failure and retry, the one announcement, focus after removal, previews and Arabic plurals). `e2e/chat.spec.ts` (a real file through every state, the extension kept, a failure retried, focus back to the field).

## Open items

- **Words for each `error_reason`** (`type_rejected`, `parse_failed`, `no_content`, `upload_not_received`…): the caller's, with `ux-writing`.
