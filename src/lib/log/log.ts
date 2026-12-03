import {
  configureSync,
  defaultConsoleFormatter,
  getConsoleSink,
  getLogger,
  type Logger,
} from "@logtape/logtape";
import {
  DEFAULT_REDACT_FIELDS,
  JWT_PATTERN,
  redactByField,
  redactByPattern,
} from "@logtape/redaction";

export type { Logger };

/**
 * Fields removed from every record before it reaches a sink (FRONTEND_TECH_STACK.md §3.16, §8.2):
 * LogTape's defaults (tokens, keys, secrets, authorization, credentials, emails and the rest) and
 * cookies.
 */
export const REDACTED_FIELDS = [...DEFAULT_REDACT_FIELDS, /cookie/i];

let configured = false;

/**
 * Sets up the logging facility once, before the app renders: the console from debug up in
 * development and from warning up in production, with token-named fields and any JWT-shaped string
 * removed (§3.16, §8.2 item 4). The Sentry sink joins when `src/lib/log` gains Sentry.
 */
export function configureLogging({ production }: { production: boolean }): void {
  if (configured) return;
  configured = true;
  const console = redactByField(
    getConsoleSink({ formatter: redactByPattern(defaultConsoleFormatter, [JWT_PATTERN]) }),
    REDACTED_FIELDS,
  );
  configureSync({
    sinks: { console },
    loggers: [
      { category: ["eulen"], sinks: ["console"], lowestLevel: production ? "warning" : "debug" },
      // LogTape's own warnings about its configuration.
      { category: ["logtape", "meta"], sinks: ["console"], lowestLevel: "warning" },
    ],
  });
}

/**
 * The logger for one part of the app, under the `eulen` category: `logger("api")` logs as
 * `eulen.api`. Never pass request or response objects, header maps, tokens or user content.
 */
export function logger(...category: string[]): Logger {
  return getLogger(["eulen", ...category]);
}
