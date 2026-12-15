# Component spec: State message

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/state-message/`, with the product's illustrations in `src/components/illustration/`; live in the design playground at `/preview#chat-foundations` and in the thread list's failed state.
inputs: `20-chat.md` §3, §9; `19-workspace-architecture.md` §10 (thread not available, failed to load); `17-illustration.md` §1 (illustration only where there is nothing to read yet, never on an error); blueprint §9.8; D9 (the reference)
unknowns: none

## Purpose and admission

**Used for:** a view with nothing to show, in place: a new chat, a thread that is not available, a view that failed to load, an empty list in a panel.
**Not for:** a whole-screen failure (`src/features/shell/fallbacks.tsx`), a limit (Banner), a field's error.

## Anatomy

One centered column of at most 26 rem: an illustration (empty only, at most 15 rem), the heading (title-2 for an empty view, title-3 otherwise), a sentence in the secondary body, one action, and for a failure the copyable reference.

## API

`tone: "empty" | "unavailable" | "failure"`, `title`, `description?`, `illustration?`, `action?`, `reference?`, `headingLevel?` (2), `className?`.

## States

| Tone | Illustration | Role |
|---|---|---|
| `empty` | allowed | none (it is the page's content) |
| `unavailable` | never | none |
| `failure` | never | `alert` |

## Behavior

The words say what happened and what to do next; a failure carries its reference in a secondary position (D9).

## Motion

None.

## Sound

Silent: what led here already sounded.

## Accessibility contract

A real heading at the page's level; a failure is announced at once; the illustration is decorative.

## RTL

Centered; the reference keeps its own direction.

## Copy keys

None of its own: the caller's words.

## Tests

`StateMessage.test.tsx` (empty with illustration and no alert; no illustration when unavailable; failure announced with action and reference).
