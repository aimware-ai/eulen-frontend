# Component spec: Composer controls (Thinking, Deep research, Council, Skills)

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/composer-controls/`, live in the design playground at `/preview#workspace` and `/preview#chat-foundations` (locked).
inputs: `20-chat.md` §5.5 and §11 (C9, R1, R2); blueprint §6.3, §6.5, §7.5; eulen-backend `ReasoningResponse` (`levels`, `default`), `CapabilitiesResponse.capabilities.reasoning_levels` and `deep_research`, `DeepResearchRequest.confirmed`, `SkillLibraryResponse`, `config.base.inference_reasoning_levels` (`none`, `low`, `high`, `max`); `Dropdown.md`, `Modal.md`
unknowns: none

## Purpose and admission

**Used for:** the capabilities beside the Composer, passed as its `controls`.
**Not for:** account settings (the reasoning default is the same preference, set here where it matters), plans (where "See plans" leads is the plans brief's).

## Anatomy

Small ghost buttons in the Composer's bar, each an icon and its words: Thinking (a brain; the level's name), Deep research (a telescope) and Council (people), toggles since 2026-12-14, after Attach; Skills (shapes) and Sources (a library; `components/SourcePicker.md`) at the bar's other end, beside Send (`Composer.md`, `trailingControls`). A locked control carries a lock after its words. They show their words while the bar holds them on one row, and their icons only, named and with tooltips, where the words would wrap it and always under 30 rem of Composer width (`Composer.md`, Behavior).

## API

- `ThinkingControl`: `levels: { id, label, description?, locked? }[]` (the backend's order), `value`, `onValueChange`, `onSeePlans?`.
- `SkillsControl`: `categories: { id, name, skills: { id, name, description? }[] }[]`, `value: Record<category, skill | null>`, `onValueChange(category, skill | null)`.
- `DeepResearchControl` and `CouncilControl` (2026-12-14): `state: "available" | "locked"`, `active`, `onActiveChange(active)`, `onSeePlans?`. A toggle (`aria-pressed`) with the `toggle` cue; on, filled and edged in the control border (3:1, and unlike a ghost button's hover).
- `DeepResearchConfirm`: `open`, `onOpenChange(open)`, `onStart()` (a promise keeps Start pending): the cost asked first, opened by the screen when a message is sent with Deep research on, or by an answer's "Go deeper".

## States

| Control | States |
|---|---|
| Thinking | a level checked; a level the plan does not include locked (a lock and "Not in your plan", not choosable, its reason in its name); "See plans" last when any is locked |
| Skills | "None" first in each category; one skill per category checked; the trigger's name lists what is chosen |
| Council | available: a toggle for the next message, as Deep research; locked: a Popover named "Council, not in your plan", saying "Council isn’t part of your plan. See which plans include it." with See plans |
| Deep research | available: a toggle (`aria-pressed`) for the next message, filled and edged while on (2026-12-14, `20-chat.md` §19); the confirmation naming the cost, with Never mind and Start (pending while the run starts), is `DeepResearchConfirm`, opened by the screen when the message is sent; locked: a Popover (`Popover.md`) named "Deep research, not in your plan", saying "Deep research isn’t part of your plan. See which plans include it." with See plans |

## Behavior

The levels and their order are the backend's; the words for the configured levels are the app's (`composerControls.thinking.level.*`), and a level with no words shows its identifier (R2). The confirmation is the backend's precondition (`confirmed: true`), never skipped. No words here list which plans include a capability (the backend's, `CLAUDE.md` §1.1). Nothing here decides what the student may do: the backend refuses regardless; these controls only show it.

## Motion

The Dropdown's and the Modal's.

## Sound

The Dropdown's (`select`, `close`); the dialog's `open` and `close`; the locked popover's `open` and `close`, subtle; the run's own `loading` when it starts.

## Accessibility contract

Each trigger's name contains its visible words (WCAG 2.5.3): "Thinking: Light", "Skills: APA 7", "Deep research, not in your plan". Locked rows are `aria-disabled` and keep their focus stop. The confirmation is a dialog named by its question and described by its cost.

## RTL

Mirrors with the bar; icons do not mirror.

## Copy keys

`composerControls.locked`, `.seePlans`, `.thinking.trigger`, `.thinking.title`, `.thinking.level.{none,low,high,max}` and their `.description`, `.skills.trigger`, `.skills.chosen`, `.skills.none`, `.research.trigger`, `.research.lockedName`, `.research.locked`, `.research.title`, `.research.cost`, `.research.cancel`, `.research.start`, `.research.starting`.

## Tests

`ComposerControls.test.tsx` (levels, locked and See plans; skills one per category; the toggles, one at a time, with the toggle cue, in both languages; the confirmation, pending and Never mind; locked Deep research and Council; labels while the bar holds them on one row, icons only where they would wrap it and under 30 rem). `e2e/workspace.spec.ts` (Deep research turned on before and after the question, the confirmation on Send; the bar's order; the locked explanation).
