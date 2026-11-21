status: draft — proposed 2026-11-21 for founder review. Not implemented.
inputs: 01-brief.md, 02-direction.md, research/2026-11-21-toast-motion-sound-study.md, eulen-backend accounts/schemas.py (PreferencesPatch), CLAUDE.md §4.4 and §6, founder direction of 2026-11-21 (sounds on by default with a clear setting to turn them off; evaluate Cuelume seriously)
unknowns: final sounds (they can only be judged by ear, in the audition prototype); whether Web Audio respects the iOS silent switch on current iOS (to verify on a device); how students in shared spaces react to default-on sound (needs testing)
grounding: HIG-MOTION (supplement visual feedback with audio), WCAG 1.4.2, WCAG 1.3.3

# Eulen sound language

Sound tells a student, without looking, that something they started has finished or failed. It is the third feedback channel, after the visual state and the text announcement, and never the only one.

## 1. Principles

| # | Principle | Test |
|---|---|---|
| S1 | **Supplement, never substitute.** Every sound accompanies a visible state change and a text announcement `[D:HIG-MOTION]` `[S:WCAG 1.3.3]`. | With sound off, no information is lost. |
| S2 | **A cue names a job, not a component.** The same job sounds the same everywhere (a finished upload and a finished deep research both play `success`). | Cues are only ever chosen from the palette in §2. |
| S3 | **Outcomes of real work, not interface chatter** (the budget, §4). Taps, typing, menus and navigation are silent. | A session of normal chatting plays no sounds except outcomes the student was waiting for. |
| S4 | **Warm, quiet, short.** Sine-based timbres in the low-mid register, soft attacks, nothing piercing; consonant intervals only (success rises, failure falls, neither is harsh). | Fundamentals ≤ 1 kHz, nothing centred above 5 kHz, attack ≥ 3 ms, outcomes ≤ 150 ms, processing ≤ 400 ms. |
| S5 | **Calm on failure.** A failure sound is lower and softer, never an alarm, matching the voice for errors (plain, never blaming). | No buzzers, no dissonance, no repeats. |
| S6 | **The student is in control.** One clear setting turns sound off everywhere, takes effect at once, and is remembered. | Turning it off silences anything ringing within milliseconds. |

## 2. Palette

The founder's preferred character is the set measured on morphin.dev (study §7): single warm sine voices that glide. Those measurements are the **reference**, and Eulen's palette is designed from them, not copied from any library.

| Cue | Job | Reference (measured) | Eulen direction (to audition) |
|---|---|---|---|
| `processing` | work the student started has begun (a long task, an upload) | soft rising breath: filtered noise near 900 Hz plus a sine gliding 400 → 600 Hz over 350 ms | Keep the rising breath. Lower the noise slightly, so it reads as paper and air rather than a whoosh. |
| `success` | that work finished well | sine 520 → 780 Hz (a rising fifth), 80 ms, 3 ms attack | Keep the rising fifth. Optionally add a faint felt "contact" for warmth; audition both. |
| `failure` | that work did not finish; the student can act | sine 350 → 262 Hz (a falling fourth), 140 ms, 4 ms attack | Keep the falling fourth, at least 2 dB below success. |
| `attention` *(reserved, not in the first release)* | Eulen needs an answer to continue (a blocked agent task) | — | A two-note glass tone. Designed only when a surface needs it. |

**Emphasis.** `subtle` (−3 dB, shorter tail) for outcomes the student was watching happen; `normal` for outcomes they may have looked away from. No `strong` level in the first release.

**Levels.** All cues are loudness-matched in the prototype, so success, failure and processing sound equally loud. The reference peaks (relative gains of 0.012–0.039) confirm they should sit well below everyday system sounds.

## 3. Defaults and the setting

**Founder direction: sounds are on by default, with a clear setting to turn them off.**

| Element | Recommendation |
|---|---|
| Setting | Settings → **Preferences** → "Sounds", a switch with one line explaining what it does. Preferences already holds language and reasoning defaults in the blueprint's settings taxonomy (`EULEN_UX_BLUEPRINT.md` §9.5), which matches how the backend stores them. English and Arabic copy are written with `ux-writing` at implementation time. |
| Effect | Immediate. Turning it off silences anything ringing and releases the audio device. Turning it on plays nothing until the next real outcome. |
| Storage | Per account, so it follows the student across devices: a new `sounds_enabled` field on `PATCH /v1/me/preferences`, which fits that endpoint's existing pattern of independently optional fields (study §9). This is a backend enhancement under `CLAUDE.md` §1.3, implemented by a subagent (decision D4). Before sign-in, a device-level value is used, defaulting to on. |
| Browser rule | Browsers start audio only after the page's first user gesture. The engine waits for one and drops cues older than 1 s, so no stale sound plays later. The first outcome on a fresh page may therefore be silent. |
| Hidden tab | Recommended: no sounds while the tab is hidden. In-app notifications cover that case, and an unexpected sound from a background tab is a surprise (decision D3). |

## 4. Budget: what makes sound

| Event | Sound | Why |
|---|---|---|
| Deep research, agent task or Council session starts, from the student's action | `processing`, subtle | Acknowledges a long job. |
| …finishes | `success`, normal | The student has likely looked away. |
| …fails | `failure`, normal | The student needs to know, and can act. |
| File upload and processing finishes or fails | `success` / `failure`, subtle | Usually watched, but takes seconds. |
| A chat answer finishes streaming | **Silent** (recommended) | It happens constantly; the frequency test fails. Revisit only as an opt-in (decision D3). |
| Taps, typing, menus, navigation, toggles | **Silent** | Interface chatter; quiet study spaces. |
| Errors from validation, limits or connectivity | **Silent** | Shown in place. A sound would add stress without adding information. |
| Notifications arriving while the tab is visible | `success` subtle, only for task results | Matches the task outcome cue. |

## 5. Accessibility

- Cues are under 3 s, so WCAG 1.4.2 (Audio Control) does not strictly apply; the setting gives control anyway.
- Short, quiet cues limit collisions with screen-reader speech. Screen-reader users get the same setting, and nothing is detected or inferred about assistive technology.
- Reduced motion does not silence sound. They are separate preferences.
- Sound never replaces the live-region announcement or the visible state (S1).

## 6. Engine: Cuelume evaluation

Cuelume (MIT) was investigated in full (study §8).

**Technical merits:** the engine is excellent.
- **Autoplay and gestures:** it handles the browser autoplay policy correctly, and on iOS a swipe doesn't count as a gesture, which it accounts for.
- **Reliability:** it drops stale cues, and never lets cues pile up into one loud burst.
- **Safari:** it suspends audio after 1 s idle (which stops Safari making other apps' audio crackle) and recovers when Safari's audio clock dies after sleep.
- **Footprint:** zero dependencies, no storage or network access, SSR-safe, and covered by real-browser tests.
- **Context shaping** (emphasis, repetition, direction) is an idea Eulen adopts.

**Design fit:**
- The palette is "premium" struck mallets and glass. That is a strong, coherent character, but it is not the glide character the founder chose, and it is shared by every product that uses Cuelume.
- The four themes are closed: no public API plays a custom recipe or registers a theme.
- The palette has changed character between releases, so depending on the package means an upgrade can change how Eulen sounds.

| Option | What it means | Assessment |
|---|---|---|
| A. Use Cuelume as-is | Depend on the package, with its default theme. | **No.** Eulen would sound like any other Cuelume site, and the palette cannot be made ours. |
| B. Cuelume, plus an upstream custom-palette API | Propose to the maintainer an API to play our own recipes, then depend on a pinned version with Eulen's palette as data. | Ideal if accepted, since we'd keep receiving engine fixes, but it depends on the maintainer and on 0.x churn. |
| **C. Own the engine, based on Cuelume (recommended)** | Bring Cuelume's engine (about 800 lines: playback, output, rendering, layer types, context shaping) into Eulen as our sound module, keeping its MIT notice. Replace the recipes entirely with Eulen's palette, and remove what we don't need (`bind()`, typing, themes). | Full control of Eulen's sound identity, built on a proven engine. We own maintenance: upstream engine fixes are reviewed and carried over deliberately. If B lands upstream later, we can switch to the package. |
| D. Write our own engine from scratch | Web Audio directly. | Re-learns browser quirks Cuelume has already solved. No advantage over C. |

Option C makes the module part of Eulen's architecture (not a dependency), so it needs approval and an entry in `FRONTEND_TECH_STACK.md` (decision D2).

**Component API (proposed):** components never touch audio. They call `useCue()` and play a job name: `cue('success', { emphasis: 'normal' })`. A provider at the app root reads the preference, and the hook does nothing when sound is off, the tab is hidden, or audio is unavailable.

## 7. Verification (once approved)

1. **Audition prototype:** a review page where the founders play the reference set and two or three Eulen variants of each cue, at matched loudness, and choose.
2. **Loudness:** all chosen cues are measured (K-weighted) and matched within 1.5 dB.
3. **Devices:** iPhone (with the silent switch on and off), Android, a Mac with Safari, and Windows with Chrome. Sound after sleep and after backgrounding.
4. **Setting:** the toggle silences instantly, persists across devices, and is reachable by keyboard and screen reader in both languages.
