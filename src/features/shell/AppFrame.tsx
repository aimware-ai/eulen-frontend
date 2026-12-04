import { Outlet } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { AnnouncementSlot } from "../announcements/AnnouncementSlot";
import { HomeLink, SkipLink } from "./FrameParts";

/**
 * The account menu loads just after the frame paints, in its own chunk, so the menu primitives stay out
 * of the initial JavaScript (FRONTEND_TECH_STACK.md §8.1 D). Until it arrives, the bar keeps its place
 * for it, empty, so nothing shifts when it appears.
 */
const AccountMenu = lazy(async () => ({ default: (await import("./AccountMenu")).AccountMenu }));

/** The signed-in frame: the mark home and the account menu above the page, announcements in a corner. */
export function AppFrame() {
  return (
    <div className="eulen-frame">
      <SkipLink />
      <header className="eulen-frame-bar">
        <HomeLink />
        <Suspense fallback={<span className="eulen-frame-control" aria-hidden="true" />}>
          <AccountMenu />
        </Suspense>
      </header>
      <main className="eulen-frame-main" id="main" tabIndex={-1} data-kind="app">
        <Outlet />
      </main>
      <div className="eulen-frame-corner">
        <AnnouncementSlot floating />
      </div>
    </div>
  );
}
