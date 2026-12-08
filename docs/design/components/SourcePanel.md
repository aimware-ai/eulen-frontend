# Component spec: Source panel

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/source/SourcePanel.tsx`, live in the design playground at `/preview#source` and `/preview#workspace`. It settles `Source.md`'s unknown: where opening a source leads.
inputs: `20-chat.md` §5.7; `19-workspace-architecture.md` §5 (`?source=`) and §10; eulen-backend `CitationResponse` and `GET /v1/citations/{id}/page`; `Source.md` (the quote's rule); `02-direction.md` §6 item 1 (the source panel is evidence)
unknowns: none

## Purpose and admission

**Used for:** one source opened beside its answer.
**Not for:** an answer's source list or the citation popover (`Source.md`), a document viewer (the Library's).

## Anatomy

Inside the frame's panel or sheet (which supplies the title and Close): "Page 14" in the secondary footnote; the page picture at the panel's width on a hairline with 10 px corners; the quote beside the 3 px Royal Blue rule at the reading-quote size.

## API

`title`, `page?`, `quote?`, `picture: { status: "none" } | { status: "loading" } | { status: "ready", src, width?, height? } | { status: "failed", onRetry? }`, `action?` (one control under the quote, at its own width: the workspace passes Save to Library, `26-library.md` §4.5; added 2026-12-08).

## States

| Picture | Shown |
|---|---|
| `none` | nothing (the backend has no picture for the source) |
| `loading` | a placeholder at the page's proportions; "Loading the page" read once |
| `ready` | the picture, named "Page 14 of {title}" |
| `failed` | "Couldn't show this page." (an alert) with Try again; the quote stays |

## Behavior

The picture comes from the screen as a `blob:` address (fetched with the bearer token, as profile pictures are, so the content policy is unchanged).

## Motion

None of its own (the frame's panel or the sheet moves).

## Sound

Silent.

## Accessibility contract

The picture's alternative names the page and the source; the quote is a `blockquote` in its own direction; a failure is an alert.

## RTL

The rule at the inline start. A page keeps the digits it was written with: a locator is content.

## Copy keys

`sourcePanel.pictureLoading`, `.pictureAlt`, `.pictureAltNoPage`, `.pictureFailed`, `.retry`; `source.page` (shared).

## Tests

`WorkspaceFrame.test.tsx` (the picture's name; the failed state with Try again and the quote kept; no picture; Western digits for a page in Arabic).
