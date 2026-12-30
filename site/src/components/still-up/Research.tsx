import { useId, useRef, useState } from "react";
import { IntlProvider } from "react-intl";
import {
  ResearchTrail,
  type ResearchTrailQuestion,
} from "../../../../src/components/run-status/ResearchTrail";
import { SourceList } from "../../../../src/components/source/SourceList";
import { LOCALES } from "../../../../src/lib/i18n/locales";
import type { SiteLocale } from "../../locales";
import { arrivalOf, CitedAnswer } from "./CitedWords";
import { Headline } from "./Headline";
import { middleOf } from "./nearest";
import { useEyes } from "./use-eyes";
import { usePlay } from "./play";
import { useSmall } from "./small";
import { RESEARCH_SOURCES, type StillUpWords } from "./words";

/** Which of the sources each part of the question reads, and how its look ends. */
const PARTS = [
  { sources: [0, 1], ends: "supported" },
  { sources: [2, 3], ends: "supported" },
  { sources: [4], ends: "open" },
] as const;

/** Where one part stands: making its first or second search, reading, or its look over. */
interface At {
  doing: 0 | 1 | "reading" | "over";
  read: number;
}

/** A moment of the run: how long it holds, where each part stands, and the part the eyes are on. */
interface Moment {
  ms: number;
  status: "queued" | "running";
  parts?: readonly [At, At, At];
  /** Steps of real progress so far, as the app counts them: the plan, each look's end, the writing. */
  milestones: number;
  on?: 0 | 1 | 2;
  writing?: boolean;
}

const at = (doing: At["doing"], read = 0): At => ({ doing, read });

/** The run, sped up: its parts are looked into side by side, and each ends in its own time. */
const RUN: readonly Moment[] = [
  { ms: 700, status: "queued", milestones: 0 },
  { ms: 1_500, status: "running", milestones: 0 },
  { ms: 1_500, status: "running", milestones: 1, on: 0, parts: [at(0), at(0), at(0)] },
  {
    ms: 1_300,
    status: "running",
    milestones: 1,
    on: 1,
    parts: [at(1, 1), at("reading", 1), at(0)],
  },
  { ms: 1_600, status: "running", milestones: 2, on: 0, parts: [at("over", 2), at(1, 1), at(1)] },
  {
    ms: 1_600,
    status: "running",
    milestones: 3,
    on: 1,
    parts: [at("over", 2), at("over", 2), at("reading", 1)],
  },
  {
    ms: 1_900,
    status: "running",
    milestones: 4,
    on: 2,
    parts: [at("over", 2), at("over", 2), at("over", 1)],
  },
  {
    ms: 1_500,
    status: "running",
    milestones: 5,
    parts: [at("over", 2), at("over", 2), at("over", 1)],
    writing: true,
  },
];

/** The moment after the run's last: the report arriving. */
const REPORT = RUN.length;

/**
 * A Deep research run, on the app's own Research trail: Eulen splits the question, looks into its parts
 * while its eyes go from one to the next, then writes a report that cites what it read. It runs once, when
 * it comes into view, and stands finished after.
 */
export function Research({
  locale,
  words,
}: {
  locale: SiteLocale;
  words: StillUpWords["research"];
}) {
  const id = useId();
  const eyes = useEyes();
  const small = useSmall();
  /** The source whose citation was pressed, marked in the list. */
  const [cited, setCited] = useState<number | null>(null);
  /** Open here from the start: the sources are what the run came back with, and its citations point to them. */
  const [listed, setListed] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const sources = useRef<HTMLDivElement>(null);
  const now = usePlay({
    stage,
    eyes,
    locale,
    lengths: [...RUN.map(({ ms }) => ms), arrivalOf(words.report)],
    reads: (step) => {
      if (step === REPORT) return stage.current?.querySelector(".eulen-answer");
      const on = RUN[step]?.on;
      if (on === undefined) return stage.current?.querySelector(".eulen-run-question");
      return stage.current?.querySelectorAll(".eulen-trail-text")[on];
    },
  });
  const moment = RUN[now];
  const running = now <= REPORT;

  const questions: ResearchTrailQuestion[] =
    (moment === undefined ? RUN.at(-1) : moment)?.parts?.map(({ doing, read }, index) => {
      const part = words.parts[index]!;
      const { sources: reads, ends } = PARTS[index]!;
      return {
        id: String(index),
        text: part.ask,
        state: doing === "over" ? ends : "working",
        query: typeof doing === "number" ? part.searches[doing] : null,
        sources: reads.slice(0, read).map((source) => RESEARCH_SOURCES[source]!),
        note: doing === "over" ? part.found : null,
      };
    }) ?? [];

  /** Points to the source a citation names. */
  const open = (number: number) => {
    setCited(number);
    setListed(true);
    eyes.lookAt({
      kind: "at",
      point: () => middleOf(sources.current?.querySelectorAll(".eulen-source-title")[number - 1]),
    });
  };

  return (
    <section className="up-run up-research" aria-labelledby={`${id}-title`}>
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
          <ResearchTrail
            status={moment?.status ?? (now === REPORT ? "running" : "completed")}
            question={words.question}
            questions={questions}
            planned={questions.length > 0}
            writing={moment === undefined || moment.writing === true}
            sources={RESEARCH_SOURCES.length}
            milestones={moment?.milestones ?? RUN.at(-1)!.milestones}
          />
          {moment === undefined ? (
            <CitedAnswer
              paragraphs={words.report}
              titles={RESEARCH_SOURCES}
              arriving={running}
              onOpen={small ? undefined : open}
            />
          ) : null}
          {running || small ? null : (
            <div ref={sources} className="up-research-sources" data-cited={cited ?? undefined}>
              <SourceList
                sources={RESEARCH_SOURCES.map((title, index) => ({
                  id: title,
                  label: String(index + 1),
                  title,
                }))}
                expanded={listed}
                onExpandedChange={setListed}
              />
            </div>
          )}
        </div>
      </IntlProvider>
    </section>
  );
}
