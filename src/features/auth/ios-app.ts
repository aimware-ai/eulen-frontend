/**
 * What the security check page tells the Eulen iOS app, which opens it in a web view
 * (docs/design/57-ios-security-check.md). A web view gives a page a channel only under a name its own
 * app registered, so nothing but the app that opened the page can hear it.
 */
export type SecurityCheckMessage =
  { type: "interaction" } | { type: "token"; token: string } | { type: "unavailable" };

const CHANNEL = "eulenSecurityCheck";

declare global {
  interface Window {
    webkit?: {
      messageHandlers?: Partial<
        Record<string, { postMessage(message: SecurityCheckMessage): void }>
      >;
    };
  }
}

/** The app's side of the channel, or null where the page is open in a browser. */
export function iosApp(): ((message: SecurityCheckMessage) => void) | null {
  const channel = window.webkit?.messageHandlers?.[CHANNEL];
  if (channel === undefined) return null;
  // WebKit's message handlers take the message alone: there is no window, so no origin to name.
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  return (message) => channel.postMessage(message);
}
