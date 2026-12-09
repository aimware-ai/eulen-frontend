import { CreditCard, LogOut, Settings } from "lucide-react";
import { useMemo } from "react";
import { useIntl } from "react-intl";
import { useNavigate } from "@tanstack/react-router";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../../components/dropdown";
import { RailAccount } from "../../components/rail";
import { ThreadList, type ThreadListItem } from "../../components/thread-list";
import { ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useOnline } from "../../lib/network/online";
import { useAnsweringThreads, useThreads } from "../conversation";
import { PersonAvatar } from "../people/PersonAvatar";
import { useMe } from "../preferences/usePreferences";
import { useRouterAnchor } from "./anchor";
import type { WorkspacePlace } from "./routing";
import { useThreadActions, useThreadHandOffs } from "./threadActions";

/*
 * The rail's parts that wait for data or open a menu: loaded just after the workspace paints, in their
 * own chunk, so the list's virtualizer and the menus stay out of the first signed-in page's JavaScript
 * (FRONTEND_TECH_STACK.md §8.1 D). Until they arrive, the rail holds their places (`WorkspaceRail.tsx`).
 */

/** The student's threads in the rail: most recent activity first, renamed in place, archived with Undo. */
export function Threads({ place, onNavigate }: { place: WorkspacePlace; onNavigate: () => void }) {
  const threads = useThreads();
  const me = useMe().data;
  const answering = useAnsweringThreads();
  const online = useOnline();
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

  const { renameThread, archiveThread } = useThreadActions(place.threadId);
  const { askCouncil, makeTask } = useThreadHandOffs();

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
      onAskCouncil={askCouncil}
      onMakeTask={makeTask}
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
export function Account({ onNavigate }: { onNavigate: () => void }) {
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
          icon={<CreditCard strokeWidth={2} />}
          onClick={() => {
            onNavigate();
            void navigate({ to: "/plan" });
          }}
        >
          {intl.formatMessage({ id: "app.plan" })}
        </DropdownItem>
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
