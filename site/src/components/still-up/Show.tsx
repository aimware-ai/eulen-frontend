import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useOverflow } from "../../../../src/lib/layout/overflow";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { SITE_LOCALES, type SiteLocale } from "../../locales";
import { Headline } from "./Headline";
import { useEyes } from "./pause";
import { lineSpan, linesOf, readingPoint, textBoxes } from "./reading";
import { useVisit } from "./visit";
import { fill, number, type PageQuestion, type StillUpWords } from "./words";
import "./show.css";

/** How long the eyes take to look over the page for a passage, and over all of it when it isn't there. */
const LOOK_MS = 700;
const LOOK_ALL_MS = 1_500;
/** How long the marker takes over the passage (`--site-motion-marker`). */
const SWEEP_MS = 800;

/**
 * Eulen reads a page. A question sends the headline's eyes over its lines; where the page answers, the
 * marker goes over those words and the answer names the lines they are on as this visitor's screen sets
 * them. Where the page doesn't, it says so.
 */
export function Show({ locale, words }: { locale: SiteLocale; words: StillUpWords["show"] }) {
  const id = useId();
  const eyes = useEyes();
  const reduced = useReducedMotion();
  const { note } = useVisit();
  const [open, setOpen] = useState<string | null>(null);
  const [found, setFound] = useState<string | null>(null);
  const [span, setSpan] = useState<{ from: number; to: number } | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touched = useRef(false);
  // On a small screen the page is in a window of its own, which the keyboard has to be able to scroll.
  const scrolls = useOverflow(page).block;

  const question = words.asks.find((ask) => ask.id === open) ?? null;

  /** Every line of the page's own text, and the asked passage's. */
  const measure = useCallback((ask: PageQuestion) => {
    const text = page.current;
    if (text === null) return null;
    const lines = linesOf([...text.querySelectorAll("[data-text]")].flatMap(textBoxes));
    const passage =
      ask.mark === null ? null : text.querySelector<HTMLElement>(`[data-mark="${ask.mark}"]`);
    return { lines, passage };
  }, []);

  const ask = useCallback(
    (next: PageQuestion) => {
      clearTimeout(timer.current);
      const seen = measure(next);
      if (seen === null) return;
      setOpen(next.id);
      setFound(null);
      const { passage, lines } = seen;
      setSpan(passage === null ? null : lineSpan(lines, textBoxes(passage)));
      const rtl = SITE_LOCALES[locale].dir === "rtl";
      // Where the page is in its own small window (a phone's), the passage is brought into it.
      const text = page.current!;
      const [frame, at] = [text.getBoundingClientRect(), passage?.getBoundingClientRect()];
      if (at !== undefined && (at.top < frame.top || at.bottom > frame.bottom)) {
        const by = at.top - frame.top - text.clientHeight / 3;
        text.scrollBy({ top: by, behavior: reduced ? "instant" : "smooth" });
      }
      const land = () => {
        setFound(next.id);
        if (passage === null) {
          eyes.lookAt({ kind: "pointer" });
          eyes.play("no");
          return;
        }
        const start = performance.now();
        eyes.pose({ lidLeft: 0, lidRight: 0 });
        eyes.lookAt({
          kind: "at",
          point: () =>
            readingPoint(textBoxes(passage), (performance.now() - start) / SWEEP_MS, rtl),
          moving: () => performance.now() - start < SWEEP_MS,
        });
      };
      if (reduced) {
        land();
        return;
      }
      const start = performance.now();
      const length = passage === null ? LOOK_ALL_MS : LOOK_MS;
      eyes.pose({ lidLeft: 0.22, lidRight: 0.22 });
      eyes.lookAt({
        kind: "at",
        point: () => {
          const now = measure(next);
          if (now === null) return null;
          return readingPoint(now.lines, (performance.now() - start) / length, rtl);
        },
        moving: () => performance.now() - start < length,
      });
      timer.current = setTimeout(() => {
        eyes.pose({ lidLeft: 0, lidRight: 0 });
        land();
      }, length);
    },
    [eyes, locale, measure, reduced],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  // The first question asks itself once, when the page is in view, so what this is shows without a press.
  useEffect(() => {
    const element = page.current;
    const first = words.asks[0];
    if (element === null || first === undefined) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (!touched.current) ask(first);
      },
      // Once the page's head is well up the screen, however long the page runs under it.
      { rootMargin: "0px 0px -45% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ask, words.asks]);

  const folio = number(locale, words.page.folio);
  const cite =
    question === null || question.mark === null
      ? fill(words.nowhere, { page: folio })
      : span === null
        ? ""
        : fill(span.from === span.to ? words.line : words.lines, {
            page: folio,
            from: number(locale, span.from),
            to: number(locale, span.to),
          });

  return (
    <section id="show" className="up-show" aria-labelledby={`${id}-title`}>
      <div className="up-show-top">
        <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} />
        <p className="up-show-lead">{words.lead}</p>
      </div>
      <div
        ref={page}
        className="up-show-page"
        role={scrolls ? "region" : undefined}
        aria-label={scrolls ? words.page.label : undefined}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be reachable by keyboard (WCAG 2.1.1).
        tabIndex={scrolls ? 0 : undefined}
      >
        <p className="up-show-head">
          <span>{words.page.head}</span>
          <span>{folio}</span>
        </p>
        <h3 className="up-show-title">{words.page.title}</h3>
        {words.page.paragraphs.map((paragraph) => (
          <p key={paragraph[0]?.text} data-text="">
            {paragraph.map((piece) =>
              piece.mark === undefined ? (
                piece.text
              ) : (
                <span
                  key={piece.mark}
                  className="up-mark"
                  data-mark={piece.mark}
                  data-lit={
                    found !== null && question?.mark === piece.mark && found === question.id
                      ? ""
                      : undefined
                  }
                >
                  {piece.text}
                </span>
              ),
            )}
          </p>
        ))}
      </div>
      <ul className="up-show-questions" aria-label={words.questions} data-asking="">
        {words.asks.map((item) => {
          const isOpen = item.id === open;
          return (
            <li key={item.id}>
              <button
                type="button"
                className="up-show-question"
                aria-expanded={isOpen}
                aria-controls={`${id}-${item.id}`}
                onClick={() => {
                  touched.current = true;
                  note({ asked: item.ask });
                  ask(item);
                }}
              >
                <span>{item.ask}</span>
              </button>
              <div
                id={`${id}-${item.id}`}
                className="up-show-answer"
                hidden={!isOpen}
                data-found={found === item.id ? "" : undefined}
              >
                <p>{item.answer}</p>
                <p className="up-show-cite">
                  <span>{isOpen ? cite : ""}</span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
