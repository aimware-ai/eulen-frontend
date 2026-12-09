import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { ATTEMPTS } from "../../lib/api/retry";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));
const toast = vi.fn<(input: { id: string; title: string; action?: { label: string } }) => string>();
vi.mock("../../components/toast/toast", () => ({ toast }));

const { NotificationsStream } = await import("./NotificationsStream");

function row(id: string, createdAt: string, days: number) {
  return {
    id,
    category: "streak_milestone",
    payload: { days },
    read_at: null,
    created_at: createdAt,
    thread_id: null,
  };
}

const A = row("0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a0a", "2026-12-09T10:00:00Z", 7);
const B = {
  ...row("0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a0b", "2026-12-09T10:05:00Z", 0),
  category: "usage_window",
  payload: { pool: "general", window: "5h", reset: false, windows: ["5h"] },
};
const C = row("0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a0c", "2026-12-09T10:06:00Z", 30);

const fetchMock = vi.fn<typeof fetch>();
let listed: () => Response;
let write: (text: string) => void = () => undefined;

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** An event stream the test writes to. */
function eventStream(): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      write = (text) => controller.enqueue(encoder.encode(text));
    },
  });
  return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

let sequence = 0;
/** One `notification` event for a row, as `chat/streaming.py` writes it. */
function arrive(notification: { id: string; category: string; payload: object }) {
  sequence += 1;
  write(
    `event: notification\nid: ${sequence}-0\ndata: ${JSON.stringify({
      id: notification.id,
      category: notification.category,
      payload: notification.payload,
    })}\n\n`,
  );
}

let streams = 0;

beforeEach(() => {
  streams = 0;
  listed = () => json(200, [A]);
  fetchMock.mockImplementation((input) => {
    const url = urlOf(input);
    if (url.endsWith("/v1/events")) {
      streams += 1;
      return Promise.resolve(eventStream());
    }
    if (url.includes("/v1/notifications?")) return Promise.resolve(listed());
    if (url.endsWith("/v1/notifications/unread-count")) {
      return Promise.resolve(json(200, { count: 1 }));
    }
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  cue.mockReset();
  toast.mockReset();
});

function setup(path = "/") {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  const router = createRouter({
    routeTree: createRootRoute({ component: NotificationsStream }),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
}

/** Lets the stream's reads and the list's refresh settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

function listReads() {
  return fetchMock.mock.calls.filter(([input]) => urlOf(input).includes("/v1/notifications?"));
}

describe("NotificationsStream", () => {
  it("does not say what the stream replays, and says what is new once, with one action", async () => {
    setup();
    await waitFor(() => expect(streams).toBe(1));
    await waitFor(() => expect(listReads()).toHaveLength(1));
    arrive(A);
    await waitFor(() => expect(listReads()).toHaveLength(2));
    await settle();
    expect(toast).not.toHaveBeenCalled();

    listed = () => json(200, [B, A]);
    arrive(B);
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    expect(toast.mock.calls[0]?.[0]).toMatchObject({
      id: `notification:${B.id}`,
      title: "You’re close to the end of your messages",
      action: { label: "Open" },
    });
    expect(cue).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("ready");
  });

  it("says each of two that arrive together, oldest first, with one sound", async () => {
    setup();
    await waitFor(() => expect(listReads()).toHaveLength(1));
    listed = () => json(200, [C, B, A]);
    arrive(B);
    arrive(C);
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(2));
    await settle();
    expect(toast).toHaveBeenCalledTimes(2);
    expect(toast.mock.calls.map(([input]) => input.id)).toEqual([
      `notification:${B.id}`,
      `notification:${C.id}`,
    ]);
    // A row with nowhere to lead offers the page itself.
    expect(toast.mock.calls[1]?.[0].action?.label).toBe("See notifications");
    expect(cue).toHaveBeenCalledTimes(1);
  });

  it("leaves an arrival on the notifications page to the page", async () => {
    setup("/notifications");
    await waitFor(() => expect(listReads()).toHaveLength(1));
    listed = () => json(200, [B, A]);
    arrive(B);
    await waitFor(() => expect(listReads()).toHaveLength(2));
    await settle();
    expect(toast).not.toHaveBeenCalled();
  });

  it("follows the stream even when the list could not be read first", async () => {
    // Retries wait a random share of their backoff; none, here.
    vi.spyOn(Math, "random").mockReturnValue(0);
    listed = () => json(500, { error: { code: "internal", message: null } });
    setup();
    await waitFor(() => expect(streams).toBe(1));
    // The client retries a 500: the list has not failed until its last attempt has.
    await waitFor(() => expect(listReads()).toHaveLength(ATTEMPTS));
    await settle();
    // The first arrival sets what the tab knows: it cannot be told from a replay.
    listed = () => json(200, [A]);
    arrive(A);
    await waitFor(() => expect(listReads()).toHaveLength(ATTEMPTS + 1));
    await settle();
    expect(toast).not.toHaveBeenCalled();
    listed = () => json(200, [B, A]);
    arrive(B);
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
  });
});
