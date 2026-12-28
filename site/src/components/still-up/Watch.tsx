import { useEffect, useId, useRef, useState } from "react";
import type { Pose } from "../../../../src/components/eulen-character/states";
import type { SiteLocale } from "../../locales";
import { Headline } from "./Headline";
import { middleOf } from "./nearest";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import { useEyes } from "./use-eyes";
import type { StillUpWords } from "./words";

/**
 * One eye shut, the other nearly: how Eulen keeps watch. In Arabic the shut one is the alef that stands by
 * itself; the other joins the letter before it, and the word needs it standing.
 */
const KEEPING: Readonly<Record<SiteLocale, { dozing: Partial<Pose>; awake: Partial<Pose> }>> = {
  en: { dozing: { lidLeft: 1, lidRight: 0.42 }, awake: { lidLeft: 1, lidRight: 0 } },
  ar: { dozing: { lidLeft: 0.42, lidRight: 1 }, awake: { lidLeft: 0, lidRight: 1 } },
};

/**
 * Eulen keeps an eye on something: exactly one. The week goes by with nothing to say, and the eye opens on
 * the morning there is.
 */
export function Watch({ locale, words }: { locale: SiteLocale; words: StillUpWords["watch"] }) {
  const id = useId();
  const { dozing, awake } = KEEPING[locale];
  const eyes = useEyes(dozing);
  const page = useRef<HTMLElement>(null);
  const found = useRef<HTMLLIElement>(null);
  /** Whether Eulen has seen the news: the pen underlines it then, once. */
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const row = found.current;
    if (row === null) return undefined;
    eyes.lookAt({ kind: "posed" });
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setSeen(true);
            eyes.pose(awake);
            eyes.lookAt({ kind: "at", point: () => middleOf(row) });
          } else {
            eyes.pose(dozing);
            eyes.lookAt({ kind: "posed" });
          }
        }
      },
      // The row has to be well into the page, not just at its foot.
      { rootMargin: "0px 0px -28% 0px", threshold: 1 },
    );
    observer.observe(row);
    return () => observer.disconnect();
  }, [eyes, dozing, awake]);

  return (
    <section ref={page} className="up-watch" aria-labelledby={`${id}-title`}>
      <PenMarks root={page} />
      <div className="up-watch-side">
        <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} />
        <p className="up-lead">{words.lead}</p>
      </div>
      <div className="up-watch-week" data-asking="">
        <p className="up-watch-task" id={`${id}-task`}>
          {words.task}
        </p>
        <ol className="up-watch-log" aria-labelledby={`${id}-task`}>
          {words.log.map((entry) => (
            <li
              key={entry.day}
              ref={entry.found === true ? found : undefined}
              data-found={entry.found === true ? "" : undefined}
            >
              <span className="up-watch-day">{entry.day}</span>
              <span className="up-watch-says">
                {entry.found === true ? (
                  <strong {...(seen ? penMark("underline", { scale: 1.3 }) : {})}>
                    {entry.says}
                  </strong>
                ) : (
                  entry.says
                )}
              </span>
            </li>
          ))}
        </ol>
        <p className="up-watch-after">{words.after}</p>
      </div>
      <p className="up-watch-more" data-asking="">
        {words.more} {words.plan}
      </p>
    </section>
  );
}
