status: draft — updated 2026-11-21 with founder decisions D2–D5. Final sounds are chosen by ear in the playground (D5, D11). No production implementation until the playground is reviewed.
inputs: 01-brief.md, 02-direction.md, research/2026-11-21-toast-motion-sound-study.md, eulen-backend accounts/schemas.py (PreferencesPatch), CLAUDE.md §4.4 and §6, founder decisions of 2026-11-21
unknowns: the final choice of each cue (the founders, by ear); whether Web Audio respects the iOS silent switch on current iOS (to verify on a device); how students in shared spaces react to default-on sound (needs testing)
grounding: HIG-MOTION (supplement visual feedback with audio), WCAG 1.4.2, WCAG 1.3.3

# Eulen sound language

Sound tells a student, without looking, that something they started has finished or failed. It is the third feedback channel, after the visual state and the text announcement, and never the only one.

## 1. Principles

| # | Principle | Test |
|---|---|---|
| S1 | **Supplement, never substitute.** Every sound accompanies a visible state change and a text announcement `[D:HIG-MOTION]` `[S:WCAG 1.3.3]`. | With sound off, no information is lost. |
| S2 | **A cue names a job.** The same job sounds the same everywhere: a finished upload and a finished deep research both play `success`. | Cues come only from the palette in §2. |
| S3 | **Outcomes of real work, not interface chatter** (the budget, §4). | A session of ordinary chatting plays no sounds except outcomes the student was waiting for. |
| S4 | **Buttery** (§3): smooth, rounded, warm, quiet and short. | Each cue passes the criteria in §3. |
| S5 | **Calm on failure.** Lower and softer than success, never an alarm, matching Eulen's voice for errors. | No buzzers, no dissonance, no repeats. |
| S6 | **The student is in control.** One setting turns sound off everywhere, takes effect at once, and is remembered. | Turning it off silences anything ringing within milliseconds. |

## 2. Palette

| Cue | Job | Candidates in the playground |
|---|---|---|
| `processing` | work the student started has begun (a long task, a file upload) | the reference original (subtle; normal) plus three Eulen variants |
| `success` | that work finished well | the reference original (subtle; normal) plus three Eulen variants |
| `failure` | that work did not finish; the student can act | the reference original (subtle; normal) plus three Eulen variants |
| `attention` *(reserved)* | Eulen needs an answer to continue | designed only when a surface first needs it |

**The reference originals** are the sounds the founder chose, extracted losslessly and license-verified (MIT, notice kept with the files) (study §7–§8):
- `processing`: a soft rising breath, low-passed air plus a tone sliding up a fifth over 350 ms.
- `success`: a tone sliding up a perfect fifth in 80 ms.
- `failure`: a tone sliding down a perfect fourth in 140 ms.

**Eulen variants** are original syntheses, written for Eulen and tuned toward the buttery criteria. They exist so the founders can compare the originals with softer and warmer alternatives before deciding.

**Emphasis:** `subtle` for outcomes the student was watching happen; `normal` for outcomes they may have looked away from. No `strong` in the first release.

## 3. "Buttery": the criteria (D5)

Every candidate and the final palette must meet all of these. The playground shows each candidate's measured values.

| Quality | Criterion |
|---|---|
| Smooth onset | No click. Attack ≥ 3 ms; Eulen variants use 6–15 ms. |
| Rounded | Sine-dominant. Any added partial sits ≥ 12 dB below the fundamental. Pitch glides are continuous, never stepped. |
| Warm | Fundamentals between 200 Hz and 1 kHz. Energy above 4 kHz is ≥ 24 dB down. |
| Soft tail | Exponential decay to silence, with no abrupt stop. A faint short room is allowed (≤ 250 ms). |
| Short | Outcomes ≤ 400 ms; processing ≤ 1.2 s. |
| Quiet and even | Peak ≤ −12 dBFS. Cues are loudness-matched to each other within 1.5 dB. Failure sits 2–3 dB below success. |
| Consonant | Success rises (a fifth, or a major third); failure falls (a fourth). No dissonant intervals. |

## 4. Budget: what makes sound (D3, decided by design judgment)

| Event | Sound | Why |
|---|---|---|
| A deep research run, agent task or Council session the student starts | `processing`, subtle | Acknowledges a long job the student chose to start. |
| …finishes | `success`, normal | They have probably looked away. |
| …fails | `failure`, normal | They need to know, and can act. |
| File upload and processing, when it takes over 10 s | `success` / `failure`, subtle | Usually watched, but long enough to look away. |
| Export finished or failed (a document or slides) | `success` / `failure`, subtle | A deliberate action with a delayed result. |
| A chat answer finishes streaming | silent | It happens constantly, so it fails the frequency test. |
| Taps, typing, menus, navigation, toggles | silent | Interface chatter; quiet study spaces. |
| Validation, limit and connectivity messages | silent | Shown in place. Sound would add stress without adding information. |
| Anything while the tab is hidden | silent | In-app and email notifications cover it, and a sound from a background tab is a surprise. |
| The same outcome again within 2 s | silent | Prevents chatter when several things finish together. Only the most important cue plays: failure over success over processing. |

## 5. Default and the setting

**Decided: on by default, with a clear setting to turn it off (founder direction), stored per account (D4).**

| Element | Specification |
|---|---|
| Setting | Settings → Preferences → "Sounds", a switch with one line of explanation, alongside language and the reasoning default (`EULEN_UX_BLUEPRINT.md` §9.5). Copy is written in both languages with `ux-writing` at implementation time. |
| Effect | Immediate. Off silences anything ringing and releases the audio device; on plays nothing until the next real outcome. |
| Storage | `sounds_enabled` on `PATCH /v1/me/preferences`, default `true`. A backend enhancement under `CLAUDE.md` §1.3, implemented by a subagent **after the playground review**. Before sign-in, a device-level value is used, defaulting to on. |
| Browser rule | Audio starts only after the page's first user gesture. Cues asked for before then, or older than 1 s, are dropped, never played late. |

## 6. Accessibility

- Cues are under 3 s, so WCAG 1.4.2 does not strictly apply; the setting gives control anyway.
- Short, quiet cues limit collisions with screen-reader speech. Nothing is detected or inferred about assistive technology.
- Reduced motion does not silence sound. They are separate preferences.
- Sound never replaces the live-region announcement or the visible state (S1).

## 7. Delivery (decided after the playground)

The originals were found, so **no custom engine is built** (D2's fallback is not triggered). How the chosen sounds reach the browser depends on what the founders pick:

| If the founders choose | Delivery |
|---|---|
| a reference original | ship the extracted WAV, compressed to a small lossless or high-bitrate file, played by Eulen's sound module. The MIT notice ships with it. |
| an Eulen variant | render the variant to the same format from Eulen's own recipe, and ship it the same way |

**Eulen's sound module** (to specify after the playground) is a small playback layer. It decodes the cue files once, plays them through Web Audio, and applies the platform lessons recorded in the study (§9):
- start on the first real gesture, and drop stale cues;
- never let waiting cues pile up into one loud burst;
- suspend after idle;
- recover after the device sleeps;
- mute instantly.

Components never touch audio: they call `cue('success', { emphasis })` through a provider at the app root, which applies the preference, the budget and the hidden-tab rule.

## 8. Verification

1. **Playground (D11):** the founders listen to all candidates at matched loudness and choose one per cue. Their choice is recorded in the playground.
2. **Criteria:** the chosen sounds are measured against §3.
3. **Devices:** iPhone (silent switch on and off), Android, a Mac with Safari, and Windows with Chrome. Sound after sleep and after backgrounding.
4. **Setting:** silences instantly, persists across devices, and works by keyboard and screen reader in both languages.
