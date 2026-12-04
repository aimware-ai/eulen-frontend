import { bind, play, setEnabled, setTheme, unlock } from "cuelume";
import { type ReactNode, type SyntheticEvent, useEffect } from "react";
import { type Cue, type CueOptions, EULEN_MATERIAL, type Material } from "./cues";
import { SoundEngine } from "./engine";
import { soundsEnabled, subscribeSoundPreference } from "./preference";

/**
 * Eulen's sounds, synthesized live by Cuelume (MIT) in Eulen's material (15-sound.md §2–§3). Where the
 * browser has no Web Audio, or blocks it, every cue is a silent no-op: sound is the third channel,
 * never the only one (§6).
 */
setTheme(EULEN_MATERIAL);

const engine = new SoundEngine({
  play: (name, options) => play(name, options),
  setEnabled,
  now: () => performance.now(),
  isHidden: () => typeof document !== "undefined" && document.visibilityState === "hidden",
  isEnabled: soundsEnabled,
  setTimer: (run, ms) => window.setTimeout(run, ms),
  clearTimer: (id) => window.clearTimeout(id),
});

/**
 * Asks for one of Eulen's cues. Components call this and nothing else; whether and how it plays is
 * decided here, by the setting and the rules in docs/design/15-sound.md §5.
 */
export function cue(name: Cue, options?: CueOptions): void {
  engine.cue(name, options);
}

/** What did the activating, read from a click or key event, so a cue fits the input (§4). */
export function soundInput(event: SyntheticEvent): NonNullable<CueOptions["input"]> {
  const native = event.nativeEvent;
  if ("pointerType" in native) {
    const { pointerType } = native;
    if (pointerType === "mouse" || pointerType === "touch" || pointerType === "pen") {
      return pointerType;
    }
  }
  return "detail" in native && native.detail === 0 ? "keyboard" : "mouse";
}

/**
 * Spread on a text field (input, textarea) so each keystroke sounds the `type` cue (§4): lighter when
 * typing fast, never in a password field, never for shortcuts or IME composition.
 */
export const TYPING_FIELD_PROPS = { "data-cuelume-type": "" } as const;

/**
 * Plays every cue in another material, for comparing them in the design playground; the product
 * plays Eulen's material only (§3).
 */
export function setSoundMaterial(material: Material): void {
  setTheme(material);
}

/**
 * The gestures that start audio: a click (or a tap's touchend) and a key press, which every browser,
 * Safari included, counts as a user gesture for Web Audio. Not `pointerdown`: starting audio builds the
 * output and its room at once (Cuelume's `unlock`), and on the press itself that work would hold back the
 * first frame of the press, the student's first sign the press was felt (FRONTEND_TECH_STACK.md §8.1 C).
 * A click comes after that frame, and before the clicked control plays its cue.
 */
const GESTURES = ["click", "touchend", "keydown"] as const;

/**
 * Mount once at the app root. It starts audio inside the first gesture (as browsers require), sounds
 * typing in marked text fields, and applies the Sounds setting the moment it changes.
 */
export function SoundProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    engine.setEnabled(soundsEnabled());
    const unbind = bind();
    const onGesture = () => {
      if (soundsEnabled()) void unlock();
    };
    for (const type of GESTURES) {
      window.addEventListener(type, onGesture, { capture: true, passive: true });
    }
    const unsubscribe = subscribeSoundPreference(() => {
      const enabled = soundsEnabled();
      engine.setEnabled(enabled);
      // Turning sound on is a gesture of its own: start audio inside it.
      if (enabled) void unlock();
    });
    return () => {
      for (const type of GESTURES) window.removeEventListener(type, onGesture, { capture: true });
      unsubscribe();
      unbind();
    };
  }, []);

  return children;
}
