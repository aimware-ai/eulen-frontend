import { useEffect, useEffectEvent, useId, useMemo, useRef, useState } from "react";
import { isolate } from "../../../../src/lib/i18n/isolate";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import type { SiteLocale } from "../../locales";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import { Headline, headlineText } from "./Headline";
import { useEyes } from "./use-eyes";
import { timeText, useArrival, useVisit } from "./visit";
import { counted, fill, number, type StillUpWords } from "./words";

/** How long a line stays once the pen has begun to strike it out: the stroke, and a moment to see it. */
const STRIKE_MS = 900;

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
  /** The lines the pen is striking out, about to be gone. */
  const [struck, setStruck] = useState<ReadonlySet<Fact>>(new Set());
  const [blank, setBlank] = useState(false);
  const page = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heading = useRef<HTMLDivElement>(null);
  const kept = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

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
    const held = document.activeElement;
    if (held !== document.body && !kept.current?.contains(held)) return;
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };

  const forget = (fact: Fact) => {
    if (fact === "poked") note({ pokes: 0 });
    else if (fact === "asked") note({ asked: null });
    else if (fact === "took") note({ taken: 0, kept: 0 });
    else if (fact === "wrote") note({ ending: "" });
    else if (fact === "scored") note({ score: null });
    else setForgotten((all) => new Set([...all, fact]));
  };

  const strike = (going: readonly Fact[]) => {
    eyes.play("blink");
    setStruck((all) => new Set([...all, ...going]));
  };

  // Struck out, then really forgotten: every line on its way out goes together.
  const letGo = useEffectEvent(() => {
    const gone = struck;
    setStruck(new Set());
    if (facts.every(({ fact }) => gone.has(fact))) {
      forgetAll();
      return;
    }
    const held = [...(list.current?.children ?? [])].findIndex((line) =>
      line.contains(document.activeElement),
    );
    const holds = facts[held];
    // How many lines above the one that was pressed are staying: the place of the one that follows it.
    const at =
      holds !== undefined && gone.has(holds.fact)
        ? facts.slice(0, held).filter(({ fact }) => !gone.has(fact)).length
        : -1;
    for (const fact of gone) forget(fact);
    // The button that was pressed went with its line: the one that took its place is next.
    if (at < 0) return;
    requestAnimationFrame(() => {
      const left = list.current?.querySelectorAll("button") ?? [];
      left[Math.min(at, left.length - 1)]?.focus({ preventScroll: true });
    });
  });
  useEffect(() => {
    if (struck.size === 0) return undefined;
    const wait = setTimeout(letGo, reduced ? 0 : STRIKE_MS);
    return () => clearTimeout(wait);
  }, [struck, reduced]);

  // Something new to remember after everything was forgotten: they have met again.
  const met = blank && facts.length === 0;
  const text = met ? words.met : words.headline;
  const told = met ? [words.forgotten, headlineText(words.met, locale)].join(" ") : "";
  return (
    <section ref={page} className="up-memory" aria-labelledby={`${id}-title`}>
      <PenMarks root={page} />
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
      <div ref={kept} className="up-memory-kept" data-asking="">
        {met ? null : (
          <>
            <p className="up-lead">{words.lead}</p>
            {facts.length === 0 ? (
              <p className="up-memory-none">{words.nothing}</p>
            ) : (
              <>
                <ul ref={list} className="up-memory-list">
                  {facts.map(({ fact, text: said }) => (
                    <li key={fact}>
                      <span className="up-memory-said" dir="auto">
                        <span {...(struck.has(fact) ? penMark("strike", { scale: 1.4 }) : {})}>
                          {said}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="up-link up-memory-forget"
                        aria-label={fill(words.forgetThis, { what: said })}
                        onClick={() => strike([fact])}
                      >
                        {words.forget}
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="up-button up-button-on-blue"
                  onClick={() => strike(facts.map(({ fact }) => fact))}
                >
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
