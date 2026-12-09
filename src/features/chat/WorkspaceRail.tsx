import { Bell, GalleryVerticalEnd, LibraryBig, MessageSquare, Search, Users } from "lucide-react";
import { lazy, Suspense } from "react";
import { useIntl } from "react-intl";
import { Placeholder } from "../../components/placeholder";
import { Rail, RailAccount } from "../../components/rail";
import { useCapabilities } from "../capabilities";
import { useUnreadCount } from "../notifications";
import { useMe } from "../preferences/usePreferences";
import { useStudyGroups } from "../study-groups/useStudyGroups";
import { HomeLink } from "../shell/FrameParts";
import { useRouterAnchor } from "./anchor";
import { useComposerField } from "./focus";
import type { WorkspacePlace } from "./routing";

export { useRouterAnchor } from "./anchor";

const Threads = lazy(async () => ({ default: (await import("./RailParts")).Threads }));
const Account = lazy(async () => ({ default: (await import("./RailParts")).Account }));

/** The account's place while its menu loads: who is signed in, not yet pressable. */
function AccountHolder() {
  const intl = useIntl();
  const person = useMe().data;
  return (
    <RailAccount
      disabled
      avatar={<span aria-hidden="true" />}
      name={person?.display_name ?? person?.email ?? intl.formatMessage({ id: "app.account" })}
    />
  );
}

/**
 * Study groups in the rail (24-study-groups.md G10): for a plan that joins groups, and for anyone who
 * has some, so a member whose plan paused them still finds them and can leave.
 */
function useGroupsSurface(place: WorkspacePlace) {
  const intl = useIntl();
  const capabilities = useCapabilities().data;
  const groups = useStudyGroups().data;
  const shown =
    capabilities?.capabilities.study_group_membership === true ||
    (groups !== undefined && groups.length > 0);
  if (!shown) return [];
  return [
    {
      id: "groups",
      label: intl.formatMessage({ id: "groups.title" }),
      icon: <Users strokeWidth={2} />,
      href: "/groups",
      current: place.page === "groups",
    },
  ];
}

/**
 * The workspace's rail (20-chat.md §5.1): New chat, the surfaces that are built (Chat, the Library,
 * Flashcards, and Study groups by the plan's entitlements; the others join as each is), the threads, and
 * the account at the foot.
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
  const groupsSurface = useGroupsSurface(place);
  const unread = useUnreadCount().data ?? 0;
  const onNewChat = place.threadId === null && place.page === null;
  return (
    <Rail
      home={<HomeLink />}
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
          current: place.page === null,
        },
        {
          // Finding a conversation again: search, and from there the archived ones (20-chat.md §15).
          id: "search",
          label: intl.formatMessage({ id: "rail.search" }),
          icon: <Search strokeWidth={2} />,
          href: "/search",
          current: place.page === "search" || place.page === "archived",
        },
        {
          // On every plan: the backend gates nothing about the Library (25-library-architecture.md §3).
          id: "library",
          label: intl.formatMessage({ id: "library.title" }),
          icon: <LibraryBig strokeWidth={2} />,
          href: "/library",
          current: place.page === "library",
        },
        {
          // On every plan, with no count (28-flashcards-architecture.md F1, F8): what is due is said on
          // the surface, when the student comes to study, never as pressure from every screen.
          id: "cards",
          label: intl.formatMessage({ id: "cards.title" }),
          icon: <GalleryVerticalEnd strokeWidth={2} />,
          href: "/cards",
          current: place.page === "cards",
        },
        ...groupsSurface,
        {
          // On every plan: every plan can be told about its usage and billing (27-notifications.md §3).
          id: "notifications",
          label: intl.formatMessage({ id: "notifications.title" }),
          icon: <Bell strokeWidth={2} />,
          href: "/notifications",
          current: place.page === "notifications",
          badge: {
            count: unread,
            label: intl.formatMessage({ id: "notifications.newCount" }, { count: unread }),
          },
        },
      ]}
      renderLink={renderLink}
      onNavigate={onNavigate}
      threads={
        <Suspense fallback={<Placeholder variant="lines" count={4} />}>
          <Threads place={place} onNavigate={onNavigate} />
        </Suspense>
      }
      account={
        <Suspense fallback={<AccountHolder />}>
          <Account onNavigate={onNavigate} />
        </Suspense>
      }
    />
  );
}
