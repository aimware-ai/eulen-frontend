status: accepted (evidence record; it records observations, not decisions)
inputs: morphin.dev/docs/components/toast and /components-max/toast (hands-on in Chrome, 2026-11-21); Morphin repository (MIT, last commit 2cde721, 2026-10-29); Cuelume repository (MIT, HEAD e1efd89, 2026-11-20) and npm metadata; eulen-backend accounts/schemas.py
unknowns: how Morphin's sounds were authored (they match no published Cuelume release); Max failure-shake onset and duration; iOS silent-switch behavior for Web Audio; light-theme rendering of either toast
grounding: observation and source reading only

# Study: Morphin Toast, Toast Max and Cuelume

This is the evidence behind `09-motion.md`, `15-sound.md`, `12-design-system.md` and `components/Toast.md`. Every number below was observed in the browser or read from public source code. Following the founders' rule, we study components and recreate them ourselves: no library is bought or added as a dependency because of this study, and no paid source was copied. Morphin Max's source is not public; everything about Max below comes from observing it.

## 1. Method

- **Hands-on.** Both toast demos were run repeatedly in Chrome: success, failure, stacking, hover, keyboard (F6, Tab), and a forced `dir="rtl"`.
- **Frame sampling.** A probe read the computed `transform`, `opacity`, `filter`, `stroke-dashoffset` and related properties of every element inside the toast on each animation frame (about 160 frames per second), from click to removal. All times below are milliseconds **after the toast settled** into success or failure, unless stated otherwise.
- **Sound capture.** The browser tools cannot play audio, so the Web Audio calls were intercepted instead (`OscillatorNode.start`, `AudioBufferSourceNode.start` and every `AudioParam` schedule), which records exactly what was synthesized.
- **Source.** The Morphin core toast (`registry/morphin/ui/toast*.ts`, `lib/sound.tsx`, `lib/motion.tsx`) and the entire Cuelume `src/` (2,291 lines) were read in full.

## 2. Architecture findings

1. **Max is an effects module, not a separate toast.** Max installs as `<Toaster effects={proToastEffects} />` on top of the free toast, which it installs too. The free card already reserves the layers Max animates: `tint`, `bloom`, `wave`, `halo`, plus a pluggable text renderer. Layout, API, accessibility and the final settled look are identical.
2. **The core is built on Base UI Toast** (`@base-ui/react/toast`), Eulen's primitive layer. Its motion runs on GSAP, its border glow is the `border-beam` package, its icons come from Hugeicons and its spinner from `loading-dev`.
3. **Sound is a shared, opt-in layer across Morphin.** Components call `useSound()(cue, options)`. Nothing plays without a `SoundProvider`. Cues are named by job (`tap`, `select`, `toggle`, `open`, `close`, `navigate`, `success`, `warning`, `error`, `loading`, `ready`, `attention`, `count`, `type`), and options carry `emphasis` (subtle, normal, strong), `direction` (forward, back) and `input`. When several cues fire for one gesture, the most specific one wins: outcomes beat opening, which beats a plain tap.
4. **Motion tokens are named by job.** `lib/motion.tsx`: `text` 150 ms, `textResize` 180 ms, `icon` 250 ms, `resize` 240 ms, `highlight` 240 ms (120 in, 120 out), `toggle` 350 ms with a measured overshoot curve, `morph` 500 ms (320 out, rows staggered 45 ms), `shimmer` 2 s, and a physical `spring` (stiffness 300, damping 15, mass 0.8). A `MotionProvider` can only reduce motion further than the system setting.

## 3. Shared behavior (core and Max)

| Behavior | Observation |
|---|---|
| Story | One toast changes in place: "Deposit pending", then "processing…", then "completed" or "failed". |
| Enter | Opacity 0 to 1, rising 48 px from 97% scale, 2 px blur clearing. About 150 ms to 95% complete and about 300 ms to rest. Source: 350 ms on one ease-out curve. |
| Exit | About 250 to 300 ms down to 16 px below, 97% scale, 2 px blur. Removed 304 ms after closing begins. |
| Loading | A spinner arc on the badge, a 2 s shimmer sweep across the title, and a colored beam around the border. |
| Stack | Older toasts peek behind, dimmed and softened one step per depth. Hover or focus spreads the stack. Default limit 3, timeout 5,000 ms, loading never times out. |
| Keyboard | F6 moves focus to the stack, Tab reaches each toast, and focus shows a visible light outline. |
| Screen readers | The viewport is a labeled polite live region ("Notifications"). Errors use high priority and render as `alertdialog`; others as labeled dialogs. |
| Close button | 16 × 16 px, hidden until hover or focus, but still in the tab order. |
| RTL (forced `dir="rtl"`) | Defect: the icon moves to the right but the close button stays pinned top-right, so they overlap (measured). The stack position, badge and swipe directions are physical left/right. Text blocks do not set their own direction: "Stays until you close it." rendered as ".Stays until you close it". |

## 4. The core settle (free)

When the toast resolves, the badge color changes over 200 ms and the spinner and glyph layers cross-fade over 150 ms (source). Under reduced motion, everything swaps at once. This restrained settle is what the founder described as "subtle, smooth".

## 5. The Max settle (measured, success)

| Layer | What it does | Time (ms after settle) |
|---|---|---|
| Spinner | fades out | 175 → 325 |
| Badge | swells 100% → 125% on an ease-out | 25 → 275 |
| Badge | holds at 125% | 275 → 325 |
| Badge | undershoots to 95.6% | 325 → 675 |
| Badge | eases back to 100% ("lands with a small bounce") | 675 → ~950 |
| Halo ring | scales 60% → 130% while fading in to full | 100 → 450 |
| Halo ring | keeps growing to 160% while fading out | 500 → 1,150 |
| Check glyph | starts at 60% scale and grows to 100% | 325 → ~725 |
| Check stroke | draws in (dash offset 22 → 0, ease-out; most of it by 600) | 400 → ~700 |
| Wave | a 64 px disc centred on the badge scales from 60% to 20×, decelerating; full opacity until ~800, then fades | 50 → 1,450+ |
| Words | each word nudges up about 1 px (nearest) or 0.5 px (farther) as the wave reaches it | 388 → 1,440, staggered by distance |
| Outgoing words | fade out and blur to 3 px | 343 → 683 |
| Incoming words | fade in from a 3 px blur, about 80 ms apart | 439 → 883, 522 → 962 |
| Bloom (color wash) | scales 30% → 100% and fades in to 60% opacity | 300 → 1,100 |
| Bloom | fades out | 1,400 → ~2,600 |
| Outline glow (tint) | fades in | 500 → 1,100 |
| Outline glow | holds | 1,100 → 1,200 |
| Outline glow | fades out | 1,200 → 2,100 |

Words shared by the old and new text ("Deposit") never fade; only changed words cross-blur. Old and new text coexist in the DOM until about 2.9 s after the settle, with the outgoing words hidden from assistive technology (Max docs).

## 6. The Max settle (measured, failure)

The same layers play in red, with the same badge curve (100% → 125% → 95.6% → 100%), bloom and outline-glow timing. The cross draws over 400 → 707 ms (one animated path, dash offset 35 → 0). The **shake** is about ±6 px in three decaying swings (+6, −6, +4, then rest). Its onset and duration could not be measured reliably: two runs showed the motion stalling mid-shake, likely because the sampling probe was loading the page's animation clock.

## 7. Sound on morphin.dev (measured)

Both toast pages play identical sounds. Each is a single synthesized voice, and they are very quiet. The peak values below are relative gains before the engine's output stage.

| Cue | When | Synthesis |
|---|---|---|
| Processing (`loading`) | the toast appears | Filtered noise around 860–960 Hz rising to a 0.023–0.026 gain over 350 ms, plus a sine gliding 400 → 600 Hz (exponential) over 350 ms at a 0.012–0.014 gain. A soft rising breath. |
| Success | the state changes to success | A sine gliding 520 → 780 Hz (a rising perfect fifth) over 80 ms, a 3 ms attack to a 0.033–0.034 gain, then decaying. |
| Failure | the state changes to error | A sine gliding 350 → 262 Hz (a falling perfect fourth) over 140 ms, a 4 ms attack to a 0.038–0.039 gain, then decaying. |

**These sounds match no published Cuelume release.** Every tagged version from v0.1.0 to v0.2.9 was searched. From v0.2.4 on, Cuelume voices success as a struck chord with no glide ("no audible tone slides in pitch"), and earlier versions used different notes. The engine module that triggered these sounds on morphin.dev is named `cuelume`, but the recipes are Morphin's own or an unreleased build. **The founder's preferred sound character is therefore this measured set, not current Cuelume.**

## 8. Cuelume (MIT, v0.2.8 on npm; v0.2.9 tagged 2026-11-20)

| Question | Finding |
|---|---|
| Health | 2,078 stars, 80 forks, 1 open issue, pushed 2026-11-20, created 2026-07-02. One maintainer (Daniel Belyi). 0.x semver, with renamed cue names kept as aliases until 1.0. |
| Size and dependencies | No runtime dependencies. ESM only, `sideEffects: false`, SSR-safe (no-op without Web Audio). 204 KB unpacked across 27 files. |
| API | `play(cue, {emphasis, direction, input, key, duration, volume, theme})`, `press`/`release`, `setEnabled`, `setVolume`, `setTheme`, `unlock`, and a declarative `bind()` (global capture listeners plus `data-cuelume-*` attributes). Sound is enabled by default; storing the preference is left to the app. |
| Palette | 14 cues named by job, each arranged for 3 emphases. Recipes are data: tone and noise layers with attack, ring time, peak, glide and per-play variation, built from physical models (marimba and free-bar overtone ratios, mallet contact, switch-click resonances). A shared 0.25 s room, a soft clip, a 40 Hz high-pass, and nothing centred above 5 kHz. |
| Context shaping | Emphasis strips or adds layers. Input method shapes `tap`. Repeats within 70–220 ms play lighter and shorter. `back` reverses the glides of `navigate`, `toggle` and `count`. |
| Engine robustness | Respects the browser's user-activation state, and starts audio on the next real gesture (an iOS swipe grants none). Drops cues older than 1 s. Only the latest waiting cue sounds when audio wakes, so cues don't stack into one loud burst. Suspends after 1 s idle, which stops Safari making other apps' audio crackle. Detects Safari's dead clock after sleep and rebuilds the audio context. `setEnabled(false)` silences within milliseconds. |
| Privacy | No storage, network, cookies or vibration anywhere in `src/`. |
| Tests | 161 test cases, including a real-browser test of the autoplay policy in Chromium. |
| **Customization limit** | **The four themes (`default`, `mech`, `bubble`, `press`) are a closed record.** No public API registers a custom theme or plays a custom recipe. `cuelume/themes` exports recipes as data "for tooling such as offline renderers and ports", but mutating them at runtime would be unsupported. |
| Volatility | The palette changed character between 0.2.3 and 0.2.4, and recipe timing was redefined in 0.2.8. Upgrading would change how an app sounds unless the version is pinned. |

## 9. Eulen backend support for a sound preference

`PATCH /v1/me/preferences` (`eulen-backend/eulen/accounts/schemas.py:178`, `router.py:180`) takes independently optional fields: `preferred_language`, `reasoning_default`, `council_reasoning_default`, `web_search_enabled`. A `sounds_enabled` boolean fits its existing pattern.
