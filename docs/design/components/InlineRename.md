# Component spec: Inline rename

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/inline-rename/`, live in the design playground in the thread list and the thread header (`/preview#workspace`).
inputs: `20-chat.md` §5.2–§5.3 and §11 (C15); eulen-backend `ThreadPatch` (`ThreadTitle`: trimmed, 1–80 characters, refused when nothing visible remains); `Input.md`; `08-interaction.md` §5
unknowns: none

## Purpose and admission

**Used for:** renaming something where its name is shown: a thread in the rail and in its header.
**Not for:** a form field (Input), a rename that needs more than the name (a dialog).

## Anatomy

The Input, `sm` in a row or `md` in a header, filling the name's place, named by its label ("Conversation title"), with no count shown.

## API

`value`, `label`, `onSave(name, end)`, `onCancel(end)`, `maxLength?` (80), `size?`. `end` is `"key"` (Enter or Escape) or `"blur"` (focus left the field).

## States

Editing; refused (an empty name on Enter: the Input's error under it, "A title needs at least one character."). Saving and a server refusal are the caller's (optimistic, then the old name back with a toast that says why).

## Behavior

Focus and selection start on the whole name. Enter saves a changed, non-empty name, trimmed; leaving the field saves a change and drops an empty one quietly; Escape restores. An unchanged name is a cancel. Composition Enter (an input method) is never a save. After a key the caller returns focus to what started the rename; after focus left, focus stays where the student moved it.

## Motion

None: the name becomes a field in place.

## Sound

The Input's `type` per keystroke; nothing on save (the caller's toast says if it failed).

## Accessibility contract

A text field with its label as its name, `aria-invalid` and the message as its description when refused; `maxlength` from the backend's limit.

## RTL

`dir="auto"`: the name resolves its own direction.

## Copy keys

`inlineRename.empty`. The label is the caller's.

## Tests

`InlineRename.test.tsx` (focus and selection; Enter trims and saves; Escape; empty refused in place and dropped on leaving; saving on leaving; the 80-character limit).
