import {
  createRootRouteWithContext,
  Outlet,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { lazy, type ReactNode, Suspense, useEffect, useState } from "react";
import { whenIdle } from "../lib/idle";
import { forgetKeyWhenSessionEnds } from "../features/institution/key";
import { ErrorScreen, NotFoundScreen } from "../features/shell/fallbacks";
import type { ApiClient } from "../lib/api";
import { type Auth, type SignOutCause, useAuth } from "../lib/auth";
import { I18nProvider } from "../lib/i18n/I18nProvider";
import { useLocale } from "../lib/i18n/preference";
import { SoundProvider } from "../lib/sound/sound";

/**
 * Toasts draw in their own chunk, loaded once the page is loaded and idle, keeping them out of the
 * initial JavaScript and off the first screen's critical path (FRONTEND_TECH_STACK.md §8.1 B, D). A
 * toast asked for sooner waits in the shared toast manager (`components/toast/toast.ts`) and shows as
 * soon as the stack is drawn.
 */
const Toaster = lazy(async () => ({
  default: (await import("../components/toast/Toaster")).Toaster,
}));

export interface RouterContext {
  auth: Auth;
  api: ApiClient;
}

/** The app's messages and formatting, in the language that applies now (`lib/i18n/preference.ts`). */
function Localized({ children }: { children: ReactNode }) {
  return <I18nProvider locale={useLocale()}>{children}</I18nProvider>;
}

/**
 * Moves the screens when the session changes, wherever the change came from: this tab, another tab, or
 * the server refusing a refresh. Each route's guard decides where the student belongs (`_app.tsx`,
 * `_public.*.tsx`), so a change only asks the router to check again. A sign-out the student asked for
 * in this tab goes to sign-in without a return address; one that ended on its own keeps the page, so
 * signing in again comes back to it.
 */
function useSessionNavigation() {
  const auth = useAuth();
  const router = useRouter();
  // A key waiting here belongs to whoever brought it, never to the next person to sign in (I17).
  useEffect(() => forgetKeyWhenSessionEnds(auth.session), [auth]);
  useEffect(() => {
    let cause: SignOutCause | null = null;
    const stopListening = auth.onSignOut((ended) => {
      cause = ended;
    });
    let previous = auth.session.getState();
    const unsubscribe = auth.session.subscribe((state) => {
      const changed =
        state.status !== previous.status ||
        (state.status === "signed_in" &&
          previous.status === "signed_in" &&
          state.userId !== previous.userId);
      previous = state;
      if (!changed) return;
      if (state.status === "signed_out" && cause === "requested") {
        cause = null;
        void router.navigate({ to: "/sign-in", replace: true });
        return;
      }
      cause = null;
      void router.invalidate();
    });
    return () => {
      stopListening();
      unsubscribe();
    };
  }, [auth, router]);
}

/** What every screen of the app shares: sounds, its language, toasts, and following the session. */
function AppProviders({ children }: { children: ReactNode }) {
  useSessionNavigation();
  const [idle, setIdle] = useState(false);
  useEffect(() => whenIdle(() => setIdle(true)), []);
  return (
    <SoundProvider>
      <Localized>
        {children}
        {idle ? (
          <Suspense fallback={null}>
            <Toaster />
          </Suspense>
        ) : null}
      </Localized>
    </SoundProvider>
  );
}

function isPreview(pathname: string): boolean {
  return (
    import.meta.env.VITE_DESIGN_PREVIEW === "true" &&
    (pathname === "/preview" || pathname.startsWith("/preview/"))
  );
}

/**
 * The root of every screen. The design playground (`/preview`, development and design-preview builds
 * only) brings its own language, sounds and toasts for the settings it previews, so it is left bare.
 */
function Root() {
  const preview = useRouterState({ select: (state) => isPreview(state.location.pathname) });
  if (preview) return <Outlet />;
  return (
    <AppProviders>
      <Outlet />
    </AppProviders>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: Root,
  notFoundComponent: () => (
    <Localized>
      <NotFoundScreen />
    </Localized>
  ),
  errorComponent: ({ error }) => (
    <Localized>
      <ErrorScreen error={error} />
    </Localized>
  ),
});
