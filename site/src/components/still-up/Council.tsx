import { useEffect, useId, useRef } from "react";
import type { SiteLocale } from "../../locales";
import { Headline } from "./Headline";
import { middleOf, useNearest } from "./nearest";
import { useEyes } from "./pause";
import type { StillUpWords } from "./words";
import "./council.css";

/**
 * Eulen argues with itself: the headline holds in the middle while the sides of one question pass it, left
 * and right in turn, and its eyes go from one to the next like a crowd's at a tennis match.
 */
export function Council({ locale, words }: { locale: SiteLocale; words: StillUpWords["council"] }) {
  const id = useId();
  const eyes = useEyes();
  const list = useRef<HTMLOListElement>(null);
  const nearest = useNearest(list, "li");

  useEffect(() => {
    eyes.lookAt({
      kind: "at",
      point: () => middleOf(list.current?.children[nearest]?.firstElementChild),
    });
  }, [eyes, nearest]);

  return (
    <section className="up-council" aria-labelledby={`${id}-title`}>
      <div className="up-council-debate">
        <div className="up-council-middle">
          <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} />
          <p className="up-council-question">{words.question}</p>
        </div>
        <ol ref={list} className="up-council-sides">
          {words.sides.map((side) => (
            <li key={side}>
              <p>{side}</p>
            </li>
          ))}
        </ol>
      </div>
      <div className="up-council-verdict">
        <h3 className="up-small">{words.verdict}</h3>
        <p className="up-council-verdict-text">{words.verdictText}</p>
        <p className="up-council-lead">
          {words.lead} {words.plan}
        </p>
      </div>
    </section>
  );
}
