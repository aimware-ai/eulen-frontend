# Component spec: Usage hint

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/usage-hint/`, live in the design playground at `/preview#workspace` ("Near the message limit").
inputs: `20-chat.md` §5.5 and §11 (U1, §13); blueprint §10.3–§10.4; eulen-backend `BudgetResponse.near` (added for this, eulen-backend PR "usage near"); `UsageMeter.md` (the full view); `CLAUDE.md` §6 item 3
unknowns: none

## Purpose and admission

**Used for:** a quiet line under the Composer when a usage window is near its limit, before a costly action.
**Not for:** a limit reached (the Composer's block), the full view of an allowance (Usage Meter).

## Anatomy

One footnote line per pool near its limit, in the secondary color with a gauge: messages, and web searches apart, since they are separate budgets.

## API

`near: ("general" | "web_search")[]`: the pools whose `BudgetResponse.near` is true. Empty draws nothing.

## States

Within (nothing); near messages; near web searches; both.

## Behavior

It shows what the backend reports and nothing else: the line is the backend's judgement (`near`), never a client threshold. No countdown, no pressure line, no number it cannot stand behind.

## Motion

A fade on `motion.feedback`. Reduced: instant.

## Sound

`warning`, subtle, once when a pool newly reaches near here; a hint already there when the screen opens is read, not heard.

## Accessibility contract

An `output` (polite): read when a line appears. The gauge is decorative.

## RTL

Logical sides.

## Copy keys

`usageHint.general`, `usageHint.webSearch`.

## Tests

`ComposerControls.test.tsx` (nothing within; pools named apart; `warning` once, never on arrival).
