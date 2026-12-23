import { CircleHelp, CreditCard, LogOut, Moon, Settings, Sun } from "lucide-react";
import { useMemo } from "react";
import { useIntl } from "react-intl";
import { useNavigate } from "@tanstack/react-router";
import { ButtonLink, IconButton } from "../../components/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../../components/dropdown";
import { RailAccount } from "../../components/rail";
import { Tooltip } from "../../components/tooltip";
import { setAppearance, useAppearanceSetting } from "../../lib/appearance/appearance";
import { useMediaQuery } from "../../lib/layout/media";
import { cue } from "../../lib/sound/sound";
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
  const { makeTask } = useThreadHandOffs();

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

/**
 * The appearance, a press away (components/Rail.md §Account): from what is on screen now, light or dark,
 * to the other, kept on this device as the choice in Settings is. "Match this device" stays in Settings.
 */
function AppearanceShortcut() {
  const intl = useIntl();
  const { appearance } = useAppearanceSetting();
  const deviceDark = useMediaQuery("(prefers-color-scheme: dark)", false);
  const dark = appearance === "dark" || (appearance === "device" && deviceDark);
  const label = intl.formatMessage({ id: dark ? "rail.appearance.light" : "rail.appearance.dark" });
  return (
    <Tooltip label={label}>
      <IconButton
        variant="ghost"
        label={label}
        onClick={(event) => {
          // The press's own sound is the toggle's.
          event.preventDefault();
          cue("toggle", { direction: dark ? "back" : "forward" });
          setAppearance(dark ? "light" : "dark");
        }}
      >
        {dark ? <Sun strokeWidth={2} /> : <Moon strokeWidth={2} />}
      </IconButton>
    </Tooltip>
  );
}

/**
 * The account at the rail's foot: who is signed in, with their plan, Settings, help and Sign out in its menu;
 * and beside it the two things reached most often, the appearance and Settings, each a press away.
 */
export function Account({ onNavigate }: { onNavigate: () => void }) {
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const person = useMe().data;
  const name = person?.display_name ?? person?.email ?? intl.formatMessage({ id: "app.account" });
  return (
    <>
      <AccountMenu name={name} person={person} onNavigate={onNavigate} />
      <AppearanceShortcut />
      <Tooltip label={intl.formatMessage({ id: "app.settings" })}>
        <ButtonLink
          href="/settings"
          render={renderLink}
          variant="ghost"
          iconOnly
          aria-label={intl.formatMessage({ id: "app.settings" })}
          onClick={onNavigate}
        >
          <Settings strokeWidth={2} />
        </ButtonLink>
      </Tooltip>
    </>
  );
}

/** The account's capsule and its menu. */
function AccountMenu({
  name,
  person,
  onNavigate,
}: {
  name: string;
  person: ReturnType<typeof useMe>["data"];
  onNavigate: () => void;
}) {
  const intl = useIntl();
  const auth = useAuth();
  const navigate = useNavigate();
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
        <DropdownItem
          icon={<CircleHelp strokeWidth={2} />}
          onClick={() => {
            onNavigate();
            void navigate({ to: "/settings", hash: "help", hashScrollIntoView: false });
          }}
        >
          {intl.formatMessage({ id: "app.help" })}
        </DropdownItem>
        <DropdownSeparator />
        <DropdownItem icon={<LogOut strokeWidth={2} />} onClick={() => void auth.signOut()}>
          {intl.formatMessage({ id: "app.signOut" })}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}
