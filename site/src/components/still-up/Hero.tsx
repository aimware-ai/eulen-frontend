import { ScriptOnce } from "@tanstack/react-router";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { BODY, EYES } from "../../../../src/components/eulen-character/geometry";
import type { CssVariables } from "../../../../src/lib/layout/css-variables";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import type { SiteLocale } from "../../locales";
import { type EyeDrawing, eyeDrawing } from "./eye";
import { EyeInk, findEyes } from "./EyeInk";
import { EyeWord } from "./EyeWord";
import { Headline, headlineLines } from "./Headline";
import { HeroScene } from "./hero-scene";
import { FACE, FIGURE_EYE, Owl } from "./Owl";
import { useEyes } from "./pause";
import { PauseLink } from "./PauseControls";
import type { EyeRig } from "./rig";
import { StartFree } from "./StartFree";
import { NIGHT_SCRIPT, timeText, useHour, useVisit } from "./visit";
import { WORD_SHAPES } from "./word-shapes";
import { fill, type HeroLine, type StillUpWords } from "./words";
import "./hero.css";

/** An eye squints at a pointer over it. */
const SQUINT = 0.5;

/** The headline has words for the day and words for the night. */
const HOURS = ["day", "night"] as const;

/** Any time, as wide as most: it holds the clock's place until the page knows the visitor's. */
const SOME_TIME = new Date(2026, 0, 1, 10, 30);

/** Nothing is measured on the server. */
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** One of the figure's eyes as first drawn, open and looking ahead; the scene draws over it at once. */
function stillEye(side: 0 | 1): EyeDrawing {
  return eyeDrawing({ cx: EYES[side].cx, cy: FACE.y, ...FIGURE_EYE }, 0, 0);
}

/** A piece of the headline in parts that can each let go: letters, or whole words where letters join. */
function Loose({
  text,
  locale,
  eyes,
}: {
  text: string;
  locale: SiteLocale;
  eyes: EyeRig | null;
}): ReactNode {
  const [line] = headlineLines(text);
  if (line === undefined) return null;
  const pieces = (part: string) =>
    (locale === "ar" ? part.split(/(?<= )/) : Array.from(part)).map((piece, index) => (
      // The pieces are a fixed string's own, in order.
      // oxlint-disable-next-line react/no-array-index-key
      <span key={index} className="up-loose" data-loose="">
        {piece}
      </span>
    ));
  return (
    <>
      {pieces(line.before)}
      {line.after === null ? null : (
        <span className="up-loose" data-loose="">
          <EyeWord locale={locale} eyes={eyes} />
        </span>
      )}
      {line.after === null ? null : pieces(line.after)}
    </>
  );
}

/** The headline as drawn, each piece of it set to fill the page. */
function Lines({
  when,
  line,
  locale,
  eyes,
}: {
  when: (typeof HOURS)[number];
  line: HeroLine;
  locale: SiteLocale;
  eyes: EyeRig | null;
}) {
  const fit: CssVariables = {
    "--fit-line": line.fit.line,
    "--fit-first": line.fit.first,
    "--fit-second": line.fit.second,
    "--fit-reply": line.fit.reply,
  };
  return (
    <span className="up-hero-lines" data-when={when} style={fit}>
      <span className="up-hero-ask">
        <span className="up-hero-first">
          <Loose text={line.first} locale={locale} eyes={eyes} />
        </span>
        {line.second === "" ? null : (
          <>
            {" "}
            <span className="up-hero-second">
              <Loose text={line.second} locale={locale} eyes={null} />
            </span>
          </>
        )}
      </span>
      <span className="up-hero-reply">
        <Loose text={line.reply} locale={locale} eyes={eyes} />
      </span>
    </span>
  );
}

/**
 * The first thing on the page: two words on a wall of blue, two letters of which are Eulen's eyes. Scroll,
 * and the other letters let go, the eyes look out, and the wall draws back until it is Eulen, standing on
 * the next part of the page. With motion reduced it is two still pictures, one after the other.
 */
export function Hero({
  locale,
  words,
  tour,
}: {
  locale: SiteLocale;
  words: StillUpWords["hero"] & { start: string; pause: StillUpWords["pause"] };
  /** Where the second action leads: the next part of the page. */
  tour: string;
}) {
  const id = useId();
  const { visit, note } = useVisit();
  const { time, phase } = useHour();
  const live = !useReducedMotion();
  const eyes = useEyes();
  const after = useEyes({ gazeX: 0.4 });
  const [says, setSays] = useState<string | null>(null);

  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const figure = useRef<SVGSVGElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const stand = useRef<HTMLDivElement>(null);

  const night = phase === "night";
  const now = night ? "night" : "day";
  const line = words[now];
  /** The pre-rendered page, and the first render over it: both hours' words are here (NIGHT_SCRIPT). */
  const waiting = time === null;

  useBrowserLayoutEffect(() => {
    const parts = {
      section: section.current,
      stage: stage.current,
      face: face.current,
      figure: figure.current,
      foot: foot.current,
      stand: stand.current,
    };
    if (!live || waiting || parts.section === null || parts.stage === null || parts.figure === null)
      return undefined;
    if (parts.face === null || parts.foot === null || parts.stand === null) return undefined;
    const scene = new HeroScene(
      {
        section: parts.section,
        stage: parts.stage,
        face: parts.face,
        place: parts.figure.querySelector<SVGGElement>("[data-part=place]")!,
        lean: parts.figure.querySelector<SVGGElement>("[data-part=lean]")!,
        body: parts.figure.querySelector<SVGPathElement>("[data-part=body]")!,
        eyes: findEyes(parts.figure),
        word: parts.stage.querySelector<SVGSVGElement>(".up-hero-face .up-eyeword svg")!,
        letters: [...parts.stage.querySelectorAll<HTMLElement>("[data-loose]")],
        foot: parts.foot,
        stand: parts.stand,
        pokes: [...parts.stage.querySelectorAll<HTMLElement>("[data-poke]")],
      },
      WORD_SHAPES[locale],
      eyes,
      night,
    );
    return scene.start();
  }, [live, waiting, night, locale, eyes]);

  const poke = (side: "left" | "right") => {
    eyes.play(side === "left" ? "poke-left" : "poke-right");
    note(({ pokes }) => ({ pokes: pokes + 1 }));
    setSays(words.pokes[Math.min(visit.pokes, words.pokes.length - 1)] ?? null);
  };
  const clock = (at: keyof typeof words.clock, hour: Date) =>
    fill(words.clock[at], { time: timeText(locale, hour) });

  return (
    <section
      ref={section}
      className="up-hero"
      data-live={live ? "" : undefined}
      data-night={night ? "" : undefined}
      // At night the script inside marks it before this render knows the hour.
      suppressHydrationWarning
      aria-labelledby={id}
    >
      <ScriptOnce>{NIGHT_SCRIPT}</ScriptOnce>
      <div ref={stage} className="up-hero-stage">
        <div ref={face} className="up-hero-face">
          <Headline
            level={1}
            id={id}
            text={`${line.first}|${line.second === "" ? "" : `${line.second}|`}${line.reply}`}
            locale={locale}
            eyes={null}
            className="up-hero-title"
          >
            {HOURS.filter((when) => waiting || when === now).map((when) => (
              <Lines
                key={when}
                when={when}
                line={words[when]}
                locale={locale}
                eyes={live || waiting ? null : eyes}
              />
            ))}
          </Headline>
          <div ref={foot} className="up-hero-foot">
            <p className="up-hero-lead">{words.lead}</p>
            <div className="up-hero-act">
              <div className="up-actions">
                <StartFree locale={locale} className="up-button-on-blue">
                  {words.start}
                </StartFree>
                <a className="up-link" href={tour}>
                  {words.tour}
                </a>
              </div>
              <p className="up-small">{words.note}</p>
            </div>
            <div className="up-hero-clock" data-waiting={waiting ? "" : undefined}>
              <output className="up-hero-says">
                {waiting
                  ? HOURS.map((when) => (
                      <span key={when} data-when={when}>
                        {clock(when, SOME_TIME)}
                      </span>
                    ))
                  : (says ?? clock(phase, time))}
              </output>
              <div className="up-hero-ways">
                {night && !visit.skipped ? null : (
                  <button
                    type="button"
                    className="up-link"
                    data-when={waiting ? "day" : undefined}
                    onClick={() => {
                      setSays(null);
                      note({ skipped: !visit.skipped });
                    }}
                  >
                    {visit.skipped ? words.toNow : words.toNight}
                  </button>
                )}
                <PauseLink words={words.pause} />
              </div>
            </div>
          </div>
        </div>

        <div className="up-hero-after">
          <div ref={stand} className="up-hero-stand">
            {live ? null : <Owl eyes={after} />}
          </div>
          <div className="up-hero-after-words">
            <Headline
              id={`${id}-after`}
              text={words.revealed}
              locale={locale}
              eyes={null}
              className="up-hero-after-title"
            />
            <p className="up-lead">{words.revealedText}</p>
          </div>
        </div>

        {live ? (
          <>
            <svg ref={figure} className="up-hero-figure" aria-hidden="true" focusable="false">
              <g data-part="place">
                <g data-part="lean">
                  <path data-part="body" className="up-owl-body" d={BODY} />
                  <g className="up-owl-eyes">
                    <EyeInk id={`${id}-l`} drawing={stillEye(0)} />
                    <EyeInk id={`${id}-r`} drawing={stillEye(1)} />
                  </g>
                </g>
              </g>
            </svg>
            {(["left", "right"] as const).map((side) => (
              <button
                key={side}
                type="button"
                data-poke=""
                className="up-hero-poke"
                aria-label={side === "left" ? words.pokeLeft : words.pokeRight}
                onClick={() => poke(side)}
                onPointerEnter={() =>
                  eyes.pose(side === "left" ? { lidLeft: SQUINT } : { lidRight: SQUINT })
                }
                onPointerLeave={() => eyes.pose({ lidLeft: 0, lidRight: 0 })}
              />
            ))}
          </>
        ) : null}
      </div>
    </section>
  );
}
