# Component spec: Avatar

status: built for founder review (founder instruction of 2026-12-02), in `src/components/avatar/`, live in the design playground at `/preview#avatar`. Initials only, by founder decision of 2026-12-02: pictures and presence are a later, separate piece of work (§Not yet supported).
inputs: founder instructions of 2026-12-02; `research/2026-12-02-badge-chip-avatar-study.md`; `components/Button.md` (the drawing style); 06-color.md §4; 09-motion.md (M5); CLAUDE.md §1.1, §4–§6
unknowns: where people and groups appear in the product (03-ia-map.md)
grounding: WCAG 2.2 (1.1.1, 1.3.1, 1.4.3, 1.4.11, 2.3.3), HIG-PRINCIPLES

## Purpose and admission

**Used for:** a person or a group shown by their initials; a set of people with a count of the rest (who is in a study group, who reviewed a note).
**Not for:** an unread count (use a `Badge`), a decorative icon in a tile (a plain icon is lighter), Eulen's own mark in the interface's chrome (16-brand.md).
**Primitive:** a `span` with `role="img"`, named by the person, holding their initials, so the avatar is one image with one name.

## API

`Avatar`

| Prop | Type | Default | Intent |
|---|---|---|---|
| `name` | string | — | the person or group: gives the initials and, without `alt`, the name read |
| `alt` | string | `name` | the name read; with neither, the avatar is decorative, hidden, and shows a person icon |
| `size` | `xs`, `sm`, `md`, `lg`, `xl`, `2xl` | `md` (or the group's) | 24, 32, 40, 48, 64 and 96 px |
| `shape` | `circle`, `square` | `circle` (or the group's) | a round soft squircle, or a square with 28% corners |

`AvatarGroup`: `aria-label` (its name), `size` and `shape` for every avatar that sets none, `max` (then a +N count), `countLabel` (the count's name; default "and N more", with Arabic's plural forms).

## Anatomy and measurements

| Size | Box | Initials, English | Group ring |
|---|---|---|---|
| `xs` | 24 px | 11 px, +0.02em | 2 px |
| `sm` | 32 px | 12 px | 2 px |
| `md` | 40 px | 14 px, −0.006em | 2 px |
| `lg` | 48 px | 16 px, −0.011em | 2 px |
| `xl` | 64 px | 20 px, −0.011em | 2 px |
| `2xl` | 96 px | 32 px, −0.005em | 3 px |

Initials at weight 600 in `color.text.primary` on `color.fill` (14.16:1 in light, 16.84:1 in dark with more contrast), one pixel larger in Arabic and never tracked; in rem, so avatars grow with the reader's text size. Both shapes have continuous corners (`corner-shape: superellipse(1.2)`), the buttons' corner. The person icon is 55% of the box, in the secondary text color.

**Initials** (`initials.ts`): the first letter of the first and last words, as whole graphemes, capitalized in the reader's locale. In Arabic the article "ال" at the start of a word is skipped (نورة الخليل → ن خ), and the two letters are kept apart by a zero-width non-joiner so each keeps its isolated form.

**Every avatar is the same neutral.** A hue per person would be decoration: in Eulen, color carries brand or state and nothing else (06-color.md §4, rule 1).

## Group

Each avatar overlaps the one before by 28% of its size, ringed in the surface it sits on (`--avatar-ring`, the background by default; set it on the group or an ancestor when the surface differs, as a `Card` does with its own surface); later avatars sit on top, and the +N count comes last. Under a mouse, a wave: the pointed avatar rises 4 px, grows to 105% and comes to the front; each step away keeps 45% of the rise (−4, −1.8, −0.81 px), so a partly covered avatar comes into view. It returns on `--ease-out-strong` over 320 ms (`motion.avatar-lift`), without overshoot (09-motion.md, M5). Touch and pen never lift it; nothing moves when motion is reduced. On a filled card the avatar's surface takes a deeper shade (fill + 12% text), as a neutral badge does on a secondary button, so it is never fill on fill (`components/Card.md`).

## Sound

None: an avatar is not pressed.

## Accessibility contract

- **One image:** `role="img"`, named `alt` or `name`; the initials are `aria-hidden`. Without a name, the avatar is decorative (`aria-hidden`).
- **Group:** `role="group"` with its name; the +N count is an image named "and N more", with Arabic's six plural forms.
- **Direction:** the overlap follows inline-start and inline-end, so it mirrors in Arabic; initials keep their own direction.
- **Motion:** the wave stops when motion is reduced (WCAG 2.3.3).
- **Forced colors:** the surface keeps a `CanvasText` edge.

## Not yet supported

Profile pictures and presence (online, away, busy, offline) are left out for now (founder decision, 2026-12-02). `eulen-backend` holds neither: it has study groups and their members, but no profile picture and no presence. The UI shows only what the backend reports (CLAUDE.md §1.1), so both wait on backend work, planned as its own scope:

- **Pictures:** a profile picture the student uploads, stored and served by `eulen-backend`, and returned with each person wherever the client shows them.
- **Presence:** a presence state per person that the backend computes and reports, with how it reaches the client.

When that work is decided, this spec takes back the picture (over the initials, which remain the fallback) and a presence dot that tells its state by shape as well as color (WCAG 1.4.1). The measurements taken from Reference A for both are kept in the study.

## Tests

`Avatar.test.tsx` and `initials.test.ts`: the image and its name, Arabic initials, `alt`, decorative avatars; groups (defaults, `max` and the count in both languages, `countLabel`, the wave by mouse, reduced motion, touch); initials in Latin, Arabic, graphemes, the Turkish dotted I and mixed scripts. `e2e/surfaces.spec.ts` (Chromium, Firefox, WebKit): the six sizes and the square's corners, initials in both languages with no picture, the group's count and its lift under the mouse; axe in both languages and, with the playground, in all four appearances.

## Owner and version introduced

Introduced on 2026-12-02 for founder review; owned by the frontend design system.
