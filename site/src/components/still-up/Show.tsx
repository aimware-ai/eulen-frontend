import { useCallback, useEffect, useId, useRef, useState } from "react";
import { IntlProvider } from "react-intl";
import { useOverflow } from "../../../../src/lib/layout/overflow";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { LOCALES } from "../../../../src/lib/i18n/locales";
import { SITE_LOCALES, type SiteLocale } from "../../locales";
import { WORD_MS } from "./CitedWords";
import { Exchange, type Phase } from "./Exchange";
import { Headline } from "./Headline";
import { useEyes } from "./use-eyes";
import { onScreen } from "./play";
import { linesOf, readingPoint, textBoxes } from "./reading";
import { useSmall } from "./small";
import { useVisit } from "./visit";
import { number, type PageQuestion, type StillUpWords } from "./words";

/** How long the eyes take to look over the page for a passage, and over all of it when it isn't there. */
const LOOK_MS = 700;
const LOOK_ALL_MS = 1_500;
/** How long the marker takes over the passage (`--site-motion-marker`). */
const SWEEP_MS = 800;

/**
 * Eulen reads a page, as the app's chat does it. A question sends the headline's eyes over the page's
 * lines; where the page answers, the Reader's mark goes over those words as the answer arrives, citing
 * them. Where the page doesn't, Eulen says so. The questions left are the ones to ask next.
 */
export function Show({ locale, words }: { locale: SiteLocale; words: StillUpWords["show"] }) {
  const id = useId();
  const eyes = useEyes();
  const reduced = useReducedMotion();
  const { note } = useVisit();
  // The pre-rendered page holds the first exchange whole, so it reads without scripts.
  const [asked, setAsked] = useState(words.asks[0]);
  const [phase, setPhase] = useState<Phase>("done");
  const [touched, setTouched] = useState(false);
  const small = useSmall();
  const page = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const thread = useRef<HTMLDivElement>(null);
  // On a small screen the page is in a window of its own, which the keyboard has to be able to scroll.
  const scrolls = useOverflow(page).block;

  /** Every line of the page's own text, and the asked passage's. */
  const measure = useCallback((ask: PageQuestion) => {
    const text = page.current;
    if (text === null) return null;
    const lines = linesOf([...text.querySelectorAll("[data-text]")].flatMap(textBoxes));
    const passage =
      ask.mark === null ? null : text.querySelector<HTMLElement>(`[data-mark="${ask.mark}"]`);
    return { lines, passage };
  }, []);

  /** Points to a passage: the mark goes over it, and the eyes go with the mark. */
  const point = useCallback(
    (passage: HTMLElement) => {
      const start = performance.now();
      eyes.pose({ lidLeft: 0, lidRight: 0 });
      eyes.lookAt({
        kind: "at",
        point: () =>
          readingPoint(
            textBoxes(passage),
            (performance.now() - start) / SWEEP_MS,
            SITE_LOCALES[locale].dir === "rtl",
          ),
        moving: () => performance.now() - start < SWEEP_MS,
      });
    },
    [eyes, locale],
  );

  /** Where the page is in its own small window (a phone's), brings the passage into it. */
  const reveal = useCallback(
    (passage: HTMLElement) => {
      const text = page.current;
      if (text === null) return;
      const [frame, at] = [text.getBoundingClientRect(), passage.getBoundingClientRect()];
      if (at.top >= frame.top && at.bottom <= frame.bottom) return;
      const by = at.top - frame.top - text.clientHeight / 3;
      text.scrollBy({ top: by, behavior: reduced ? "instant" : "smooth" });
    },
    [reduced],
  );

  const ask = useCallback(
    (next: PageQuestion) => {
      clearTimeout(timer.current);
      const seen = measure(next);
      if (seen === null) return;
      setAsked(next);
      const { passage } = seen;
      if (passage !== null) reveal(passage);
      const land = () => {
        if (passage === null) {
          eyes.lookAt({ kind: "pointer" });
          eyes.play("no");
        } else {
          point(passage);
        }
        if (reduced) {
          setPhase("done");
          return;
        }
        setPhase("answering");
        const length = next.answer.split(" ").length * WORD_MS;
        timer.current = setTimeout(() => setPhase("done"), length);
      };
      if (reduced) {
        land();
        return;
      }
      setPhase("looking");
      const start = performance.now();
      const length = passage === null ? LOOK_ALL_MS : LOOK_MS;
      eyes.pose({ lidLeft: 0.22, lidRight: 0.22 });
      eyes.lookAt({
        kind: "at",
        point: () => {
          const now = measure(next);
          if (now === null) return null;
          const rtl = SITE_LOCALES[locale].dir === "rtl";
          return readingPoint(now.lines, (performance.now() - start) / length, rtl);
        },
        moving: () => performance.now() - start < length,
      });
      timer.current = setTimeout(() => {
        eyes.pose({ lidLeft: 0, lidRight: 0 });
        land();
      }, length);
    },
    [eyes, locale, measure, point, reduced, reveal],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  // The first question asks itself once, when the page is in view, so what this is shows without a press.
  useEffect(() => {
    const element = page.current;
    const first = words.asks[0];
    if (element === null || first === undefined || reduced || touched) return undefined;
    let looked = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!looked && entries.some(onScreen)) {
          observer.disconnect();
          return;
        }
        looked = true;
        if (!entries.some((entry) => entry.isIntersecting)) {
          setPhase("waiting");
          return;
        }
        observer.disconnect();
        ask(first);
      },
      // Once the page's head is well up the screen, however long the page runs under it.
      { rootMargin: "0px 0px -45% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ask, reduced, touched, words.asks]);

  const folio = number(locale, words.page.folio);
  const lit = phase === "answering" || phase === "done" ? (asked?.mark ?? null) : null;
  const passageOf = (mark: string) =>
    words.page.paragraphs
      .flat()
      .find((piece) => piece.mark === mark)
      // Quoted without the comma that joins it to the rest of its sentence.
      ?.text.replace(/[,،]?\s*$/, "") ?? "";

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
                  data-lit={lit === piece.mark ? "" : undefined}
                >
                  {piece.text}
                </span>
              ),
            )}
          </p>
        ))}
      </div>
      <div
        ref={thread}
        className="up-show-chat"
        // A named set of actions and what they brought, not a form's fieldset.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        aria-label={words.questions}
        tabIndex={-1}
        data-asking=""
      >
        {asked === undefined ? null : (
          <IntlProvider
            locale={LOCALES[locale].intlLocale}
            defaultLocale="en"
            messages={{ ...words.app }}
          >
            <Exchange
              asked={asked}
              phase={phase}
              spoken={touched}
              source={
                asked.mark === null
                  ? null
                  : {
                      title: words.page.head,
                      page: words.page.folio,
                      quote: passageOf(asked.mark),
                    }
              }
              next={words.asks
                .filter((item) => item.id !== asked.id)
                // A small screen has the first of them and the last, which the page can't answer.
                .filter((_, index, left) => !small || index === 0 || index === left.length - 1)}
              onAsk={(item) => {
                setTouched(true);
                note({ asked: item.ask });
                // The pressed question leaves the list, so the keyboard stays with the exchange.
                thread.current?.focus({ preventScroll: true });
                ask(item);
              }}
              onOpen={() => {
                const passage = measure(asked)?.passage;
                if (passage === undefined || passage === null) return;
                reveal(passage);
                point(passage);
              }}
            />
          </IntlProvider>
        )}
      </div>
    </section>
  );
}
