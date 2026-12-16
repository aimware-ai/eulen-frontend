# The Writer's document workspace: proposal

- **Status: proposed, not approved.** Written and built on 2026-12-16 at the founders' instruction to redesign the Writer's document screen and leave it ready for visual review. It changes nothing a student sees: the approved screen (`32-writer.md` §4.2) stays at `/writer/$documentId`, and the proposal is shown only at `/proposed/writer` in the development server and design-preview builds (§9). Its decisions X1 to X10 (§7) are the founders' to make. Once one pattern is agreed, it is applied to the spreadsheet and the slides (§11).
- **Inherits:** `32-writer.md` (everything the Writer does and says, unchanged), `31-writer-architecture.md` (saving, suggestions, history), `02-direction.md` ("Quiet Editorial": flat, hairlines and spacing, one brand colour kept for Eulen), `05-layout.md`, `08-interaction.md`, the component specs.
- **Evidence:** `research/2026-12-16-document-editor-workspace-study.md`.

## 1. What was wrong

Read from the approved screen's code and its screenshots:

| What the founders felt | Where it comes from |
|---|---|
| The editor does not take the screen | The document sits inside a settings page: 24 px above, 16 px beside, a 72 rem cap, and the text in a 40 rem column at the inline start of it (`writer.css` `.eulen-writer-doc`, `.eulen-writer-surface`; `shell.css` `.eulen-settings-page`) |
| Too much sits above the text | Four rows before the first line: the workspace bar saying "Writer", the title, the status and actions, the toolbar |
| The toolbar is compressed | Its controls are the small size (32 px drawn), and the text style is four icon buttons |
| No room to move | The whole page scrolls as one, so the toolbar is held by `position: sticky` against a negative offset, and nothing shows where in a long document the student is |

Found on the way, and left as it is until the founders decide (§10): the approved screen has two top-level headings, the bar's "Writer" and the document's title.

## 2. Why, how, what

- **Why.** A student writing an essay the night before it is due needs the page to feel like their page: room to write, their place in it visible, the tools where their hand already goes. The Writer's promise (the student writes, Eulen suggests, `32-writer.md` §1) is kept by a page that is plainly theirs.
- **How.** The document takes the workspace. Its title heads the bar, as a conversation's does. One toolbar row stays put; everything under it is the page, standing as paper on a desk and scrolling alone. Structure is at the start (the outline), Eulen at the end (Ask Eulen, the history), and a quiet strip under the page counts the words.
- **What.** §4 composes it; §5 says how it behaves; §6 says how it stays Eulen.

## 3. The patterns taken, and why

From the study's §3: the editor owns the content area and the text's width is the reader's choice; one thin band of chrome; a toolbar that never wraps; related commands in a menu; structure at the start and context at the end; optional panels; the document's actions at the top end; quiet status at the edge; one Tab stop for the toolbar. Not taken: pagination and rulers (the document has no page geometry, so drawn page breaks would be invented), a menu bar, formatting only on selection, and any product's look.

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

The workspace's own bar (3.5 rem), which today says "Writer", holds the document as it holds a conversation: **All documents** (a back arrow, mirrored in Arabic), the **title** as the page's one top-level heading with **Rename** beside it, the **save status** next to the title, and at the end **Ask Eulen** (the Accent button, D25), **History**, **Download** and ⋯ (Delete document).

Below 60 rem of window, where the rail is a sheet and the bar also holds its button and New chat: the title keeps the bar with Ask Eulen and ⋯; the back arrow is not shown (the rail's button is beside the title); Rename, History and Download are in ⋯ (Download's formats under a "Download" heading); the save status moves to the strip. If text is enlarged past what one row holds, the actions go under the title rather than off the edge.

### 4.2 The toolbar

One row, 3 rem, never scrolling and never wrapping: **Outline** · **Undo**, **Redo** · **Text style** (a menu: Paragraph, Heading 1 to 3) · **Bold**, **Italic**, **Link** · **Bulleted list**, **Numbered list**. Controls are the standard size (36 px drawn, 44 px to press). It offers exactly what the document stores (`32-writer.md` B9). Controls stand 8 px apart, so their pressing areas meet and never overlap. Under 38 rem of row, Link and the two lists move into one **More formatting** menu; under 26 rem (a phone) Undo and Redo join them, keeping their shortcuts. Only where text is enlarged past what any row could hold does the row break onto a second line, so no control is ever off the edge. While a suggestion is reviewed or the history is open, the row is not shown, as today.

### 4.3 The desk and the page

Everything under the toolbar. The desk is the fill tone; the page is the ground with a hairline around it, the same pair a PDF's page has in the reader, so the two reading surfaces agree. No shadow: nothing here floats (`02-direction.md` §5). The page is one continuous sheet that always reaches the foot of the desk.

**Page width** is the student's, kept on the device:

- **Fit to window**, the default. The paper spans the desk, and the text grows with it, as a page does when a word processor fits it to the window's width. The text's size, its leading and its measure are scaled together, so a line holds about as many words at every size (about 80 characters) and the page keeps its proportions: what is written looks the same, larger. The scale steps with the room the page has: 1 under 60 rem, then 1.1, 1.2, 1.3, 1.4, and 1.5 from 102 rem. Each script's own reading sizes are what is scaled, so Arabic keeps its larger size and leading. Measured in the build: at 1440 px with the outline closed the text column is 845 px of a 1,160 px surface (73%, at 21.6 px); with the outline open, 696 of 920 (76%, at 18 px); at 1920 px, 986 of 1,640 (60%, at 25.2 px). The first proposal's column was 640 px at every width.
- **Standard**: a 52 rem sheet, the 40 rem reading measure with a page's margins, at the interface's reading size whatever the room.
- **Full width**: the sheet fills the workspace at the reading size, for those who want the longest lines.

The page's margins follow the room it has (16 px, then 3 rem, then 6 rem at the sides). Under 40 rem of workspace the page fills it edge to edge with no desk, and the width is not offered because it would change nothing. Nothing about a phone or a tablet changes with the default: under 60 rem the scale is 1.

A suggestion's review and a version's changes are read on the same page, in place of the text (`32-writer.md` B6); their bar stays at the page's head while they scroll.

### 4.4 The outline

At the inline start, 15 rem, behind a hairline: the document's headings, indented by level, the first level heavier. Choosing one puts the cursor at that heading and brings it to the top of the view. The heading whose section the cursor is in is marked by a ground and a line at its start. With no headings it says how it comes to have them: "Headings you add appear here, so you can jump between them."

It is open by default and stays as the student left it on that device. Under 64 rem of workspace it opens as a sheet from the inline start instead, and closes when a heading is chosen.

### 4.5 The panel

At the inline end, 22 rem, behind a hairline: **Ask Eulen** or the **version history**, exactly as they are today. Under 56 rem of workspace it sits above the page and the two scroll as one (`32-writer.md` §4.2).

### 4.6 The strip

Under the page, quiet: the **word count** at the start, the **cited passage** under the cursor in the middle (it was a line under the toolbar), and **Page width** at the end. On a narrow screen the save status joins it. Where the rail is beside the page, the strip is exactly as tall as the rail's account block, so its top hairline and the account's are one line across the workspace, at any text size; where the rail is a sheet, the strip is its own compact height (2.25 rem).

## 5. Behavior

- Everything in `32-writer.md` §5 holds: nothing is applied without a decision, every action that needs the backend to hold the page saves first, the shortcuts are by physical key.
- **Scrolling.** The bar, the toolbar and the strip stay; the page, the outline and the panel each scroll on their own. While a suggestion or a version is read, the page's own scrolling can take focus, so it is reachable from the keyboard.
- **The word count** is of what is on the page now, saved or not, counted by the browser's own word rules for each script, so Arabic, English and a sentence mixing them count alike. Arabic uses its six plural forms and its digits.
- **The outline** is made of the headings on the page and nothing else.
- **Keyboard.** The toolbar is one Tab stop; arrows, Home and End move between its controls, in the reading direction. Tab leaves the text.
- **Motion and sound.** None added. A jump from the outline is instant: across a long document it is not a journey worth animating (`09-motion.md`'s purpose test). Menus, the sheet and toasts keep their own.

## 6. Staying Eulen

Every surface is flat, divided by hairlines; the only colour is the Accent on Ask Eulen. Type, spacing, radii and controls are the tokens and components already approved; no value is new. The page-on-a-desk pair is the reader's. What is conventional is where things are; what is Eulen's is how they look and what they say. Nothing is drawn that the document does not hold: no page breaks, no ruler, no page count.

## 7. Decisions for the founders

| # | Decision | Proposed | Alternative |
|---|---|---|---|
| X1 | Where the title lives | In the workspace's bar, as a conversation's does, replacing "Writer" there | Keep "Writer" in the bar and the title in a row of the page (one more row above the text) |
| X2 | The page | Paper on a desk, one continuous sheet | No desk: the text on the workspace's ground, centred (Docs' "pageless") |
| X3 | Page width | Fit to window by default (the paper spans the desk and the text scales with it, up to 1.5), with Standard and Full width; kept on the device | Standard by default; or a fluid scale without steps |
| X4 | The outline | Built, open by default where there is room | Closed by default; or not built |
| X5 | Text style | One menu | Four buttons, as today |
| X6 | The strip | Word count, cited passage, page width | No strip: the count on demand |
| X7 | Control size in the toolbar | Standard (36 px) | Small (32 px), as today |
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

## 9. How it is kept apart

- All of it is new files under `src/features/writer/studio/`, with two routes, `/proposed/writer` (the student's documents, each opening in the proposal, with the current screen one link away) and `/proposed/writer/$documentId`.
- **A production build compiles it out**, as it does the design playground (`VITE_DESIGN_PREVIEW`); there, both addresses lead to the approved screens.
- The approved screens' files are untouched. Two files outside the Writer gained lines, each behind the same build flag, so a production build holds none of them: `features/chat/routing.ts` (the addresses belong to the Writer, so the rail marks it) and `features/chat/Workspace.tsx` (the bar's place for the open document).
- The rules of an open document (saving, a kept draft, suggestions, conflicts) are the approved screen's own, stated once more in `studio/session.ts` because that screen keeps them inside its component. On approval the two become one. That screen's rules for a kind the plan cannot edit have no case for a document and are not in the copy: they join it when the workspace is applied to the spreadsheet and the slides.
- A spreadsheet or slides opened at the proposal's address goes to its approved screen. Deleting a document from the proposal leads to the approved list, as deleting does today.

## 10. Accessibility and verification

- The title is the page's one top-level heading; the outline is a navigation landmark; the panel and the strip are named; the toolbar is an ARIA toolbar with pressed states and `aria-keyshortcuts`. Targets are 44 px. In forced colors the page, the pressed control and the current outline entry keep an outline in system colors, and the focused text a ring (elsewhere it is shown by a line at the page's head, since a ring would only repeat the page's edge). The current outline entry is marked by a line and a ground, not colour alone.
- `e2e/backend/writer-studio-visual.spec.ts` runs the `visual-qa` matrix against a real `eulen-backend`: the document, the outline, asking, a suggestion under review and the history; light and dark, increased contrast, forced colors, reduced motion; English and Arabic; 1440, 1024, 390 and 320 px with text at 200%; each view scanned for WCAG 2.2 AA and checked for sideways scrolling.
- `src/features/writer/studio/*.test.ts(x)`: the outline and the word count, the catalogs, and the screen's states.

## 11. After approval

1. Replace the approved document screen with the workspace at `/writer/$documentId`, leave one copy of the session rules (with the rules for a kind the plan cannot edit), delete the older layout, and amend `32-writer.md` §4.2.
2. Apply the same frame to the spreadsheet (the formula bar in the toolbar's row, the sheets in the strip's place) and the slides (the slide list where the outline is).
