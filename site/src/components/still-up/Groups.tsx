import { type ReactNode, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { Avatar, AvatarGroup, type PresenceState } from "../../../../src/components/avatar";
import { Button } from "../../../../src/components/button";
import { FollowUps } from "../../../../src/components/follow-ups";
import { AuthorLine } from "../../../../src/components/message/MessageParts";
import { TurnStatus } from "../../../../src/components/message/TurnStatus";
import "../../../../src/components/message/message.css";
import "../../../../src/components/thread-header/thread-header.css";
import "../../../../src/features/study-groups/groups.css";
import { isolate } from "../../../../src/lib/i18n/isolate";
import { LOCALES } from "../../../../src/lib/i18n/locales";
import { useOverflow } from "../../../../src/lib/layout/overflow";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import type { SiteLocale } from "../../locales";
import { arrivalOf, CitedAnswer } from "./CitedWords";
import { Headline } from "./Headline";
import { useEyes } from "./use-eyes";
import { usePlay } from "./play";
import type { GroupLabel, GroupMember, GroupTurn, StillUpWords } from "./words";

/** Not asked yet, asked, looked into, the answer arriving, and all of it there: a question's moments, in order. */
const PHASES = ["waiting", "asked", "looking", "answering", "done"] as const;
type Phase = (typeof PHASES)[number];

type GroupsWords = StillUpWords["groups"];

/** How long the eyes go over the group, a question is read, Eulen looks into it, and its answer holds. */
const LOOK_MS = 1_500;
const ASK_MS = 1_500;
const WORK_MS = 900;
const HOLD_MS = 700;

/** The moments one question takes: asked, looked into, answered. */
const MOMENTS = 3;

const DAY = { day: "numeric", month: "long", year: "numeric" } as const;

const PRESENCE: readonly PresenceState[] = ["online", "online", "online", "away"];

function useT() {
  const intl = useIntl();
  return (id: GroupLabel, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
}

const never = () => () => undefined;
const midnight = () => new Date().setHours(0, 0, 0, 0);

/** Today, in the visitor's own time; nothing in the pre-rendered page, which can't know it. */
function useToday(): string | null {
  const intl = useIntl();
  const today = useSyncExternalStore(never, midnight, () => null);
  return today === null ? null : intl.formatDate(today, DAY);
}

/** A member's avatar. The visitor has no name here, so theirs is the app's for someone who set none. */
function Face({
  member,
  size,
  presence,
}: {
  member: GroupMember;
  size: "xs" | "sm" | "md";
  presence?: PresenceState | undefined;
}) {
  const t = useT();
  return (
    <Avatar
      size={size}
      {...(member.name === undefined ? { alt: t("groups.member.you") } : { name: member.name })}
      {...(presence === undefined ? {} : { presence })}
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="eulen-groups-section" aria-labelledby={id}>
      <h4 className="eulen-groups-heading" id={id}>
        {title}
      </h4>
      {children}
    </section>
  );
}

/** The group's page, as a member finds it: what is shared in it, then who is in it. */
function GroupPage({
  words,
  open,
  onOpen,
}: {
  words: GroupsWords;
  open: number;
  onOpen: (thread: number) => void;
}) {
  const t = useT();
  const today = useToday();
  const [added, setAdded] = useState(false);
  const addedLine = useRef<HTMLOutputElement>(null);
  const { cards, members } = words;
  const nameOf = (by: number) => isolate(members[by]?.name ?? t("person.unnamed"));

  return (
    <div className="up-groups-page">
      <h3 className="up-groups-name">{words.name}</h3>
      <Section title={t("groups.threads.heading")}>
        <ul className="eulen-groups-list">
          {words.threads.map((thread, index) => (
            <li key={thread.title} className="eulen-groups-row">
              <div className="eulen-groups-row-main">
                <button
                  type="button"
                  className="eulen-groups-row-title up-groups-open"
                  aria-current={open === index}
                  onClick={() => onOpen(index)}
                >
                  {thread.title}
                </button>
                <span className="eulen-groups-row-meta up-groups-meta">
                  {today === null
                    ? null
                    : t("groups.threads.meta", { name: nameOf(thread.by), date: today })}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Section>
      {/* A small screen has the conversations alone, whose own header says who is here (groups.css). */}
      <div className="up-groups-more">
        <Section title={t("cards.group.heading")}>
          <ul className="eulen-groups-list">
            <li className="eulen-groups-row up-groups-cards">
              <div className="eulen-groups-row-main">
                <span className="eulen-groups-row-title">{cards.title}</span>
                <span className="eulen-groups-row-meta up-groups-meta">
                  {[
                    t("cards.kind.flashcards"),
                    t("cards.count", { count: cards.count }),
                    ...(today === null
                      ? []
                      : [t("cards.group.sharedBy", { name: nameOf(cards.by), date: today })]),
                  ].join(" · ")}
                </span>
              </div>
              <div className="eulen-groups-row-actions">
                {added ? null : (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={t("cards.group.addLabel", { title: isolate(cards.title) })}
                    onClick={() => {
                      setAdded(true);
                      // The button goes, so the keyboard stays with what took its place.
                      addedLine.current?.focus({ preventScroll: true });
                    }}
                  >
                    {t("cards.group.add")}
                  </Button>
                )}
                <output
                  ref={addedLine}
                  className="eulen-groups-row-meta up-groups-added"
                  tabIndex={-1}
                >
                  {added ? t("cards.group.added") : null}
                </output>
              </div>
            </li>
          </ul>
        </Section>
        <Section title={t("groups.members.heading")}>
          <ul className="eulen-groups-list up-groups-members">
            {members.map((member, index) => (
              <li key={member.name ?? ""} className="eulen-groups-row">
                <Face member={member} size="md" presence={PRESENCE[index]} />
                <div className="eulen-groups-row-main">
                  <span className="eulen-groups-row-title">
                    {member.name ?? t("groups.member.you")}
                  </span>
                  <span className="eulen-groups-row-meta">{t(`groups.role.${member.role}`)}</span>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}

/** One member's question and Eulen's answer, as the app draws them in a shared conversation. */
function Turn({ turn, member, phase }: { turn: GroupTurn; member: GroupMember; phase: Phase }) {
  const t = useT();
  if (phase === "waiting") return null;
  return (
    <div className="up-groups-turn">
      <div className="eulen-message" data-author="student">
        <AuthorLine
          author={{
            name: member.name ?? "",
            you: member.name === undefined,
            avatar: <Face member={member} size="xs" />,
          }}
        />
        <div className="eulen-message-bubble" dir="auto">
          {turn.ask}
        </div>
      </div>
      {phase === "looking" ? (
        <TurnStatus label={t("chat.status.preparing")} character="working" />
      ) : null}
      {phase === "answering" || phase === "done" ? (
        <div className="eulen-message" data-author="eulen">
          <CitedAnswer paragraphs={[turn.answer]} arriving={phase === "answering"} />
        </div>
      ) : null}
    </div>
  );
}

/** Where a question of the first conversation is, at a moment of the scene. */
const phaseAt = (turn: number, now: number): Phase =>
  PHASES[Math.min(Math.max(now - turn * MOMENTS, 0), PHASES.length - 1)]!;

/**
 * A conversation shared with the group, in the app's own messages. It keeps its newest words in view, as the
 * app does, and the visitor, who can write in this group, asks what comes next.
 */
function Conversation({
  words,
  open,
  now,
  lands,
}: {
  words: GroupsWords;
  open: number;
  /** The scene's moment, for the first conversation. */
  now: number;
  /** The visitor opened it, so the keyboard goes to its name. */
  lands: boolean;
}) {
  const t = useT();
  const reduced = useReducedMotion();
  const title = useRef<HTMLHeadingElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const scrolls = useOverflow(log).block;
  const [asked, setAsked] = useState<readonly GroupTurn[]>([]);
  const [phase, setPhase] = useState<Phase>("done");
  const thread = words.threads[open]!;
  const you = words.members.find(({ name }) => name === undefined)!;
  const running = open === 0 && phaseAt(thread.turns.length - 1, now) !== "done";
  const left = thread.next.filter((turn) => !asked.includes(turn));
  const newest = asked.at(-1);

  useEffect(() => {
    if (lands) title.current?.focus({ preventScroll: true });
  }, [lands]);

  // The visitor's question goes through the same moments as the others'.
  useEffect(() => {
    if (newest === undefined || phase === "done") return undefined;
    const next = phase === "looking" ? "answering" : "done";
    const length = phase === "looking" ? WORK_MS : arrivalOf([newest.answer]);
    const timer = setTimeout(() => setPhase(next), length);
    return () => clearTimeout(timer);
  }, [newest, phase]);

  // As words come in under what is there, it follows them down.
  useEffect(() => {
    const element = log.current;
    if (element === null) return undefined;
    const observer = new MutationObserver(() =>
      element.scrollTo({ top: element.scrollHeight, behavior: reduced ? "instant" : "smooth" }),
    );
    observer.observe(element, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [reduced]);

  return (
    <div className="up-groups-chat">
      <div className="eulen-thread-header up-groups-head">
        <h3 ref={title} className="eulen-thread-header-title" tabIndex={-1}>
          {thread.title}
        </h3>
        <div className="eulen-thread-header-members">
          <AvatarGroup
            size="sm"
            max={4}
            aria-label={t("chat.members.named", { group: isolate(words.name) })}
          >
            {words.members.map((member) => (
              <Face key={member.name ?? ""} member={member} size="sm" />
            ))}
          </AvatarGroup>
        </div>
      </div>
      <div
        ref={log}
        className="up-groups-log"
        role="log"
        aria-label={thread.title}
        aria-live={asked.length === 0 ? "off" : "polite"}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be reachable by keyboard (WCAG 2.1.1).
        tabIndex={scrolls ? 0 : -1}
      >
        {thread.turns.map((turn, index) => (
          <Turn
            key={turn.ask}
            turn={turn}
            member={words.members[turn.by]!}
            phase={open === 0 ? phaseAt(index, now) : "done"}
          />
        ))}
        {asked.map((turn) => (
          <Turn key={turn.ask} turn={turn} member={you} phase={turn === newest ? phase : "done"} />
        ))}
        {running || phase !== "done" ? null : (
          <FollowUps
            questions={left.map(({ ask }) => ask)}
            onAsk={(question) => {
              const turn = left.find(({ ask }) => ask === question);
              if (turn === undefined) return;
              setAsked([...asked, turn]);
              setPhase(reduced ? "done" : "looking");
              // The pressed question leaves the list, so the keyboard stays with the conversation.
              log.current?.focus({ preventScroll: true });
            }}
          />
        )}
      </div>
    </div>
  );
}

/**
 * The app's study groups: a group's page, and beside it a conversation shared with it. Two members ask and
 * Eulen answers them both; after, the visitor asks the next question, or opens the group's other conversation.
 */
export function Groups({ locale, words }: { locale: SiteLocale; words: GroupsWords }) {
  const id = useId();
  const eyes = useEyes();
  const stage = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(0);
  const [pressed, setPressed] = useState(false);
  const { turns } = words.threads[0];
  const lengths = [
    LOOK_MS,
    ...turns.flatMap(({ answer }) => [ASK_MS, WORK_MS, arrivalOf([answer]) + HOLD_MS]),
  ];
  const now = usePlay({
    stage,
    eyes,
    locale,
    lengths,
    reads: (moment) =>
      moment === 0
        ? stage.current?.querySelector(".up-groups-page .eulen-groups-list")
        : [...(stage.current?.querySelectorAll(".up-groups-turn > :last-child") ?? [])].at(-1),
  });

  return (
    <section className="up-groups" aria-labelledby={`${id}-title`}>
      <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} />
      <div className="up-groups-words">
        <p className="up-lead">{words.lead}</p>
        <p className="up-small">{words.plan}</p>
      </div>
      <IntlProvider
        locale={LOCALES[locale].intlLocale}
        defaultLocale="en"
        messages={{ ...words.app }}
      >
        {/* Nothing in it is to be pressed or read out while it plays: it is the visitor's a moment later. */}
        <div
          ref={stage}
          className="up-groups-stage"
          inert={now < lengths.length}
          data-asking="wide"
        >
          <GroupPage
            words={words}
            open={open}
            onOpen={(thread) => {
              setOpen(thread);
              setPressed(true);
            }}
          />
          <Conversation key={open} words={words} open={open} now={now} lands={pressed} />
        </div>
      </IntlProvider>
    </section>
  );
}
