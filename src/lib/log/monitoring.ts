import { getSentrySink } from "@logtape/sentry";
import type { Sink } from "@logtape/logtape";
import {
  addIntegration,
  type Breadcrumb,
  captureException,
  type Event,
  getCurrentScope,
  getIsolationScope,
  init,
  tanstackRouterBrowserTracingIntegration,
} from "@sentry/react";
import { scrubInPlace, scrubText, withoutQuery } from "./scrub";

/**
 * Error monitoring with Sentry (FRONTEND_TECH_STACK.md §3.16), under the token-protection rules of
 * §8.2: every data-collection category off, no Session Replay, no trace headers on any request (the
 * backend's CORS allowlist has neither `sentry-trace` nor `baggage`), and every event, span and
 * breadcrumb scrubbed before it is sent. Only `src/lib/log` imports Sentry (§2.1 rule 6). This module
 * loads on its own, after the first render (`log.ts`), so Sentry is not part of the initial JavaScript.
 */

export interface MonitoringOptions {
  /** Sentry's DSN; empty turns monitoring off, as on the backend. */
  dsn: string;
  environment: string;
  release: string;
  /** The share of page loads whose Web Vitals are sent (0.1 in production, §8.1). */
  tracesSampleRate: number;
}

/** Breadcrumb fields kept: what happened and where, never what was sent or received. */
const BREADCRUMB_DATA = new Set(["method", "url", "status_code", "from", "to"]);

/** Scrubs an event or transaction in place and returns it, as `beforeSend` expects. */
export function scrubEvent<T extends Event>(event: T): T {
  // The page address only, without its query or fragment; no headers, cookies or body.
  if (event.request !== undefined) {
    event.request = event.request.url === undefined ? {} : { url: withoutQuery(event.request.url) };
  }
  delete event.user;
  scrubInPlace(event);
  return event;
}

/** Scrubs a streamed span in place: its name, its attributes, its links. */
export function scrubSpan<T extends object>(span: T): T {
  scrubInPlace(span);
  return span;
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  const copy: Breadcrumb = { ...breadcrumb };
  if (copy.message !== undefined) copy.message = scrubText(copy.message);
  if (copy.data !== undefined) {
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(copy.data)) {
      if (BREADCRUMB_DATA.has(key))
        data[key] = typeof value === "string" ? withoutQuery(scrubText(value)) : value;
    }
    copy.data = data;
  }
  return copy;
}

let enabled = false;

/** Starts Sentry when a DSN is configured. Returns whether it is on. */
export function configureMonitoring(options: MonitoringOptions): boolean {
  if (options.dsn === "") return false;
  init({
    dsn: options.dsn,
    environment: options.environment,
    release: options.release,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    },
    tracesSampleRate: options.tracesSampleRate,
    tracePropagationTargets: [],
    beforeSend: (event) => scrubEvent(event),
    // Sentry 11 sends performance data as streamed spans (`traceLifecycle: "stream"`, its default); each
    // passes here, as events do above. (`beforeSendTransaction` applies only to the older static mode.)
    beforeSendSpan: (span) => scrubSpan(span),
    beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
  });
  enabled = true;
  return true;
}

/**
 * Measures page loads and navigations by route, with parameterized names so no identifier appears
 * (§3.16 "Sampling"). Called once the router exists.
 */
export function monitorRouter(router: object): void {
  if (!enabled) return;
  addIntegration(tanstackRouterBrowserTracingIntegration(router));
}

/** Forgets everything gathered while an account was signed in: breadcrumbs, tags and context (§8.2 item 3). */
export function resetMonitoringScope(): void {
  if (!enabled) return;
  for (const scope of [getCurrentScope(), getIsolationScope()]) {
    scope.clearBreadcrumbs();
    scope.clearAttachments();
    scope.setUser(null);
  }
}

/** LogTape's Sentry sink: error records become issues; nothing goes to Sentry's Logs API. */
export function sentrySink(): Sink {
  return getSentrySink({ logs: { level: "fatal" } });
}

/** Reports an error the page raised before Sentry had loaded. */
export function captureEarlyError(error: unknown): void {
  captureException(error);
}
