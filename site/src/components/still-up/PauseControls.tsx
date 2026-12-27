import { useEffect } from "react";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { Owl } from "./Owl";
import { setPaused, useEyes, usePaused } from "./pause";
import type { StillUpWords } from "./words";

/**
 * What pauses everything on the page that moves by itself (WCAG 2.2.2), in words at its top. With motion
 * reduced nothing blinks, so there is nothing to pause.
 */
export function PauseLink({ words }: { words: StillUpWords["pause"] }) {
  const paused = usePaused();
  if (useReducedMotion()) return null;
  return (
    <button type="button" className="up-link" onClick={() => setPaused(!paused)}>
      {paused ? words.open : words.close}
    </button>
  );
}

/** The same from the rest of the page: a small Eulen, awake while the page blinks and asleep while it is paused. */
export function PauseOwl({ words }: { words: StillUpWords["pause"] }) {
  const paused = usePaused();
  const eyes = useEyes();

  useEffect(() => {
    const lid = paused ? 1 : 0;
    eyes.pose({ lidLeft: lid, lidRight: lid });
    eyes.lookAt({ kind: paused ? "posed" : "pointer" });
  }, [eyes, paused]);

  if (useReducedMotion()) return null;
  const label = paused ? words.open : words.close;
  return (
    <button
      type="button"
      className="up-along-owl"
      aria-label={label}
      title={label}
      onClick={() => setPaused(!paused)}
    >
      <Owl eyes={eyes} />
    </button>
  );
}
