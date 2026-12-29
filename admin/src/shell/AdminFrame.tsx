import { Outlet, useLocation, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Landmark, LogOut, Megaphone, UserRound } from "lucide-react";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Avatar } from "../../../src/components/avatar";
import { EulenMark, EulenWordmark } from "../../../src/components/brand";
import { LinkButton } from "../../../src/components/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "../../../src/components/dropdown";
import { Rail, RailAccount, type RailSurface } from "../../../src/components/rail";
import { WorkspaceFrame } from "../../../src/components/workspace-frame";
import { RouterAnchor, useRouterAnchor } from "../../../src/features/chat/anchor";
import { AppearanceShortcut } from "../../../src/features/shell/AppearanceShortcut";
import { SkipLink } from "../../../src/features/shell/FrameParts";
import { setRailChoice, useRailChoice } from "../../../src/lib/layout/rail";
import { AnnounceProvider } from "../components/announce";
import { mayLeave } from "../components/leaving";
import { MoodProvider } from "../components/perch";
import { failureText } from "../components/act-form";
import { toPageStart } from "../components/page-start";
import { AdminError, type Session, signOut } from "../lib/api";
import type { AdminMessageId } from "../lib/messages";
import { leaveSession } from "../lib/queries";
import { useT } from "../lib/t";
import "../../../src/components/thread-header/thread-header.css";
import "./frame.css";

const SURFACES = [
  { id: "accounts", icon: <UserRound strokeWidth={2} />, title: "accounts.title" },
  { id: "institutions", icon: <Landmark strokeWidth={2} />, title: "institutions.title" },
  { id: "announcements", icon: <Megaphone strokeWidth={2} />, title: "notices.title" },
] as const satisfies readonly { id: string; icon: ReactNode; title: AdminMessageId }[];

/**
 * The workspace the student's app has, holding the staff's three places (docs/design/56-admin.md §2):
 * the same rail, bar and account, so nothing about where things are has to be learned twice.
 */
export function AdminFrame({ session }: { session: Session }) {
  const t = useT();
  const { pathname } = useLocation();
  const [railOpen, setRailOpen] = useState(false);
  const railChoice = useRailChoice();
  const renderLink = useRouterAnchor();
  const [, place = "accounts", rest] = pathname.split("/");
  const surface = SURFACES.find(({ id }) => id === place) ?? SURFACES[0];
  const title = t(surface.title);
  // The page on screen, which follows the address once what it needs has loaded.
  const shown = useRouterState({
    select: (state) => state.resolvedLocation?.pathname ?? state.location.pathname,
  });
  const visitedRef = useRef(false);
  useEffect(() => {
    document.title = t("app.documentTitle", { page: title });
  }, [t, title]);

  const surfaces: RailSurface[] = SURFACES.map(({ id, icon, title: name }) => ({
    id,
    icon,
    label: t(name),
    href: `/${id}`,
    current: id === surface.id,
  }));

  return (
    <MoodProvider>
      <AnnounceProvider>
        <WorkspaceFrame
          fillsWindow
          skipLink={<SkipLink />}
          railOpen={railOpen}
          onRailOpenChange={setRailOpen}
          railCollapsed={railChoice === "collapsed"}
          onRailCollapsedChange={(collapsed) => setRailChoice(collapsed ? "collapsed" : "open")}
          rail={
            <Rail
              home={
                <RouterAnchor
                  href="/accounts"
                  className="eulen-frame-home admin-home"
                  aria-label={t("app.home")}
                >
                  <EulenMark />
                  <EulenWordmark /> <span className="admin-home-place">{t("app.place")}</span>
                </RouterAnchor>
              }
              surfaces={surfaces}
              renderLink={renderLink}
              onNavigate={() => setRailOpen(false)}
              account={<StaffAccount session={session} />}
            />
          }
          header={
            <div className="eulen-thread-header">
              {rest === undefined || rest === "" ? (
                <h1 className="eulen-thread-header-title" tabIndex={-1}>
                  {title}
                </h1>
              ) : (
                <LinkButton
                  href={`/${surface.id}`}
                  render={renderLink}
                  leadingIcon={<ArrowLeft strokeWidth={2} />}
                >
                  {title}
                </LinkButton>
              )}
            </div>
          }
        >
          <div className="admin-scroll" key={shown}>
            <Outlet />
            <PageStart visitedRef={visitedRef} />
          </div>
        </WorkspaceFrame>
      </AnnounceProvider>
    </MoodProvider>
  );
}

/**
 * Another page's heading takes the keyboard, so it is read out, unless the page has a place of its own to
 * start. The first page of a visit is announced by the browser itself.
 */
function PageStart({ visitedRef }: { visitedRef: RefObject<boolean> }) {
  useLayoutEffect(() => {
    if (visitedRef.current && document.activeElement?.closest(".admin-scroll") == null)
      toPageStart();
    visitedRef.current = true;
  }, [visitedRef]);
  return null;
}

/** Who is signed in, and signing out, where the student's app has them. */
function StaffAccount({ session }: { session: Session }) {
  const t = useT();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<string | null>(null);
  async function leave() {
    setFailure(null);
    if (!(await mayLeave())) return;
    try {
      await signOut();
    } catch (error) {
      const unanswered = error instanceof AdminError && error.kind === "no_answer";
      setFailure(unanswered ? t("app.signOut.noAnswer") : failureText(t, error));
      return;
    }
    leaveSession(queryClient);
  }
  return (
    <>
      <Dropdown>
        <DropdownTrigger
          render={
            <RailAccount avatar={<Avatar name={session.email} size="sm" />} name={session.email} />
          }
        >
          {null}
        </DropdownTrigger>
        <DropdownContent side="top" align="start">
          <p className="eulen-account-who">
            <span className="eulen-account-email" dir="ltr">
              {session.email}
            </span>
          </p>
          <DropdownItem icon={<LogOut strokeWidth={2} />} onClick={() => void leave()}>
            {t("app.signOut")}
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
      <AppearanceShortcut />
      {failure === null ? null : (
        <p className="admin-signout-failure" role="alert">
          {failure}
        </p>
      )}
    </>
  );
}
