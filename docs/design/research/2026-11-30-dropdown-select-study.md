# Study: Reference A's Dropdown and Select

status: complete 2026-12-01
inputs: founder instruction of 2026-11-30; Reference A's documentation for its Dropdown and Select, and their MIT source as its registry installs it (the components, their style recipes, the shared highlight, and its motion, sound and theme modules); Base UI 1.9's Menu, Select and Field documentation
unknowns: Base UI documents no roles or keyboard table for Menu and Select; roles and keys were confirmed in Eulen's own tests instead (`Dropdown.test.tsx`, `Select.test.tsx`, `e2e/menus.spec.ts`)

Evidence behind `components/Dropdown.md` and `components/Select.md`. Reference A is the same public React component library whose toast and button family were studied earlier (`2026-11-21-toast-motion-sound-study.md`, `2026-11-30-button-study.md`); its Dropdown and Select are in its free tier, under the MIT License. Following the founders' rule, nothing was bought and nothing became a dependency: Eulen's components are written anew on Base UI and Eulen's tokens. The founders allowed and encouraged drawing on Reference A here, so its structure and timings were the starting point; where Eulen's language already decided something, Eulen's decision stands.

## 1. What the components are

- **Dropdown:** Base UI Menu. A trigger (an outline button), the surface, items, link items, checkbox items, radio groups (with a `segmented` variant that draws the choices side by side), groups with labels, separators, shortcuts, submenus, and a highlight that slides between rows.
- **Select:** Base UI Select, composed from children, drawn with the Dropdown's surface and rows. The trigger is the button recipe in a field's colors; options may carry an icon and a description; groups, labels and separators; no scroll arrows.

## 2. Measurements

| Item | Value |
|---|---|
| Surface | 14rem wide; 4 px padding; 14 px radius with continuous corners; the popover color with a 1 px ring and a soft shadow; below the trigger, aligned to its end, 8 px away, 12 px from the viewport's edges |
| Rows | 36 px tall; 8 × 10 px padding; 10 px radius; 8 px gap; 16 px icons; 14 / 20 px at weight 500; `inset` 36 px |
| Label, shortcut | 11 px at weight 500 in the muted color |
| Separator | 1 px of the border color at 50%, 4 px margins |
| Check | a 16 px tick at the inline end, not animated |
| Segmented row | a pill track (the text color at 5%, 2 px padding, 4 px gaps); segments 24 / 28 / 32 px; the chosen one on the text color at 12%, with its own sliding surface |
| Submenu chevron | 16 px at the inline end, mirrored in RTL; the submenu uses the surface's defaults |
| Surface motion | in from 95% scale and a 2 px blur over 150 ms (`cubic-bezier(0.2, 0, 0, 1)`); out 4 px down with a 1 px blur over 100 ms |
| Highlight | glides over 240 ms (a cubic out); the first placement fades in over 120 ms; leaving fades out over 120 ms where it was; it holds its row over separators and padding; it rests on the checked row; a submenu's trigger stays lit while its submenu is open; reduced motion paints rows directly |
| Select trigger | the button recipe (32 / 36 / 48 px, pill), static, the field's fill and border; the placeholder in the muted color; a down chevron that does not turn |
| Select list | at least the trigger's width, below it (not over it), aligned to its start, 6 px away; options are the Dropdown's rows, with a 12 px description line |
| Sound | menu open `select`, close `close` (subtle), item `select`, checkbox `toggle` with direction; Select open `select`, close `close` (subtle), pick `select`; hover silent |

## 3. Where Eulen differs, and why

| Reference A | Eulen | Reason |
|---|---|---|
| 36 px rows | 44 px rows | the target floor (CLAUDE.md §4.2), as for the split button's menu |
| weight 500 for rows, labels and shortcuts | 400 for rows, 600 for labels | Eulen loads Regular and SemiBold only (04 §1) |
| 11 px labels and shortcuts | 12 px | Eulen's caption role (04 §2.1) |
| a separate popover color, with a ring for an edge | the one background with a hairline edge and `elevation.float` | one background (06 §4, rule 7), as Button.md's menu |
| three segment sizes, 24–32 px | one size, drawn 32 px, answering to the 44 px row | the target floor; a menu row has one height |
| the segmented surface on the highlight's timing | `motion.toggle`, 300 ms with at most 1 px of overshoot | an indicator travelling to a choice is a toggle in Eulen's motion language (09 §4.8) |
| an unanimated check | the check fades in from 80% over 200 ms | `motion.icon`: only what changed moves (12 L3) |
| the menu aligned to the trigger's end | aligned to its start | the conventional reading-order default; `align="end"` for a trigger at the end of a card |
| a highlight measured by a callback and driven by GSAP | measured from Base UI's `data-highlighted` attribute and moved with CSS transitions | one implementation for Menu and Select (Select reports no highlight callback), and no second animation engine (FRONTEND_TECH_STACK §2.1 rule 2) |
| a disabled row skipped by the highlight | a disabled row reached by the keyboard keeps the highlight | Base UI moves focus onto it (the WAI-ARIA menu pattern), so the highlight must show where focus is |
| a submenu that sounds when hovered open | silent when the pointer passes over; `select` / `close` by click or keyboard | hover is never sounded (15 §4) |
| a Select composed from children | a Select given its options as data | the trigger always shows the chosen label and typeahead always reads every label |
| a Select trigger on the button recipe, weight 560, the field's border | a field: Regular value, `color.border.control` (3:1), a visible label, a hint and an error under it | a form control's edge must meet 3:1 (WCAG 1.4.11), its value is content rather than a command, and a form needs its label, hint and error (WCAG 3.3.1, 3.3.2) |
| a Select chevron that does not turn | it turns 180° while open | the same glyph behaves the same as on the split button and the Dropdown (12 L9) |
| Hugeicons | Lucide | Eulen's icon set (FRONTEND_TECH_STACK §3.17) |
