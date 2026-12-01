status: accepted (evidence record; it records observations and experiments, not decisions)
inputs: hands-on sessions in Chrome on 2026-11-21 with two reference toast implementations; their public source (MIT); the Cuelume repository (MIT, HEAD e1efd89, 2026-11-20) and npm metadata; eulen-backend accounts/schemas.py
unknowns: the onset and duration of Reference A+'s failure shake; iOS silent-switch behavior for Web Audio; light-theme rendering of the references
grounding: observation, measurement and source reading only

# Study: toast motion and interface sound

Evidence behind `09-motion.md`, `15-sound.md`, `12-design-system.md` and `components/Toast.md`. The two toast references are named by role (Reference A and A+); every other library is named. Following the founders' rule, Eulen studies references and recreates their experience independently: nothing was bought, and no reference is a dependency. Where a reference's open-source assets are reused, their license is recorded with the assets.

| Code | What it is |
|---|---|
| Reference A | a toast component from a public React component library (free tier, MIT) |
| Reference A+ | the same library's paid effects add-on for that toast (closed source; observed only) |
| Cuelume | an open-source Web Audio interface-sound library (MIT) that Reference A uses for sound |

## 1. Method

- **Hands-on.** Both toasts were run repeatedly: success, failure, stacking, hover, keyboard (F6, Tab), and a forced `dir="rtl"`.
- **Frame sampling.** A probe read the computed `transform`, `opacity`, `filter`, `stroke-dashoffset` and related properties of every element inside the toast on each animation frame (about 160 frames per second). Times are milliseconds **after the toast settled** into success or failure, unless stated otherwise.
- **Sound interception.** The browser tools cannot play audio, so every Web Audio call was intercepted, recording exactly what was synthesized.
- **Sound extraction** (§8): the reference sounds were rendered from Cuelume's published engine and captured losslessly at the audio output.
- **Source reading.** Reference A's toast, sound and motion modules, and all of Cuelume's `src/` (2,291 lines), were read in full.

## 2. Architecture findings

1. **Reference A+ is an effects module plugged into Reference A,** not a separate component. Reference A's card reserves named effect layers (tint, bloom, wave, halo) and a pluggable text renderer. Layout, API, accessibility and the final settled look are identical.
2. **Reference A is built on Base UI Toast** (`@base-ui/react/toast`), Eulen's primitive layer. Its motion runs on GSAP, its border light is the `border-beam` package, its icons come from Hugeicons and its spinner from `loading-dev`.
3. **Sound in Reference A is a shared, opt-in layer.** Components play a cue named by job (tap, select, toggle, open, close, navigate, success, warning, error, loading, ready, attention, count, type), with options for emphasis (subtle, normal, strong), direction (forward, back) and input method. Nothing plays without a provider at the root. When several cues fire for one gesture, the most specific one wins.
4. **Motion tokens in Reference A are named by job:** text 150 ms, text-with-resize 180 ms, icon 250 ms, resize 240 ms, highlight 240 ms (120 in, 120 out), toggle 350 ms with a 1 px overshoot curve, morph 500 ms (320 out, rows staggered 45 ms), shimmer 2 s, and a physical spring (stiffness 300, damping 15, mass 0.8). A motion provider can only reduce motion further than the system setting.

## 3. Shared behavior (Reference A and A+)

| Behavior | Observation |
|---|---|
| Story | One toast changes in place: "pending", then "processing…", then "completed" or "failed". |
| Enter | Opacity 0 to 1, rising 48 px from 97% scale, 2 px blur clearing. About 150 ms to 95% complete and about 300 ms to rest (source: 350 ms on one ease-out curve). |
| Exit | About 250–300 ms down to 16 px below, 97% scale, 2 px blur. Removed 304 ms after closing begins. |
| Loading | A spinner on the badge, a 2 s shimmer sweep across the title, and a colored light travelling around the border. |
| Stack | Older toasts peek behind, dimmed and softened one step per depth. Hover or focus spreads the stack. Limit 3, timeout 5,000 ms, loading never times out. |
| Keyboard | F6 moves focus to the stack, Tab reaches each toast, and focus shows a visible outline. |
| Screen readers | The viewport is a labeled polite live region. Errors are high priority and render as `alertdialog`; others as labeled dialogs. |
| Close button | 16 × 16 px, hidden until hover or focus, but still in the tab order. |
| RTL (forced) | Defect: the icon moves right but the close button stays top-right, so they overlap (measured). The stack position, badge and swipe directions are physical. Text blocks do not set their own direction: "Stays until you close it." rendered as ".Stays until you close it". |

## 4. Reference A settle

The badge color changes over 200 ms and the spinner and glyph layers cross-fade over 150 ms. Under reduced motion, everything swaps at once. This restrained settle is what the founder described as subtle and smooth.

## 5. Reference A+ settle (measured, success)

| Layer | What it does | Time (ms after settle) |
|---|---|---|
| Spinner | fades out | 175 → 325 |
| Badge | swells 100% → 125%, ease-out | 25 → 275 |
| Badge | holds | 275 → 325 |
| Badge | undershoots to 95.6% | 325 → 675 |
| Badge | eases back to 100% | 675 → ~950 |
| Halo ring | scales 60% → 130% while fading in | 100 → 450 |
| Halo ring | grows to 160% while fading out | 500 → 1,150 |
| Check glyph | starts at 60% scale, grows to 100% | 325 → ~725 |
| Check stroke | draws in (dash offset 22 → 0, ease-out) | 400 → ~700 |
| Wave | a 64 px disc centred on the badge scales from 60% to 20×, decelerating; full opacity until ~800, then fades | 50 → 1,450+ |
| Words | each nudges up about 1 px (near) or 0.5 px (far) as the wave reaches it | 388 → 1,440 |
| Outgoing words | fade out, blurring to 3 px | 343 → 683 |
| Incoming words | fade in from a 3 px blur, about 80 ms apart | 439 → 883, 522 → 962 |
| Bloom (color wash) | scales 30% → 100% and fades in to 60% opacity | 300 → 1,100 |
| Bloom | fades out | 1,400 → ~2,600 |
| Outline glow | fades in | 500 → 1,100 |
| Outline glow | holds | 1,100 → 1,200 |
| Outline glow | fades out | 1,200 → 2,100 |

Shared words never fade. Old and new text coexist in the DOM until about 2.9 s after the settle, with the outgoing words hidden from assistive technology.

## 6. Reference A+ settle (measured, failure)

The same layers play in red, with the same badge curve, bloom and outline-glow timing. The cross draws over 400 → 707 ms (dash offset 35 → 0). The shake is about ±6 px in three decaying swings (+6, −6, +4, then rest). Its onset and duration were unreliable: two runs showed the motion stalling mid-shake under the probe's load.

## 7. Reference sounds (measured on Reference A's pages)

| Cue | When | Synthesis |
|---|---|---|
| Processing | the toast appears | low-passed noise near 900 Hz, plus a sine sliding 400 → 600 Hz over 350 ms with a slow 350 ms attack |
| Success | the state changes to success | a sine sliding 523 → 784 Hz (a rising perfect fifth) over 80 ms, 3 ms attack |
| Failure | the state changes to error | a sine sliding 349 → 262 Hz (a falling perfect fourth) over 140 ms, 4 ms attack |

**Source identified.** These are Cuelume's `bubble` palette (its soft, rounded one), played at subtle emphasis, which keeps only each cue's base layer. Reference A pins Cuelume at v0.2.8. These three recipes are unchanged from v0.2.3 to v0.2.9, apart from a timing-format change in v0.2.8 that moves "no cue … more than 0.3 dB". An earlier draft of this record said the sounds matched no published release; that was wrong. Only the library's default palette had been checked.

## 8. Sound extraction (experiment)

**Are there original files?** No.
- Reference A's sound docs state the sounds are "synthesized live with Web Audio, with no audio files to download".
- Cuelume's site says "Nothing to download… No audio files".
- During both toast demos the network log showed no audio requests, and 118 loaded resources contained no audio.
- Cuelume's repository holds WAVs only for two unrelated cues, made for a coding-tool plugin.

**Extraction.**
1. The published `cuelume` package (exact version 0.2.8) was loaded unmodified from the npm CDN.
2. The `bubble` palette was selected, and each cue was played at subtle emphasis (what Reference A plays) and at normal emphasis (for comparison).
3. The engine's final output was recorded losslessly by teeing its connection to the audio destination into a capture node.
4. Each recording was trimmed (5 ms pre-roll, cut below −90 dBFS) and encoded as 24-bit PCM WAV.

| File | Duration | Peak | RMS | Pitch path (zero-crossing estimate) |
|---|---|---|---|---|
| `reference-success-subtle.wav` | 327 ms | −20.5 dBFS | −35.2 dBFS | 563 → 781 Hz |
| `reference-error-subtle.wav` | 249 ms | −22.7 dBFS | −37.9 dBFS | 344 → 281 Hz, falling |
| `reference-loading-subtle.wav` | 1,073 ms | −32.0 dBFS | −46.6 dBFS | 406 → 594 Hz |
| `reference-success-normal.wav` | 358 ms | −16.7 dBFS | −32.6 dBFS | 563 → 781 Hz, plus the upper octave |
| `reference-error-normal.wav` | 274 ms | −20.0 dBFS | — | falling fourth, plus a soft pop |
| `reference-loading-normal.wav` | 1,190 ms | −29.4 dBFS | −44.6 dBFS | 406 → 594 Hz, plus a high air layer |

**Quality:** 48 kHz, 24-bit, stereo (correlation 0.97–0.99, effectively mono with a faint room), no clipping, DC offset ≤ 1.1 × 10⁻⁵. The pitch paths match the recipes. On-disk headers were re-checked after download: RIFF/WAVE, PCM, size consistent.

**License:** Cuelume is MIT (copyright Daniel Belyi). Use, modification, distribution and commercial use are permitted; the copyright and permission notice must accompany copies. The notice is stored with Eulen's sound module (`src/lib/sound/cuelume-NOTICE`) and ships with every build. Reference A only chose the palette and emphasis, which is configuration, not reused expression.

## 9. Cuelume as an engine (assessment)

| Question | Finding |
|---|---|
| Health | about 2,100 stars, 80 forks, 1 open issue; active (pushed 2026-11-20); one maintainer; 0.x versioning. |
| Footprint | no runtime dependencies; ESM; side-effect free; SSR-safe. |
| Robustness | respects the browser's user-activation rule and starts on the next real gesture; drops cues older than 1 s; never lets waiting cues pile up into one loud burst; suspends after 1 s idle (prevents audio crackle in Safari); rebuilds after Safari's audio clock dies on sleep; mutes within milliseconds. |
| Privacy | no storage, network or cookies. |
| Limits | its palettes are a closed set (no public API for custom recipes), and the palette character changed between releases. |

## 10. Eulen backend support for a sound preference

`PATCH /v1/me/preferences` (`eulen-backend/eulen/accounts/schemas.py:178`, `router.py:180`) takes independently optional fields (`preferred_language`, `reasoning_default`, `council_reasoning_default`, `web_search_enabled`). A `sounds_enabled` boolean fits that pattern.
