import { useId, useRef } from "react";
import type { SiteLocale } from "../../locales";
import { useNearest } from "./nearest";
import { StartFree } from "./StartFree";
import type { StillUpWords } from "./words";
import "./no.css";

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
  const list = useRef<HTMLDListElement>(null);
  const nearest = useNearest(list, "div");
  const yes = words.items[nearest]?.yes === true;

  return (
    <section id="questions" className="up-no" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="up-said">
        {words.title}
      </h2>
      <div className="up-no-word" aria-hidden="true">
        {/* A new word for each question, so its shake plays for each. */}
        <span key={nearest} className="up-display" data-yes={yes ? "" : undefined}>
          {yes ? words.yes : words.no}
        </span>
      </div>
      <dl ref={list} className="up-no-list">
        {words.items.map((item) => (
          <div key={item.ask}>
            <dt>{item.ask}</dt>
            <dd>
              <span className="up-said">{item.yes === true ? words.yes : words.no} </span>
              {item.answer}
              {item.yes === true ? <StartFree locale={locale}>{start}</StartFree> : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
