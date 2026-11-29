import { type ReactNode, useEffect } from "react";
import type { Cue } from "./cues";
import { type AudioOutput, SoundEngine } from "./engine";
import { soundsEnabled, subscribeSoundPreference } from "./preference";

/**
 * The audio device on Web Audio: decoded buffers played straight to the speakers, at their recorded
 * level. Where the browser has no Web Audio, or refuses to open a device, sound is unavailable and the
 * app stays silent: sound is the third channel, never the only one (15-sound.md §6).
 */
function webAudioOutput(): AudioOutput<AudioBuffer> | null {
  if (typeof AudioContext === "undefined") return null;
  let context: AudioContext;
  try {
    context = new AudioContext();
  } catch {
    return null;
  }
  return {
    get state() {
      return context.state;
    },
    resume: () => context.resume(),
    suspend: () => context.suspend(),
    close: () => context.close(),
    decode: (data) => context.decodeAudioData(data),
    start(buffer, onEnded) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.addEventListener("ended", onEnded, { once: true });
      source.start();
      return { stop: () => source.stop() };
    },
  };
}

/** The one engine for the app, on the real browser APIs. */
const engine = new SoundEngine({
  createOutput: webAudioOutput,
  fetchBytes: async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Sound file request failed with status ${response.status}`);
    return response.arrayBuffer();
  },
  now: () => performance.now(),
  isHidden: () => document.visibilityState === "hidden",
  isEnabled: soundsEnabled,
  setTimer: (run, ms) => window.setTimeout(run, ms),
  clearTimer: (id) => window.clearTimeout(id),
});

/**
 * Asks for one of Eulen's sounds. Components call this and nothing else; whether it plays is
 * decided here, by the preference and the rules in docs/design/15-sound.md §4–§5.
 */
export function cue(name: Cue): void {
  engine.cue(name);
}

const GESTURES = ["pointerdown", "keydown"] as const;

/**
 * Mount once at the app root. It lets audio start on the first user gesture (and resume after the
 * browser suspends it), and silences everything the moment sound is turned off.
 */
export function SoundProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const onGesture = () => engine.onGesture();
    for (const type of GESTURES) {
      window.addEventListener(type, onGesture, { capture: true, passive: true });
    }
    const unsubscribe = subscribeSoundPreference(() => {
      if (!soundsEnabled()) engine.mute();
    });
    return () => {
      for (const type of GESTURES) window.removeEventListener(type, onGesture, { capture: true });
      unsubscribe();
    };
  }, []);

  return children;
}
