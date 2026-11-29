status: approved 2026-11-21 (founder approval of the final specifications; D5 decided: the Reference Original recordings for processing, success and failure, one recording per state at its recorded level, both defaults confirmed). Implemented on 2026-11-29 (founder instruction): `src/lib/sound/`, the Toast's `sound` option, and the backend's `sounds_enabled`; see §9.
inputs: 01-brief.md, 02-direction.md, research/2026-11-21-toast-motion-sound-study.md, Cuelume v0.2.8 (MIT), eulen-backend accounts/schemas.py (PreferencesPatch), CLAUDE.md §4.4 and §6, founder decisions of 2026-11-21
unknowns: whether Web Audio respects the iOS silent switch on current iOS (to verify on a device); how students in shared spaces react to default-on sound (needs testing)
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

## 2. Palette (D5, decided)

| Cue | Job | Recording |
|---|---|---|
| `processing` | work the student started has begun (a long task, a file upload) | `playground/sounds/reference-loading-subtle.wav`: a soft rising breath, low-passed air plus a tone sliding up a fifth over 350 ms |
| `success` | that work finished well | `playground/sounds/reference-success-subtle.wav`: a tone sliding up a perfect fifth in 80 ms |
| `failure` | that work did not finish; the student can act | `playground/sounds/reference-error-subtle.wav`: a tone sliding down a perfect fourth in 140 ms |
| `attention` *(reserved)* | Eulen needs an answer to continue | designed only when a surface first needs it |

**Source.** The three recordings are Cuelume's `bubble` palette at subtle emphasis (v0.2.8, MIT), the sounds the founder first chose on the reference toast. They were extracted losslessly from Cuelume's unmodified engine (study §7–§8), and the MIT notice is kept with them (`playground/sounds/NOTICE`).

**Chosen by ear** in the playground on 2026-11-21 (D5), from the Reference Original, the fuller normal-emphasis version, and three Eulen variants per cue. The fuller versions and the Eulen variants were not adopted.

**One recording per cue.** Every event that makes sound plays the same recording for its cue, at the same level. There are no emphasis levels.

## 3. "Buttery": the criteria and the chosen set

The chosen recordings were measured on 2026-11-21 (48 kHz, 24-bit; onset at 0.25 ms resolution; energy above 4 kHz through a 2nd-order high-pass; tail as the level, relative to peak, over the last 120 ms before each sound falls below −60 dB). Rounded and Consonant come from the synthesis recipes intercepted in the study (§7).

| Quality | Criterion | `processing` | `success` | `failure` |
|---|---|---|---|---|
| Smooth onset | No click. Attack ≥ 3 ms. | 324 ms | 3.0 ms (at the limit) | 4.5 ms |
| Rounded | Sine-dominant; added partials ≥ 12 dB below the fundamental; continuous glides. | air plus one sine | one sine | one sine |
| Warm | Fundamentals between 200 Hz and 1 kHz; energy above 4 kHz ≥ 24 dB down. | 406 → 594 Hz; −29 dB | 563 → 781 Hz; −33 dB | 344 → 281 Hz; −43 dB |
| Soft tail | Exponential decay to silence, with no abrupt stop; any room ≤ 250 ms. | steady decay, −48 → −55 dB, no abrupt stop (its air layer and any room cannot be measured apart) | steady decay, −31 → −53 dB, no abrupt stop; the whole sound, room included, ends within 261 ms | steady decay, −26 → −62 dB, no abrupt stop; the whole sound ends within 183 ms |
| Short | Outcomes ≤ 400 ms; processing ≤ 1.2 s (audible span). | 1,048 ms | 261 ms | 183 ms |
| Quiet | Peak ≤ −12 dBFS. | −32.0 dBFS | −20.5 dBFS | −22.7 dBFS |
| Balanced | Failure 2–3 dB below success; processing, a background cue, well below both. | −46.5 dB RMS | −34.3 dB RMS | −36.5 dB RMS (2.2 dB below success) |
| Consonant | Success rises; failure falls; no dissonant intervals. | rising fifth | rising fifth | falling fourth |

**Level.** The recordings ship at their recorded level, which is exactly what the reference toast plays. (The playground's default "Matched" view played them 3–5 dB louder for comparison.)

## 4. Budget: what makes sound (D3, decided by design judgment)

| Event | Sound | Why |
|---|---|---|
| A deep research run or Council session the student starts | `processing` | Acknowledges a long job the student chose to start. |
| …finishes | `success` | They have probably looked away. |
| …fails | `failure` | They need to know, and can act. |
| File upload and processing, when it takes over 10 s | `success` / `failure` | Usually watched, but long enough to look away. |
| Export finished or failed (a document or slides) | `success` / `failure` | A deliberate action with a delayed result. |
| A scheduled agent task produces a result | silent | It runs on a schedule, so the student was not waiting; the result arrives as a notification. |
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
| Storage | `sounds_enabled` on `PATCH /v1/me/preferences`, default `true`. A backend enhancement under `CLAUDE.md` §1.3, implemented by a subagent when production implementation begins. Before sign-in, a device-level value is used, defaulting to on. |
| Browser rule | Audio starts only after the page's first user gesture. Cues asked for before then, or older than 1 s, are dropped, never played late. |

## 6. Accessibility

- Cues are under 3 s, so WCAG 1.4.2 does not strictly apply; the setting gives control anyway.
- Short, quiet cues limit collisions with screen-reader speech. Nothing is detected or inferred about assistive technology.
- Reduced motion does not silence sound. They are separate preferences.
- Sound never replaces the live-region announcement or the visible state (S1).

## 7. Delivery (decided)

The originals were found, so **no custom engine is built** (D2's fallback was not triggered), and Cuelume's engine is not adopted either: Eulen plays three files.

- **Files:** the three recordings in §2, encoded from the WAV masters for delivery. The format is chosen at implementation and verified to decode in every browser `FRONTEND_TECH_STACK.md` supports. The MIT notice ships with them.
- **Eulen's sound module** is a small playback layer. It decodes the cue files once and plays them through Web Audio, applying the platform lessons from Cuelume's engine (study §9):
  - start on the first real gesture, and drop stale cues;
  - never let waiting cues pile up into one loud burst;
  - suspend after idle;
  - recover after the device sleeps;
  - mute instantly.
- **Components never touch audio.** They call `cue('success')` through a provider at the app root, which applies the preference, the budget and the hidden-tab rule.

## 8. Verification

1. **Playground (D11): done.** The founders listened to every candidate and chose the Reference Original for all three cues (2026-11-21).
2. **Criteria: done.** The chosen recordings were measured against §3 (2026-11-21).
3. **Devices (at implementation):** iPhone (silent switch on and off), Android, a Mac with Safari, and Windows with Chrome. Sound after sleep and after backgrounding.
4. **Setting (at implementation):** silences instantly, persists across devices, and works by keyboard and screen reader in both languages.

## 9. Implementation (2026-11-29)

**Delivery format: the recordings unchanged, as 48 kHz, 24-bit stereo PCM WAV.** Every supported browser decodes PCM WAV through Web Audio's `decodeAudioData` without a codec, verified on the real files in Chromium, Firefox and WebKit (`e2e/sound.spec.ts`). The alternatives were rejected:
- A lossy format (Opus, AAC, MP3) would re-encode the sounds the founders chose by ear and measured against §3. Its encoder delay and padding would change the onset (`success` sits at the 3 ms limit). No encoder is installed, and adding one is a stack decision.
- Mono would halve the size, but it is not lossless here: the left and right channels differ in 97–99% of samples (measured).

The cost is size: 474 KB for all three files, fetched once after the first gesture and never on page load. They are served with content-hashed names, so browsers cache them for good.

**Files.**
- `src/lib/sound/cues.ts`: the three recordings, imported from `playground/sounds/`, so each file has a single copy.
- `engine.ts`: the playback rules.
- `preference.ts`: the setting.
- `sound.tsx`: `cue()`, the `SoundProvider`, and the Web Audio adapter.

The MIT notice ships with every build as `third-party/cuelume-sounds-NOTICE.txt`, read from `playground/sounds/NOTICE` at build time.

**Rules as built** (`engine.ts`):

| Rule | Value |
|---|---|
| First gesture | No audio device and no file fetch until the first `pointerdown` or `keydown`. Later gestures resume a device the browser suspended or interrupted. |
| Stale | A cue that cannot play within 1,000 ms of being asked for is dropped. |
| One per moment | Cues asked for within 60 ms are one moment; only the most important plays (failure, then success, then processing). Nothing else plays for 2,000 ms after a cue. |
| Hidden tab | Nothing plays while `document.visibilityState` is `hidden`; this is checked again just before playing. |
| Mute | Turning sound off stops anything ringing, drops waiting cues and closes the audio device. Turning it back on plays nothing until the next outcome. |
| Idle | The device is suspended after 30 s with nothing playing. |
| Unavailable | Where the browser has no Web Audio, or refuses an audio device, the app stays silent and raises no error. |

**The setting** (`preference.ts`):
- **Before sign-in:** the device value applies. It is on unless this browser has turned it off (`localStorage` key `eulen.sounds.device`), and tabs follow each other's changes. Where storage is unavailable, it stays on.
- **Signed in:** the account's `sounds_enabled` from `GET /v1/me` takes over through `setAccountSoundsEnabled()`, and the device value applies again on sign-out.
- **Not yet connected:** the frontend has no sign-in layer or API client yet. Connecting the account value at sign-in, and writing the switch through `PATCH /v1/me/preferences`, belongs to the work that builds sign-in and Settings → Preferences (§5).

**Verified.**
- Unit tests cover every rule above, the setting, and the Toast's sound decisions.
- In Chromium and Firefox (and WebKit in CI), the real browser tests check:
  - the three files decode to their full lengths;
  - the success and failure recordings each start once per outcome;
  - silent toasts, the off setting (remembered across reloads) and a hidden tab play nothing;
  - no page error occurs.
- Playwright's Windows WebKit build has no Web Audio, so playback is verified on its Linux build in CI; the no-error test runs in both builds.

**Not verified yet:** the device checks in §8.3 (iPhone silent switch, Android, Safari on a Mac, sound after sleep) need real devices, and a person listening.

