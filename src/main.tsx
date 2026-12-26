import { RouterProvider } from "@tanstack/react-router";
import { StrictMode, startTransition } from "react";
import { createRoot } from "react-dom/client";
import { createApiClient } from "./lib/api";
import { AuthProvider, captureAuthRedirect, createAuth } from "./lib/auth";
import { deviceSignal } from "./lib/device-signal";
import { tellConsentRefused } from "./features/consent/refused";
import { loadLocaleData } from "./lib/i18n/locales";
import { currentLocale } from "./lib/i18n/preference";
import { firstScreenShown } from "./lib/idle";
import { configureLogging, logger, monitorRouter, resetMonitoringScope } from "./lib/log/log";
import { applyReducedMotion } from "./lib/motion/reduced-motion";
import { createAppRouter } from "./router";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/scroll.css";
import "./styles/text-direction.css";

// First, before anything can log, report or render: take the one-time values an auth redirect carries
// out of the address bar (FRONTEND_TECH_STACK.md §8.2, "One-time parameters").
captureAuthRedirect();

configureLogging({
  production: import.meta.env.PROD,
  monitoring: {
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.VITE_ENVIRONMENT,
    release: import.meta.env.VITE_RELEASE,
    tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE),
  },
});

const container = document.getElementById("root");
if (!container) {
  throw new Error("index.html must contain the #root element the app mounts into.");
}

// Before the first render, so nothing moves that the "Reduce motion" setting would hold still.
applyReducedMotion();

/**
 * Ends the current task, so the browser can paint and handle input before start-up goes on. The boot
 * skeleton is already on screen; run as one task, the sign-in client, the router and the first render
 * were the long tasks that made up most of the first screens' Total Blocking Time (FRONTEND_TECH_STACK.md
 * §8.1 B).
 */
function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

async function start(root: HTMLElement): Promise<void> {
  await nextTask();
  const auth = createAuth({ url: import.meta.env.VITE_AUTH_URL, origin: window.location.origin });
  // Whatever monitoring gathered while an account was signed in goes with it (§8.2, "Sign-out").
  auth.onSignOut(() => resetMonitoringScope());

  const api = createApiClient({
    baseUrl: import.meta.env.VITE_API_URL,
    tokens: auth.tokens,
    language: currentLocale,
    // Only until this device has seen the account set up: before that, the request may open the account.
    deviceSignal: async () => {
      const session = auth.session.getState();
      if (session.status !== "signed_in") return null;
      // The workspace holds this already; imported at the top, every signed-out page would load it too.
      const { lastRole } = await import("./features/preferences/last-role");
      return lastRole(session.userId) === null ? deviceSignal() : null;
    },
    onRefused: tellConsentRefused,
  });

  await nextTask();
  const router = createAppRouter({ context: { auth, api } });
  monitorRouter(router);
  // Work deferred until idle (monitoring, the toast stack) waits for the first screen too.
  const stopWatchingFirstScreen = router.subscribe("onRendered", () => {
    stopWatchingFirstScreen();
    firstScreenShown();
  });

  await nextTask();
  // The message formatter's first use of the browser's locale data, in a task of its own.
  loadLocaleData(currentLocale());

  await nextTask();
  // A transition: React renders the first screen in slices, yielding between them, instead of in one
  // task. The skeleton stays on screen until it commits.
  startTransition(() => {
    createRoot(root).render(
      <StrictMode>
        <AuthProvider auth={auth}>
          <RouterProvider router={router} />
        </AuthProvider>
      </StrictMode>,
    );
  });
}

start(container).catch((error: unknown) => {
  logger("app").error("Eulen could not start: {error}", { error });
  throw error;
});
