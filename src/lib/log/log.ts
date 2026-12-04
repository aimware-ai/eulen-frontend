import {
  configureSync,
  defaultConsoleFormatter,
  getConsoleSink,
  getLogger,
  type Logger,
  type LogRecord,
  type Sink,
  withFilter,
} from "@logtape/logtape";
import {
  DEFAULT_REDACT_FIELDS,
  JWT_PATTERN,
  redactByField,
  redactByPattern,
} from "@logtape/redaction";
import { whenIdle } from "../idle";
import type { MonitoringOptions } from "./monitoring";

export type { Logger };
export type { MonitoringOptions };

/**
 * Fields removed from every record before it reaches a sink (FRONTEND_TECH_STACK.md §3.16, §8.2):
 * LogTape's defaults (tokens, keys, secrets, authorization, credentials, emails and the rest) and
 * cookies.
 */
export const REDACTED_FIELDS = [...DEFAULT_REDACT_FIELDS, /cookie/i];

/** How many errors are held for Sentry while it loads; beyond this, the oldest are dropped. */
const HELD = 50;

/** How long after the first screen Sentry waits to load, when no error has asked for it sooner. */
const MONITORING_DELAY_MS = 10_000;

function nothing(): void {
  // Monitoring is not waiting to start.
}

/** Starts loading Sentry at once; set while it is waiting, so an error does not wait with it. */
let loadMonitoringNow = nothing;

type Monitoring = typeof import("./monitoring");

/**
 * Sentry loads in its own chunk, out of the initial JavaScript (§8.1 D), and out of the page's load: 10 s
 * after the first screen has rendered and the page has gone idle, or at once when an error is logged or
 * thrown (§8.1 B, decided 2026-12-04: its code takes one long task to evaluate, and in the load phase
 * that task is Total Blocking Time). Until it arrives, error records and the page's uncaught errors are
 * held, then handed over, so none is lost.
 */
const pending = {
  records: [] as LogRecord[],
  errors: [] as unknown[],
  router: null as object | null,
  module: null as Monitoring | null,
  sink: null as Sink | null,
};

function holdError(event: ErrorEvent | PromiseRejectionEvent): void {
  if (pending.errors.length >= HELD) pending.errors.shift();
  pending.errors.push(event instanceof ErrorEvent ? (event.error ?? event.message) : event.reason);
  loadMonitoringNow();
}

/** The Sentry sink, or a holder for its records until Sentry has loaded. */
const sentry: Sink = (record) => {
  if (pending.sink !== null) {
    pending.sink(record);
    return;
  }
  if (pending.records.length >= HELD) pending.records.shift();
  pending.records.push(record);
  loadMonitoringNow();
};

function startMonitoring(options: MonitoringOptions): void {
  window.addEventListener("error", holdError);
  window.addEventListener("unhandledrejection", holdError);
  const stopHolding = () => {
    window.removeEventListener("error", holdError);
    window.removeEventListener("unhandledrejection", holdError);
  };
  let cancelWait = nothing;
  const load = () => {
    loadMonitoringNow = nothing;
    cancelWait();
    void import("./monitoring").then(
      (monitoring) => {
        stopHolding();
        if (!monitoring.configureMonitoring(options)) return;
        pending.module = monitoring;
        for (const error of pending.errors) monitoring.captureEarlyError(error);
        pending.errors = [];
        pending.sink = monitoring.sentrySink();
        for (const record of pending.records) pending.sink(record);
        pending.records = [];
        if (pending.router !== null) monitoring.monitorRouter(pending.router);
      },
      () => {
        // Without monitoring, the console still has every warning and error.
        stopHolding();
        pending.records = [];
        pending.errors = [];
        logger("log").warn("Error monitoring could not load");
      },
    );
  };
  loadMonitoringNow = load;
  cancelWait = whenIdle(() => {
    const timer = window.setTimeout(load, MONITORING_DELAY_MS);
    cancelWait = () => window.clearTimeout(timer);
  });
}

let configured = false;

/**
 * Sets up the logging facility once, before the app renders: the console from debug up in
 * development and from warning up in production, with token-named fields and any JWT-shaped string
 * removed (§3.16, §8.2 item 4). With `monitoring` (a Sentry DSN), errors also go to Sentry, through the
 * same field redaction and then Sentry's own scrubbers (`monitoring.ts`).
 */
export function configureLogging({
  production,
  monitoring,
}: {
  production: boolean;
  monitoring?: MonitoringOptions | undefined;
}): void {
  if (configured) return;
  configured = true;
  const monitored = monitoring !== undefined && monitoring.dsn !== "";
  const sinks: Record<string, Sink> = {
    console: redactByField(
      getConsoleSink({ formatter: redactByPattern(defaultConsoleFormatter, [JWT_PATTERN]) }),
      REDACTED_FIELDS,
    ),
  };
  // Errors only, as issues; warnings and below stay in the console (§3.16 "Sinks").
  if (monitored) sinks["sentry"] = withFilter(redactByField(sentry, REDACTED_FIELDS), "error");
  configureSync({
    sinks,
    loggers: [
      {
        category: ["eulen"],
        sinks: monitored ? ["console", "sentry"] : ["console"],
        lowestLevel: production ? "warning" : "debug",
      },
      // LogTape's own warnings about its configuration.
      { category: ["logtape", "meta"], sinks: ["console"], lowestLevel: "warning" },
    ],
  });
  if (monitored) startMonitoring(monitoring);
}

/**
 * Measures page loads and navigations by route, once monitoring is on, with parameterized names so no
 * identifier appears (§3.16 "Sampling").
 */
export function monitorRouter(router: object): void {
  if (pending.module !== null) pending.module.monitorRouter(router);
  else pending.router = router;
}

/** Forgets what monitoring gathered while an account was signed in (§8.2 item 3). */
export function resetMonitoringScope(): void {
  pending.records = [];
  pending.errors = [];
  pending.module?.resetMonitoringScope();
}

/**
 * The logger for one part of the app, under the `eulen` category: `logger("api")` logs as
 * `eulen.api`. Never pass request or response objects, header maps, tokens or user content.
 */
export function logger(...category: string[]): Logger {
  return getLogger(["eulen", ...category]);
}
