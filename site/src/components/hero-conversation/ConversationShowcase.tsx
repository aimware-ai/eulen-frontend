import { cancelFrame, frame, frameData } from "motion";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useIntl } from "react-intl";
import { AttachmentList } from "../../../../src/components/attachment";
import { Button } from "../../../../src/components/button";
import { ButtonContent } from "../../../../src/components/button/ButtonContent";
import { Composer } from "../../../../src/components/composer";
import { CouncilControl, DeepResearchControl } from "../../../../src/components/composer-controls";
import { AssistantMessage, UserMessage } from "../../../../src/components/message";
import { CouncilTrail, CouncilTrailI18n } from "../../../../src/components/run-status/CouncilTrail";
import { ResearchTrail, TrailI18n } from "../../../../src/components/run-status/ResearchTrail";
import { SourceList } from "../../../../src/components/source";
import { Answer } from "../../../../src/features/answer";
import {
  stepsOf as councilStepsOf,
  trailView as councilTrailView,
} from "../../../../src/features/council/trail";
import {
  stepsOf as researchStepsOf,
  trailView as researchTrailView,
} from "../../../../src/features/research/trail";
import { I18nProvider } from "../../../../src/lib/i18n/I18nProvider";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { keepSilent } from "../showcase/silent";
import "../../../../src/styles/visually-hidden.css";
import type { SiteLocale } from "../../locales";
import { pickConversation } from "./pick";
import { citationMarkers, type Scenario } from "./scenario";
import { SCENARIOS_AR } from "./scenarios-ar";
import { SCENARIOS_EN } from "./scenarios-en";
import { type Frame, frameAt, planOf } from "./timeline";
import "./conversation-showcase.css";

keepSilent();

const SCENARIOS: Record<SiteLocale, readonly Scenario[]> = { en: SCENARIOS_EN, ar: SCENARIOS_AR };
const COUNT = SCENARIOS_EN.length;

/** The visit's conversation: chosen once per page, from the visit's session (pick.ts). */
let chosen: number | null = null;
function visitConversation(): number {
  if (chosen === null) {
    let store: Storage | null = null;
    try {
      store = window.sessionStorage;
    } catch {
      store = null;
    }
    chosen = pickConversation(COUNT, store);
  }
  return chosen;
}
const noSubscription = () => () => undefined;

/** The words the showcase's own controls and its text alternative use, per language. */
export interface ShowcaseWords {
  /** The showcase's accessible name: what it shows. */
  label: string;
  pause: string;
  play: string;
  replay: string;
  /** Introduces the conversation's text for those who read rather than watch. */
  student: string;
  eulen: string;
}

export interface ConversationShowcaseProps {
  locale: SiteLocale;
  words: ShowcaseWords;
}

/** The playback clock: how far in, whether it runs, and on Motion's one frame loop. */
function useClock(end: number, reduced: boolean, visible: boolean) {
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(true);
  const time = useRef(0);
  const shown = useRef(0);

  useEffect(() => {
    if (reduced || !playing || !visible) return undefined;
    const tick = () => {
      // A hidden tab or a slow frame never skips a stage: at most a tenth of a second per frame.
      time.current = Math.min(end, time.current + Math.min(frameData.delta, 100));
      // Drawn at about thirty frames a second: smooth for type and text, light for the page.
      if (time.current - shown.current >= 33 || time.current >= end) {
        shown.current = time.current;
        setElapsed(time.current);
      }
      if (time.current >= end) setPlaying(false);
    };
    frame.update(tick, true);
    return () => cancelFrame(tick);
  }, [end, reduced, playing, visible]);

  const replay = () => {
    time.current = 0;
    shown.current = 0;
    setElapsed(0);
    setPlaying(true);
  };
  return { elapsed: reduced ? end : elapsed, playing, setPlaying, replay };
}

/** Whether the showcase is on screen: playback waits for it, and pauses when it scrolls away. */
function useVisible(element: RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = element.current;
    if (node === null) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setVisible(entry.isIntersecting);
      },
      { threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [element]);
  return visible;
}

/** The answer's words without Markdown, for the text alternative. */
function plain(text: string): string {
  return text
    .replace(/\[\d+\]/g, "")
    .replace(/[*#_]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const PAUSE_ICON = (
  <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <rect x="4" y="3" width="2.6" height="10" rx="1" />
    <rect x="9.4" y="3" width="2.6" height="10" rx="1" />
  </svg>
);
const PLAY_ICON = (
  <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M5 3.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5Z" />
  </svg>
);
const REPLAY_ICON = (
  <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path
      d="M3.2 8a4.8 4.8 0 1 0 1.5-3.5M3 2.6v2.6h2.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Eulen's Chat, playing one conversation (docs/design/39-site-hero-and-footer.md §2.1): the student's
 * question typed into the composer and sent, Eulen at work, and its answer arriving with its sources,
 * drawn by the app's own components. One conversation per visit, at the pace of the timeline
 * (timeline.ts); a visible control pauses it, and with motion reduced it is shown complete at once. The
 * window never changes size. The drawing is hidden from assistive technology; its words are given as
 * text instead.
 */
export function ConversationShowcase({ locale, words }: ConversationShowcaseProps) {
  const index = useSyncExternalStore(noSubscription, visitConversation, () => 0);
  const scenario = SCENARIOS[locale][index] ?? SCENARIOS[locale][0]!;
  const plan = useMemo(() => planOf(scenario), [scenario]);
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const visible = useVisible(root);
  const clock = useClock(plan.end, reduced, visible);
  const now = frameAt(plan, clock.elapsed);
  const done = clock.elapsed >= plan.end;
  const transcript = [words.student, scenario.question, words.eulen, plain(scenario.answer)].join(
    " ",
  );

  return (
    <figure className="hero-showcase" ref={root} aria-label={words.label}>
      <div className="hero-showcase-frame">
        <div className="hero-showcase-window">
          <I18nProvider locale={locale}>
            <Stage scenario={scenario} frame={now} replayKey={clock.elapsed === 0} />
          </I18nProvider>
        </div>
        {reduced ? null : (
          <button
            type="button"
            className="hero-showcase-control"
            aria-label={done ? words.replay : clock.playing ? words.pause : words.play}
            onClick={() => {
              if (done) clock.replay();
              else clock.setPlaying(!clock.playing);
            }}
          >
            {/* The icon changes in place as a button's does (09-motion.md §4.9): the new one grows
                from a quarter of its size out of a soft blur while the old one leaves. */}
            <ButtonContent iconOnly reduced={reduced}>
              <span className="eulen-button-icon" aria-hidden="true">
                {done ? REPLAY_ICON : clock.playing ? PAUSE_ICON : PLAY_ICON}
              </span>
            </ButtonContent>
          </button>
        )}
      </div>
      <figcaption className="eulen-visually-hidden">{transcript}</figcaption>
    </figure>
  );
}

interface StageProps {
  scenario: Scenario;
  frame: Frame;
  /** The clock is back at the start: the thread follows the newest words again. */
  replayKey: boolean;
}

function Stage({ scenario, frame: now, replayKey }: StageProps) {
  const intl = useIntl();
  const stage = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const cursor = useRef<HTMLSpanElement>(null);
  const entered = useRef(false);
  const t = (id: string) => intl.formatMessage({ id });

  // A replay follows the newest words again, from the top.
  useLayoutEffect(() => {
    if (replayKey) following.current = true;
  }, [replayKey]);

  // The thread keeps its newest words in view as they arrive, as a conversation does, until the
  // visitor scrolls it back to read. Once the answer is whole its sources settle in below it, and the
  // answer stays where it ended.
  useLayoutEffect(() => {
    const node = thread.current;
    if (node === null || !following.current) return;
    const sources = now.done ? node.querySelector(".hero-showcase-sources") : null;
    if (sources === null) {
      node.scrollTop = node.scrollHeight;
      return;
    }
    // Settled explicitly, not left where it was: a browser without scroll anchoring (WebKit) would
    // otherwise lose its place as the finished answer lays itself out again.
    const top = sources.getBoundingClientRect().top - node.getBoundingClientRect().top;
    node.scrollTop = Math.max(0, node.scrollTop + top - node.clientHeight + 24);
  });

  // The cursor goes where its target is drawn, measured, since the composer lays itself out. It is
  // placed directly, not through state: a glide is the browser's transition, not React's renders.
  const target = now.cursor?.target ?? null;
  useLayoutEffect(() => {
    const box = stage.current;
    const pointer = cursor.current;
    if (target === null) {
      entered.current = false;
      return undefined;
    }
    if (box === null || pointer === null) return undefined;
    const element =
      target === "toggle"
        ? box.querySelectorAll<HTMLElement>("button[aria-pressed]")[
            scenario.mode === "council" ? 1 : 0
          ]
        : box.querySelector<HTMLElement>(
            target === "send" ? ".eulen-composer-send" : "[data-showcase-start]",
          );
    if (element === undefined || element === null) return undefined;
    const outer = box.getBoundingClientRect();
    const inner = element.getBoundingClientRect();
    const place = (x: number, y: number, glide: boolean) => {
      pointer.toggleAttribute("data-glide", glide);
      pointer.style.setProperty("translate", `${x}px ${y}px`);
    };
    const x = inner.left - outer.left + inner.width * 0.55;
    const y = inner.top - outer.top + inner.height * 0.6;
    if (entered.current) {
      place(x, y, true);
      return undefined;
    }
    // It enters from the window's lower corner on the reading end, then glides to its first target.
    entered.current = true;
    const rtl = getComputedStyle(box).direction === "rtl";
    place(rtl ? outer.width * 0.08 : outer.width * 0.92, outer.height + 24, false);
    const frameId = requestAnimationFrame(() => place(x, y, true));
    return () => cancelAnimationFrame(frameId);
  }, [target, scenario.mode]);

  const research = scenario.mode === "research";
  const council = scenario.mode === "council";
  const answer = scenario.answer.slice(0, now.shown);
  const answering = now.shown > 0;
  const sources = scenario.citations.map((cite) => ({
    id: `c${cite.n}`,
    label: String(cite.n),
    title: cite.site === undefined ? cite.title : `${cite.title} · ${cite.site}`,
    page: cite.page ?? null,
    quote: cite.quote,
  }));
  const citations = scenario.citations.map((cite) => ({
    id: `c${cite.n}`,
    quote: cite.quote,
    document_title: cite.site === undefined ? cite.title : `${cite.title} · ${cite.site}`,
    page: cite.page ?? null,
    bbox: null,
    char_start: 0,
    char_end: cite.quote.length,
  }));
  const body: ReactNode = answering ? (
    <Answer
      content={answer}
      streaming={!now.done}
      citations={citations}
      citationMarkers={citationMarkers(scenario.answer, now.shown)}
    />
  ) : null;
  const footer =
    now.done && sources.length > 0 ? (
      <div className="hero-showcase-sources">
        <SourceList sources={sources} />
      </div>
    ) : undefined;

  const files = (scenario.files ?? []).map((file, index) => ({
    id: `f${index}`,
    name: file.name,
    size: file.size,
    mime: "application/pdf",
    status: now.upload === null || now.upload >= 1 ? ("ready" as const) : ("uploading" as const),
    progress: now.upload,
  }));

  let lead: ReactNode = null;
  if (research && now.run !== null) {
    const view = researchTrailView(researchStepsOf(scenario.steps.slice(0, now.steps)));
    lead = (
      <TrailI18n>
        <ResearchTrail
          status={now.run}
          question={scenario.question}
          questions={view.questions}
          planned={view.planned}
          writing={view.writing}
          sources={view.sources}
          milestones={view.milestones}
        />
      </TrailI18n>
    );
  }
  if (council && now.run !== null) {
    const view = councilTrailView(councilStepsOf(scenario.steps.slice(0, now.steps)));
    lead = (
      <CouncilTrailI18n>
        <CouncilTrail
          status={now.run}
          question={scenario.question}
          phase={view.phase}
          perspectives={view.perspectives}
          milestones={view.milestones}
        />
      </CouncilTrailI18n>
    );
  }

  const statusLabel =
    now.status === "files"
      ? t("chat.status.files")
      : now.status === "sources"
        ? t("chat.status.sources")
        : null;

  return (
    <div className="hero-showcase-stage" ref={stage} aria-hidden="true" inert>
      <div
        className="hero-showcase-thread"
        ref={thread}
        onWheel={(event) => {
          if (event.deltaY < 0) following.current = false;
        }}
      >
        <div className="hero-showcase-column">
          {now.sent ? (
            <UserMessage
              content={scenario.question}
              attachments={files.length > 0 ? <AttachmentList items={files} /> : undefined}
            />
          ) : null}
          {now.sent ? (
            <AssistantMessage
              running={!now.done}
              status={answering ? null : statusLabel}
              activity={now.status === "files" ? "working" : "thinking"}
              lead={lead}
              footer={footer}
            >
              {body}
            </AssistantMessage>
          ) : null}
        </div>
      </div>
      <div className="hero-showcase-composer">
        <Composer
          value={now.draft}
          onValueChange={() => undefined}
          onSend={() => undefined}
          placeholder={
            now.toggled
              ? t(research ? "chat.research.placeholder" : "chat.council.placeholder")
              : undefined
          }
          sendLabel={
            now.toggled
              ? t(research ? "composer.send.research" : "composer.send.council")
              : undefined
          }
          attachments={now.sent || now.upload === null ? undefined : files}
          onAttach={() => undefined}
          scopes={
            now.sent
              ? undefined
              : scenario.scopes?.map((scope, index) => ({
                  id: `s${index}`,
                  label: scope.label,
                  kind: scope.kind,
                  onRemove: () => undefined,
                }))
          }
          controls={
            <>
              <DeepResearchControl
                state="available"
                active={research && now.toggled}
                onActiveChange={() => undefined}
              />
              <CouncilControl
                state="available"
                active={council && now.toggled}
                onActiveChange={() => undefined}
              />
            </>
          }
        />
      </div>
      {now.confirming ? (
        <div className="hero-showcase-scrim">
          <div className="hero-showcase-dialog">
            <p className="hero-showcase-dialog-title">{t("composerControls.research.title")}</p>
            <p className="hero-showcase-dialog-text">{t("composerControls.research.cost")}</p>
            <div className="hero-showcase-dialog-actions">
              <Button variant="ghost">{t("composerControls.research.cancel")}</Button>
              <Button variant="primary" data-showcase-start="">
                {t("composerControls.research.start")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {now.cursor === null ? null : (
        <div className="hero-showcase-overlay" dir="ltr">
          <span
            className="hero-showcase-cursor"
            data-pressing={now.cursor.pressing ? "" : undefined}
            ref={cursor}
          >
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M5 3.5 19.2 12l-6.3 1.6 3.6 6.9-2.6 1.3-3.6-6.9L5.6 19.4Z" />
            </svg>
          </span>
        </div>
      )}
    </div>
  );
}
