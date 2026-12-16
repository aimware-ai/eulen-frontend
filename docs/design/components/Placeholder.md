# Component spec: Placeholder

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/placeholder/`, live in the design playground at `/preview#chat-foundations`, in the thread list's loading state and the source panel.
inputs: `20-chat.md` §9 (a thread loading); `19-workspace-architecture.md` §10; `08-interaction.md` §6; `FRONTEND_TECH_STACK.md` §8.1 (layout shift)
unknowns: none

## Purpose and admission

**Used for:** holding the place of content that is loading, in its shape: a list's rows, a conversation, a picture.
**Not for:** a streamed answer (it shows as it arrives), a wait a control shows (its own loading state), progress (Run status).

## Anatomy

Still shapes in the fill: text lines of 0.75 em, pill-rounded, at fixed varied widths (the last line short); 44 px rows; a conversation's short bubble at the inline end over a few answer lines; a block at a given ratio with 0.625 rem corners.

## API

`variant: "lines" | "rows" | "conversation" | "block"`, `count?` (3), `ratio?` (4/3), `className?`.

## States

One: holding the place.

## Behavior

It is decorative: the surface around it says it is loading in words (`aria-busy` and a status). It is replaced by the content in the same place.

## Motion

None: a held place is not work the student watches (L5).

## Sound

Silent.

## Accessibility contract

`aria-hidden`. Forced colors: `GrayText` shapes.

## RTL

Logical sides: a bubble sits at the inline end.

## Copy keys

None.

## Tests

`StateMessage.test.tsx` (hidden from assistive technology; rows; a block's proportions).
