import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createIntl } from "react-intl";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import { Recording } from "./Recording";
import { validateItemSearch } from "./search";
import { clock, isRecording } from "./time";

const ITEM = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e01";
const FIRST = "https://storage.test/first";
const RENEWED = "https://storage.test/renewed";

let address = FIRST;
let mime = "audio/mpeg";
const played = vi.fn<() => Promise<void>>(() => Promise.resolve());

function setup(startAt: number | null) {
  setDeviceLocale("en");
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  return render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <Recording itemId={ITEM} startAt={startAt} />
      </ApiProvider>
    </I18nProvider>,
  );
}

beforeEach(() => {
  address = FIRST;
  mime = "audio/mpeg";
  played.mockClear();
  Element.prototype.scrollIntoView = vi.fn<() => void>();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(played);
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input);
    return Promise.resolve(
      pathname.endsWith("/transcript")
        ? Response.json({
            passages: [
              { starts_at_seconds: 0, text: "Welcome to the lecture." },
              { starts_at_seconds: 95, text: "Demand falls as price rises." },
              { starts_at_seconds: 3725, text: "Questions?" },
            ],
          })
        : Response.json({
            id: ITEM,
            kind: "upload",
            title: "Lecture 4",
            ingest_status: "ready",
            mime,
            url: address,
          }),
    );
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const player = (container: HTMLElement) => {
  const element = container.querySelector<HTMLMediaElement>("audio, video");
  if (element === null) throw new Error("no player");
  return element;
};

describe("a recording", () => {
  it("opens at the moment cited, with the passage said then marked", async () => {
    const { container } = setup(100);
    const passage = (await screen.findByText("Demand falls as price rises.")).closest("li");
    expect(passage).toHaveAttribute("aria-current", "true");
    fireEvent.loadedMetadata(player(container));
    expect(player(container).currentTime).toBe(100);
    expect(played).not.toHaveBeenCalled();
  });

  it("plays any passage from where it is said, and follows what is being said", async () => {
    const { container } = setup(null);
    await userEvent.click(await screen.findByRole("button", { name: "Play from 1:02:05" }));
    expect(player(container).currentTime).toBe(3725);
    expect(played).toHaveBeenCalledTimes(1);
    player(container).currentTime = 96;
    fireEvent.timeUpdate(player(container));
    const current = screen
      .getAllByRole("listitem")
      .filter((passage) => passage.getAttribute("aria-current") === "true");
    expect(current).toHaveLength(1);
    expect(within(current[0] ?? document.body).getByText(/^Demand/)).toBeInTheDocument();
  });

  it("goes on from the same place when its address stops working, and says so when it cannot", async () => {
    const { container } = setup(null);
    await screen.findByText("Welcome to the lecture.");
    fireEvent.loadedMetadata(player(container));
    player(container).currentTime = 42;
    address = RENEWED;
    fireEvent.error(player(container));
    await waitFor(() => expect(player(container)).toHaveAttribute("src", RENEWED));
    player(container).currentTime = 0;
    fireEvent.loadedMetadata(player(container));
    expect(player(container).currentTime).toBe(42);
    // The renewed address fails too, and no other is given.
    await act(async () => {
      fireEvent.error(player(container));
      await Promise.resolve();
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("can’t play this recording");
    expect(screen.getByText("Welcome to the lecture.")).toBeInTheDocument();
  });

  it("gives a video its transcript as captions", async () => {
    mime = "video/mp4";
    const cues: { start: number; end: number; text: string }[] = [];
    vi.stubGlobal(
      "VTTCue",
      class {
        constructor(
          readonly start: number,
          readonly end: number,
          readonly text: string,
        ) {}
      },
    );
    // jsdom has no text tracks.
    Object.defineProperty(HTMLMediaElement.prototype, "addTextTrack", {
      configurable: true,
      value: () => ({
        mode: "disabled",
        addCue: (cue: (typeof cues)[number]) => cues.push(cue),
      }),
    });
    setup(null);
    await screen.findByText("Welcome to the lecture.");
    await waitFor(() => expect(cues).toHaveLength(3));
    expect(cues[0]).toMatchObject({ start: 0, end: 95, text: "Welcome to the lecture." });
  });
});

describe("a moment in a recording", () => {
  it("is written as a player writes it, in the interface's digits", () => {
    const en = createIntl({ locale: "en" });
    const ar = createIntl({ locale: "ar-JO-u-nu-arab" });
    expect(clock(en, 5)).toBe("0:05");
    expect(clock(en, 245.9)).toBe("4:05");
    expect(clock(en, 3723)).toBe("1:02:03");
    expect(clock(ar, 245)).toBe("٤:٠٥");
  });

  it("comes from the address only when it is one", () => {
    expect(validateItemSearch({ t: "95" })).toEqual({ t: 95 });
    expect(validateItemSearch({ t: -1 })).toEqual({});
    expect(validateItemSearch({ t: "soon" })).toEqual({});
    expect(validateItemSearch({})).toEqual({});
  });

  it("is only a recording's", () => {
    expect(isRecording("video/mp4")).toBe(true);
    expect(isRecording("application/pdf")).toBe(false);
    expect(isRecording(null)).toBe(false);
  });
});
