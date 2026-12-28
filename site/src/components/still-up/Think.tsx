import { ArrowUp, Brain, Check, Paperclip, Telescope, Users } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button, IconButton } from "../../../../src/components/button";
import "../../../../src/components/composer/composer.css";
import "../../../../src/components/composer-controls/composer-controls.css";
import { SlidingHighlight } from "../../../../src/components/menu/SlidingHighlight";
import "../../../../src/components/menu/menu.css";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import type { SiteLocale } from "../../locales";
import { Headline } from "./Headline";
import { middleOf } from "./nearest";
import { useEyes } from "./use-eyes";
import { onScreen } from "./play";
import { fill, type Level, LEVELS, type StillUpWords } from "./words";

/** Where every student starts (`inference_default_reasoning_level`). */
const START_LEVEL: Level = "high";

/** How long the eyes stay shut on each level: longer the deeper it goes. */
const SHUT_MS: Record<Level, number> = { none: 0, low: 350, high: 800, max: 1500 };

/**
 * How much Eulen thinks first: the app's composer, and its Thinking menu in front of it (`ThinkingControl`), drawn with the app's own styles. Each level the visitor chooses puts a
 * question it suits in the composer, and Eulen shuts its eyes over it for longer the deeper it goes.
 */
export function Think({ locale, words }: { locale: SiteLocale; words: StillUpWords["think"] }) {
  const id = useId();
  const eyes = useEyes();
  const reduced = useReducedMotion();
  const [level, setLevel] = useState<Level>(START_LEVEL);
  /** The row under the pointer or with focus, which the highlight goes to, as in the app's menus. */
  const [lit, setLit] = useState<Level | null>(null);
  /** Whether the visitor chose, so the question is read out. */
  const [chosen, setChosen] = useState(false);
  /** Whether the scene is still to come into view, is coming, or is simply there (without scripts). */
  const [entrance, setEntrance] = useState<"waiting" | "arriving" | undefined>(undefined);
  const stage = useRef<HTMLDivElement>(null);
  const asked = useRef<HTMLParagraphElement>(null);
  const label = (of: Level) => words.app[`composerControls.thinking.level.${of}`];

  useEffect(() => {
    const element = stage.current;
    if (element === null) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          // Already in sight as this code arrives, it is simply there.
          setEntrance((now) => (now === undefined && entries.some(onScreen) ? now : "waiting"));
          return;
        }
        observer.disconnect();
        setEntrance((now) => (now === "waiting" ? "arriving" : now));
      },
      { rootMargin: "0px 0px -25% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Shut over the question for as long as the level asks, then open on it.
  useEffect(() => {
    if (!chosen) return undefined;
    eyes.lookAt({ kind: "at", point: () => middleOf(asked.current) });
    if (reduced || SHUT_MS[level] === 0) return undefined;
    eyes.pose({ lidLeft: 1, lidRight: 1 });
    const open = () => eyes.pose({ lidLeft: 0, lidRight: 0 });
    const timer = setTimeout(open, SHUT_MS[level]);
    return () => {
      clearTimeout(timer);
      open();
    };
  }, [eyes, chosen, level, reduced]);

  return (
    <section className="up-think" aria-labelledby={`${id}-title`}>
      <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} />
      <div className="up-think-words">
        <p className="up-lead">{words.lead}</p>
        <p className="up-small">{words.plan}</p>
      </div>
      <div ref={stage} className="up-think-stage" data-entrance={entrance} data-asking="wide">
        {/* A picture of the composer: what the visitor can do here is in the menu. */}
        <div className="up-think-composer" inert>
          <div className="eulen-composer">
            <div className="eulen-composer-field">
              <p ref={asked} className="eulen-composer-input up-think-asked" dir="auto">
                <span key={level}>{words.questions[level]}</span>
              </p>
            </div>
            <div className="eulen-composer-bar">
              <IconButton variant="ghost" size="sm" label="">
                <Paperclip strokeWidth={2} />
              </IconButton>
              <Button variant="ghost" size="sm" leadingIcon={<Brain strokeWidth={2} />}>
                {label(level)}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="up-think-wide"
                leadingIcon={<Telescope strokeWidth={2} />}
              >
                {words.app["composerControls.research.trigger"]}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="up-think-wide"
                leadingIcon={<Users strokeWidth={2} />}
              >
                {words.app["composerControls.council.trigger"]}
              </Button>
              <span className="eulen-composer-spacer" />
              <IconButton variant="primary" label="" className="eulen-composer-send">
                <ArrowUp strokeWidth={2.25} />
              </IconButton>
            </div>
          </div>
        </div>
        <div
          className="eulen-menu up-think-menu"
          data-reduced-motion={reduced ? "" : undefined}
          data-moving-highlight={reduced ? undefined : ""}
        >
          {reduced ? null : <SlidingHighlight />}
          <fieldset>
            <legend className="eulen-menu-label">
              {words.app["composerControls.thinking.title"]}
            </legend>
            {LEVELS.map((each) => (
              <label
                key={each}
                className="eulen-menu-item"
                data-rest=""
                data-checked={each === level ? "" : undefined}
                data-highlighted={each === lit ? "" : undefined}
                onPointerEnter={() => setLit(each)}
                onPointerLeave={() => setLit(null)}
              >
                <input
                  type="radio"
                  className="up-said"
                  name={`${id}-level`}
                  checked={each === level}
                  onFocus={() => setLit(each)}
                  onBlur={() => setLit(null)}
                  onChange={() => {
                    setChosen(true);
                    setLevel(each);
                  }}
                />
                <span className="eulen-menu-item-label">
                  <span className="eulen-composer-option">
                    <span className="eulen-composer-option-name">{label(each)}</span>
                    <span className="eulen-composer-option-description">
                      {words.app[`composerControls.thinking.level.${each}.description`]}
                    </span>
                  </span>
                </span>
                <span className="eulen-menu-item-end" aria-hidden="true">
                  {each === level ? (
                    <span className="eulen-menu-check">
                      <Check strokeWidth={2} />
                    </span>
                  ) : null}
                </span>
              </label>
            ))}
          </fieldset>
        </div>
      </div>
      <output className="up-said">
        {chosen ? fill(words.example, { question: words.questions[level] }) : null}
      </output>
    </section>
  );
}
