import {
  Bell,
  BookMarked,
  Building2,
  GalleryVerticalEnd,
  LayoutDashboard,
  LibraryBig,
  ListChecks,
  MessageSquare,
  PenLine,
  Search,
  Users,
} from "lucide-react";
import { lazy, Suspense } from "react";
import { useIntl } from "react-intl";
import { Placeholder } from "../../components/placeholder";
import { Rail, RailAccount } from "../../components/rail";
import { surfaceAccess, useCapabilities } from "../capabilities";
import { useUnreadCount } from "../notifications";
import { useRole } from "../preferences/last-role";
import { useMe } from "../preferences/usePreferences";
import { useStudyGroups } from "../study-groups/useStudyGroups";
import { HomeLink } from "../shell/FrameParts";
import { useRouterAnchor } from "./anchor";
import { useComposerField } from "./focus";
import type { WorkspacePlace } from "./routing";
import { SEARCH_SHORTCUT } from "./shortcut";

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
      group: "together",
      label: intl.formatMessage({ id: "groups.title" }),
      icon: <Users strokeWidth={2} />,
      href: "/groups",
      current: place.page === "groups",
    },
  ];
}

/**
 * Tasks in the rail (30-council-and-tasks.md K1): where the plan includes them, and while the account is
 * paused on a plan that does, so a student's tasks are still theirs to reach. On any other plan they are
 * absent, not greyed out (blueprint §4.6). Council is a mode of Chat, turned on in the composer (D40).
 */
function useMaxSurfaces(place: WorkspacePlace) {
  const intl = useIntl();
  const capabilities = useCapabilities().data;
  const tasks = surfaceAccess(capabilities, "agent_tasks");
  return tasks === "entitled" || tasks === "dormant"
    ? [
        {
          id: "tasks",
          group: "together",
          label: intl.formatMessage({ id: "tasks.title" }),
          icon: <ListChecks strokeWidth={2} />,
          href: "/tasks",
          current: place.page === "tasks",
        },
      ]
    : [];
}

/**
 * Courses in the rail, first of the material, since a course gathers the rest (46-courses.md §3): on
 * every plan, for those who study or teach them. A researcher does neither, so for them it is absent.
 */
function useCoursesSurface(place: WorkspacePlace) {
  const intl = useIntl();
  if (useRole() === "researcher") return [];
  return [
    {
      id: "courses",
      group: "material",
      label: intl.formatMessage({ id: "courses.title" }),
      icon: <BookMarked strokeWidth={2} />,
      href: "/courses",
      current: place.page === "courses",
    },
  ];
}

/**
 * Institution in the rail (36-institution.md §3): only for the account the backend names its
 * institution's admin, absent for everyone else (blueprint §4.6); last, after Notifications.
 */
function useInstitutionSurface(place: WorkspacePlace) {
  const intl = useIntl();
  if (useMe().data?.institution_admin !== true) return [];
  return [
    {
      id: "institution",
      group: "updates",
      label: intl.formatMessage({ id: "institution.title" }),
      icon: <Building2 strokeWidth={2} />,
      href: "/institution",
      current: place.page === "institution",
    },
  ];
}

/**
 * The Dashboard in the rail (33-dashboard.md D1): right after Chat, where the plan's `dashboard`
 * entitlement is basic or full. On Idle, and while a plan is paused, the backend has no dashboard to
 * give, so it is absent, not greyed out (blueprint §4.6).
 */
function useDashboardSurface(place: WorkspacePlace) {
  const intl = useIntl();
  const access = useCapabilities().data?.capabilities.dashboard;
  if (access === undefined || access === "none") return [];
  return [
    {
      id: "dashboard",
      group: "chat",
      label: intl.formatMessage({ id: "dashboard.title" }),
      icon: <LayoutDashboard strokeWidth={2} />,
      href: "/dashboard",
      current: place.page === "dashboard",
    },
  ];
}

/**
 * The workspace's rail (20-chat.md §5.1, components/Rail.md): New chat and Search; Chat and the
 * Dashboard; the Library, the Writer and Flashcards; Tasks and Study groups; Notifications and Institution.
 * The Dashboard, Tasks, Study groups and Institution only where the plan or the
 * account has them. Then the threads, and the account at the foot.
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
  const maxSurfaces = useMaxSurfaces(place);
  const institutionSurface = useInstitutionSurface(place);
  const dashboardSurface = useDashboardSurface(place);
  const coursesSurface = useCoursesSurface(place);
  const unread = useUnreadCount().data ?? 0;
  const onNewChat = place.threadId === null && place.page === null;
  return (
    <Rail
      home={<HomeLink wordmark />}
      newChatHref="/"
      onNewChat={(event) => {
        // Already on a new chat: its composer takes focus instead (20-chat.md §5.1), once the rail's
        // sheet, if it was open, has closed and handed focus back.
        if (onNewChat) {
          event.preventDefault();
          requestAnimationFrame(() => field.current?.focus());
        }
      }}
      // Grouped by what the student came to do, the most frequent first (components/Rail.md, Order):
      // finding a conversation, beside New chat; Chat and its overview; their own material; working with
      // Eulen and with others; what has happened since.
      surfaces={[
        {
          // Finding a conversation again: search, and from there the archived ones (20-chat.md §15).
          id: "search",
          group: "find",
          label: intl.formatMessage({ id: "rail.search" }),
          icon: <Search strokeWidth={2} />,
          href: "/search",
          shortcut: SEARCH_SHORTCUT,
          current: place.page === "search" || place.page === "archived",
        },
        {
          id: "chat",
          group: "chat",
          label: intl.formatMessage({ id: "chat.surface" }),
          icon: <MessageSquare strokeWidth={2} />,
          href: "/",
          current: place.page === null,
        },
        ...dashboardSurface,
        ...coursesSurface,
        {
          // On every plan: the backend gates nothing about the Library (25-library-architecture.md §3).
          id: "library",
          group: "material",
          label: intl.formatMessage({ id: "library.title" }),
          icon: <LibraryBig strokeWidth={2} />,
          href: "/library",
          current: place.page === "library",
        },
        {
          // On every plan: every plan has the document canvas (`writer`, 31-writer-architecture.md W1);
          // Chat, the Library and the Writer are the coequal surfaces (blueprint §4).
          id: "writer",
          group: "material",
          label: intl.formatMessage({ id: "writer.title" }),
          icon: <PenLine strokeWidth={2} />,
          href: "/writer",
          current: place.page === "writer",
        },
        {
          // On every plan, with no count (28-flashcards-architecture.md F1, F8): what is due is said on
          // the surface, when the student comes to study, never as pressure from every screen.
          id: "cards",
          group: "material",
          label: intl.formatMessage({ id: "cards.title" }),
          icon: <GalleryVerticalEnd strokeWidth={2} />,
          href: "/cards",
          current: place.page === "cards",
        },
        ...maxSurfaces,
        ...groupsSurface,
        {
          // On every plan: every plan can be told about its usage and billing (27-notifications.md §3).
          id: "notifications",
          group: "updates",
          label: intl.formatMessage({ id: "notifications.title" }),
          icon: <Bell strokeWidth={2} />,
          href: "/notifications",
          current: place.page === "notifications",
          badge: {
            count: unread,
            label: intl.formatMessage({ id: "notifications.newCount" }, { count: unread }),
          },
        },
        ...institutionSurface,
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
