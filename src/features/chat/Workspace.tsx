import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { MessageSquarePlus } from "lucide-react";
import {
  createContext,
  lazy,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  Suspense,
} from "react";
import { useIntl } from "react-intl";
import { ButtonLink } from "../../components/button";
import "../../components/thread-header/thread-header.css";
import { Tooltip } from "../../components/tooltip";
import { WorkspaceFrame } from "../../components/workspace-frame";
import { type RailChoice, setRailChoice, useRailChoice } from "../../lib/layout/rail";
import { AnnouncementSlot } from "../announcements";
import { useThreadDetail } from "../conversation";
import { ExportsProvider } from "../exports";
import { useUnreadCount } from "../notifications";
import { SkipLink } from "../shell/FrameParts";
import { ComposerFieldProvider, useComposerField } from "./focus";
import type { MessageId } from "../../lib/i18n/messages";
import { type WorkspacePage, type WorkspacePlace, useWorkspacePlace } from "./routing";
import { findCitation, passageArea, useCitedSource, usePagePicture } from "./source";
import { useRouterAnchor, WorkspaceRail } from "./WorkspaceRail";

const GroupTitle = lazy(async () => ({
  default: (await import("../study-groups/GroupTitle")).GroupTitle,
}));
const ThreadTitle = lazy(async () => ({ default: (await import("./ThreadTitle")).ThreadTitle }));
const SourcePanel = lazy(async () => ({
  default: (await import("../../components/source/SourcePanel")).SourcePanel,
}));
const SaveToLibrary = lazy(async () => ({
  default: (await import("../library/SaveToLibrary")).SaveToLibrary,
}));
const ReaderPanel = lazy(async () => ({
  default: (await import("../reader/ReaderPanel")).ReaderPanel,
}));

/**
 * The open document's place in the bar, in the proposed document workspace
 * (37-writer-document-workspace.md §4.1, §9). Under review: it exists in the development server and in
 * design-preview builds only, and a production build compiles this branch out.
 */
const DocumentBarSlot =
  import.meta.env.VITE_DESIGN_PREVIEW === "true"
    ? lazy(async () => ({
        default: (await import("../writer/studio/bar")).DocumentBarSlot,
      }))
    : null;

/**
 * A heading in the thread header's place and look, with nothing to open: the new chat's and Settings',
 * and a thread's while its menu loads. Keeps the header's menus out of the first signed-in page's
 * JavaScript (FRONTEND_TECH_STACK.md §8.1 D).
 */
function PlainHeading({ text }: { text: string }) {
  return (
    <div className="eulen-thread-header">
      <h1 className="eulen-thread-header-title" dir="auto" tabIndex={-1}>
        {text}
      </h1>
    </div>
  );
}

/** Each page's heading in the bar. The return from a payment page shows where it is taking the student. */
const PAGE_TITLES: Readonly<Record<WorkspacePage, MessageId>> = {
  settings: "settings.title",
  plans: "plans.title",
  plan: "app.plan",
  billing: "billing.returning",
  groups: "groups.title",
  library: "library.title",
  cards: "cards.title",
  notifications: "notifications.title",
  search: "history.search.title",
  archived: "history.archived.title",
  tasks: "tasks.title",
  institution: "institution.title",
  activate: "activate.title",
  reader: "reader.title",
  dashboard: "dashboard.title",
  writer: "writer.title",
};

/** The bar's header, by where the workspace is: a thread, a study group, another page, or the new chat. */
function Header({ place }: { place: WorkspacePlace }) {
  const intl = useIntl();
  if (place.groupId !== null) {
    return (
      <Suspense fallback={<PlainHeading text={intl.formatMessage({ id: "groups.title" })} />}>
        <GroupTitle groupId={place.groupId} />
      </Suspense>
    );
  }
  if (place.page !== null) {
    return <PlainHeading text={intl.formatMessage({ id: PAGE_TITLES[place.page] })} />;
  }
  if (place.threadId === null) {
    return <PlainHeading text={intl.formatMessage({ id: "threadHeader.newChat" })} />;
  }
  return (
    <Suspense fallback={<PlainHeading text={intl.formatMessage({ id: "chat.thread.opening" })} />}>
      <ThreadTitle place={{ ...place, threadId: place.threadId }} />
    </Suspense>
  );
}

/**
 * The header where the proposed document workspace exists: the open document's place in the bar at its
 * address, and the header as it is everywhere else. Rendered in design-preview builds only.
 */
function HeaderWithProposal({
  place,
  Slot,
}: {
  place: WorkspacePlace;
  Slot: NonNullable<typeof DocumentBarSlot>;
}) {
  const proposedDocument = useRouterState({
    select: (state) => state.location.pathname.startsWith("/proposed/writer/"),
  });
  if (!proposedDocument) return <Header place={place} />;
  return (
    <Suspense fallback={null}>
      <Slot />
    </Suspense>
  );
}

/**
 * Whether the source on screen was opened here, by a step this tab added to the history: closing it then
 * goes back that step, so Back after closing does not open it again.
 */
const OpenedHereContext = createContext<RefObject<boolean> | null>(null);

/** Opens a cited source beside the conversation, as a step Back undoes (doc 19 §5). */
export function useOpenSource(): (citationId: string) => void {
  const navigate = useNavigate();
  const openedHereRef = use(OpenedHereContext);
  const place = useWorkspacePlace();
  const { threadId, branch } = place;
  return useCallback(
    (citationId: string) => {
      if (threadId === null) return;
      if (openedHereRef !== null) openedHereRef.current = true;
      void navigate({
        to: "/chat/$threadId",
        params: { threadId },
        search: { ...(branch === null ? {} : { branch }), source: citationId },
      });
    },
    [navigate, openedHereRef, threadId, branch],
  );
}

/** A source open beside the conversation (`?source=`), from the thread as it is read. */
function useSourcePanel(place: WorkspacePlace) {
  const navigate = useNavigate();
  const router = useRouter();
  const openedHereRef = use(OpenedHereContext);
  const detail = useThreadDetail(place.threadId, place.branch);
  const citation =
    place.threadId === null || place.source === null
      ? undefined
      : findCitation(detail.data, place.source);
  // Whether the source is the student's own file, which then opens beside the conversation at the
  // passage (35-reader.md §4.2); the page's picture is read meanwhile, and shown for any other source.
  const cited = useCitedSource(citation?.id ?? null);
  // Only a PDF opens in the reader; the student's own picture or Office file keeps its page's picture.
  const own = cited.data?.mime === "application/pdf" ? cited.data : null;
  const picture = usePagePicture(citation?.id ?? null);
  // Closed some other way (Back, another thread): the next one may come from a link, not from here.
  useEffect(() => {
    if (place.source === null && openedHereRef !== null) openedHereRef.current = false;
  }, [place.source, openedHereRef]);
  const { threadId, branch } = place;
  const close = useCallback(() => {
    if (threadId === null) return;
    if (openedHereRef?.current === true) {
      openedHereRef.current = false;
      router.history.back();
      return;
    }
    // Back closes it too: the address holds it, so closing takes it out of the address. Closing goes
    // back where opening came from, rather than adding a step Back would have to undo.
    void navigate({
      to: "/chat/$threadId",
      params: { threadId },
      search: branch === null ? {} : { branch },
      replace: true,
    });
  }, [navigate, router, openedHereRef, threadId, branch]);
  if (citation === undefined) return null;
  return {
    key: citation.id,
    title: citation.document_title,
    onClose: close,
    content: (
      <Suspense fallback={null}>
        <SourcePanel
          title={citation.document_title}
          page={citation.page}
          quote={citation.quote}
          // Keyed by the citation: another source opens unsaved.
          action={<SaveToLibrary key={citation.id} citationId={citation.id} />}
          {...(own !== null && place.threadId !== null
            ? {
                document: (
                  <ReaderPanel
                    key={citation.id}
                    citationId={citation.id}
                    source={own}
                    threadId={place.threadId}
                    onClose={close}
                  />
                ),
              }
            : {})}
          picture={
            own !== null
              ? { status: "none" }
              : picture.isPending
                ? { status: "loading" }
                : picture.isError
                  ? { status: "failed", onRetry: () => void picture.refetch() }
                  : picture.data.kind === "none"
                    ? { status: "none" }
                    : {
                        status: "ready",
                        src: picture.data.src,
                        width: picture.data.width,
                        height: picture.data.height,
                        highlight: passageArea(citation),
                      }
          }
        />
      </Suspense>
    ),
  };
}

/** New chat in the narrow bar's end, where the rail is a sheet. */
function NewChatButton({ place }: { place: WorkspacePlace }) {
  const intl = useIntl();
  const field = useComposerField();
  const renderLink = useRouterAnchor();
  const label = intl.formatMessage({ id: "rail.newChat" });
  const onNewChat = place.threadId === null && place.page === null;
  return (
    <Tooltip label={label} side="bottom">
      <ButtonLink
        href="/"
        render={renderLink}
        variant="ghost"
        iconOnly
        aria-label={label}
        onClick={(event) => {
          if (!onNewChat) return;
          event.preventDefault();
          field.current?.focus();
        }}
      >
        <MessageSquarePlus strokeWidth={2} />
      </ButtonLink>
    </Tooltip>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const place = useWorkspacePlace();
  const [railOpen, setRailOpen] = useState(false);
  const closeRail = useCallback(() => setRailOpen(false), []);
  const panel = useSourcePanel(place);
  const intl = useIntl();
  const unread = useUnreadCount().data ?? 0;
  // The rail is as the student left it on this device. In the Writer it starts collapsed whatever
  // that is, so the page has the room (components/WorkspaceFrame.md, "The rail, collapsed"); opening
  // it there holds until they leave the Writer, and changes nothing that is kept.
  const kept = useRailChoice();
  const inWriter = place.page === "writer";
  const [wasInWriter, setWasInWriter] = useState(inWriter);
  const [writerRail, setWriterRail] = useState<RailChoice>("collapsed");
  if (wasInWriter !== inWriter) {
    setWasInWriter(inWriter);
    setWriterRail("collapsed");
  }
  const railCollapsed = (inWriter ? writerRail : kept) === "collapsed";
  return (
    <WorkspaceFrame
      railNotice={
        unread > 0
          ? intl.formatMessage({ id: "notifications.newCount" }, { count: unread })
          : undefined
      }
      skipLink={<SkipLink />}
      rail={<WorkspaceRail place={place} onNavigate={closeRail} />}
      railOpen={railOpen}
      onRailOpenChange={setRailOpen}
      railCollapsed={railCollapsed}
      onRailCollapsedChange={(collapsed) => {
        const next = collapsed ? "collapsed" : "open";
        if (inWriter) setWriterRail(next);
        else setRailChoice(next);
      }}
      header={
        DocumentBarSlot === null ? (
          <Header place={place} />
        ) : (
          <HeaderWithProposal place={place} Slot={DocumentBarSlot} />
        )
      }
      newChat={<NewChatButton place={place} />}
      panel={panel}
      corner={<AnnouncementSlot floating />}
    >
      {children}
    </WorkspaceFrame>
  );
}

/**
 * The signed-in workspace (19-workspace-architecture.md §3, 20-chat.md §4): the frame stays while the
 * student moves between the new chat, a thread and Settings, so the rail keeps its place and focus.
 */
export function Workspace({ children }: { children: ReactNode }) {
  const openedHereRef = useRef(false);
  return (
    <OpenedHereContext value={openedHereRef}>
      <ComposerFieldProvider>
        <ExportsProvider>
          <Frame>{children}</Frame>
        </ExportsProvider>
      </ComposerFieldProvider>
    </OpenedHereContext>
  );
}
