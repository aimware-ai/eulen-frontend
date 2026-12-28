import { useId, useRef } from "react";
import type { SiteLocale } from "../../locales";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import { useNearest } from "./nearest";
import { StartFree } from "./StartFree";
import type { StillUpWords } from "./words";

/**
 * The questions people really have, answered shortly. One word as large as the page holds beside them and
 * shakes its head at each in turn, until the last, which it has been waiting for.
 */
export function No({
  locale,
  words,
  start,
}: {
  locale: SiteLocale;
  words: StillUpWords["no"];
  start: string;
}) {
  const id = useId();
  const page = useRef<HTMLElement>(null);
  const list = useRef<HTMLDListElement>(null);
  const nearest = useNearest(list, "div");
  const yes = words.items[nearest]?.yes === true;

  return (
    <section ref={page} className="up-no" aria-labelledby={`${id}-title`}>
      <PenMarks root={page} />
      <h2 id={`${id}-title`} className="up-said">
        {words.title}
      </h2>
      <div className="up-no-word" aria-hidden="true">
        {/* A new word for each question, so its shake plays for each. */}
        <span key={nearest} className="up-display" data-yes={yes ? "" : undefined}>
          {yes ? words.yes : words.no}
        </span>
      </div>
      <dl ref={list} className="up-no-list" data-asking="">
        {words.items.map((item) => (
          <div key={item.ask}>
            <dt>{item.ask}</dt>
            <dd>
              <span className="up-said">{item.yes === true ? words.yes : words.no} </span>
              {item.answer}
              {item.yes === true ? (
                <span
                  className="up-no-start"
                  {...penMark("arrow", { delay: 300, scale: 1.5, from: "end" })}
                >
                  <StartFree locale={locale}>{start}</StartFree>
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
