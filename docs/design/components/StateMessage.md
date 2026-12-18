# Component spec: State message

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/state-message/`, with Eulen's character (`src/components/eulen-character/`, `17-character.md`, 2026-12-16); live in the design playground at `/preview#chat-foundations` and in the thread list's failed state.
inputs: `20-chat.md` §3, §9; `19-workspace-architecture.md` §10 (thread not available, failed to load); `17-character.md` §9 (where the character appears); blueprint §9.8; D9 (the reference)
unknowns: none

## Purpose and admission

**Used for:** a view with nothing to show, in place: a new chat, a thread that is not available, a view that failed to load, an empty list in a panel.
**Not for:** a whole-screen failure (`src/features/shell/fallbacks.tsx`), a limit (Banner), a field's error.

## Anatomy

One centered column of at most 26 rem (40 rem for an empty view under the character, whose one-line heading needs the room; its sentence keeps 26 rem): Eulen's character where the caller names a state (large, 9 rem, for an empty view; medium, 6 rem, for an unavailable or failed one), the heading (display, 1.5 times title-2 and always on one line, scaled to the column where it is narrower, for an empty view under the character; title-2 for one without it; title-3 otherwise; under the character it is Eulen's own line, set in the brand face, Newsreader Medium, and in Arabic in the interface's face, `04-type.md` §1), a sentence in the secondary body, one action, and for a failure the copyable reference.

## API

`tone: "empty" | "unavailable" | "failure"`, `title`, `description?`, `character?` (a `CharacterState`), `action?`, `reference?`, `headingLevel?` (2), `className?`.

## States

| Tone | Character | Role |
|---|---|---|
| `empty` | allowed, large | none (it is the page's content) |
| `unavailable` | allowed, medium | none |
| `failure` | allowed, medium | `alert` |

The caller names the state its data says (`17-character.md` §4): `idle` for nothing yet, `sleeping` for nothing to do now, `failed` for a page that could not be shown. A small state message inside a panel carries none.

**A page's own empty view always names one** (`17-character.md` E6): an `empty` view that stands where a screen's whole content would be (a list with no item, a search or filter nothing matches, a page not yet used) is drawn with `character="idle"` (`sleeping` where there is nothing to do now), large, on every screen but the Writer's, which keeps words alone (`32-writer.md` B10). What belongs to the screen beside it stays the screen's: the page's own toolbar above it, and any content below it (Tasks' three ways in). A state inside a panel, a section of a page or a table keeps no character, and says it with a heading level of 3 or in its own words.

## Behavior

The words say what happened and what to do next; a failure carries its reference in a secondary position (D9).

## Motion

The message itself does not move. Its character moves as `17-character.md` §5 sets: briefly (under 5 s), then still, its eyes following the pointer where its state allows; still under reduced motion.

## Sound

Silent: what led here already sounded.

## Accessibility contract

A real heading at the page's level; a failure is announced at once; the character is decorative, the heading says the same in words.

## RTL

Centered; the reference keeps its own direction.

## Copy keys

None of its own: the caller's words.

## Tests

`StateMessage.test.tsx` (empty with the character, large and decorative, and no alert; a problem's character medium, and none when none is named; failure announced with action and reference). That every page's own empty view carries the character is held where each screen is tested (the Tasks, Notifications, Study groups, Search and Flashcards screens' tests) and end to end against the real backend in `e2e/backend/empty-states.spec.ts`, in English and Arabic, with the Writer asserted as the exception.
