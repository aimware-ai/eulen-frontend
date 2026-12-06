import { useNavigate, useRouter } from "@tanstack/react-router";
import { MessageSquarePlus } from "lucide-react";
import {
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { AvatarGroup } from "../../components/avatar";
import { ButtonLink } from "../../components/button";
import { SourcePanel } from "../../components/source";
import { ThreadHeader } from "../../components/thread-header";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { WorkspaceFrame } from "../../components/workspace-frame";
import { AnnouncementSlot } from "../announcements";
import {
  useArchiveThread,
  useRenameThread,
  useRestoreThread,
  useThreadDetail,
} from "../conversation";
import { PersonAvatar } from "../people/PersonAvatar";
import { useMe } from "../preferences/usePreferences";
import { SkipLink } from "../shell/FrameParts";
import { useGroupMembers, useStudyGroups } from "../study-groups/useStudyGroups";
import { failureToast } from "./failures";
import { ComposerFieldProvider, useComposerField } from "./focus";
import { type WorkspacePlace, useWorkspacePlace } from "./routing";
import { findCitation, usePagePicture } from "./source";
import { useRouterAnchor, WorkspaceRail } from "./WorkspaceRail";

/** A shared thread's group, as an avatar group named by the group (20-chat.md §5.3). */
function Members({ groupId }: { groupId: string }) {
  const intl = useIntl();
  const groups = useStudyGroups();
  const members = useGroupMembers(groupId);
  const group = groups.data?.find((each) => each.id === groupId);
  if (members.data === undefined) return null;
  return (
    <AvatarGroup
      size="sm"
      max={4}
      aria-label={
        group === undefined
          ? intl.formatMessage({ id: "chat.members" })
          : intl.formatMessage({ id: "chat.members.named" }, { group: group.name })
      }
    >
      {members.data.map((member) => (
        <PersonAvatar key={member.user_id} person={member} showPresence={false} size="sm" />
      ))}
    </AvatarGroup>
  );
}

/** The open thread's header: its title, a shared thread's members, and its menu for its creator. */
function ThreadTitle({ place }: { place: WorkspacePlace & { threadId: string } }) {
  const intl = useIntl();
  const navigate = useNavigate();
  const detail = useThreadDetail(place.threadId, place.branch);
  const me = useMe().data;
  const rename = useRenameThread();
  const archive = useArchiveThread();
  const restore = useRestoreThread();
  const thread = detail.data?.thread;
  if (thread === undefined) {
    // The conversation says why in place; the header names what is happening meanwhile.
    return (
      <ThreadHeader
        title={intl.formatMessage({
          id: detail.isPending ? "chat.thread.opening" : "chat.thread.unavailable",
        })}
      />
    );
  }

  const renameTo = (title: string) =>
    rename.mutate(
      { threadId: thread.id, title },
      {
        onError: (error) =>
          toast(
            failureToast(
              error,
              intl,
              intl.formatMessage({ id: "chat.rename.failed" }),
              () => renameTo(title),
              `rename-${thread.id}`,
            ),
          ),
      },
    );
  const restoreIt = () =>
    restore.mutate(thread.id, {
      onError: (error) =>
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.restore.failed" }),
            restoreIt,
            `archive-${thread.id}`,
          ),
        ),
    });
  const archiveIt = () => {
    archive.mutate(thread.id, {
      onSuccess: () =>
        toast({
          id: `archive-${thread.id}`,
          title: intl.formatMessage({ id: "chat.archived" }),
          action: { label: intl.formatMessage({ id: "chat.undo" }), onAction: restoreIt },
        }),
      onError: (error) =>
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.archive.failed" }),
            archiveIt,
            `archive-${thread.id}`,
          ),
        ),
    });
    void navigate({ to: "/" });
  };

  return (
    <ThreadHeader
      title={thread.title}
      members={
        thread.study_group_id === null ? undefined : <Members groupId={thread.study_group_id} />
      }
      canManage={me !== undefined && thread.creator_user_id === me.id}
      onRename={renameTo}
      onArchive={archiveIt}
    />
  );
}

/** The bar's header, by where the workspace is: a thread, Settings, or the new chat. */
function Header({ place }: { place: WorkspacePlace }) {
  const intl = useIntl();
  if (place.settings) return <ThreadHeader title={intl.formatMessage({ id: "settings.title" })} />;
  if (place.threadId === null) return <ThreadHeader newChat />;
  return <ThreadTitle place={{ ...place, threadId: place.threadId }} />;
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
      <SourcePanel
        title={citation.document_title}
        page={citation.page}
        quote={citation.quote}
        picture={
          picture.isPending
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
                  }
        }
      />
    ),
  };
}

/** New chat in the narrow bar's end, where the rail is a sheet. */
function NewChatButton({ place }: { place: WorkspacePlace }) {
  const intl = useIntl();
  const field = useComposerField();
  const renderLink = useRouterAnchor();
  const label = intl.formatMessage({ id: "rail.newChat" });
  const onNewChat = place.threadId === null && !place.settings;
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
  return (
    <WorkspaceFrame
      skipLink={<SkipLink />}
      rail={<WorkspaceRail place={place} onNavigate={closeRail} />}
      railOpen={railOpen}
      onRailOpenChange={setRailOpen}
      header={<Header place={place} />}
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
        <Frame>{children}</Frame>
      </ComposerFieldProvider>
    </OpenedHereContext>
  );
}
