# Component spec: Avatar

status: built for founder review (founder instruction of 2026-12-02), in `src/components/avatar/`, live in the design playground at `/preview#avatar`. Not yet approved.
inputs: founder instruction of 2026-12-02; `research/2026-12-02-badge-chip-avatar-study.md`; `components/Button.md` (the drawing style); 06-color.md §2 and §4; 09-motion.md (M5); 17-illustration.md §2; CLAUDE.md §4–§6
unknowns: where people and groups appear in the product, and whether `eulen-backend` will hold profile pictures and presence (03-ia-map.md; neither exists in the backend's contract today, so no screen can use presence until it does, CLAUDE.md §1.1)
grounding: WCAG 2.2 (1.1.1, 1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.3.3), HIG-PRINCIPLES

## Purpose and admission

**Used for:** a person or a group as a picture, with initials behind it; presence beside a name; a set of people with a count of the rest (who is in a study session, who reviewed a note).
**Not for:** an unread count (use a `Badge`), a decorative icon in a tile (a plain icon is lighter), Eulen's own mark in the interface's chrome (16-brand.md).
**Primitive:** a `span` with `role="img"`, holding the initials and an `<img>` with an empty `alt`, so the avatar is one image with one name.

## API

`Avatar`

| Prop | Type | Default | Intent |
|---|---|---|---|
| `src` | string | — | the picture; initials show while it loads, if it fails, or without one |
| `name` | string | — | the person or group: gives the initials and, without `alt`, the name read |
| `alt` | string | `name` | the name read; with neither, the avatar is decorative and hidden |
| `fallback` | node | — | shown instead of the initials; with no name and no fallback, a person icon |
| `size` | `xs`, `sm`, `md`, `lg`, `xl`, `2xl` | `md` (or the group's) | 24, 32, 40, 48, 64 and 96 px |
| `shape` | `circle`, `square` | `circle` (or the group's) | a round soft squircle, or a square with 28% corners |
| `status` | `online`, `away`, `busy`, `offline` | — | presence, drawn as a dot; its word joins the name |
| `statusLabel` | string | — | replaces the status word |
| `fallbackDelay` | number (ms) | 0 | waits before showing initials while the picture loads, so a fast one never flashes them |
| `imageProps` | `<img>` attributes | — | for example `loading="lazy"` |

`AvatarGroup`: `aria-label` (its name), `size` and `shape` for every avatar that sets none, `max` (then a +N count), `countLabel` (the count's name; default "and N more", with Arabic's plural forms).

## Anatomy and measurements

| Size | Box | Initials, English | Status dot | Ring |
|---|---|---|---|---|
| `xs` | 24 px | 11 px, +0.02em | 7 px | 2 px |
| `sm` | 32 px | 12 px | 9 px | 2 px |
| `md` | 40 px | 14 px, −0.006em | 11 px | 2 px |
| `lg` | 48 px | 16 px, −0.011em | 13 px | 2 px |
| `xl` | 64 px | 20 px, −0.011em | 17 px | 2 px |
| `2xl` | 96 px | 32 px, −0.005em | 25 px | 3 px |

Initials at weight 600 in `color.text.primary` on `color.fill`, one pixel larger in Arabic and never tracked; in rem, so avatars grow with the reader's text size. The surface clips the picture (`object-fit: cover`). Both shapes have continuous corners (`corner-shape: superellipse(1.2)`), the buttons' corner. The person icon is 55% of the box, in the secondary text color.

**Initials** (`initials.ts`): the first letter of the first and last words, as whole graphemes, capitalized in the reader's locale. In Arabic the article "ال" at the start of a word is skipped (نورة الخليل → ن خ), and the two letters are kept apart by a zero-width non-joiner so each keeps its isolated form.

**Every initials avatar is the same neutral.** A hue per person would be decoration: in Eulen, color carries brand or state and nothing else (06-color.md §4, rule 1).

## Presence

The dot sits at the lower inline-end corner, on a circle's edge at 45°, or overhanging a square's corner by its ring, set in a ring of the surface it sits on (`--avatar-ring`, the background by default; set it on the group or an ancestor when the surface differs). Each status has its own shape, so none depends on color (WCAG 1.4.1):

| Status | Color | Shape | Contrast against the ring |
|---|---|---|---|
| online | `color.status.success` | a solid dot | 5.43:1 (light) to 13.57:1 |
| away | `color.status.warning` | a crescent | 5.82:1 to 13.80:1 |
| busy | `color.status.failure` | a dot with a bar | 5.76:1 to 11.84:1 |
| offline | `color.text.secondary` | a hollow ring | 6.52:1 to 14.26:1 |

Presence is shown only when `eulen-backend` reports it (CLAUDE.md §1.1).

## Group

Each avatar overlaps the one before by 28% of its size, ringed in the surface color. **Each sits over the one after it**, so the presence dot at its inline-end corner stays in view; the +N count tucks in behind the last. Under a mouse, a wave: the pointed avatar rises 4 px, grows to 105% and comes to the front; each step away keeps 45% of the rise (−4, −1.8, −0.81 px), so a face partly covered by its neighbour comes into view. It returns on `--ease-out-strong` over 320 ms (`motion.avatar-lift`), without overshoot (09-motion.md, M5). Touch and pen never lift it.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Picture arrives | opacity 0 → 1 over 200 ms (`motion.avatar-image`), `cubic-bezier(0.2, 0, 0, 1)`, over the initials | appears at once |
| Group wave | rise and scale over 320 ms, `--ease-out-strong` | none |

## Sound

None: an avatar is not pressed. A group or avatar that becomes a control (a link to a profile) takes that control's sound.

## Accessibility contract

- **One image:** `role="img"`, named `alt` or `name`, then the status word ("Lina Farah, online"; "لينا فرح، متصل"). The initials and the picture are not read separately (`aria-hidden`, `alt=""`). Without a name, the avatar is decorative (`aria-hidden`).
- **Group:** `role="group"` with its name; the +N count is an image named "and N more", with Arabic's six plural forms.
- **Meaning not by color alone:** statuses differ in shape and are spoken.
- **Direction:** the dot and the overlap follow inline-start and inline-end, so they mirror in Arabic; initials keep their own direction.
- **Motion:** the wave and the fade stop when motion is reduced (WCAG 2.3.3).

## Playground pictures

The playground shows pictures of study groups, drawn in-house as abstract neutral covers (`src/preview/avatars/`), and Eulen's own app icon (`brand/eulen-app-icon.svg`), because Eulen's illustrations never draw people (17-illustration.md §2, item 1). In the product, a picture is the student's own.

## Tests

`Avatar.test.tsx` and `initials.test.ts`: the image and its name, status words in both languages and custom, `alt`, decorative avatars, the fade, a failed picture, the fallback delay, a new address, custom fallbacks, image attributes; groups (defaults, `max` and the count in both languages, `countLabel`, stacking, the wave by mouse, reduced motion, touch); initials in Latin, Arabic, graphemes, the Turkish dotted I and mixed scripts. `e2e/surfaces.spec.ts` (Chromium, Firefox, WebKit): the six sizes and the square's corners, a loaded and a failed picture, the dot at inline-end in both directions, the group's count and its lift under the mouse; axe in both languages and, with the playground, in all four appearances.

## Owner and version introduced

Introduced on 2026-12-02 for founder review; owned by the frontend design system.
