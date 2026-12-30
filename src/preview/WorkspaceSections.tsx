import { BookOpen, Info, LogOut, MessageSquare, PenLine, Settings } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, IconButton } from "../components/button";
import { Composer } from "../components/composer";
import {
  CouncilControl,
  DeepResearchConfirm,
  DeepResearchControl,
  SkillsControl,
  ThinkingControl,
  type SkillCategory,
  type ThinkingLevel,
} from "../components/composer-controls";
import { Disclosure } from "../components/disclosure";
import { AssistantMessage, QueuedMessage, UserMessage } from "../components/message";
import { Placeholder } from "../components/placeholder";
import { Avatar } from "../components/avatar";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../components/dropdown";
import { Rail, RailAccount } from "../components/rail";
import { ResearchSuggestion } from "../components/run-status";
import { Sheet } from "../components/sheet";
import { SourcePanel, type SourcePagePicture } from "../components/source";
import { StateMessage } from "../components/state-message";
import { ThreadHeader } from "../components/thread-header";
import { ThreadList, type ThreadListItem } from "../components/thread-list";
import { toast } from "../components/toast/toast";
import { Tooltip } from "../components/tooltip";
import { UsageHint, type UsagePool } from "../components/usage-hint";
import { WorkspaceDock, WorkspaceFrame } from "../components/workspace-frame";
import type { MessageId } from "./messages";
import { Section, Specimen, useT } from "./Specimen";

const DAY = 86_400_000;

/** The example threads, each title in the playground's language, at times relative to now. */
const THREADS: readonly {
  id: string;
  title: MessageId | null;
  daysAgo: number;
  shared?: boolean;
  answering?: boolean;
  mine?: boolean;
}[] = [
  { id: "t1", title: "demo.workspace.thread.1", daysAgo: 0, answering: true, mine: true },
  { id: "t2", title: null, daysAgo: 0.2, mine: true },
  { id: "t3", title: "demo.workspace.thread.3", daysAgo: 1, shared: true },
  { id: "t4", title: "demo.workspace.thread.4", daysAgo: 4, mine: true },
  { id: "t5", title: "demo.workspace.thread.5", daysAgo: 18, mine: true },
  { id: "t6", title: "demo.workspace.thread.6", daysAgo: 64, mine: true },
];

function useThreads() {
  const t = useT();
  const [now] = useState(() => Date.now());
  const initial = useMemo<ThreadListItem[]>(
    () =>
      THREADS.map((thread) => ({
        id: thread.id,
        title: thread.title === null ? null : t(thread.title),
        lastActivityAt: new Date(now - thread.daysAgo * DAY),
        shared: thread.shared,
        answering: thread.answering,
        canManage: thread.mine,
      })),
    [t, now],
  );
  const [renamed, setRenamed] = useState<Record<string, string>>({});
  const [archived, setArchived] = useState<readonly string[]>([]);
  const items = initial
    .filter((item) => !archived.includes(item.id))
    .map((item) => {
      const title = renamed[item.id];
      return title === undefined ? item : { ...item, title };
    });
  const rename = (id: string, title: string) => setRenamed((all) => ({ ...all, [id]: title }));
  const archive = (id: string) => {
    setArchived((all) => [...all, id]);
    toast({
      title: t("demo.workspace.archived"),
      action: {
        label: t("demo.workspace.undo"),
        onAction: () => setArchived((all) => all.filter((other) => other !== id)),
      },
    });
  };
  return { items, rename, archive };
}

/** Links in the playground stay on the page: a choice is shown, not followed. */
function stay(event: { preventDefault: () => void }) {
  event.preventDefault();
}

function useThinkingLevels(lockedFromHigh: boolean): ThinkingLevel[] {
  const t = useT();
  return (["none", "low", "high", "max"] as const).map((id) => ({
    id,
    label: t(`composerControls.thinking.level.${id}`),
    description: t(`composerControls.thinking.level.${id}.description`),
    locked: lockedFromHigh && (id === "high" || id === "max"),
  }));
}

function useSkillCategories(): SkillCategory[] {
  const t = useT();
  return [
    {
      id: "citation",
      name: t("demo.workspace.skills.category"),
      skills: [
        { id: "apa", name: "APA 7", description: t("demo.workspace.skills.apa") },
        { id: "mla", name: "MLA 9", description: t("demo.workspace.skills.mla") },
        { id: "ieee", name: "IEEE", description: t("demo.workspace.skills.ieee") },
      ],
    },
  ];
}

// ---------- The workspace, whole ----------

/** A page's picture on its way, at the size the backend gives with its address. */
const PICTURE_LOADING: SourcePagePicture = { status: "loading", width: 1275, height: 1650 };

function Workspace() {
  const t = useT();
  const { items, rename, archive } = useThreads();
  const [current, setCurrent] = useState("t1");
  const [railOpen, setRailOpen] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [source, setSource] = useState<"open" | "closed">("closed");
  const [picture, setPicture] = useState<SourcePagePicture>(PICTURE_LOADING);
  const [draft, setDraft] = useState("");
  const [level, setLevel] = useState("low");
  const [skills, setSkills] = useState<Record<string, string | null>>({});
  const [near, setNear] = useState<readonly UsagePool[]>([]);
  const [sendWith, setSendWith] = useState<"message" | "research" | "council">("message");
  const [confirming, setConfirming] = useState(false);
  const levels = useThinkingLevels(false);
  const categories = useSkillCategories();
  const shown = items.find((item) => item.id === current);

  const chosenSkills = categories.flatMap((category) => {
    const skill = category.skills.find((option) => option.id === skills[category.id]);
    return skill
      ? [
          {
            id: skill.id,
            label: skill.name,
            onRemove: () => setSkills((all) => ({ ...all, [category.id]: null })),
          },
        ]
      : [];
  });

  return (
    <div className="pg-workspace">
      <WorkspaceFrame
        railOpen={railOpen}
        onRailOpenChange={setRailOpen}
        railCollapsed={railCollapsed}
        onRailCollapsedChange={setRailCollapsed}
        rail={
          <Rail
            newChatHref="#workspace"
            onNewChat={stay}
            surfaces={[
              {
                id: "chat",
                label: t("demo.workspace.surface.chat"),
                icon: <MessageSquare strokeWidth={2} />,
                href: "#workspace",
                current: true,
              },
              {
                id: "library",
                label: t("demo.workspace.surface.library"),
                icon: <BookOpen strokeWidth={2} />,
                href: "#workspace",
              },
              {
                id: "writer",
                label: t("demo.workspace.surface.writer"),
                icon: <PenLine strokeWidth={2} />,
                href: "#workspace",
              },
            ]}
            onNavigate={() => setRailOpen(false)}
            threads={
              <ThreadList
                status="ready"
                items={items}
                currentId={current}
                getHref={() => "#workspace"}
                onNavigate={(id) => {
                  setCurrent(id);
                  setRailOpen(false);
                }}
                renderLink={(props) => (
                  <a
                    {...props}
                    href="#workspace"
                    onClick={(event) => {
                      stay(event);
                      props.onClick?.(event);
                    }}
                  >
                    {props.children}
                  </a>
                )}
                onRename={rename}
                onArchive={(id) => {
                  archive(id);
                  if (id === current) setCurrent(items.find((item) => item.id !== id)?.id ?? "");
                }}
              />
            }
            account={
              <Dropdown>
                <DropdownTrigger
                  render={
                    <RailAccount
                      avatar={<Avatar name={t("demo.workspace.accountName")} size="sm" />}
                      name={t("demo.workspace.accountName")}
                    />
                  }
                >
                  {null}
                </DropdownTrigger>
                <DropdownContent side="top" align="start">
                  <DropdownItem
                    icon={<Settings strokeWidth={2} />}
                    onClick={() => toast(t("demo.workspace.account"))}
                  >
                    {t("app.settings")}
                  </DropdownItem>
                  <DropdownSeparator />
                  <DropdownItem
                    icon={<LogOut strokeWidth={2} />}
                    onClick={() => toast(t("demo.workspace.account"))}
                  >
                    {t("app.signOut")}
                  </DropdownItem>
                </DropdownContent>
              </Dropdown>
            }
          />
        }
        header={
          <ThreadHeader
            headingLevel={2}
            title={shown?.title ?? null}
            canManage={shown?.canManage}
            onRename={(title) => rename(current, title)}
            onArchive={() => archive(current)}
          />
        }
        newChat={
          <Tooltip label={t("rail.newChat")}>
            <IconButton
              variant="ghost"
              label={t("rail.newChat")}
              onClick={() => toast(t("demo.workspace.newChat"))}
            >
              <MessageSquare strokeWidth={2} />
            </IconButton>
          </Tooltip>
        }
        panel={
          source === "open"
            ? {
                key: "c1",
                label: t("panel.source"),
                title: t("demo.workspace.source.title"),
                onClose: () => setSource("closed"),
                content: (
                  <SourcePanel
                    title={t("demo.workspace.source.title")}
                    page={214}
                    quote={t("demo.workspace.source.quote")}
                    picture={picture}
                  />
                ),
              }
            : null
        }
      >
        <div className="pg-workspace-conversation">
          <p className="pg-workspace-note">{t("demo.workspace.note")}</p>
          <div className="pg-workspace-actions">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPicture(PICTURE_LOADING);
                setSource("open");
              }}
            >
              {t("demo.workspace.openSource")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={source === "closed"}
              onClick={() =>
                setPicture({ status: "failed", onRetry: () => setPicture(PICTURE_LOADING) })
              }
            >
              {t("demo.workspace.pictureFails")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNear((pools) => (pools.length === 0 ? ["general"] : []))}
            >
              {t("demo.workspace.toggleNear")}
            </Button>
          </div>
        </div>
        <WorkspaceDock>
          <Composer
            floating
            value={draft}
            onValueChange={setDraft}
            onSend={() => {
              if (sendWith === "research") {
                setConfirming(true);
                return;
              }
              toast(
                t(sendWith === "council" ? "demo.workspace.councilAsked" : "demo.workspace.sent"),
              );
              setDraft("");
              setSendWith("message");
            }}
            sendLabel={
              sendWith === "research"
                ? t("composer.send.research")
                : sendWith === "council"
                  ? t("composer.send.council")
                  : undefined
            }
            skills={chosenSkills}
            controls={
              <>
                <ThinkingControl levels={levels} value={level} onValueChange={setLevel} />
                <DeepResearchControl
                  state="available"
                  active={sendWith === "research"}
                  onActiveChange={(on) => setSendWith(on ? "research" : "message")}
                />
                <CouncilControl
                  state="available"
                  active={sendWith === "council"}
                  onActiveChange={(on) => setSendWith(on ? "council" : "message")}
                />
                <DeepResearchConfirm
                  open={confirming}
                  onOpenChange={setConfirming}
                  onStart={() => {
                    toast(t("demo.workspace.researchStarted"));
                    setDraft("");
                    setSendWith("message");
                  }}
                />
              </>
            }
            trailingControls={
              <SkillsControl
                categories={categories}
                value={skills}
                onValueChange={(category, skill) =>
                  setSkills((all) => ({ ...all, [category]: skill }))
                }
              />
            }
          />
          <UsageHint near={near} />
        </WorkspaceDock>
      </WorkspaceFrame>
    </div>
  );
}

/**
 * The workspace over the whole window, as the app shows it: the frame decides from the space it is
 * given, and the playground's column is narrower than the wide layout needs.
 */
function FullWindowWorkspace({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    // A view over the page that Escape leaves, as a dialog would.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="pg-workspace-full"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) onClose();
      }}
    >
      <div className="pg-workspace-full-strip">
        <Button variant="secondary" size="sm" onClick={onClose}>
          {t("workspace.full.close")}
        </Button>
      </div>
      <Workspace />
    </div>
  );
}

export function WorkspaceSection() {
  const t = useT();
  const [full, setFull] = useState(false);
  return (
    <Section id="workspace" title="section.workspace.title" lead="section.workspace.lead">
      <Specimen title="workspace.whole" caption="workspace.whole.caption" layout="stack">
        <div className="pg-chat-stack">
          <Button variant="outline" size="sm" onClick={() => setFull(true)}>
            {t("workspace.full.open")}
          </Button>
          {full ? <FullWindowWorkspace onClose={() => setFull(false)} /> : <Workspace />}
        </div>
      </Specimen>
    </Section>
  );
}

// ---------- The thread list's states ----------

export function ThreadListSection() {
  const t = useT();
  return (
    <Section id="thread-list" title="section.threadList.title" lead="section.threadList.lead">
      <Specimen title="threadList.states" caption="threadList.states.caption">
        <div className="pg-thread-state">
          <ThreadList
            status="loading"
            items={[]}
            getHref={() => "#thread-list"}
            onRename={() => undefined}
            onArchive={() => undefined}
          />
        </div>
        <div className="pg-thread-state">
          <ThreadList
            status="ready"
            items={[]}
            getHref={() => "#thread-list"}
            onRename={() => undefined}
            onArchive={() => undefined}
          />
        </div>
        <div className="pg-thread-state">
          <ThreadList
            status="failed"
            items={[]}
            failure={{ reference: "4f2a9c1e", onRetry: () => toast(t("demo.workspace.retry")) }}
            getHref={() => "#thread-list"}
            onRename={() => undefined}
            onArchive={() => undefined}
          />
        </div>
      </Specimen>
    </Section>
  );
}

// ---------- The Chat's foundations ----------

function SheetDemo({ side }: { side: "start" | "end" }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {t(side === "start" ? "demo.sheet.start" : "demo.sheet.end")}
      </Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        side={side}
        title={t(side === "start" ? "demo.sheet.start" : "demo.sheet.end")}
      >
        <p className="pg-sheet-body">{t("demo.sheet.body")}</p>
      </Sheet>
    </>
  );
}

export function FoundationsSection() {
  const t = useT();
  const levels = useThinkingLevels(true);
  const [level, setLevel] = useState("low");
  return (
    <Section
      id="chat-foundations"
      title="section.foundations.title"
      lead="section.foundations.lead"
    >
      <Specimen title="foundations.tooltip" caption="foundations.tooltip.caption">
        <Tooltip label={t("demo.tooltip.copy")}>
          <IconButton variant="outline" label={t("demo.tooltip.copy")}>
            <Info strokeWidth={2} />
          </IconButton>
        </Tooltip>
      </Specimen>
      <Specimen
        title="foundations.disclosure"
        caption="foundations.disclosure.caption"
        layout="stack"
      >
        <Disclosure label={(open) => t(open ? "message.reasoning.hide" : "message.reasoning.show")}>
          <p className="pg-disclosure-text">{t("demo.disclosure.body")}</p>
        </Disclosure>
      </Specimen>
      <Specimen title="foundations.sheet" caption="foundations.sheet.caption">
        <SheetDemo side="start" />
        <SheetDemo side="end" />
      </Specimen>
      <Specimen
        title="foundations.placeholder"
        caption="foundations.placeholder.caption"
        layout="stack"
      >
        <div className="pg-placeholder-grid">
          <Placeholder variant="lines" count={4} />
          <Placeholder variant="conversation" count={1} />
          <Placeholder variant="block" ratio={4 / 3} />
        </div>
      </Specimen>
      <Specimen title="foundations.state" caption="foundations.state.caption" layout="stack">
        <StateMessage tone="empty" character="idle" title={t("demo.state.empty")} />
        <StateMessage
          tone="unavailable"
          title={t("demo.state.unavailable")}
          description={t("demo.state.unavailable.description")}
          action={<Button variant="outline">{t("rail.newChat")}</Button>}
        />
        <StateMessage
          tone="failure"
          character="failed"
          title={t("demo.state.failed")}
          action={<Button variant="outline">{t("threadList.retry")}</Button>}
          reference="9b07d2aa"
        />
      </Specimen>
      <Specimen title="foundations.locked" caption="foundations.locked.caption">
        <ThinkingControl
          levels={levels}
          value={level}
          onValueChange={setLevel}
          onSeePlans={() => toast(t("demo.workspace.plans"))}
        />
        <DeepResearchControl
          state="locked"
          active={false}
          onActiveChange={() => undefined}
          onSeePlans={() => toast(t("demo.workspace.plans"))}
        />
        <CouncilControl
          state="locked"
          active={false}
          onActiveChange={() => undefined}
          onSeePlans={() => toast(t("demo.workspace.plans"))}
        />
      </Specimen>
    </Section>
  );
}

// ---------- Specimens added to the Composer, Message and Source sections ----------

/** The `/` and `@` lists, and a skill suggestion offered for what is typed. */
export function ComposerSuggestionsSpecimen() {
  const t = useT();
  const categories = useSkillCategories();
  const [draft, setDraft] = useState("");
  const [skill, setSkill] = useState<string | null>(null);
  const [scope, setScope] = useState<string | null>(null);
  const files = [t("demo.workspace.file.1"), t("demo.workspace.file.2")];
  const skills = categories[0]?.skills ?? [];
  const chosen = skills.find((option) => option.id === skill);
  const typedApa = /\bapa\b/iu.test(draft) && skill !== "apa";
  return (
    <Specimen title="composer.suggestions" caption="composer.suggestions.caption" layout="stack">
      <Composer
        value={draft}
        onValueChange={setDraft}
        onSend={() => {
          toast(t("demo.workspace.sent"));
          setDraft("");
        }}
        skills={
          chosen ? [{ id: chosen.id, label: chosen.name, onRemove: () => setSkill(null) }] : []
        }
        scopes={
          scope
            ? [{ id: scope, label: scope, kind: "attachment", onRemove: () => setScope(null) }]
            : undefined
        }
        suggestion={
          typedApa
            ? {
                key: "apa",
                message: t("demo.workspace.suggestion"),
                acceptLabel: t("demo.workspace.suggestion.accept"),
                onAccept: () => setSkill("apa"),
                onDismiss: () => undefined,
              }
            : null
        }
        menus={[
          {
            trigger: "/",
            label: t("composerControls.skills.trigger"),
            empty: t("demo.workspace.menu.noSkills"),
            items: (query) =>
              skills
                .filter((option) =>
                  `${option.id} ${option.name}`.toLowerCase().includes(query.toLowerCase()),
                )
                .map((option) => ({
                  id: option.id,
                  label: option.name,
                  description: option.description,
                })),
            onChoose: (item) => setSkill(item.id),
          },
          {
            trigger: "@",
            label: t("demo.workspace.menu.scope"),
            empty: t("demo.workspace.menu.noFiles"),
            items: (query) =>
              files
                .filter((name) => name.toLowerCase().includes(query.toLowerCase()))
                .map((name) => ({ id: name, label: name })),
            onChoose: (item) => setScope(item.label),
          },
        ]}
      />
    </Specimen>
  );
}

/** Editing in place, a waiting message, thinking, skills and a shared thread's authors. */
export function MessageMoreSpecimens() {
  const t = useT();
  const [question, setQuestion] = useState(() => t("demo.chat.question"));
  const [waiting, setWaiting] = useState<string | null>(() => t("demo.workspace.waiting"));
  const [allowance, setAllowance] = useState<string | null>(() =>
    t("demo.workspace.waitingAllowance"),
  );
  // The next full hour, two hours on: when an allowance window might next have room.
  const [resumeAt] = useState(() => {
    const at = new Date(Date.now() + 2 * 60 * 60 * 1000);
    at.setMinutes(0, 0, 0);
    return at;
  });
  const [suggested, setSuggested] = useState(true);
  return (
    <>
      <Specimen title="message.editing" caption="message.editing.caption" layout="stack">
        <div className="pg-chat-stack">
          <UserMessage
            content={question}
            onEdit={(next) => {
              setQuestion(next);
              toast(t("demo.chat.edit"));
            }}
            skills={["APA 7"]}
          />
          {waiting === null ? null : (
            <QueuedMessage
              content={waiting}
              position={2}
              onReword={setWaiting}
              onWithdraw={() => {
                setWaiting(null);
                toast(t("demo.workspace.withdrawn"));
              }}
            />
          )}
          {allowance === null ? null : (
            <QueuedMessage
              content={allowance}
              position={3}
              resumes={{ at: resumeAt, own: true }}
              onReword={setAllowance}
              onWithdraw={() => {
                setAllowance(null);
                toast(t("demo.workspace.withdrawn"));
              }}
            />
          )}
        </div>
      </Specimen>
      <Specimen title="message.thinking" caption="message.thinking.caption" layout="stack">
        <div className="pg-chat-stack">
          <AssistantMessage
            reasoning={{ text: t("demo.workspace.reasoning") }}
            skills={["APA 7"]}
            copyText={t("demo.workspace.answer")}
            after={
              suggested ? (
                <ResearchSuggestion
                  onAccept={() => toast(t("demo.workspace.researchStarted"))}
                  onDismiss={() => setSuggested(false)}
                />
              ) : null
            }
          >
            <p className="pg-answer-text">{t("demo.workspace.answer")}</p>
          </AssistantMessage>
        </div>
      </Specimen>
      <Specimen title="message.shared" caption="message.shared.caption" layout="stack">
        <div className="pg-chat-stack">
          <UserMessage
            content={t("demo.workspace.shared.question")}
            author={{ name: t("demo.workspace.shared.member") }}
          />
          <AssistantMessage answeredFor={{ name: t("demo.workspace.shared.member") }}>
            <p className="pg-answer-text">{t("demo.workspace.shared.answer")}</p>
          </AssistantMessage>
          <QueuedMessage
            content={t("demo.workspace.shared.waiting")}
            position={1}
            author={{ name: t("demo.workspace.accountName"), you: true }}
          />
        </div>
      </Specimen>
    </>
  );
}

/** A source opened beside its answer: the page, its picture's states and the quote. */
export function SourcePanelSpecimen() {
  const t = useT();
  return (
    <Specimen title="source.panel" caption="source.panel.caption">
      {(
        [
          { status: "none" },
          PICTURE_LOADING,
          { status: "failed", onRetry: () => toast(t("demo.workspace.retry")) },
        ] satisfies SourcePagePicture[]
      ).map((picture) => (
        <div key={picture.status} className="pg-source-panel">
          <SourcePanel
            title={t("demo.workspace.source.title")}
            page={214}
            quote={t("demo.workspace.source.quote")}
            picture={picture}
          />
        </div>
      ))}
    </Specimen>
  );
}
