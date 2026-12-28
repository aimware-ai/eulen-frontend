import { useId } from "react";
import type { SiteLocale } from "../../locales";
import { Headline } from "./Headline";
import { StartFree } from "./StartFree";
import { useEyes } from "./use-eyes";
import { useHour } from "./visit";
import type { StillUpWords } from "./words";

/** The end of the page, at the visitor's own hour. */
export function Bed({
  locale,
  words,
  start,
}: {
  locale: SiteLocale;
  words: StillUpWords["bed"];
  start: string;
}) {
  const id = useId();
  const eyes = useEyes();
  const { phase } = useHour();
  const day = phase === "day";
  return (
    <section className="up-bed" data-night={day ? undefined : ""} aria-labelledby={`${id}-title`}>
      <Headline
        key={day ? "day" : "night"}
        id={`${id}-title`}
        text={day ? words.day : words.night}
        locale={locale}
        eyes={eyes}
      />
      <div className="up-bed-foot">
        <p className="up-lead">{day ? words.dayLead : words.nightLead}</p>
        <StartFree locale={locale} className="up-button-on-blue">
          {start}
        </StartFree>
      </div>
    </section>
  );
}
