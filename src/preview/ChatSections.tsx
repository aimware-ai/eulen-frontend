import { useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { AttachmentChip, AttachmentPreview, type AttachmentItem } from "../components/attachment";
import { Banner, type BannerTone } from "../components/banner";
import { Button } from "../components/button";
import { Composer, type SendMode } from "../components/composer";
import { AssistantMessage, UserMessage } from "../components/message";
import { MessageList } from "../components/message-list";
import { RunStatusCard, type RunStatus } from "../components/run-status";
import { SourceChip, SourceList, type SourceItem } from "../components/source";
import { toast } from "../components/toast/toast";
import { Answer } from "../features/answer";
import mediaStill from "./media/reading-still.png";
import { RECORDED_ARABIC, RECORDED_ENGLISH } from "./recordedAnswers";
import { Section, Specimen, useT } from "./Specimen";
import { useLater } from "./timers";
import {
  ComposerSuggestionsSpecimen,
  MessageMoreSpecimens,
  SourcePanelSpecimen,
} from "./WorkspaceSections";

/*
 * The chat's components in the design playground: demo values for the playground only, compiled out of
 * production builds (vite.config.ts). The answers are the recorded ones (recordedAnswers.ts); the
 * uploads, runs and earlier pages are simulated here with timers, so each state can be seen.
 */

/** A recorded answer replayed as a turn's stream delivers it: 40 characters every 100 ms (AnswerSection). */
const REPLAY_BATCH_MS = 100;
const REPLAY_BATCH_CHARACTERS = 40;

function useReplay(answer: string, run: number): { text: string; streaming: boolean } {
  const [shown, setShown] = useState({ run: 0, length: answer.length });
  useEffect(() => {
    if (run === 0) return undefined;
    let length = 0;
    const timer = window.setInterval(() => {
      length = Math.min(answer.length, length + REPLAY_BATCH_CHARACTERS);
      setShown({ run, length });
      if (length >= answer.length) window.clearInterval(timer);
    }, REPLAY_BATCH_MS);
    return () => window.clearInterval(timer);
  }, [answer, run]);
  const length = shown.run === run ? shown.length : run === 0 ? answer.length : 0;
  return { text: answer.slice(0, length), streaming: length < answer.length };
}

// ---------- Composer ----------

/** Files chosen in the playground go through each state; a name with "fail" in it fails. */
function useSimulatedUploads() {
  const t = useT();
  const later = useLater();
  const [items, setItems] = useState<AttachmentItem[]>([]);
  const set = (id: string, change: Partial<AttachmentItem>) =>
    setItems((all) => all.map((item) => (item.id === id ? { ...item, ...change } : item)));

  const run = (item: AttachmentItem) => {
    const fails = item.name.toLowerCase().includes("fail");
    const steps: [wait: number, change: Partial<AttachmentItem>][] = [
      [400, { status: "uploading", progress: 0 }],
      [300, { progress: 0.25 }],
      [350, { progress: 0.5 }],
      [350, { progress: 0.75 }],
      [350, { progress: 1 }],
      [450, { status: "processing", progress: null }],
      [1_600, fails ? { status: "failed", error: t("demo.chat.fileFailed") } : { status: "ready" }],
    ];
    // Each step is timed from the one before, not from the start: on a slow machine, steps that came
    // due together would be drawn as one, and the full bar never seen.
    const next = (index: number) => {
      const step = steps[index];
      if (step === undefined) return;
      later(() => {
        set(item.id, step[1]);
        next(index + 1);
      }, step[0]);
    };
    next(0);
  };

  const add = (files: File[]) => {
    const added = files.map<AttachmentItem>((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      mime: file.type,
      status: "pending",
    }));
    setItems((all) => [...all, ...added]);
    for (const item of added) run(item);
  };

  const retry = (id: string) => {
    const item = items.find((candidate) => candidate.id === id);
    if (!item) return;
    // A retry of the same file in the playground succeeds.
    const renamed = {
      ...item,
      name: item.name.replace(/fail/gi, "ok"),
      status: "pending" as const,
    };
    setItems((all) => all.map((candidate) => (candidate.id === id ? renamed : candidate)));
    run(renamed);
  };

  const remove = (id: string) => setItems((all) => all.filter((item) => item.id !== id));
  return { items, add, retry, remove, clear: () => setItems([]) };
}

function WritingComposer() {
  const t = useT();
  const intl = useIntl();
  const [draft, setDraft] = useState("");
  const uploads = useSimulatedUploads();
  return (
    <Composer
      value={draft}
      onValueChange={setDraft}
      onSend={() => {
        toast(intl.formatMessage({ id: "demo.chat.sent" }, { text: draft.trim() }));
        setDraft("");
        uploads.clear();
      }}
      onAttach={uploads.add}
      attachments={uploads.items}
      onRemoveAttachment={uploads.remove}
      onRetryAttachment={uploads.retry}
      placeholder={t("demo.chat.placeholder")}
    />
  );
}

function RunningComposer() {
  const later = useLater();
  const [draft, setDraft] = useState("");
  const [running, setRunning] = useState(true);
  const [stopping, setStopping] = useState(false);
  const [mode, setMode] = useState<SendMode>("queue");
  const t = useT();
  return (
    <div className="pg-chat-stack">
      <Composer
        value={draft}
        onValueChange={setDraft}
        onSend={() => {
          toast(t(mode === "steer" ? "demo.chat.sentNow" : "demo.chat.sentQueued"));
          setDraft("");
          setMode("queue");
        }}
        running={running}
        stopping={stopping}
        onStop={() => {
          setStopping(true);
          later(() => {
            setStopping(false);
            setRunning(false);
          }, 900);
        }}
        mode={mode}
        onModeChange={setMode}
      />
      {running ? null : (
        <Button variant="outline" size="sm" onClick={() => setRunning(true)}>
          {t("demo.chat.runAgain")}
        </Button>
      )}
    </div>
  );
}

function ComposerStates() {
  const t = useT();
  const [scoped, setScoped] = useState("");
  const [blocked, setBlocked] = useState(t("demo.chat.draft"));
  const [offline, setOffline] = useState(t("demo.chat.draft"));
  const [scope, setScope] = useState(true);
  return (
    <div className="pg-chat-stack">
      <Composer
        value={scoped}
        onValueChange={setScoped}
        onSend={() => setScoped("")}
        scopes={
          scope
            ? [
                {
                  id: "lecture",
                  label: t("demo.chat.scopeFile"),
                  kind: "attachment",
                  onRemove: () => setScope(false),
                },
              ]
            : undefined
        }
      />
      <Composer
        value={blocked}
        onValueChange={setBlocked}
        onSend={() => undefined}
        blocked={{
          reason: t("demo.chat.blocked"),
          action: (
            <Button variant="outline" size="sm" onClick={() => toast(t("demo.chat.linkSent"))}>
              {t("demo.chat.resend")}
            </Button>
          ),
        }}
      />
      <Composer value={offline} onValueChange={setOffline} onSend={() => undefined} offline />
    </div>
  );
}

export function ComposerSection() {
  return (
    <Section id="composer" title="section.composer.title" lead="section.composer.lead">
      <Specimen title="composer.writing" caption="composer.writing.caption" layout="stack">
        <WritingComposer />
      </Specimen>
      <Specimen title="composer.running" caption="composer.running.caption" layout="stack">
        <RunningComposer />
      </Specimen>
      <Specimen title="composer.states" caption="composer.states.caption" layout="stack">
        <ComposerStates />
      </Specimen>
      <ComposerSuggestionsSpecimen />
    </Section>
  );
}

// ---------- Attachments ----------

const LECTURE = "Lecture 7 — membranes, transport and the electrochemical gradient.pdf";

export function AttachmentSection() {
  const t = useT();
  const states: AttachmentItem[] = [
    { id: "pending", name: LECTURE, size: 4_200_000, mime: "application/pdf", status: "pending" },
    {
      id: "uploading",
      name: "Lab results.xlsx",
      size: 860_000,
      mime: "",
      status: "uploading",
      progress: 0.62,
    },
    {
      id: "unknown",
      name: "Seminar.mp3",
      size: 38_000_000,
      mime: "audio/mpeg",
      status: "uploading",
    },
    { id: "processing", name: "Essay draft.docx", size: 120_000, mime: "", status: "processing" },
    {
      id: "ready",
      name: "ملاحظات المحاضرة.pdf",
      size: 2_400_000,
      mime: "application/pdf",
      status: "ready",
    },
    {
      id: "failed",
      name: "Scan 3.pdf",
      size: 9_100_000,
      mime: "application/pdf",
      status: "failed",
      error: t("demo.chat.fileFailed"),
    },
  ];
  return (
    <Section id="attachment" title="section.attachment.title" lead="section.attachment.lead">
      <Specimen title="attachment.states" caption="attachment.states.caption" layout="start">
        <ul className="eulen-attachment-row pg-chat-wide">
          {states.map((item) => (
            <AttachmentChip
              key={item.id}
              attachment={item}
              onRemove={() => toast(t("demo.chat.removed"))}
              onRetry={item.status === "failed" ? () => toast(t("demo.chat.retrying")) : undefined}
            />
          ))}
        </ul>
      </Specimen>
      <Specimen title="attachment.previews" caption="attachment.previews.caption" layout="start">
        <div className="pg-chat-row">
          <AttachmentPreview
            name={LECTURE}
            size={4_200_000}
            mime="application/pdf"
            pages={38}
            onOpen={() => toast(t("demo.chat.opened"))}
            onRemove={() => toast(t("demo.chat.removed"))}
          />
          <AttachmentPreview
            name="Cell diagram.png"
            size={8_600}
            mime="image/png"
            src={mediaStill}
            onOpen={() => toast(t("demo.chat.opened"))}
          />
          <AttachmentPreview name="Seminar.mp3" size={38_000_000} mime="audio/mpeg" />
        </div>
      </Specimen>
    </Section>
  );
}

// ---------- Messages ----------

/** Markdown's paragraph break. */
const PARAGRAPH = "\n\n";

/**
 * The recorded answers' opening paragraphs: short answers of different heights, so the specimens show
 * many messages without rendering a long answer each time.
 */
const OPENINGS = [
  ...RECORDED_ENGLISH.split(PARAGRAPH).slice(0, 3),
  ...RECORDED_ARABIC.split(PARAGRAPH).slice(0, 2),
];

/** The answer a new question in the conversation streams: the recorded Arabic answer's opening. */
const LIVE_ANSWER = RECORDED_ARABIC.split(PARAGRAPH).slice(0, 4).join(PARAGRAPH);

const SOURCES: SourceItem[] = [
  {
    id: "s1",
    label: "1",
    title: "Chilling Injury of Grapefruit and its Control",
    page: 3,
    quote: "areas of the peel that collapse and darken to form pits",
  },
  {
    id: "s2",
    label: "2",
    title: "Chilling Injury of Grapefruit and its Control",
    page: 4,
    quote: "circular or arched areas of discoloration or scalding",
  },
];

/** An answer's sources, closed until opened. */
function ExampleSources() {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  return (
    <SourceList
      sources={SOURCES}
      onOpen={() => toast(t("demo.chat.opened"))}
      expanded={expanded}
      onExpandedChange={setExpanded}
    />
  );
}

/** A replayed turn: searching, then reading, then the words, as a grounded answer arrives. */
type Phase = "idle" | "searching" | "reading" | "answering";

const PHRASE = {
  searching: "demo.chat.status.searching",
  reading: "demo.chat.status.reading",
  answering: "demo.chat.status.writing",
} as const;

function Exchange() {
  const t = useT();
  const later = useLater();
  const [phase, setPhase] = useState<Phase>("idle");
  const [started, setStarted] = useState(0);
  const { text, streaming } = useReplay(RECORDED_ENGLISH, started);
  const running =
    phase === "searching" || phase === "reading" || (phase === "answering" && streaming);
  const [exporting, setExporting] = useState(false);
  return (
    <div className="pg-chat-stack">
      <Button
        variant="outline"
        size="sm"
        disabled={running}
        onClick={() => {
          setPhase("searching");
          later(() => setPhase("reading"), 900);
          later(() => {
            setPhase("answering");
            setStarted((count) => count + 1);
          }, 1_800);
        }}
      >
        {t("answer.replay")}
      </Button>
      <UserMessage
        content={t("demo.chat.question")}
        onEdit={() => toast(t("demo.chat.edit"))}
        branch={{ position: 2, total: 2, onPrevious: () => toast(t("demo.chat.version")) }}
        onDelete={() => toast(t("demo.chat.deleted"))}
      />
      <AssistantMessage
        running={running}
        status={phase === "idle" ? null : t(PHRASE[phase])}
        copyText={RECORDED_ENGLISH}
        onRegenerate={() => toast(t("demo.chat.again"))}
        // A report's Export: the file takes a moment to be made, then the browser has it.
        onExport={() => {
          setExporting(true);
          later(() => {
            setExporting(false);
            toast(t("demo.chat.exported"));
          }, 1_500);
        }}
        exporting={exporting}
        footer={<ExampleSources />}
      >
        <Answer
          content={phase === "searching" || phase === "reading" ? "" : text}
          streaming={running}
        />
      </AssistantMessage>
    </div>
  );
}

function Notices() {
  const t = useT();
  const [dismissed, setDismissed] = useState(false);
  return (
    <div className="pg-chat-stack">
      <AssistantMessage
        notice={{
          tone: "failure",
          message: t("conversation.error.unavailable"),
          reference: "7f3c2a9e-51d4-4b0e-9b77-2c1e0d6a8f10",
          onRetry: () => toast(t("demo.chat.again")),
        }}
      >
        <Answer content="" />
      </AssistantMessage>
      <AssistantMessage
        copyText={OPENINGS[3]}
        notice={
          dismissed
            ? null
            : {
                tone: "stopped",
                message: t("demo.chat.stopped"),
                onDismiss: () => setDismissed(true),
              }
        }
      >
        <Answer content={OPENINGS[3] ?? ""} />
      </AssistantMessage>
      <AssistantMessage notice={{ tone: "info", message: t("conversation.truncated") }}>
        <Answer content={OPENINGS.slice(0, 2).join(PARAGRAPH)} />
      </AssistantMessage>
    </div>
  );
}

export function MessageSection() {
  return (
    <Section id="message" title="section.message.title" lead="section.message.lead">
      <Specimen title="message.exchange" caption="message.exchange.caption" layout="stack">
        <Exchange />
      </Specimen>
      <Specimen title="message.notices" caption="message.notices.caption" layout="stack">
        <Notices />
      </Specimen>
      <MessageMoreSpecimens />
    </Section>
  );
}

// ---------- Message list ----------

interface Line {
  id: string;
  author: "student" | "eulen";
  text: string;
  streaming?: boolean;
}

const TOPICS = [
  "demo.chat.topic.osmosis",
  "demo.chat.topic.enzymes",
  "demo.chat.topic.mitosis",
  "demo.chat.topic.photosynthesis",
] as const;
/** How many exchanges the conversation holds before its first; earlier pages load 10 at a time. */
const HISTORY = 60;
const PAGE = 10;

function exchange(index: number, question: string): Line[] {
  const answer = OPENINGS.slice(0, 1 + (index % 3)).join(PARAGRAPH);
  return [
    { id: `q${index}`, author: "student", text: question },
    { id: `a${index}`, author: "eulen", text: answer },
  ];
}

function Conversation() {
  const t = useT();
  const intl = useIntl();
  const later = useLater();
  const ask = (index: number) =>
    intl.formatMessage(
      { id: "demo.chat.numbered" },
      { number: index + 1, topic: t(TOPICS[index % TOPICS.length] ?? TOPICS[0]) },
    );
  const page = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, offset) =>
      exchange(from + offset, ask(from + offset)),
    ).flat();
  const [first, setFirst] = useState(HISTORY - PAGE);
  const [lines, setLines] = useState<Line[]>(() => page(HISTORY - PAGE, HISTORY));
  const [loading, setLoading] = useState(false);
  const [run, setRun] = useState(0);
  const { text, streaming } = useReplay(LIVE_ANSWER, run);
  // The newest answer is the replay, as it streams; earlier ones were kept whole when they ended.
  const shown = lines.map((line) =>
    line.id === `live${run}` ? { ...line, text, streaming } : line,
  );
  // Said once, when the newest answer has finished (MessageList.md §Announcements).
  const announcement = run > 0 && !streaming ? t("demo.chat.answerReady") : "";

  const loadOlder = () => {
    setLoading(true);
    later(() => {
      const from = Math.max(0, first - PAGE);
      const earlier = page(from, first);
      setLines((all) => [...earlier, ...all]);
      setFirst(from);
      setLoading(false);
    }, 900);
  };

  return (
    <div className="pg-chat-stack">
      <Button
        variant="outline"
        size="sm"
        disabled={run > 0 && streaming}
        onClick={() => {
          const next = run + 1;
          setLines((all) => [
            ...all.map((line) =>
              line.id === `live${run}` ? { ...line, text: LIVE_ANSWER, streaming: false } : line,
            ),
            { id: `ask${next}`, author: "student" as const, text: t("demo.chat.question") },
            { id: `live${next}`, author: "eulen" as const, text: "", streaming: true },
          ]);
          setRun(next);
        }}
      >
        {t("demo.chat.ask")}
      </Button>
      <div className="pg-chat-list" data-testid="message-list">
        <MessageList
          items={shown}
          getKey={(line) => line.id}
          getItemLabel={(line) => t(line.author === "student" ? "message.mine" : "message.answer")}
          renderItem={(line) =>
            line.author === "student" ? (
              <UserMessage content={line.text} />
            ) : (
              <AssistantMessage running={line.streaming === true} copyText={line.text}>
                <Answer content={line.text} streaming={line.streaming === true} />
              </AssistantMessage>
            )
          }
          hasOlder={first > 0}
          loadingOlder={loading}
          onLoadOlder={loadOlder}
          announcement={announcement}
        />
      </div>
    </div>
  );
}

export function MessageListSection() {
  return (
    <Section id="message-list" title="section.messageList.title" lead="section.messageList.lead">
      <Specimen
        title="messageList.conversation"
        caption="messageList.conversation.caption"
        layout="stack"
      >
        <Conversation />
      </Specimen>
    </Section>
  );
}

// ---------- Sources ----------

export function SourceSection() {
  const t = useT();
  const intl = useIntl();
  return (
    <Section id="source" title="section.source.title" lead="section.source.lead">
      <Specimen title="source.listing" caption="source.listing.caption" layout="stack">
        <ExampleSources />
      </Specimen>
      <Specimen title="source.inline" caption="source.inline.caption" layout="stack">
        <p className="pg-chat-sentence" dir="auto">
          {intl.formatMessage(
            { id: "demo.chat.sourceSentence" },
            {
              chip: (
                <SourceChip
                  key="chip"
                  label="2"
                  title={SOURCES[1]?.title ?? ""}
                  page={4}
                  onOpen={() => toast(t("demo.chat.opened"))}
                />
              ),
            },
          )}
        </p>
      </Specimen>
      <SourcePanelSpecimen />
    </Section>
  );
}

// ---------- Deep research and Council ----------

function ResearchDemo() {
  const t = useT();
  const [status, setStatus] = useState<RunStatus>("queued");
  const [rounds, setRounds] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const later = useLater();
  return (
    <div className="pg-chat-stack">
      <div className="pg-chat-row">
        <Button
          size="sm"
          variant="outline"
          disabled={status !== "queued"}
          onClick={() => setStatus("running")}
        >
          {t("demo.run.start")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={status !== "running"}
          onClick={() => setRounds(rounds + 1)}
        >
          {t("demo.run.round")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={status !== "running"}
          onClick={() => setStatus("completed")}
        >
          {t("demo.run.finish")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={status !== "running"}
          onClick={() => setStatus("failed")}
        >
          {t("demo.run.fail")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setStatus("queued");
            setRounds(0);
          }}
        >
          {t("demo.run.reset")}
        </Button>
      </div>
      <RunStatusCard
        kind="research"
        status={status}
        rounds={rounds}
        question={t("demo.run.question.research")}
        cancelling={cancelling}
        onCancel={() => {
          setCancelling(true);
          later(() => {
            setCancelling(false);
            setStatus("cancelled");
          }, 1_200);
        }}
        failureMessage={t("demo.run.failed")}
        action={
          status === "completed" ? (
            <Button size="sm" onClick={() => toast(t("demo.chat.opened"))}>
              {t("demo.run.read")}
            </Button>
          ) : null
        }
      />
    </div>
  );
}

function CouncilDemo() {
  const t = useT();
  const [status, setStatus] = useState<RunStatus>("queued");
  return (
    <div className="pg-chat-stack">
      <div className="pg-chat-row">
        <Button
          size="sm"
          variant="outline"
          disabled={status !== "queued"}
          onClick={() => setStatus("running")}
        >
          {t("demo.run.start")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={status !== "running"}
          onClick={() => setStatus("completed")}
        >
          {t("demo.run.finish")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setStatus("queued")}>
          {t("demo.run.reset")}
        </Button>
      </div>
      <RunStatusCard
        kind="council"
        status={status}
        question={t("demo.run.question.council")}
        onCancel={() => setStatus("cancelled")}
      />
    </div>
  );
}

export function RunStatusSection() {
  const t = useT();
  return (
    <Section id="run-status" title="section.runStatus.title" lead="section.runStatus.lead">
      <Specimen title="runStatus.research" caption="runStatus.research.caption" layout="stack">
        <ResearchDemo />
      </Specimen>
      <Specimen title="runStatus.council" caption="runStatus.council.caption" layout="stack">
        <CouncilDemo />
      </Specimen>
      <Specimen title="runStatus.outcomes" caption="runStatus.outcomes.caption" layout="stack">
        <RunStatusCard
          kind="research"
          status="completed"
          rounds={6}
          question={t("demo.run.question.research")}
        />
        <RunStatusCard
          kind="council"
          status="cancelled"
          question={t("demo.run.question.council")}
        />
        <RunStatusCard
          kind="research"
          status="failed"
          rounds={2}
          question={t("demo.run.question.research")}
          failureMessage={t("demo.run.failed")}
        />
      </Specimen>
    </Section>
  );
}

// ---------- Banners ----------

/** The tones a connection goes through in the playground: fine, retrying, lost, and back. */
const CONNECTION: readonly (BannerTone | null)[] = [null, "warning", "failure"];

function ConnectionBanner() {
  const t = useT();
  const [step, setStep] = useState(0);
  const tone = CONNECTION[step % CONNECTION.length] ?? null;
  return (
    <div className="pg-chat-stack">
      <Button variant="outline" size="sm" onClick={() => setStep(step + 1)}>
        {t("demo.banner.next")}
      </Button>
      <Banner tone={tone}>
        {t(tone === "failure" ? "demo.banner.offline" : "demo.banner.reconnecting")}
      </Banner>
    </div>
  );
}

export function BannerSection() {
  const t = useT();
  return (
    <Section id="banner" title="section.banner.title" lead="section.banner.lead">
      <Specimen title="banner.tones" caption="banner.tones.caption" layout="stack">
        <Banner
          tone="warning"
          action={
            <Button variant="outline" size="sm" onClick={() => toast(t("demo.chat.opened"))}>
              {t("demo.banner.plans")}
            </Button>
          }
        >
          {t("demo.banner.limit")}
        </Banner>
        <Banner
          tone="failure"
          action={
            <Button variant="outline" size="sm" onClick={() => toast(t("demo.chat.retrying"))}>
              {t("demo.banner.retry")}
            </Button>
          }
        >
          {t("demo.banner.offline")}
        </Banner>
      </Specimen>
      <Specimen title="banner.appearing" caption="banner.appearing.caption" layout="stack">
        <ConnectionBanner />
      </Specimen>
    </Section>
  );
}
