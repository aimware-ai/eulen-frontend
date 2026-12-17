# Study: how document editors lay out the editing workspace

status: complete 2026-12-16
inputs: the vendors' own help, support and release pages for Google Docs, Word for the web, Pages for iCloud, Notion, Dropbox Paper and Anara, Microsoft's command-bar guidance, and the W3C's ARIA toolbar pattern, read on 2026-12-16 (list in §5); Eulen's Writer as built (`32-writer.md`, `src/features/writer/`)
unknowns: **no pixel height or panel width is documented in any source reached, and none is quoted here.** Craft's help pages were not found. No official page describing Word for the web's status bar or navigation pane was reached. None of the vendors documents whether the editor's chrome mirrors in a right-to-left interface. Pages marked "summary" in §5 were read through search-result summaries, not in full. Claims marked **[I]** are this study's inference from use, not a source's statement

Evidence behind `37-writer-document-workspace.md`. Nothing was installed, copied or measured from a product; the pages were read as data.

## 1. Why this study

The founders found the Writer's document screen confined: the editor in a narrow column inside a page with its own margins, under a compressed toolbar, where Google Docs and Word give the document the whole workspace. This study asks what, concretely, makes those editors feel that way, and which of it is convention a student already knows.

## 2. What the editors do

| Area | Finding | Source |
|---|---|---|
| Chrome | Word for the web's default is a single-line ribbon that "shows your commands in a single line"; it can be collapsed (Ctrl+F3). Docs' 2023 refresh is described as "a simplified user interface at the top"; its compact mode hides the menus | S4, S5, S1, S2 |
| Chrome | Pages for iCloud has one toolbar with View, Format and Document buttons | S7 |
| Chrome | Dropbox Paper shows formatting only when text is selected; Notion keeps page settings under one menu | S8, S10 |
| The page | Docs offers a paginated page or "pageless", which "continuously scrolls without page breaks", with a narrow, medium or wide text width the reader chooses for themselves | S11 |
| The page | Notion's column is centred by default, with a per-page "Full width"; Coda has standard, wide and full | S10, S12 |
| The page | The chrome stays put and only the page scrolls | [I]: true of each in use, stated by none |
| Toolbar | In Word, commands that do not fit move into a "More options" menu by width, and buttons with an arrow group similar commands. Microsoft's general guidance: order by importance, overflow at breakpoints, reverse under right-to-left flow | S4, S13 |
| Toolbar | The text style as one menu, and undo and redo at the leading edge | [I] for Docs and Word |
| Panels | Structure at the start: Docs' "Tabs & outlines" panel opens from the top left and is open by default for new documents; Pages' left sidebar holds thumbnails or the table of contents; Paper's contents sit in the left margin | S15, S7, S16 |
| Panels | Context at the end: Pages' Format and Document sidebars; Notion's comments; Docs' Gemini panel, opened from the top right; Anara's chat "beside the note" | S7, S17, S18, S9 |
| Panels | Whether a panel pushes the page or covers it is not documented; on a desktop they push | [I] |
| Status | Word counts words as you type in its status bar; Docs has no status bar, and shows a count in a dialog or an optional box at the bottom left | S21, S20 |
| Small screens | Only Word's overflow is documented for a narrow window. Docs on Android tablets puts a Format panel beside the document | S4, S22 |
| Direction | In Docs, right-to-left controls appear when a document has such text, and paragraph direction is a toolbar button. In desktop Office the display language sets the interface's direction, separately from the text's | S23, S24 |
| Keyboard | The ARIA toolbar pattern: one Tab stop, arrow keys between controls, Home and End optional, a label, for three or more controls. Word moves between regions with Ctrl+F6 | S25, S5 |

## 3. What they share

Conventions a student will expect (`CLAUDE.md` §4.2, Jakob):

1. **The editor owns the whole content area**, and how wide the text runs is the reader's choice, not a fixed narrow column (S10, S11, S12).
2. **The chrome is one thin band** (S4).
3. **A toolbar never wraps to a second row**: what does not fit goes into a "more" menu, in order of importance (S4, S13).
4. **Related commands collapse into a menu** (S4).
5. **Structure at the start, context at the end**: the outline on one side, the assistant and the history on the other (S7, S15, S17, S18).
6. **Panels are optional**, toggled from the bar, so the page takes the space back (S7, S15, S18).
7. **The document's own actions sit at the top end** (S3, S6).
8. **Status is quiet and at the edge**, at the bottom or on demand (S20, S21).
9. **The toolbar is one Tab stop** (S25).

Each product's own identity, not convention: a paginated sheet with rulers (Docs' pages, Word) against a pageless block editor with formatting on selection (Notion, Paper) (S8, S11); and where the assistant sits, with a side panel at the end the emerging norm (S9, S18).

## 4. What Eulen takes, and what it does not

Taken, because a student already knows it: patterns 1 to 9, as `37-writer-document-workspace.md` §3 sets out.

Not taken:

- **Pagination, rulers and page numbers.** Eulen's document is a list of blocks with no page geometry (`31-writer-architecture.md` §10); page breaks drawn in the editor would be invented, since the real ones are made when the file is exported. The page is shown as one continuous sheet, which is Docs' "pageless" on paper.
- **A menu bar and a ribbon of tabs.** The Writer offers only what the document's model stores (`32-writer.md` B9): nine controls, which one row holds.
- **Formatting only on selection** (Paper, Notion). It hides the controls a student needs to find; a visible row is the convention of the two editors the founders named.
- **Any product's look.** The desk, the page and the controls are Eulen's own tokens and components (`02-direction.md` §7.4).

## 5. Sources

- S1 https://workspaceupdates.googleblog.com/2023/03/refreshed-ui-google-drive-docs-sheets-slides.html
- S2 https://support.google.com/docs/answer/179738?hl=en
- S3 https://support.google.com/docs/answer/6033474?hl=en
- S4 https://support.microsoft.com/en-us/office/using-the-simplified-ribbon-in-word-for-the-web-c145ac47-ddea-497e-bacc-31699e09a6cc
- S5 https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2
- S6 https://support.microsoft.com/en-us/office/document-modes-in-word-263564df-4a7d-4526-9bbd-1186dc1b2915 (summary)
- S7 https://support.apple.com/guide/pages-icloud/gil587256568/icloud
- S8 https://help.dropbox.com/view-edit/formatting (summary)
- S9 https://docs.anara.com/write/editor
- S10 https://www.notion.com/help/customize-and-style-your-content
- S11 https://support.google.com/docs/answer/11528737?hl=en
- S12 https://community.coda.io/t/launched-new-full-width-setting-to-give-you-more-space-more-control/39097 (summary; a community announcement)
- S13 https://learn.microsoft.com/en-us/windows/apps/design/controls/command-bar (Windows controls, not Word)
- S15 https://workspaceupdates.googleblog.com/2024/10/tabs-in-google-docs.html and https://support.google.com/docs/answer/15499791 (summaries)
- S16 https://help.dropbox.com/view-edit/table-of-contents (summary)
- S17 https://www.notion.com/help/comments-mentions-and-reminders
- S18 https://support.google.com/docs/answer/14355406 (summary)
- S20 https://support.google.com/docs/answer/39003?hl=en
- S21 https://learn.microsoft.com/en-us/answers/a/10123795 (summary; a community answer, the support article was not located)
- S22 https://9to5google.com/2023/08/18/google-docs-android-tablet-redesign/ (summary; press)
- S23 https://support.google.com/docs/answer/65166?hl=en
- S24 https://support.microsoft.com/en-us/office/using-right-to-left-languages-in-office-17d8a34d-36d6-49ad-b765-257cb7cd22e2
- S25 https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/
