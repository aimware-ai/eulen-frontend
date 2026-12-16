# Component spec: Avatar

status: approved by the founders on 2026-12-06 (D33). Built (founder instructions of 2026-12-02 and 2026-12-03; picture and presence decisions by the lead on 2026-12-03, approved by the founders 2026-12-14 (D37)), in `src/components/avatar/`, live in the design playground at `/preview#avatar`. Pictures and presence added on 2026-12-03 (D29), with `eulen-backend` §16.6 serving both; the people module that feeds them is `src/features/people/`.
inputs: founder instructions of 2026-12-02 and 2026-12-03; `research/2026-12-02-badge-chip-avatar-study.md`; `components/Button.md` (the drawing style); 06-color.md §2, §4; 09-motion.md (M5); CLAUDE.md §1.1, §4–§6; `eulen-backend` `EULEN_BACKEND_ARCHITECTURE.md` §16.6
unknowns: where people and groups appear in the product (03-ia-map.md)
grounding: WCAG 2.2 (1.1.1, 1.3.1, 1.4.3, 1.4.11, 2.3.3), HIG-PRINCIPLES

## Purpose and admission

**Used for:** a person or a group shown by their picture or their initials, and a person's presence; a set of people with a count of the rest (who is in a study group, who reviewed a note).
**Not for:** an unread count (use a `Badge`), a decorative icon in a tile (a plain icon is lighter), Eulen's own mark in the interface's chrome (16-brand.md).
**Primitive:** a `span` with `role="img"`, named by the person (and their presence), holding their picture or their initials and the presence mark, so the avatar is one image with one name.

## API

`Avatar`

| Prop | Type | Default | Intent |
|---|---|---|---|
| `name` | string | — | the person or group: gives the initials and, without `alt`, the name read |
| `alt` | string | `name` | the name read; with neither, the avatar is decorative, hidden, and shows a person icon |
| `size` | `xs`, `sm`, `md`, `lg`, `xl`, `2xl` | `md` (or the group's) | 1.5, 2, 2.5, 3, 4 and 6 rem |
| `shape` | `circle`, `square` | `circle` (or the group's) | a round soft squircle, or a square with 28% corners |
| `src` | string | — | the picture: a `blob:`, `data:` or same-origin address (the content policy admits no other); shown over the initials once it has loaded |
| `presence` | `online`, `away`, `busy`, `offline` | — | the presence mark, and its state read with the name; never drawn in a group |

`PersonAvatar` (`src/features/people`) is the Avatar for a person as `eulen-backend` describes them: it fetches the picture with the bearer token into a `blob:` address, at the smallest served size at least as sharp as the drawn avatar (96, 192 or 384 px, from `GET /v1/capabilities/pictures`), takes their live presence where a `PresenceProvider` is mounted, and names someone without a name "Member".

`AvatarGroup`: `aria-label` (its name), `size` and `shape` for every avatar that sets none, `max` (then a +N count), `countLabel` (the count's name; default "and N more", with Arabic's plural forms).

## Anatomy and measurements

| Size | Box | Initials, English | Group ring |
|---|---|---|---|
| `xs` | 1.5 rem | 0.8333 rem, +0.02em | 2 px |
| `sm` | 2 rem | 0.875 rem | 2 px |
| `md` | 2.5 rem | 0.9375 rem, −0.006em | 2 px |
| `lg` | 3 rem | 1 rem, −0.011em | 2 px |
| `xl` | 4 rem | 1.25 rem, −0.011em | 2 px |
| `2xl` | 6 rem | 2 rem, −0.005em | 0.1875 rem |

Initials at weight 600 in `color.text.primary` on `color.fill` (14.16:1 in light, 16.84:1 in dark with more contrast), 0.0625 rem larger in Arabic and never tracked; in rem, so avatars grow with the reader's text size. Both shapes have continuous corners (`corner-shape: superellipse(1.2)`), the buttons' corner. The person icon is 55% of the box, in the secondary text color.

**Initials** (`initials.ts`): the first letter of the first and last words, as whole graphemes, capitalized in the reader's locale. In Arabic the article "ال" at the start of a word is skipped (نورة الخليل → ن خ), and the two letters are kept apart by a zero-width non-joiner so each keeps its isolated form.

**Every avatar is the same neutral.** A hue per person would be decoration: in Eulen, color carries brand or state and nothing else (06-color.md §4, rule 1).

## Picture

The picture covers the surface (`object-fit: cover`, inside the same clip) and fades in over 200 ms (`motion.avatar-picture`, `--ease-standard`) once it has loaded; the initials fade out with it, so a picture with transparency never shows letters through. While it loads, and if it fails or its address is empty, the initials stay in the same box: nothing moves, and a new address starts again from the initials. The picture is the avatar's drawing, not a second image: its `img` has an empty `alt`, and the avatar keeps its one name. Which picture a person has — their upload, else their identity provider's, else none — is the backend's decision (`eulen-backend` §16.6); the client never links a provider's address. The backend center-crops every picture to a square (no crop control) and accepts PNG and WebP up to 16 megapixels, JPEG up to 50.

**A removed picture leaves at once.** When an operator removes a picture (`eulen-backend` §16.6, Moderation), the presence stream sends `picture`; `forgetPicture` puts the new picture — none — in every member list and the account's own entry, drops the old picture's bytes from the cache, frees its `blob:` address, and reads the people again. The backend serves pictures `private, no-cache` with an `ETag`, so the browser asks before reusing anything it kept, and a removed id is `not_found`. While an operator has turned picture changes off for an account, `GET /v1/me` says `picture_suspended` and an upload is refused with `picture_suspended`, worded from the backend's copy or the catalog's `picture.error.suspended`.

## Presence

A mark at the lower inline-end corner, ringed in the surface it sits on (`--avatar-ring`, as the group's ring), about 27% of the avatar and never under 0.5 rem (0.8125 rem on the 3 rem avatar, 0.6875 on 2.5 rem, 0.5625 on 2 rem, the study's proportions). On a circle its centre sits on the edge at 45°, 83.5% across and down; on a square it overhangs the corner by its ring. It mirrors with the page in Arabic. **Each state has its own shape as well as its color** (WCAG 1.4.1), the shapes students know from the apps they use:

| State | Shape | Color |
|---|---|---|
| `online` | a full dot | `color.status.success` |
| `away` | a crescent: the dot with a disc of the ground cut from its upper start | `color.status.warning` |
| `busy` | a dot with a bar of the ground across it ("do not disturb") | `color.status.failure` |
| `offline` | a ring: the dot's edge, the ground inside | `color.text.secondary` |

The foregrounds, not the solids: every one clears 3:1 against the ring in all four appearances (06-color.md §2; the warning solid would not). The state is read with the name ("Lina Farah, online"; "لينا فرح، متصل"), one whole message per state. **A group never draws it**: the next avatar would cover the corner, and what is shown is what is read. Presence is the backend's: `PresenceProvider` keeps the stream open, reports the student's activity, and keeps for each person the state with the highest version (`eulen-backend` §16.6). A colour change is instant: presence changes rarely, and a fade would only delay the news.

**Decided by the lead, 2026-12-03; approved by the founders 2026-12-14 (D37), who kept presence on by default for co-members:**

- Presence is on by default and shown only to people who share a study group.
- Students may choose to appear offline (`invisible`).
- Busy is drawn in the failure red **with a shape of its own** (the barred dot), so it never rests on colour, by the convention students know.
- A closed tab shows offline about 35 seconds later: the backend notices at its next keep-alive, then gives a 20-second grace for a reload or a dropped connection.
- The name initials come from is taken from the identity provider at sign-up only.

## Group

Each avatar overlaps the one before by 28% of its size, ringed in the surface it sits on (`--avatar-ring`, the background by default; set it on the group or an ancestor when the surface differs, as a `Card` does with its own surface); later avatars sit on top, and the +N count comes last. Under a mouse, a wave: the pointed avatar rises 4 px, grows to 105% and comes to the front; each step away keeps 45% of the rise (−4, −1.8, −0.81 px), so a partly covered avatar comes into view. It returns on `--ease-out-strong` over 320 ms (`motion.avatar-lift`), without overshoot (09-motion.md, M5). Touch and pen never lift it; nothing moves when motion is reduced. On a filled card the avatar's surface takes a deeper shade (fill + 12% text), as a neutral badge does on a secondary button, so it is never fill on fill (`components/Card.md`).

## Sound

None: an avatar is not pressed.

## Accessibility contract

- **One image:** `role="img"`, named `alt` or `name`, with the presence after it where it is shown; the initials and the presence mark are `aria-hidden`, and the picture's `img` has an empty `alt`. Without a name, the avatar is decorative (`aria-hidden`).
- **Group:** `role="group"` with its name; the +N count is an image named "and N more", with Arabic's six plural forms.
- **Direction:** the overlap follows inline-start and inline-end, so it mirrors in Arabic; initials keep their own direction.
- **Motion:** the wave stops, and the picture appears without its fade, when motion is reduced (WCAG 2.3.3).
- **Forced colors:** the surface keeps a `CanvasText` edge; the presence mark keeps its shape in `CanvasText` on `Canvas` (`forced-color-adjust: none`), since the shape is what tells the state.
- **Color alone:** each presence state has its own shape and is read in words.

## Tests

`Avatar.test.tsx` and `initials.test.ts`: the image and its name, Arabic initials, `alt`, decorative avatars; the picture over the initials once loaded, the initials kept while it loads, when it fails and for an empty address, and a new address starting again; each presence state drawn and read in both languages, and not in a group; groups (defaults, `max` and the count in both languages, `countLabel`, the wave by mouse, reduced motion, touch); initials in Latin, Arabic, graphemes, the Turkish dotted I and mixed scripts. `src/features/people/people.test.tsx`: the served size, the picture fetched with the token and freed when it leaves the cache, the unnamed member, the upload's progress, and presence from the snapshot and the stream by version. `e2e/surfaces.spec.ts` (Chromium, Firefox, WebKit): the six sizes and the square's corners, initials without a picture, a picture that loads and one that cannot in the same box, presence by shape and name at the inline-end corner in both directions, its shapes in forced colors, the group's count and its lift; axe in both languages. `e2e/people.spec.ts`: the connected specimen against the backend's contract — pictures as `blob:` images, presence live and resumed after a dropped stream with `Last-Event-ID`, upload, refusals with their reference, removal after confirming, the presence mode, axe in both languages — and against a real `eulen-backend` when one is given.

## Owner and version introduced

Introduced on 2026-12-02; pictures and presence added on 2026-12-03; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
