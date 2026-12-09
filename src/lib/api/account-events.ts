import { logger } from "../log/log";

/**
 * The account's event stream (`GET /v1/events`), shared within a tab (28-council-and-tasks.md §7.3).
 * One connection per tab carries every account event: notifications, which `NotificationsStream` owns,
 * and Council's stages, which a Council page reads. The connection's owner hands each event it receives
 * to `publishAccountEvent`; a page that needs some kind of event listens here rather than opening a
 * second connection to the same stream.
 */

export interface AccountEvent {
  /** The SSE event's name: `notification`, `council_stage`, and any the backend adds. */
  event: string;
  /** Its `data`, as sent: JSON the listener parses and checks. */
  data: string;
}

type Listener = (event: AccountEvent) => void;

const log = logger("api", "account-events");

const listeners = new Set<Listener>();

/** Listens to every account event this tab receives; returns the function that stops listening. */
export function onAccountEvent(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Hands one event to every listener. A listener that throws does not keep the event from the others. */
export function publishAccountEvent(event: AccountEvent): void {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch (error) {
      // A listener's own fault: reported, never allowed to stop the stream or the other listeners.
      log.error("An account event's listener failed on {event}", { event: event.event, error });
    }
  }
}
