import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { AnnouncementSlot } = await import("./AnnouncementSlot");

const FIRST = {
  id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01",
  language: "en",
  title: "Sources now open beside the answer",
  body: "Select a citation to read the passage it came from.",
  published_at: "2026-12-03T09:00:00Z",
};
const SECOND = {
  id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a02",
  language: "ar",
  title: "البطاقات تنقلب الآن",
  body: null,
  published_at: "2026-12-02T09:00:00Z",
};

const fetchMock = vi.fn<typeof fetch>();
let listed: unknown[] = [FIRST, SECOND];
let dismissal: () => Response = () =>
  json(200, { announcement_id: FIRST.id, dismissed_at: "2026-12-03T10:00:00Z" });

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function dismissCalls() {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === "PUT");
}

beforeEach(() => {
  listed = [FIRST, SECOND];
  dismissal = () => json(200, { announcement_id: FIRST.id, dismissed_at: "2026-12-03T10:00:00Z" });
  fetchMock.mockImplementation((input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (init?.method === "GET" && url.endsWith("/v1/announcements")) {
      return Promise.resolve(json(200, listed));
    }
    if (init?.method === "PUT" && url.endsWith(`/v1/announcements/${FIRST.id}/dismissal`)) {
      return Promise.resolve(dismissal());
    }
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  onlineManager.setOnline(true);
});

function setup(queryClient: QueryClient = createQueryClient(), locale: "en" | "ar" = "en") {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  const view = render(
    <I18nProvider locale={locale}>
      <ApiProvider client={client} queryClient={queryClient}>
        <AnnouncementSlot />
        <a href="#library">Library</a>
      </ApiProvider>
    </I18nProvider>,
  );
  return { ...view, queryClient };
}

describe("AnnouncementSlot", () => {
  it("draws nothing until the backend answers, then the newest open announcement in its language", async () => {
    setup();
    expect(screen.queryByRole("region")).toBeNull();

    const region = await screen.findByRole("region", { name: FIRST.title });
    expect(screen.getByText(FIRST.title)).toHaveAttribute("lang", "en");
    expect(screen.getByText(FIRST.body)).toBeInTheDocument();
    // One notice per visit.
    expect(screen.queryByText(SECOND.title)).toBeNull();
    await waitFor(() => expect(region).toHaveAttribute("data-state", "open"));
  });

  it("writes an Arabic notice right to left, isolated, in the English interface", async () => {
    listed = [{ ...SECOND, body: "اقلب البطاقة لترى الإجابة." }];
    setup(createQueryClient(), "en");

    const title = await screen.findByText(SECOND.title);
    const body = screen.getByText("اقلب البطاقة لترى الإجابة.");
    for (const words of [title, body]) {
      expect(words).toHaveAttribute("lang", "ar");
      expect(words).toHaveAttribute("dir", "rtl");
      expect(words).toHaveClass("eulen-announcement-words");
    }
    // The close button stays in the interface's language.
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("writes an English notice left to right, isolated, in the Arabic interface", async () => {
    listed = [FIRST];
    setup(createQueryClient(), "ar");

    const title = await screen.findByText(FIRST.title);
    const body = screen.getByText(FIRST.body);
    for (const words of [title, body]) {
      expect(words).toHaveAttribute("lang", "en");
      expect(words).toHaveAttribute("dir", "ltr");
    }
    expect(screen.getByRole("button", { name: "إغلاق" })).toBeInTheDocument();
  });

  it("draws nothing when nothing is open", async () => {
    listed = [];
    setup();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("closes at once, moves focus on, and writes the dismissal in the background", async () => {
    const user = userEvent.setup();
    setup();
    const region = await screen.findByRole("region", { name: FIRST.title });
    await waitFor(() => expect(region).toHaveAttribute("data-state", "open"));

    screen.getByRole("button", { name: "Close" }).focus();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("link", { name: "Library" })).toHaveFocus();
    await waitFor(() => expect(dismissCalls()).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText(FIRST.title)).toBeNull());
    // The next notice does not take its place in this visit.
    expect(screen.queryByText(SECOND.title)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("never brings a closed card back in this session, even while the server still reports it open", async () => {
    const user = userEvent.setup();
    const pending: ((response: Response) => void)[] = [];
    fetchMock.mockImplementation((_input, init) => {
      if (init?.method === "PUT") {
        return new Promise((resolve) => {
          pending.push(resolve);
        });
      }
      return Promise.resolve(json(200, listed));
    });
    const { queryClient } = setup();
    await screen.findByRole("region", { name: FIRST.title });

    await user.click(screen.getByRole("button", { name: "Close" }));
    // A refetch before the write lands still lists it: it stays closed.
    await act(() => queryClient.refetchQueries({ queryKey: ["announcements", "open"] }));
    expect(screen.queryByText(FIRST.title)).toBeNull();

    pending[0]?.(json(200, { announcement_id: FIRST.id, dismissed_at: "2026-12-03T10:00:00Z" }));
    await act(() => queryClient.refetchQueries({ queryKey: ["announcements", "open"] }));
    expect(screen.queryByText(FIRST.title)).toBeNull();
  });

  it("retries a failed write in the background without reopening the card or showing an error", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(Math, "random").mockReturnValue(0);
    let failures = 4;
    dismissal = () => {
      if (failures > 0) {
        failures -= 1;
        return json(503, { error: { code: "provider_unavailable", message: null } });
      }
      return json(200, { announcement_id: FIRST.id, dismissed_at: "2026-12-03T10:00:00Z" });
    };
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    setup();
    await screen.findByRole("region", { name: FIRST.title });

    await user.click(screen.getByRole("button", { name: "Close" }));
    // The first round's three attempts, then a five-second wait before the next round.
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(dismissCalls()).toHaveLength(3);
    expect(screen.queryByText(FIRST.title)).toBeNull();

    await act(() => vi.advanceTimersByTimeAsync(5_000));
    await waitFor(() => expect(dismissCalls()).toHaveLength(5));
    expect(screen.queryByText(FIRST.title)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("waits for the connection to return before writing a dismissal made offline", async () => {
    const user = userEvent.setup();
    setup();
    await screen.findByRole("region", { name: FIRST.title });

    onlineManager.setOnline(false);
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByText(FIRST.title)).toBeNull());
    expect(dismissCalls()).toHaveLength(0);

    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(dismissCalls()).toHaveLength(1));
  });

  it("does not retry a dismissal the backend refuses outright", async () => {
    const user = userEvent.setup();
    dismissal = () => json(404, { error: { code: "not_found", message: null } });
    setup();
    await screen.findByRole("region", { name: FIRST.title });

    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(dismissCalls()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(dismissCalls()).toHaveLength(1);
    expect(screen.queryByText(FIRST.title)).toBeNull();
  });

  it("closes the card when the backend stops reporting it open, as after a close on another device", async () => {
    const { queryClient } = setup();
    await screen.findByRole("region", { name: FIRST.title });

    listed = [SECOND];
    await act(() => queryClient.refetchQueries({ queryKey: ["announcements", "open"] }));

    await waitFor(() => expect(screen.queryByText(FIRST.title)).toBeNull());
    expect(screen.queryByText(SECOND.title)).toBeNull();
    expect(dismissCalls()).toHaveLength(0);
  });

  it("keeps no record of a dismissal on the device", async () => {
    const user = userEvent.setup();
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const cookies = document.cookie;
    const openDatabase = vi.fn<typeof indexedDB.open>();
    vi.stubGlobal("indexedDB", { open: openDatabase });
    setup();
    await screen.findByRole("region", { name: FIRST.title });

    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(dismissCalls()).toHaveLength(1));

    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe(cookies);
    expect(openDatabase).not.toHaveBeenCalled();
  });
});
