# Answer: model output as reading text

- **Status:** built 2026-12-05, for founder review; implemented in `src/features/answer/`, live in the design playground (`/preview#answer`).
- **Sources:** `eulen-backend` (`MessageResponse` in `eulen/chat/schemas.py`: `content`, `citations`, `citation_markers`, `diagrams`; a turn's `delta` and `diagrams` events; `GET /v1/capabilities/diagrams` and `POST /v1/diagrams/preview` in `eulen/workspace/diagrams_router.py`; the citation grammar in `eulen/knowledge/citations.py`), `FRONTEND_TECH_STACK.md` §3.6, §5.2, §8.1, §8.2, `04-type.md` §2.2–§3, `06-color.md` §5.4, §5.8.

The renderer every surface that shows model output uses: a chat answer, finished or arriving, and later its reasoning, research reports and Council takes. It is not a screen: the chat screens that hold it are designed under their own brief.

## Anatomy

| Part | What it is |
|---|---|
| Root | `<div class="eulen-answer" data-reading-text>`, at most `40rem` wide (`04-type.md` §2.2); `aria-busy` while the answer streams |
| Blocks | paragraphs, headings, lists, quotations, tables, rules: plain semantic elements, each `dir="auto"` |
| Inline code, code blocks | the system monospace, left to right; a block has a bar with its language and a copy control, and scrolls inside itself |
| Formulas | `$$…$$`, typeset by KaTeX, left to right; single dollars stay text |
| Citation marker | the bracket the answer wrote (`[2, p. 14]`, `[2]–[5]`), as a control that opens what it cites |
| Diagram | a block fenced `mermaid` or `chart`: the server's picture for the page's color scheme, with its text one press away |

## States

| State | Shown as |
|---|---|
| Renderer loading | the answer's words as plain paragraphs, at reading size, never nothing (the renderer has its own chunk) |
| Streaming | unfinished Markdown completed for display as it arrives (an open bold, a half table, a fence still open); `aria-busy="true"`; no caret, no motion |
| Finished | the whole answer |
| A marker the backend resolved | a citation control |
| A marker not resolved (a live grounded answer before its thread is read again, an older answer, a bracket the backend could not tie to a source for certain) | the text it was written as |
| A diagram block the backend judged valid | code until its pictures arrive, then the picture |
| A diagram block invalid, incomplete, or not drawn just now | code, exactly as written; asked for again when the server says it may be drawn |
| A language not highlighted | plain code |
| A formula KaTeX cannot read | its TeX, in the code face |
| Hostile content | inert words (below) |

## Behavior

- **Safety** (`FRONTEND_TECH_STACK.md` §8.2): the Markdown and any raw HTML in it become a tree; GitHub's safe set of elements and attributes survives; pictures become their descriptions; only absolute `https:`, `http:` and `mailto:` links stay links, opening in a new tab with `noopener noreferrer nofollow`, and anything else keeps its words. Nothing reaches an HTML sink, so the page's one Trusted Types policy needs no HTML rule.
- **Citations:** `citation_markers` says where each marker stands in `content` and which verified citations it names; the client never reads the citation grammar itself. Pressing a marker opens a popover listing each source it cites: the document's title, its page where it has one, and the quoted words beside the evidence rule. Escape or a press outside closes it, and focus returns to the marker.
- **Diagrams:** a block is drawable only where `diagrams` judges its ordinal valid; the ordinal counts the answer's diagram fences as the backend does (CommonMark, nested ones included). The picture's width and height are the server's, scaled down to the column.
- **Code:** highlighted in the neutrals, with comments receding and keywords in SemiBold (`06-color.md` §5.8); a block still arriving is read only at its new lines. Copy writes the code as written and says so; where the clipboard is refused, the code is selected to copy by hand.

## Motion

None. An answer appears as it is written: words arrive in place, and a finished answer settles with nothing more (`12-design-system.md` §8, "Chat answer completion"). Opening a citation uses the menu surface's own entrance.

## Sound

Opening a citation plays `open`, subtle; closing it, `close`, subtle; a copy, `success`, subtle. The answer itself plays nothing: a run sounds once, when it ends, and that is the chat screen's.

## Accessibility contract

- Every block resolves its own direction; code, formulas and URLs stay left to right inside Arabic.
- A marker is a button whose name starts with the words it shows (WCAG 2.5.3), then its source: "[2], source: Chilling Injury of Grapefruit and its Control", or for a run "[1]–[2], 2 sources". Each value in a name is isolated (FSI … PDI).
- Code blocks and tables that are wider than the column scroll inside themselves and take keyboard focus (WCAG 2.1.1).
- KaTeX renders MathML beside its visual output, so a formula is read as mathematics.
- A diagram's picture is named by its kind ("Diagram", "Chart"), and its text version, the specification it was drawn from, is a native disclosure.
- Meaning is never color alone: a marker has its bracket and number, a keyword its weight.

## Direction and type

- Text in an answer has no stated language, so each block takes its script's family and sizes from the direction it resolves to (`04-type.md` §3; `tokens.css`, `[data-reading-text]`): an Arabic paragraph in the English interface reads in Rubik at Arabic sizes, an English one in the Arabic interface in Inter.
- A marker and a page locator keep the digits they were written with (`FRONTEND_TECH_STACK.md` §5.4); the interface's own words around them follow the interface's language.

## Copy keys

`answer.code.copy`, `answer.code.copied`, `answer.citation.one`, `answer.citation.many`, `answer.citation.page`, `answer.diagram.diagram`, `answer.diagram.chart`, `answer.diagram.text` (`src/lib/i18n/messages.ts`, English and Arabic).

## Open items

- **A palette for code**, if the founders want hues for it: the roles exist as tokens (`06-color.md` §5.8).
- **Where a citation leads:** the popover shows the passage; opening the source at its page (`PageImageResponse`) belongs to the chat or Library brief.
