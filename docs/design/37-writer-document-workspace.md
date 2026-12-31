# The Writer's document workspace

- **Status:** the document's design (§1–§8) was **approved by the founders in all its details on 2026-12-16**, after their visual review, and named the reference for the other two kinds. The spreadsheet and the slides (§12) were built on it the same day at their instruction and **await their review**. The workspace is the Writer's screen at `/writer/$documentId` for all three kinds; it replaces the layout of `32-writer.md` §4.2 and §14.2–§14.3, and nothing those sections say a document does or says has changed.
- **Inherits:** `32-writer.md` (everything the Writer does and says, unchanged), `31-writer-architecture.md` (saving, suggestions, history), `02-direction.md` ("Quiet Editorial": flat, hairlines and spacing, one brand colour kept for Eulen), `05-layout.md`, `08-interaction.md`, the component specs.

## 1. What was wrong

Read from the approved screen's code and its screenshots:

| What the founders felt | Where it comes from |
|---|---|
| The editor does not take the screen | The document sits inside a settings page: 24 px above, 16 px beside, a 72 rem cap, and the text in a 40 rem column at the inline start of it (`writer.css` `.eulen-writer-doc`, `.eulen-writer-surface`; `shell.css` `.eulen-settings-page`) |
| Too much sits above the text | Four rows before the first line: the workspace bar saying "Writer", the title, the status and actions, the toolbar |
| The toolbar is compressed | Its controls are the small size (32 px drawn), and the text style is four icon buttons |
| No room to move | The whole page scrolls as one, so the toolbar is held by `position: sticky` against a negative offset, and nothing shows where in a long document the student is |

Found on the way, and ended by this design: the earlier screen had two top-level headings, the bar's "Writer" and the document's title.

## 2. Why, how, what

- **Why.** A student writing an essay the night before it is due needs the page to feel like their page: room to write, their place in it visible, the tools where their hand already goes. The Writer's promise (the student writes, Eulen suggests, `32-writer.md` §1) is kept by a page that is plainly theirs.
- **How.** The document takes the workspace. Its title heads the bar, as a conversation's does. One toolbar row stays put; everything under it is the page, standing as paper on a desk and scrolling alone. Structure is at the start (the outline), Eulen at the end (Ask Eulen, the history), and a quiet strip under the page counts the words.
- **What.** §4 composes it; §5 says how it behaves; §6 says how it stays Eulen.

## 3. The patterns taken, and why

From how other document editors lay out the workspace: the editor owns the content area and the text's width is the reader's choice; one thin band of chrome; a toolbar that never wraps; related commands in a menu; structure at the start and context at the end; optional panels; the document's actions at the top end; quiet status at the edge; one Tab stop for the toolbar. Not taken: pagination and rulers (the document has no page geometry, so drawn page breaks would be invented), a menu bar, formatting only on selection, and any product's look.

## 4. Composition

```
┌──────┬──────────────────────────────────────────────────────────────────┐
│      │ ←  Biology notes ✎  Saved          Ask Eulen  History  Download ⋯ │  the workspace's bar
│      ├──────────────────────────────────────────────────────────────────┤
│ rail │ ☰ │ ↶ ↷ │ Heading 2 ▾ │ B I 🔗 │ • 1.                             │  one toolbar row
│      ├──────────┬─────────────────────────────────────────┬─────────────┤
│      │ Outline  │              desk                       │ Ask Eulen   │
│      │  Photo…  │    ┌─────────────────────────────┐      │  or         │
│      │   Inputs │    │            page             │      │ Version     │
│      │          │    │                             │      │ history     │
│      ├──────────┴────┴─────────────────────────────┴──────┴─────────────┤
│      │ 1,204 words     Cited: "…", page 3                    Standard ▾ │  the strip
└──────┴──────────────────────────────────────────────────────────────────┘
```

### 4.1 The bar

The workspace's own bar (3.5 rem), which today says "Writer", holds the document as it holds a conversation: **All documents** (a back arrow, mirrored in Arabic), the **title** as the page's one top-level heading with **Rename** beside it, the **save status** next to the title, and at the end **Ask Eulen** (the Accent button, D25), **Feedback** (2026-12-23, `32-writer.md` §4.8), **History**, **Download** and ⋯ (Delete document).

Below 60 rem of window, where the rail is a sheet and the bar also holds its button and New chat: the title keeps the bar with Ask Eulen and ⋯; the back arrow is not shown (the rail's button is beside the title); Rename, History and Download are in ⋯ (Download's formats under a "Download" heading); the save status moves to the strip. If text is enlarged past what one row holds, the actions go under the title rather than off the edge.

### 4.2 The toolbar

One row, 3 rem, that stays put: **Outline** · **Undo**, **Redo** · **Text style** (a menu: Paragraph, Heading 1 to 3) · **Bold**, **Italic**, **Link** · **Bulleted list**, **Numbered list** · **Insert** (2026-12-23: a table, a formula, code, a citation, a bibliography; `32-writer.md` §4.9–§4.10). Controls are the standard size (2.25 rem drawn, 32.4 px at the default text size; 44 px to press). It offers exactly what the document stores (`32-writer.md` B9). Controls stand `--target-gap` apart (11.6 px at the default text size, `--space-2` from about 136% text), so their pressing areas meet and never overlap (`05-layout.md` §7). Under 38 rem of row, Link and the two lists move into one **More formatting** menu; under 26 rem (a phone) Undo and Redo join them, keeping their shortcuts. Only where text is enlarged past what any row could hold does the row break onto a second line, so no control is ever off the edge. While a suggestion is reviewed or the history is open, the row is not shown, as today.

### 4.3 The desk and the page

Everything under the toolbar. The desk is the fill tone; the page is the ground with a hairline around it, the same pair a PDF's page has in the reader, so the two reading surfaces agree. No shadow: nothing here floats (`02-direction.md` §5). The page is one continuous sheet that always reaches the foot of the desk.

**Page width** is the student's, kept on the device:

- **Fit to window**, the default. The paper spans the desk, and the text grows with it, as a page does when a word processor fits it to the window's width. The text's size, its leading and its measure are scaled together, so a line holds about as many words at every size (about 80 characters) and the page keeps its proportions: what is written looks the same, larger. The scale steps with the room the page has: 1 under 60 rem, then 1.1, 1.2, 1.3, 1.4, and 1.5 from 102 rem. Each script's own reading sizes are what is scaled, so Arabic keeps its larger size and leading. Measured in #109's build, before the interface was drawn at 90% (`05-layout.md` §1.1; the proportions hold, the pixels are now smaller): at 1440 px with the outline closed the text column was 845 px of a 1,160 px surface (73%, at 21.6 px); with the outline open, 696 of 920 (76%, at 18 px); at 1920 px, 986 of 1,640 (60%, at 25.2 px). The first proposal's column was 640 px at every width.
- **Standard**: a 52 rem sheet, the 40 rem reading measure with a page's margins, at the interface's reading size whatever the room.
- **Full width**: the sheet fills the workspace at the reading size, for those who want the longest lines.

The page's margins follow the room it has (`--space-4`, 14.4 px, then 3 rem, then 6 rem at the sides). Under 40 rem of workspace the page fills it edge to edge with no desk, and the width is not offered because it would change nothing. Nothing about a phone or a tablet changes with the default: under 60 rem the scale is 1.

A suggestion's review and a version's changes are read on the same page, in place of the text (`32-writer.md` B6); their bar stays at the page's head while they scroll.

### 4.4 The outline

At the inline start, 15 rem, behind a hairline: the document's headings, indented by level, the first level heavier. Choosing one puts the cursor at that heading and brings it to the top of the view. The heading whose section the cursor is in is marked by a ground and a line at its start. With no headings it says how it comes to have them: "Headings you add appear here, so you can jump between them."

It is open by default and stays as the student left it on that device. Under 64 rem of workspace it opens as a sheet from the inline start instead, and closes when a heading is chosen.

### 4.5 The panel

At the inline end, 22 rem, behind a hairline: **Ask Eulen**, **Feedback** or the **version history**. Under 56 rem of workspace it sits above the page and the two scroll as one (`32-writer.md` §4.2).

### 4.6 The strip

Under the page, quiet: the **word count** at the start, the **cited passage** under the cursor in the middle (it was a line under the toolbar), and **Page width** at the end. On a narrow screen the save status joins it. Where the rail is beside the page, the strip is exactly as tall as the rail's account block, so its top hairline and the account's are one line across the workspace, at any text size; where the rail is a sheet, the strip is its own compact height (2.25 rem).

**A cited paper that was retracted** (founders, 2026-12-31; `retracted_sources`): the strip says "Cites a retracted paper" for as long as the document does, and each place is marked: a wavy line in the warning color under words that rest on it, the triangle after its reference in the text, the badge after its entry in the list, and the badge beside the cited passage while the cursor is on it. The reference picker names it in a choice's details. It is read with each save, and never stops one. A suggestion under review and a past version mark the same places, except in a paragraph whose words are compared one by one, which shows words alone, and the Library pickers say it in an item's details, chosen or not. **Copying takes the student's text alone** (`copying.ts`): the words Eulen adds to the page are left out of what is copied or cut.

## 5. Behavior

- Everything in `32-writer.md` §5 holds: nothing is applied without a decision, every action that needs the backend to hold the page saves first, the shortcuts are by physical key.
- **Scrolling.** The bar, the toolbar and the strip stay; the page, the outline and the panel each scroll on their own. While a suggestion or a version is read, the page's own scrolling can take focus, so it is reachable from the keyboard.
- **The word count** is of what is on the page now, saved or not, counted by the browser's own word rules for each script, so Arabic, English and a sentence mixing them count alike. Arabic uses its six plural forms and its digits.
- **The outline** is made of the headings on the page and nothing else.
- **Keyboard.** The toolbar is one Tab stop; arrows, Home and End move between its controls, in the reading direction. Tab leaves the text.
- **Motion and sound.** None added. A jump from the outline is instant: across a long document it is not a journey worth animating (`09-motion.md`'s purpose test). Menus, the sheet and toasts keep their own.

## 6. Staying Eulen

Every surface is flat, divided by hairlines; the only colour is the Accent on Ask Eulen. Type, colour, radii and controls are the tokens and components already approved; the page's own margins (3 rem, 4.5 rem, 6 rem) and the panels' widths are this surface's geometry, written once in its stylesheet (`05-layout.md` §2). The page-on-a-desk pair is the reader's. What is conventional is where things are; what is Eulen's is how they look and what they say. Nothing is drawn that the document does not hold: no page breaks, no ruler, no page count.

## 7. Decisions (approved 2026-12-16 as proposed)

| # | Decision | Proposed | Alternative |
|---|---|---|---|
| X1 | Where the title lives | In the workspace's bar, as a conversation's does, replacing "Writer" there | Keep "Writer" in the bar and the title in a row of the page (one more row above the text) |
| X2 | The page | Paper on a desk, one continuous sheet | No desk: the text on the workspace's ground, centred (Docs' "pageless") |
| X3 | Page width | Fit to window by default (the paper spans the desk and the text scales with it, up to 1.5), with Standard and Full width; kept on the device | Standard by default; or a fluid scale without steps |
| X4 | The outline | Built, open by default where there is room | Closed by default; or not built |
| X5 | Text style | One menu | Four buttons, as today |
| X6 | The strip | Word count, cited passage, page width | No strip: the count on demand |
| X7 | Control size in the toolbar | Standard (2.25 rem; 36 px when decided, 32.4 px at the 90% scale) | Small (2 rem; 32 px then, 28.8 px now), as today |
| X8 | The way back | "All documents" arrow before the title | None, as today (the rail) |
| X9 | Zoom | No separate control: Fit to window scales the page to the room, and the browser's zoom covers the rest | A zoom control in the strip, with the scale shown as a percentage |
| X10 | The cited passage's line | In the strip | Under the toolbar, as today |

## 8. Words

Everything said is the Writer's catalog, unchanged. Added, in both languages (`src/features/writer/studio/messages.ts`):

| Where | English | Arabic |
|---|---|---|
| Bar | All documents | كل المستندات |
| Toolbar | Outline; Text style; More formatting | المخطط؛ نمط النص؛ تنسيقات أخرى |
| Outline | Outline; Close outline; Headings you add appear here, so you can jump between them.; Heading without text | المخطط؛ إغلاق المخطط؛ تظهر هنا العناوين التي تضيفها، لتنتقل بينها.؛ عنوان بلا نص |
| Strip | {count} words; About this document; Page width; Fit to window; Standard; Full width | {count} كلمة (بصيغ الجمع الست)؛ عن هذا المستند؛ عرض الصفحة؛ ملء النافذة؛ قياسي؛ كامل العرض |

No word names how anything works (`CLAUDE.md` §6).

## 9. How it is built

- **One frame for the three kinds** (`src/features/writer/Workspace.tsx`, `studio/studio.css`): the toolbar's row, the surface, the panel at the inline start, the panel at the inline end, the strip, and a review or a version read as a page on the desk. A kind brings its toolbar, its surface and where that stands (a page, the desk, or edge to edge), its start panel and its strip.
- **One shell** (`DocumentScreen.tsx`): the open document's session (saving, a kept draft, suggestions, conflicts), its place in the workspace's bar, and what needs the student, handed to the frame. The rules of a session are in this one place.
- **The bar's place** (`studio/bar.tsx`): the workspace's frame draws an empty place at `/writer/$documentId` and the document fills it through a portal. It loads with the first document opened, not with the first signed-in page.
- With the rail collapsed in the Writer (`components/WorkspaceFrame.md`, "The rail, collapsed"), the workspace is the whole window.

## 10. Accessibility and verification

- The title is the page's one top-level heading; the outline is a navigation landmark; the panel and the strip are named; the toolbar is an ARIA toolbar with pressed states and `aria-keyshortcuts`. Targets are 44 px. In forced colors the page, the pressed control and the current outline entry keep an outline in system colors, and the focused text a ring (elsewhere it is shown by a line at the page's head, since a ring would only repeat the page's edge). The current outline entry is marked by a line and a ground, not colour alone.
- `e2e/backend/writer-visual.spec.ts` (a document) and `writer-sheets-slides-visual.spec.ts` (a spreadsheet and slides) run the `visual-qa` matrix against a real `eulen-backend`: the document, the outline, asking, a suggestion under review and the history; light and dark, increased contrast, forced colors, reduced motion; English and Arabic; 1440, 1024, 390 and 320 px with text at 200%; each view scanned for WCAG 2.2 AA and checked for sideways scrolling.
- `src/features/writer/studio/*.test.ts(x)`: the outline and the word count, the catalogs, and the screen's states.

## 11. What approval changed

The workspace replaced the earlier document screen at `/writer/$documentId`; the review addresses (`/proposed/writer`) and their build flag are gone; the earlier layout, its toolbar and its copy of the session rules are deleted.

## 12. The spreadsheet and the slides

The same frame, the same bar, the same panels and strip, the same review and history on a page. What differs is what each kind is: a document is read down a page, a spreadsheet is a field of cells with no edge, a deck is one slide at a time. The design follows that instead of repeating the page.

### 12.1 A spreadsheet

- **The toolbar row is the formula bar**, on one line and one height: **Undo** and **Redo** at the start, as in a document; the **selected cells' address** in a box of its own, 6 rem, left to right; and the **cell's content** in a field that takes the rest of the row. Before, the bar stood on two lines (a note under the field) with the address box taller than the field and the history buttons smaller than both.
- **The grid is the surface, edge to edge.** No desk and no paper: a grid has no page, and a margin around it would only take cells away. It fills everything between the toolbar and the strip and scrolls itself, both ways, with the letters and the numbers staying. It shows at least columns A to Z and 50 rows, so a wide window is full of cells, not blank past column L. Cells keep their size (2.75 × 7.5 rem): a wider window shows more of the sheet, where a document's page shows larger text, because a spreadsheet is read by seeing more.
- **The sheets are in the strip**, at its start, where every spreadsheet has them: each sheet's button, the chosen one's menu, **Add sheet**. At the strip's end, **why a formula went wrong** or that it is not calculated here (it was the note under the field, and is still said with the field).
- With a panel above the grid on a narrow screen, the grid keeps a height of its own and the two scroll as one.

### 12.2 Slides

- **The toolbar row:** **Slides** (shows and hides the list, as Outline does), **Undo**, **Redo**, and **Add slide**, in sight whether or not the list is open.
- **The slides are the panel at the inline start**, in the outline's place and with its behavior: beside the slide where there is room and kept as left on the device, a sheet from the inline start where there is not, closing when a slide is chosen. Each slide's number and title, the chosen one marked, its menu (Move up, Move down, Delete slide).
- **The slide is paper on the desk, fitted to the window**: as wide as the desk gives it and never taller than leaves it whole in view, at 16:9, square-cornered with a hairline as a document's page is. Its title, points and padding scale with its width (1 to 1.6), so a slide reads the same at every size. **Speaker notes** stand under it on the desk.
- **The strip:** "Slide {n} of {total}" at the start (it was in the toolbar), and the deck's limit when it is reached.

### 12.3 What is the same in all three

The bar and its narrow form; undo and redo first in the row; controls at the standard size, `--target-gap` apart; the panels' widths, hairlines and thresholds; the strip's height, which is the rail's account block's where the rail is beside it; a suggestion's review and a version's changes on a page that fits the window; every state's words; focus, direction and forced colors.
