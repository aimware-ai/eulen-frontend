import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import { flushSync } from "react-dom";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { SITE_LOCALES, type SiteLocale } from "../../locales";
import { readingPoint, textBoxes } from "./reading";
import type { EyeRig } from "./rig";
import { hasTabbed } from "./tabbed";

/** Whether an observed element is on the screen at all, whatever part of it the observer waits for. */
export function onScreen({ boundingClientRect: box }: IntersectionObserverEntry): boolean {
  return box.top < window.innerHeight && box.bottom > 0;
}

/**
 * Plays a scene's moments once, when its stage comes into view, with the eyes reading what each is about,
 * and gives the moment it is at. `lengths.length` is the end: what the pre-rendered page shows, and what
 * anyone who wants no motion has from the start. So does anyone already looking at it as
 * its code arrives: what they are reading is never taken back to be played. A stage is only set back to its
 * start as it is about to come into view, and whoever moves by keyboard has every scene finished, since one
 * that plays can't be moved into.
 */
export function usePlay({
  stage,
  eyes,
  locale,
  lengths,
  reads,
}: {
  stage: RefObject<HTMLElement | null>;
  eyes: EyeRig;
  locale: SiteLocale;
  /** How long each moment holds, in milliseconds. */
  lengths: readonly number[];
  /** What the eyes read in a moment. */
  reads: (moment: number) => Element | null | undefined;
}): number {
  const still = useReducedMotion();
  const end = lengths.length;
  const [step, setStep] = useState(end);
  /** Whether it has come into view since the page opened. */
  const [begun, setBegun] = useState(false);
  const now = still ? end : step;
  const length = lengths[now];
  const read = useEffectEvent(reads);

  useEffect(() => {
    const element = stage.current;
    if (element === null || still || begun || hasTabbed()) return undefined;
    let first = true;
    const near = new IntersectionObserver(
      (entries) => {
        if (first && entries.some(onScreen)) return;
        setStep(entries.some((entry) => entry.isIntersecting) ? 0 : end);
      },
      { rootMargin: "0px 0px 15% 0px" },
    );
    const observer = new IntersectionObserver(
      (entries) => {
        if (first && entries.some(onScreen)) {
          stop();
          return;
        }
        first = false;
        if (!entries.some((entry) => entry.isIntersecting)) return;
        stop();
        setStep(0);
        setBegun(true);
      },
      { rootMargin: "0px 0px -35% 0px" },
    );
    const stop = () => {
      near.disconnect();
      observer.disconnect();
    };
    near.observe(element);
    observer.observe(element);
    return stop;
  }, [begun, end, stage, still]);

  useEffect(() => {
    if (begun && length === undefined) return undefined;
    const finish = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      // At once, before the key moves the focus, so that what follows can take it.
      flushSync(() => {
        setBegun(true);
        setStep(end);
      });
      eyes.lookAt({ kind: "pointer" });
    };
    window.addEventListener("keydown", finish, true);
    return () => window.removeEventListener("keydown", finish, true);
  }, [begun, end, eyes, length]);

  useEffect(() => {
    if (!begun || length === undefined) return undefined;
    const start = performance.now();
    const rtl = SITE_LOCALES[locale].dir === "rtl";
    eyes.lookAt({
      kind: "at",
      point: () => {
        const element = read(now);
        if (element === null || element === undefined) return null;
        return readingPoint(textBoxes(element), (performance.now() - start) / length, rtl);
      },
      moving: () => performance.now() - start < length,
    });
    const timer = setTimeout(() => {
      setStep(now + 1);
      if (now + 1 < end) return;
      eyes.lookAt({ kind: "pointer" });
      eyes.play("yes");
    }, length);
    return () => clearTimeout(timer);
  }, [begun, end, eyes, length, locale, now]);

  return now;
}
