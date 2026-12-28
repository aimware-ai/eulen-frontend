import { useId, useRef } from "react";
import { IntlProvider } from "react-intl";
import {
  CouncilTrail,
  type CouncilTrailPhase,
} from "../../../../src/components/run-status/CouncilTrail";
import { LOCALES } from "../../../../src/lib/i18n/locales";
import type { SiteLocale } from "../../locales";
import { arrivalOf, CitedAnswer } from "./CitedWords";
import { Headline } from "./Headline";
import { useEyes } from "./use-eyes";
import { usePlay } from "./play";
import { useSmall } from "./small";
import type { StillUpWords } from "./words";

/** The four views `eulen-backend` convenes, in its order (`PANELIST_LABELS`). */
const VIEWS = ["precision", "lateral", "practical", "skeptic"] as const;

/** A moment of the session: how long it holds, which views are formed and reviewed, and the one the eyes are on. */
interface Moment {
  ms: number;
  phase: CouncilTrailPhase;
  formed?: readonly number[];
  reviewed?: readonly number[];
  on?: number;
}

const ALL = [0, 1, 2, 3];

/** The session, sped up: each view forms on its own, then each reviews the others. */
const SESSION: readonly Moment[] = [
  { ms: 700, phase: "starting" },
  { ms: 1_300, phase: "starting" },
  { ms: 1_200, phase: "forming", formed: [] },
  { ms: 1_600, phase: "forming", formed: [0], on: 0 },
  { ms: 1_600, phase: "forming", formed: [0, 3], on: 3 },
  { ms: 1_500, phase: "forming", formed: [0, 2, 3], on: 2 },
  { ms: 1_600, phase: "reviewing", formed: ALL, on: 1 },
  { ms: 1_700, phase: "reviewing", formed: ALL, reviewed: [0, 3], on: 3 },
  { ms: 1_900, phase: "reviewing", formed: ALL, reviewed: ALL, on: 1 },
  { ms: 1_300, phase: "writing", formed: ALL, reviewed: ALL },
];

/** The moment after the session's last: the answer arriving. */
const ANSWER = SESSION.length;

/**
 * A Council session, on the app's own Council trail: four views of one question form apart, each weighs the
 * others, and Eulen's eyes go from one to the next before it answers. It runs once, when it comes into view;
 * after, each view can be read in full.
 */
export function Council({ locale, words }: { locale: SiteLocale; words: StillUpWords["council"] }) {
  const id = useId();
  const eyes = useEyes();
  const small = useSmall();
  const stage = useRef<HTMLDivElement>(null);
  const now = usePlay({
    stage,
    eyes,
    locale,
    lengths: [...SESSION.map(({ ms }) => ms), arrivalOf(words.answer)],
    reads: (at) => {
      if (at === ANSWER) return stage.current?.querySelector(".eulen-answer");
      const on = SESSION[at]?.on;
      if (on === undefined) return stage.current?.querySelector(".eulen-run-question");
      return stage.current?.querySelectorAll(".eulen-trail-text")[on];
    },
  });
  const running = now <= ANSWER;
  const moment = SESSION[Math.min(now, ANSWER - 1)]!;
  const { formed, reviewed = [] } = moment;

  return (
    <section className="up-run up-council" aria-labelledby={`${id}-title`}>
      <div className="up-run-words">
        <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} />
        <p className="up-lead">{words.lead}</p>
        <p className="up-small">{words.plan}</p>
      </div>
      <IntlProvider
        locale={LOCALES[locale].intlLocale}
        defaultLocale="en"
        messages={{ ...words.app }}
      >
        {/* Nothing in it is to be pressed or read out while it runs by itself: it is whole a moment later. */}
        <div ref={stage} className="up-run-stage" inert={running} data-asking="wide">
          <CouncilTrail
            status={now === 0 ? "queued" : running ? "running" : "completed"}
            question={words.question}
            phase={moment.phase}
            perspectives={
              formed === undefined
                ? []
                : VIEWS.map((label, index) => ({
                    id: label,
                    label,
                    position: index + 1,
                    formed: formed.includes(index),
                    conclusion: words.views[index]!.says,
                    reviewed: reviewed.includes(index),
                    // On a small screen each review is only said to be done, so the four views fit it.
                    note: small ? null : words.views[index]!.review,
                  }))
            }
            // As the app counts them: the convening, each view, each review and the writing.
            milestones={
              formed === undefined
                ? 0
                : 1 + formed.length + reviewed.length + (moment.phase === "writing" ? 1 : 0)
            }
            renderFullView={({ position }) => (
              <CitedAnswer paragraphs={[words.views[position - 1]!.full]} />
            )}
          />
          {now >= ANSWER ? <CitedAnswer paragraphs={words.answer} arriving={running} /> : null}
        </div>
      </IntlProvider>
    </section>
  );
}
