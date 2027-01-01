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
| List | one line that counts the sources ("14 sources", a `Disclosure`), closed; opened, the rows, then **Hide sources** as the last row, as wide as a source, its chevron under the numbers. Rows: the number in a Royal Blue outlined pill, the passage with its quote cut at two lines; rows 44 px tall at least, 0.625 rem corners |
| Chip | a pill: the number, the title cut short at 14 rem, the page; a hairline edge |
| Retracted | on a paper known to have been retracted: the `warning` badge "Retracted paper" with its triangle, after the title and page. The list's closed line says it too ("5 sources, 2 retracted", with the triangle), because the list is closed until it is asked for |

## API

| Member | Props |
|---|---|
| `SourcePassage` | `title`, `page?`, `quote?`, `retracted?`, `onOpen?` (the title becomes the row's one button) |
| `SourceList` | `sources: { id, label?, title, page?, quote?, retracted? }[]`, `onOpen?(id)`, `expanded`, `onExpandedChange(expanded)` |
| `SourceChip` | `title`, `label?`, `page?`, `onOpen` |

## States

| Member | States |
|---|---|
| List | closed (as an answer first shows it); open; read only (no `onOpen`); openable (rows are buttons); a row pointed at or focused (the sliding highlight); empty (draws nothing) |
| Chip | rest; pointed at or focused (the evidence accent: 10% Royal Blue fill, Royal Blue edge); pressed (16%) |

## Behavior

- **Opening** calls `onOpen`; where it leads is the caller's. A row's button is its title; its reach covers the row (as a card's title does), so nothing is nested inside it.
- **The sliding highlight (D31):** one surface slides between the rows under the pointer and the keyboard (`ItemHighlight`); rows paint no fill of their own. **Hide sources** is one of them (2026-12-31), so moving on to it from the last source carries the highlight along instead of putting it out and lighting another beside it. The surface keeps its own layer while the list is open: made only while it moved, it had the words over it drawn again at every arrival and leaving. Reduced motion places it at once.
- **Closed until asked for** (founders, 2026-12-30): an answer can cite many sources, and its own markers already lead to each. The screen holds what the student opened, since an answer can be drawn again as its conversation scrolls.
- **Hide sources**, at the list's foot, closes it without scrolling back: focus goes to the line that opens it, and that line is brought into view.
- **Order** is the answer's own.
- **A retracted paper stays in use and says so** (founders, 2026-12-31): `retracted` is `eulen-backend`'s `source_retracted`, true only of a source whose paper is known at that read to have been retracted: the paper itself, saved or uploaded, or a student's file headed by that one paper, such as a summary of it. So the note says "The paper in this source was retracted", never that the source was. False says nothing about a source, so nothing is drawn for it, and never that it was checked. The same words stand everywhere (`Retracted.tsx`): `RetractedBadge` beside a title (here, a Library row, a card's words, a set's source, a Writer reference list), `RetractedNote` where the source is opened by itself (the source panel, a Library item's page), saying what it means and what to do, and `RetractedMark`, the triangle alone, on a reference inside Writer's text.
- **In the citation popover**, the source stands beside its quoted words rather than over them, wherever the popover is at least 32 rem wide (`Answer.md`).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| The list opens, closes | `Disclosure.md` | instant |
| The highlight | `09-motion.md` §4.10 | placed at once |
| The chip's fill | `motion.feedback` | instant |

## Sound

Opening a source, from the list or a chip: `open`, subtle. Opening and closing the list: `toggle`, subtle (`Disclosure.md`), from its foot too. The popover's sounds are the Answer's.

## Accessibility contract

- **List:** a `section` named "Sources", its line a button with `aria-expanded`, an ordered list, each openable row one button named by the source's title.
- **Chip:** one button whose name is what it shows: "2 Cell Biology Page 41" (spaces between its parts, so it reads as words).
- **Focus:** a row's focus ring covers the row, drawn inside it, **Hide sources** included; the chip's sits 2 px out.
- **A retracted source** reached by its button alone still says so: the button is described by the badge.
- **Evidence is never color alone:** the number has its pill, the quote its rule and its words.
- **Forced colors:** numbers and chips in `LinkText`; the highlight is not drawn and the focus ring is `Highlight`.

## RTL

Logical sides: the number at the inline start, the quote's rule at the inline start. A title and a quote each resolve their own direction; a page keeps the digits it was written with (a locator is content, `FRONTEND_TECH_STACK.md` §5.4), with the interface's word for "page".

## Copy keys

`source.list`, `source.count`, `source.count.retracted`, `source.retracted`, `source.retracted.detail`, `source.hide`, `source.page` (renamed from `answer.citation.page` when the passage moved here).

## Tests

`Source.test.tsx` (closed and opened, closing from the foot with focus given back, read only and openable lists, the highlight, `open`, empty, Arabic page label, the chip's name). `e2e/chat.spec.ts` (opening the list, closing it from its foot, opening a source from a row). `e2e/retracted.spec.ts` (a retracted paper in an answer, the Library, cards and Writer, in both languages, with axe). `e2e/answer.spec.ts` and `Answer.test.tsx` hold the popover.

## Open items

None. A source opens in the source panel beside its answer, or as a sheet in narrow space (`SourcePanel.md`, `WorkspaceFrame.md`).
