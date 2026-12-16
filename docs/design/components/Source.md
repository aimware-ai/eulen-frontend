# Component spec: Sources (passage, list, chip)

status: approved by the founders on 2026-12-06 (D33). Built 2026-12-05, in `src/components/source/`, live in the design playground at `/preview#source` and under the replayed answer (`/preview#message`). `SourcePassage` also draws each source in the Answer's citation popover (`components/Answer.md`).
inputs: `eulen-backend` `CitationResponse` (`document_title`, `page`, `quote`) and `MessageResponse.citations`; `components/Answer.md` (the citation popover, whose drawing moved here unchanged); `12-design-system.md` §7 item 9 (D31) and §8 ("Inline citation / source chip"); `06-color.md` §1 (Royal Blue is evidence)
unknowns: none. Opening a source leads to the source panel (`SourcePanel.md`, `20-chat.md` §5.7)

## Purpose and admission

**Members:** `SourcePassage` (a source: title, page, quote), `SourceList` (an answer's sources), `SourceChip` (a source named in a line).
**Not for:** the citation marker inside an answer (the Answer's own control).

## Anatomy

| Part | What it is |
|---|---|
| Passage | the title (SemiBold) and "Page 14" (secondary) on one line; the quote beneath, at reading-quote size, beside a 0.1875 rem Royal Blue rule |
| List | a heading ("Sources", footnote, secondary), then rows: the number in a Royal Blue outlined pill, the passage with its quote cut at two lines; rows 44 px tall at least, 0.625 rem corners |
| Chip | a pill: the number, the title cut short at 14 rem, the page; a hairline edge |

## API

| Member | Props |
|---|---|
| `SourcePassage` | `title`, `page?`, `quote?`, `onOpen?` (the title becomes the row's one button) |
| `SourceList` | `sources: { id, label?, title, page?, quote? }[]`, `onOpen?(id)`, `label?` |
| `SourceChip` | `title`, `label?`, `page?`, `onOpen` |

## States

| Member | States |
|---|---|
| List | read only (no `onOpen`); openable (rows are buttons); a row pointed at or focused (the sliding highlight); empty (draws nothing) |
| Chip | rest; pointed at or focused (the evidence accent: 10% Royal Blue fill, Royal Blue edge); pressed (16%) |

## Behavior

- **Opening** calls `onOpen`; where it leads is the caller's. A row's button is its title; its reach covers the row (as a card's title does), so nothing is nested inside it.
- **The sliding highlight (D31):** one surface slides between the rows under the pointer and the keyboard (`ItemHighlight`); rows paint no fill of their own. Reduced motion places it at once.
- **Order** is the answer's own.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| The highlight | `09-motion.md` §4.10 | placed at once |
| The chip's fill | `motion.feedback` | instant |

## Sound

Opening a source, from the list or a chip: `open`, subtle. The popover's sounds are the Answer's.

## Accessibility contract

- **List:** a `section` named by its heading, an ordered list, each openable row one button named by the source's title.
- **Chip:** one button whose name is what it shows: "2 Cell Biology Page 41" (spaces between its parts, so it reads as words).
- **Focus:** a row's focus ring covers the row; the chip's sits 2 px out.
- **Evidence is never color alone:** the number has its pill, the quote its rule and its words.
- **Forced colors:** numbers and chips in `LinkText`; the highlight is not drawn and the focus ring is `Highlight`.

## RTL

Logical sides: the number at the inline start, the quote's rule at the inline start. A title and a quote each resolve their own direction; a page keeps the digits it was written with (a locator is content, `FRONTEND_TECH_STACK.md` §5.4), with the interface's word for "page".

## Copy keys

`source.list`, `source.page` (renamed from `answer.citation.page` when the passage moved here).

## Tests

`Source.test.tsx` (read only and openable lists, the highlight, `open`, empty, Arabic page label, the chip's name). `e2e/chat.spec.ts` (opening from a row). `e2e/answer.spec.ts` and `Answer.test.tsx` hold the popover, unchanged.

## Open items

None. A source opens in the source panel beside its answer, or as a sheet in narrow space (`SourcePanel.md`, `WorkspaceFrame.md`).
