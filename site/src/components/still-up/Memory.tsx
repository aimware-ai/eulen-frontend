import { useEffect, useId, useMemo, useRef, useState } from "react";
import { isolate } from "../../../../src/lib/i18n/isolate";
import type { SiteLocale } from "../../locales";
import { Headline, headlineText } from "./Headline";
import { useEyes } from "./pause";
import { timeText, useArrival, useVisit } from "./visit";
import { counted, fill, number, type StillUpWords } from "./words";
import "./memory.css";

type Fact = "came" | "skipped" | "poked" | "asked" | "took" | "wrote" | "scored";

/**
 * What Eulen remembers of this visit, read back to the visitor: only what they did on this page, held on it
 * and nowhere else. Each line can be forgotten, and so can all of it, and then Eulen has never met them.
 */
export function Memory({ locale, words }: { locale: SiteLocale; words: StillUpWords["memory"] }) {
  const id = useId();
  const eyes = useEyes();
  const { visit, note } = useVisit();
  const arrival = useArrival();
  const [forgotten, setForgotten] = useState<ReadonlySet<Fact>>(new Set());
  const [blank, setBlank] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heading = useRef<HTMLDivElement>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const facts = useMemo(() => {
    const all: { fact: Fact; text: string }[] = [];
    if (arrival !== null) {
      all.push({ fact: "came", text: fill(words.came, { time: timeText(locale, arrival) }) });
    }
    if (visit.skipped) all.push({ fact: "skipped", text: words.skipped });
    if (visit.pokes > 0) {
      all.push({ fact: "poked", text: counted(locale, words.poked, visit.pokes) });
    }
    if (visit.asked !== null) {
      all.push({ fact: "asked", text: fill(words.asked, { question: visit.asked }) });
    }
    if (visit.taken + visit.kept > 0) {
      all.push({
        fact: "took",
        text: fill(words.took, {
          taken: number(locale, visit.taken),
          kept: number(locale, visit.kept),
        }),
      });
    }
    if (visit.ending !== "") {
      all.push({ fact: "wrote", text: fill(words.wrote, { ending: isolate(visit.ending) }) });
    }
    if (visit.score !== null) {
      all.push({
        fact: "scored",
        text: fill(words.scored, { score: number(locale, visit.score) }),
      });
    }
    return all.filter(({ fact }) => !forgotten.has(fact));
  }, [arrival, visit, forgotten, locale, words]);

  /** Really forgets: the page lets go of what it held, not only of the line that said so. */
  const forgetAll = () => {
    note({ pokes: 0, asked: null, taken: 0, kept: 0, ending: "", score: null });
    setForgotten(new Set<Fact>(["came", "skipped"]));
    setBlank(true);
    eyes.play("blink");
    eyes.pose({ lidLeft: 0.5, lidRight: 0.5 });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => eyes.pose({ lidLeft: 0, lidRight: 0 }), 900);
    // The button that was pressed is gone with the list: what replaced it is the headline.
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };

  const forget = (fact: Fact) => {
    eyes.play("blink");
    if (facts.length === 1) {
      forgetAll();
      return;
    }
    if (fact === "poked") note({ pokes: 0 });
    else if (fact === "asked") note({ asked: null });
    else if (fact === "took") note({ taken: 0, kept: 0 });
    else if (fact === "wrote") note({ ending: "" });
    else if (fact === "scored") note({ score: null });
    else setForgotten((all) => new Set([...all, fact]));
  };

  // Something new to remember after everything was forgotten: they have met again.
  const met = blank && facts.length === 0;
  const text = met ? words.met : words.headline;
  const told = met ? [words.forgotten, headlineText(words.met, locale)].join(" ") : "";
  return (
    <section className="up-memory" aria-labelledby={`${id}-title`}>
      <div ref={heading} tabIndex={-1} className="up-memory-side">
        <Headline
          key={text}
          id={`${id}-title`}
          text={text}
          locale={locale}
          eyes={text.includes("{}") ? eyes : null}
        />
        <output className="up-said">{told}</output>
      </div>
      <div className="up-memory-kept">
        {met ? null : (
          <>
            <p className="up-lead">{words.lead}</p>
            {facts.length === 0 ? (
              <p className="up-memory-none">{words.nothing}</p>
            ) : (
              <>
                <ul className="up-memory-list">
                  {facts.map(({ fact, text: said }) => (
                    <li key={fact}>
                      <span className="up-memory-said" dir="auto">
                        {said}
                      </span>
                      <button
                        type="button"
                        className="up-link up-memory-forget"
                        aria-label={fill(words.forgetThis, { what: said })}
                        onClick={() => forget(fact)}
                      >
                        {words.forget}
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" className="up-button up-button-on-blue" onClick={forgetAll}>
                  {words.forgetAll}
                </button>
              </>
            )}
          </>
        )}
        <p className="up-memory-app">{words.app}</p>
      </div>
    </section>
  );
}
