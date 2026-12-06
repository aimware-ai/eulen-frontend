import { useNavigate, useRouter } from "@tanstack/react-router";
import type { useRender } from "@base-ui/react/use-render";
import { LogOut, MessageSquare, Settings } from "lucide-react";
import { type ComponentPropsWithRef, useMemo } from "react";
import { useIntl } from "react-intl";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../../components/dropdown";
import { Rail, RailAccount } from "../../components/rail";
import { ThreadList, type ThreadListItem } from "../../components/thread-list";
import { toast } from "../../components/toast/toast";
import { ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { isPlainClick } from "../../lib/layout/click";
import { useOnline } from "../../lib/network/online";
import {
  useAnsweringThreads,
  useArchiveThread,
  useRenameThread,
  useRestoreThread,
  useThreads,
} from "../conversation";
import { PersonAvatar } from "../people/PersonAvatar";
import { useMe } from "../preferences/usePreferences";
import { failureToast } from "./failures";
import { useComposerField } from "./focus";
import type { WorkspacePlace } from "./routing";

/**
 * A plain anchor that the router follows in place: the workspace's links keep their real `href` (so
 * they open in another tab as links do) and navigate without reloading the page on a plain click.
 */
function RouterAnchor({ href, onClick, children, ...props }: ComponentPropsWithRef<"a">) {
  const router = useRouter();
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || !isPlainClick(event) || href === undefined) return;
        event.preventDefault();
        void router.navigate({ href });
      }}
    >
      {children}
    </a>
  );
}

/** The router's anchor, as a component's `render` (Base UI merges the component's props into it). */
export function useRouterAnchor(): useRender.RenderProp {
  return useMemo(() => <RouterAnchor />, []);
}

/** The student's threads in the rail: most recent activity first, renamed in place, archived with Undo. */
function Threads({ place, onNavigate }: { place: WorkspacePlace; onNavigate: () => void }) {
  const intl = useIntl();
  const navigate = useNavigate();
  const threads = useThreads();
  const me = useMe().data;
  const answering = useAnsweringThreads();
  const online = useOnline();
  const rename = useRenameThread();
  const archive = useArchiveThread();
  const restore = useRestoreThread();
  const renderLink = useRouterAnchor();

  const items = useMemo<ThreadListItem[]>(() => {
    const seen = new Set<string>();
    const list: ThreadListItem[] = [];
    // A thread can move between pages as activity reorders them: each is listed once.
    for (const page of threads.data?.pages ?? []) {
      for (const thread of page.threads) {
        if (seen.has(thread.id)) continue;
        seen.add(thread.id);
        list.push({
          id: thread.id,
          title: thread.title,
          lastActivityAt: new Date(thread.last_activity_at),
          shared: thread.study_group_id !== null,
          answering: answering.has(thread.id),
          canManage: me !== undefined && thread.creator_user_id === me.id,
        });
      }
    }
    return list;
  }, [threads.data, answering, me]);

  const renameThread = (id: string, title: string) => {
    rename.mutate(
      { threadId: id, title },
      {
        onError: (error) =>
          toast(
            failureToast(
              error,
              intl,
              intl.formatMessage({ id: "chat.rename.failed" }),
              () => renameThread(id, title),
              `rename-${id}`,
            ),
          ),
      },
    );
  };

  const restoreThread = (id: string) => {
    restore.mutate(id, {
      onError: (error) =>
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.restore.failed" }),
            () => restoreThread(id),
            `archive-${id}`,
          ),
        ),
    });
  };

  const archiveThread = (id: string) => {
    archive.mutate(id, {
      onSuccess: () =>
        toast({
          id: `archive-${id}`,
          title: intl.formatMessage({ id: "chat.archived" }),
          action: {
            label: intl.formatMessage({ id: "chat.undo" }),
            onAction: () => restoreThread(id),
          },
        }),
      onError: (error) =>
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.archive.failed" }),
            () => archiveThread(id),
            `archive-${id}`,
          ),
        ),
    });
    // Archiving the open thread goes to the new chat (doc 19 §3).
    if (id === place.threadId) void navigate({ to: "/" });
  };

  const failure =
    threads.isError && threads.data === undefined
      ? {
          reference: threads.error instanceof ApiError ? threads.error.correlationId : null,
          onRetry: () => void threads.refetch(),
        }
      : undefined;

  return (
    <ThreadList
      items={items}
      status={
        threads.isPending
          ? "loading"
          : threads.isError && threads.data === undefined
            ? "failed"
            : "ready"
      }
      currentId={place.threadId}
      getHref={(id) => `/chat/${encodeURIComponent(id)}`}
      renderLink={renderLink}
      onNavigate={onNavigate}
      onRename={renameThread}
      onArchive={archiveThread}
      hasMore={threads.hasNextPage}
      loadingMore={threads.isFetchingNextPage}
      onLoadMore={() => {
        if (!threads.isFetchNextPageError) void threads.fetchNextPage();
      }}
      failure={failure}
      moreFailure={
        threads.isFetchNextPageError ? { onRetry: () => void threads.fetchNextPage() } : undefined
      }
      offline={!online}
    />
  );
}

/** The account at the rail's foot: who is signed in, Settings, and Sign out. */
function Account({ onNavigate }: { onNavigate: () => void }) {
  const intl = useIntl();
  const auth = useAuth();
  const navigate = useNavigate();
  const person = useMe().data;
  const name = person?.display_name ?? person?.email ?? intl.formatMessage({ id: "app.account" });
  return (
    <Dropdown>
      <DropdownTrigger
        render={
          <RailAccount
            avatar={
              person === undefined ? (
                <span aria-hidden="true" />
              ) : (
                <PersonAvatar
                  person={{
                    user_id: person.id,
                    display_name: person.display_name,
                    picture: person.picture,
                  }}
                  showPresence={false}
                  size="sm"
                />
              )
            }
            name={name}
          />
        }
      >
        {null}
      </DropdownTrigger>
      <DropdownContent side="top" align="start">
        {person === undefined ? null : (
          <p className="eulen-account-who">
            {person.display_name === null ? null : (
              <span className="eulen-account-name" dir="auto">
                {person.display_name}
              </span>
            )}
            <span className="eulen-account-email" dir="ltr">
              {person.email}
            </span>
          </p>
        )}
        <DropdownItem
          icon={<Settings strokeWidth={2} />}
          onClick={() => {
            onNavigate();
            void navigate({ to: "/settings" });
          }}
        >
          {intl.formatMessage({ id: "app.settings" })}
        </DropdownItem>
        <DropdownSeparator />
        <DropdownItem icon={<LogOut strokeWidth={2} />} onClick={() => void auth.signOut()}>
          {intl.formatMessage({ id: "app.signOut" })}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

/**
 * The workspace's rail (20-chat.md §5.1): New chat, the surfaces that are built (Chat; the others join
 * as each is, by the plan's entitlements), the threads, and the account at the foot.
 */
export function WorkspaceRail({
  place,
  onNavigate,
}: {
  place: WorkspacePlace;
  /** A choice was made: the rail's sheet closes. */
  onNavigate: () => void;
}) {
  const intl = useIntl();
  const field = useComposerField();
  const renderLink = useRouterAnchor();
  const onNewChat = place.threadId === null && !place.settings;
  return (
    <Rail
      newChatHref="/"
      onNewChat={(event) => {
        // Already on a new chat: its composer takes focus instead (20-chat.md §5.1), once the rail's
        // sheet, if it was open, has closed and handed focus back.
        if (onNewChat) {
          event.preventDefault();
          requestAnimationFrame(() => field.current?.focus());
        }
      }}
      surfaces={[
        {
          id: "chat",
          label: intl.formatMessage({ id: "chat.surface" }),
          icon: <MessageSquare strokeWidth={2} />,
          href: "/",
          current: !place.settings,
        },
      ]}
      renderLink={renderLink}
      onNavigate={onNavigate}
      threads={<Threads place={place} onNavigate={onNavigate} />}
      account={<Account onNavigate={onNavigate} />}
    />
  );
}
