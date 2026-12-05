# Eulen design artifacts

| File | What it holds | Status |
|---|---|---|
| `01-brief.md` | purpose, people, emotion, constraints | accepted 2026-11-21 |
| `02-direction.md` | visual direction "Quiet Editorial" | accepted 2026-11-21 |
| `03-ia-map.md` | information architecture of the application spine: addresses, guards, frames, moving between them, every screen's states | written 2026-12-04 with the spine, for founder review |
| `04-type.md` | type roles, scale, Latin and Arabic faces, loading and licences | approved 2026-11-22; metric-matched fallbacks built 2026-12-04 (§4) |
| `05-layout.md` | layout: space, radii, elevation, targets, adapting to the space, safe areas, reflow, direction, the frames | written 2026-12-04, settling the values that were provisional |
| `06-color.md` | brand color and background, semantic colors, tokens in four appearances, contrast checks, rules, chart and diagram colors | approved 2026-11-22; chart and diagram colors (§5, D17) added 2026-11-22; dark brand values (D18) and server-drawn pictures (§5.4, D19) added 2026-11-23; interface charts drawn by the client (§5.7, D30) added 2026-12-03 |
| `08-interaction.md` | interaction states and patterns: control states, moving through a set, layers, forms, waiting and failing, undo and confirmation, input modalities | written 2026-12-04, gathering the rules the components and the spine follow |
| `09-motion.md` | motion language, tokens, patterns, reduced motion | approved 2026-11-21 |
| `12-design-system.md` | behavioral language, state model, tokens, conventions, decision log, order of work | approved 2026-11-21; identity decisions D12–D16 and chart and diagram colors (D17) added 2026-11-22; D18 and D19 added 2026-11-23, closing O1; D30 (interface charts drawn by the client) added 2026-12-03; no design question open |
| `15-sound.md` | sound language: the library, material, where sound is used, timing and frequency, contexts, delivery | approved (D2–D5) |
| `16-brand.md` | the name, the mark (the founders' mascot), treatment, usage | approved 2026-11-22; the favicon is deferred (§6, 2026-12-02) |
| `17-illustration.md` | where illustration appears, its style, files and theming | approved 2026-11-22 |
| `18-sign-in.md` | sign-in's design brief: why, how, what; decisions; accessibility | written 2026-12-04 with the spine, for founder review |
| `19-workspace-architecture.md` | the signed-in workspace's architecture, from Chat: navigation, addresses and route tree, provider placement, URL state, state ownership, drafts, the live-turn hand-off, the Composer's backend contract (sending, queue and steer, attachments, gating), every Chat state, decisions and backend gaps | approved 2026-12-05 (W1–W6, W3, W8); W7 and W9 wait on actions outside the code |
| `brand/` | the founders' mascot source, the mark, its small version, the app icon | approved 2026-11-22 |
| `illustrations/` | illustration studies (SVG) | approved 2026-11-22 |
| `components/Toast.md` | first component spec in the language | approved (D1, D8, D9); implemented in `src/components/toast/` |
| `components/Button.md` | the button family: Button, IconButton, ButtonLink, ButtonGroup, SplitButton, Link Button | approved (D25); implemented in `src/components/button/` |
| `components/Dropdown.md` | the Dropdown: actions and options, the sliding highlight, checked rows, submenus, segmented rows; the shared menu surface | built for founder review; implemented in `src/components/dropdown/` and `src/components/menu/` |
| `components/Select.md` | the Select: one value from a list, in a form or a toolbar, on the Dropdown's surface | built for founder review; implemented in `src/components/select/` |
| `components/Input.md` | the Input: one line of text, with its label, hint, error, count, icons and fixed text; the shared field parts | built for founder review; implemented in `src/components/input/` and `src/components/field/` |
| `components/Textarea.md` | the Textarea: several lines, fixed, draggable or growing with its text | built for founder review; implemented in `src/components/textarea/` |
| `components/NumberField.md` | the Number field: a number typed in either digit system or stepped, normalized and shown in the interface's digits | built for founder review; implemented in `src/components/number-field/` |
| `components/Checkbox.md` | the Checkbox: alone, in groups, with Select all, in cards; fills, then draws its check | built for founder review; implemented in `src/components/checkbox/` and `src/components/choice/` |
| `components/Radio.md` | the Radio: one choice among a few, in lists, cards or rows; fills, then lands its dot | built for founder review; implemented in `src/components/radio/` |
| `components/Switch.md` | the Switch: on or off at once, alone or in groups, with thumb icons; the thumb lands with a small bounce | built for founder review; implemented in `src/components/switch/` |
| `components/Slider.md` | the Slider: a value or a range by feel, with a live value in the interface's digits, horizontal or vertical | built for founder review; implemented in `src/components/slider/` |
| `components/DatePicker.md` | the Date Picker: one date or a range from a month in a popover, in the interface's language, digits and week | built for founder review; implemented in `src/components/date-picker/` |
| `components/Badge.md` | the Badge: a static pill for a count, a status or a label, with a dot and icons, in eight variants and three sizes, and inside a button | built for founder review; implemented in `src/components/badge/` |
| `components/Chip.md` | the Chip: a roomy pill for tags, statuses and filters; a toggle, an action, a link or a tag you remove; a shimmering label | built for founder review; implemented in `src/components/chip/` |
| `components/Avatar.md` | the Avatar: a person or a group by their initials, and a group that overlaps with a +N count; pictures and presence wait on `eulen-backend` | built for founder review; implemented in `src/components/avatar/` |
| `components/Card.md` | the Card: grouped content in parts (media, header, content, footer), outline or filled, three sizes; one link or button over the whole card through its title | built for founder review; implemented in `src/components/card/` |
| `components/Announcement.md` | the Announcement: a compact card that stays until closed, in a sidebar footer or a page corner; closing fades it and closes its space | built for founder review; implemented in `src/components/announcement/` |
| `components/ActionCard.md` | the Action Card: a small tile that is one action, a filter, a link or a menu opened in place, with an icon, a picture or a video | built for founder review; implemented in `src/components/action-card/` |
| `components/DataTable.md` | the Data Table: rows to sort, search, filter, select and page through, in the browser or on a server; rows glide to a new order; a held first column on narrow screens | built for founder review; implemented in `src/components/data-table/` |
| `components/Modal.md` | the Modal: a focused surface in three sizes and full screen, centered, at the top or as a bottom sheet, over a dim, blurred or clear backdrop; a long body between a fixed header and footer; the destructive confirmation | built for founder review; implemented in `src/components/modal/` |
| `components/Tabs.md` | Tabs: views of the same content switched in place, segmented or line, three sizes, icons, vertical, a separator, overflow that keeps the active tab in view, disabled and controlled; the indicator glides | built for founder review; implemented in `src/components/tabs/` |
| `components/BarChart.md` | the Bar Chart: the student's own numbers on pale tracks, above and below zero, with missing values and up to six series side by side; a summary that rolls in the interface's digits, period tabs, a limit, the page's own scale, compact, loading, empty and failed; every value reachable by keyboard and screen reader (D30) | built for founder review; implemented in `src/components/bar-chart/` |
| `components/UsageMeter.md` | the Usage Meter: an allowance on one card, the parts it went to, the pace and the day it would run out, use by hour, day or week against even use, caps, a footer that follows the state; near, used up and over in warning; every value in words and reachable by keyboard (D30) | built for founder review; implemented in `src/components/usage-meter/` |
| `components/SplitBar.md` | the Split Bar: one bar that is always the whole, split into parts; a part pointed at or focused reads its name, share, value and the total and widens to fit its words; a legend that turns parts off and on while the rest stretch; zero, negative and empty values defined; many parts; loading, failed, empty and every part hidden (D30) | built for founder review; implemented in `src/components/split-bar/` |
| `components/Answer.md` | Answer: model output as reading text, finished or streaming, in either language: safe Markdown, each block in its own direction, code and formulas left to right, citation markers that open the verified passage, and the server's diagram pictures | built 2026-12-05 for founder review; implemented in `src/features/answer/` |
| `components/AuthEmail.md` | every email Eulen sends: delivery, language and direction, layout, words in both languages, security; account emails (D20) and notification emails (§7, D22) | approved 2026-11-23 (D20); notification emails 2026-12-03 (D22) |
| `research/2026-12-03-data-table-modal-study.md` | evidence: Morphin's Data Table and Modal, from its documentation and its installed source, and where Eulen differs | evidence record |
| `research/2026-12-03-bar-chart-tabs-study.md` | evidence: Morphin's Bar Chart and Tabs, from its documentation and its installed source; time in Arabic; where Eulen differs | evidence record |
| `research/2026-12-04-bar-chart-refinement-study.md` | evidence: Morphin's current Bar Chart, from its documentation and its registry source; what the 2026-12-04 refinement took, left and added (below zero, no data, series, failed) | evidence record |
| `research/2026-12-03-usage-meter-study.md` | evidence: Morphin's Usage Meter, from its documentation and live examples measured in the browser (its paid source was not available), and where Eulen differs | evidence record |
| `research/2026-12-03-split-bar-study.md` | evidence: Morphin's Split Bar, from its documentation and live examples measured in the browser (its paid source was not available), and where Eulen differs | evidence record |
| `research/2026-12-03-card-announcement-action-card-study.md` | evidence: Morphin's Card, Announcement and Action Card, from its documentation and its installed source, and where Eulen differs | evidence record |
| `research/2026-12-02-badge-chip-avatar-study.md` | evidence: Reference A's Badge, Chip and Avatar, measured, and where Eulen differs | evidence record |
| `research/2026-12-02-switch-slider-date-picker-study.md` | evidence: Morphin's Switch, Slider and Date Picker, as documented, and where Eulen differs | evidence record |
| `research/2026-12-01-form-controls-study.md` | evidence: Morphin's Input, Textarea, Checkbox and Radio, observed, and where Eulen differs | evidence record |
| `research/2026-11-30-dropdown-select-study.md` | evidence: Reference A's Dropdown and Select, measured | evidence record |
| `research/2026-11-30-button-study.md` | evidence: Reference A's button family, measured | evidence record |
| `research/2026-11-21-toast-motion-sound-study.md` | evidence: toast measurements, Cuelume sound extraction, engine assessment | evidence record |

Start with `12-design-system.md`: §9 is the decision log, and §10 lists what production still depends on. Every component is live in the design playground: run `pnpm dev` and open `/preview` (D26).
