import { useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import type { SiteLocale } from "../../locales";
import { Headline } from "./Headline";
import { useEyes } from "./pause";
import { StartFree } from "./StartFree";
import { useHour } from "./visit";
import type { StillUpWords } from "./words";
import "./bed.css";

/** How long the dark is quiet before Eulen checks, as anyone would. */
const STILL_UP_MS = 5_000;

/**
 * The end of the page, at the visitor's own hour. The light can be turned off: everything goes but the
 * eyes, which say good night, and a little later ask what the page opened with. The site's links under it
 * go dark with it (Foot.tsx), and scrolling away from the bed, up or down, turns the light back on.
 */
export function Bed({
  locale,
  words,
  start,
  dark,
  onDark,
}: {
  locale: SiteLocale;
  words: StillUpWords["bed"];
  start: string;
  dark: boolean;
  onDark: (dark: boolean) => void;
}) {
  const id = useId();
  const eyes = useEyes();
  const reduced = useReducedMotion();
  const { phase } = useHour();
  const [asked, setAsked] = useState(false);
  const room = useRef<HTMLElement>(null);
  const day = phase === "day";

  useEffect(() => {
    const bed = room.current;
    if (!dark || bed === null) return undefined;
    // The dark is for the whole screen: the room fills it, wherever the button was pressed from.
    bed.scrollIntoView({ block: "start", behavior: reduced ? "instant" : "smooth" });
    let there = false;
    eyes.pose({ lidLeft: 0.35, lidRight: 0.35 });
    const timer = setTimeout(() => {
      setAsked(true);
      eyes.pose({ lidLeft: 0, lidRight: 0 });
      eyes.play("blink");
    }, STILL_UP_MS);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) there = true;
          else if (there) onDark(false);
        }
      },
      // In bed for as long as the bed is across the middle of the screen.
      { rootMargin: "-50% 0px -50% 0px" },
    );
    observer.observe(bed);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      setAsked(false);
      eyes.pose({ lidLeft: 0, lidRight: 0 });
    };
  }, [dark, eyes, onDark, reduced]);

  return (
    <section
      ref={room}
      className="up-bed"
      data-night={day ? undefined : ""}
      aria-labelledby={`${id}-title`}
    >
      <Headline
        key={day ? "day" : "night"}
        id={`${id}-title`}
        text={day ? words.day : words.night}
        locale={locale}
        eyes={eyes}
      />
      <div className="up-bed-foot">
        <div className="up-bed-says">
          <p className="up-lead up-bed-lead">{day ? words.dayLead : words.nightLead}</p>
          <output className="up-bed-night">
            {dark ? (asked ? words.still : words.goodNight) : ""}
          </output>
        </div>
        <div className="up-actions">
          <StartFree locale={locale} className="up-button-on-blue up-bed-start">
            {start}
          </StartFree>
          <button type="button" className="up-link" onClick={() => onDark(!dark)}>
            {dark ? words.lightOn : words.lightOff}
          </button>
        </div>
      </div>
    </section>
  );
}
