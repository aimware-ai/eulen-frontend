# Component spec: Source panel

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/source/SourcePanel.tsx`, live in the design playground at `/preview#source` and `/preview#workspace`. It settles `Source.md`'s unknown: where opening a source leads.
inputs: `20-chat.md` §5.7; `19-workspace-architecture.md` §5 (`?source=`) and §10; eulen-backend `CitationResponse` and `GET /v1/citations/{id}/page`; `Source.md` (the quote's rule); `02-direction.md` §6 item 1 (the source panel is evidence)
unknowns: none

## Purpose and admission

**Used for:** one source opened beside its answer.
**Not for:** an answer's source list or the citation popover (`Source.md`), a document viewer (the Library's).

## Anatomy

Inside the frame's panel or sheet, under the source's title (which the frame draws, with its bar and Close), from what was cited to where it is from (reordered 2026-12-30): "Page 14" in the secondary footnote, close under the title as its second line; the quote beside the 0.1875 rem Royal Blue rule at the reading-quote size; the action; then the page picture at the panel's width on a hairline with 0.625 rem corners. The parts are `space.4` apart.

## API

`title`, `page?`, `quote?`, `retracted?` (the paper is known to have been retracted: `RetractedNote` above the quote, `Source.md`; added 2027-01-01), `picture: { status: "none" } | { status: "loading", width, height } | { status: "ready", src, width?, height?, highlight? } | { status: "failed", retrying?, onRetry? }`, `action?` (one control under the quote, at its own width: the workspace passes Save to Library, `26-library.md` §4.5; added 2026-12-08), `document?` (added 2026-12-10).

- `highlight` (added 2026-12-10, `35-reader.md` §4.5): the passage's rectangle as fractions of the page, top-left origin (`CitationResponse.bbox`), drawn over the picture as a 2 px Royal Blue edge around a 16% Royal Blue tint, hidden from assistive technology (the quote is the text).
- `document` (added 2026-12-10, `35-reader.md` §4.2): the student's own file, open at the passage (the Reader), in place of the picture. The panel becomes a column; the quote shows its first four lines; the document takes the height left, at least 24 rem.

## States

| Picture | Shown |
|---|---|
| `none` | nothing: the source has no page (nothing is asked for), the backend has no picture of it, or it has not said yet |
| `loading` | the backend has named a picture and it is on its way: a placeholder at that picture's proportions; "Loading the page" read once |
| `ready` | the picture, named "Page 14 of {title}" |
| `failed` | "Couldn't show this page." (an alert) with Try again, which is busy and keeps focus while it is tried; the quote stays |

## Behavior

The picture comes from the screen as a `blob:` address (fetched with the bearer token, as profile pictures are, so the content policy is unchanged).

**No place is held for a picture that may not exist** (2026-12-30). Until then the panel showed a placeholder while it asked, and took it away when the backend had none, which read as a picture that vanished; papers, most of what is cited, have no page and so no picture at all.

**The student's own file never replaces a drawn picture:** the workspace shows none until the backend has said whose the source is.

## Motion

None of its own (the frame's panel or the sheet moves).

## Sound

Silent.

## Accessibility contract

The picture's alternative names the page and the source; the quote is a `blockquote` in its own direction; a failure is an alert.

## RTL

The rule at the inline start. A page keeps the digits it was written with: a locator is content.

## Copy keys

`sourcePanel.pictureLoading`, `.pictureAlt`, `.pictureFailed`, `.retry`; `source.page` (shared).

## Tests

`WorkspaceFrame.test.tsx` (the picture's name; its place at its own size; the failed state with Try again and the quote kept; no picture; Western digits for a page in Arabic; the passage's area at its place; a document after the quote and its action). `source.test.tsx` in `src/features/chat/` (nothing asked for a source with no page; no place shown for a picture there is not; the place, then the picture).
