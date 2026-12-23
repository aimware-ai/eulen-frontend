import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createIntl } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOCALES, type Locale } from "../../lib/i18n/locales";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { MESSAGES } from "../../lib/i18n/messages";
import { setDeviceLocale } from "../../lib/i18n/preference";
import type { RecapFacts } from "./api";
import { DashboardI18n } from "./DashboardI18n";
import { DASHBOARD_MESSAGES } from "./messages";
import {
  CARD_SIZE,
  type CardCanvas,
  cardFacts,
  cardText,
  cardWords,
  drawCard,
  weekWords,
} from "./recap-card";

const saveBlob = vi.fn<(blob: Blob, name: string) => void>();
vi.mock("../../lib/save-blob", () => ({
  saveBlob: (blob: Blob, name: string) => saveBlob(blob, name),
}));
vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { ShareRecap } = await import("./ShareRecap");

const FACTS: RecapFacts = {
  week_start: "2026-11-30",
  week_end: "2026-12-06",
  days_studied: 4,
  turns: 23,
  cards_reviewed: 48,
  pages_read: 31,
  streak_days: 12,
  milestones: [7],
  topics: ["PRIVATE conversation title"],
  task_results: ["PRIVATE task"],
  courses: ["PRIVATE course"],
};

function wordsIn(locale: Locale, facts: RecapFacts = FACTS) {
  const intl = createIntl({
    locale: LOCALES[locale].intlLocale,
    messages: { ...MESSAGES[locale], ...DASHBOARD_MESSAGES[locale] },
  });
  return cardWords(intl, cardFacts(facts), weekWords(intl, facts.week_start, facts.week_end));
}

/** A canvas's context that keeps what it was asked to write, and where. */
function recorder(width = 100) {
  const written: { text: string; x: number; font: string }[] = [];
  const context: CardCanvas = {
    font: "",
    direction: "ltr",
    fillStyle: "",
    textAlign: "start",
    textBaseline: "alphabetic",
    fillRect: vi.fn<() => void>(),
    measureText: () => ({ width }),
    fillText(text: string, x: number) {
      written.push({ text, x, font: this.font });
    },
  };
  return { written, context };
}

const STYLE = {
  family: "Inter",
  wordmark: "Newsreader",
  ink: "#111",
  quiet: "#555",
  ground: "#fff",
  direction: "ltr" as const,
};

describe("the card a week is shared as", () => {
  it("holds the week's dates and counts and never a title, a course, a task or the summary", () => {
    const { written, context } = recorder();
    drawCard(context, wordsIn("en"), STYLE);
    const text = written.map((line) => line.text);
    expect(text).toEqual([
      "My study week",
      weekWords(createIntl({ locale: "en" }), "2026-11-30", "2026-12-06"),
      "4 of 7",
      "Days studied",
      "12 days in a row",
      "In a row at the week’s end",
      "23",
      "Messages answered",
      "48",
      "Flashcards reviewed",
      "31",
      "Pages read",
      "7 days in a row",
      "Milestones",
      "Eulen",
    ]);
    expect(Object.keys(cardFacts(FACTS))).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/topics|task_results|courses|summary/)]),
    );
    expect(cardText(wordsIn("en"))).not.toContain("PRIVATE");
  });

  it("leaves out what the week had none of", () => {
    const quiet = { ...FACTS, turns: 0, cards_reviewed: 0, streak_days: 0, milestones: [] };
    expect(wordsIn("en", quiet).figures.map((figure) => figure.label)).toEqual([
      "Days studied",
      "Pages read",
    ]);
  });

  it("fills from the right in Arabic, in Arabic's digits and plurals", () => {
    const { written, context } = recorder();
    drawCard(context, wordsIn("ar"), { ...STYLE, direction: "rtl" });
    expect(written[0]).toMatchObject({ text: "أسبوعي الدراسي", x: CARD_SIZE - 96 });
    expect(written.map((line) => line.text)).toContain("١٢ يومًا على التوالي");
  });

  it("sets words too long for their place smaller, inside it", () => {
    const { written, context } = recorder(2 * CARD_SIZE);
    drawCard(context, wordsIn("en"), STYLE);
    expect(written[0]?.font).toBe("600 32px Inter");
  });
});

/** A device whose own share sheet takes files. */
function device(share: (data: ShareData) => Promise<void>) {
  Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
  Object.defineProperty(navigator, "share", { configurable: true, value: share });
}

async function open() {
  render(
    <I18nProvider locale="en">
      <DashboardI18n>
        <ShareRecap facts={FACTS} />
      </DashboardI18n>
    </I18nProvider>,
  );
  await userEvent.click(await screen.findByRole("button", { name: "Share this week" }));
}

/** jsdom draws nothing: a canvas whose context is `context`. */
function canvasDraws(context: CardCanvas | null) {
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: () => context,
  });
}

const getContext = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");

describe("ShareRecap", () => {
  const picture = new Blob(["png"], { type: "image/png" });

  beforeEach(() => {
    setDeviceLocale("en");
    canvasDraws(recorder().context);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(picture));
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { load: () => Promise.reject(new Error("offline")), ready: Promise.resolve() },
    });
  });

  afterEach(() => {
    if (getContext !== undefined) {
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", getContext);
    }
    Reflect.deleteProperty(document, "fonts");
    Reflect.deleteProperty(navigator, "canShare");
    Reflect.deleteProperty(navigator, "share");
    vi.restoreAllMocks();
    saveBlob.mockReset();
  });

  it("shows the picture, read as its words, and saves it where the device cannot share", async () => {
    await open();
    const shown = await screen.findByRole("img");
    expect(shown).toHaveAccessibleName(/My study week.*Days studied: 4 of 7/s);
    expect(shown).not.toHaveAccessibleName(/PRIVATE/);
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
    const save = screen.getByRole("button", { name: "Save image" });
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);
    expect(saveBlob).toHaveBeenCalledWith(expect.any(File), "eulen-week-2026-11-30.png");
  });

  it("hands the device the picture alone, with no words or address beside it", async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue();
    device(share);
    await open();
    await userEvent.click(await screen.findByRole("button", { name: "Share" }));
    expect(Object.keys(share.mock.calls[0]?.[0] ?? {})).toEqual(["files"]);
  });

  it("says a share that failed, and nothing when the student closed the device's own sheet", async () => {
    const share = vi
      .fn<(data: ShareData) => Promise<void>>()
      .mockRejectedValueOnce(new DOMException("closed", "AbortError"))
      .mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
    device(share);
    await open();
    const button = await screen.findByRole("button", { name: "Share" });
    await userEvent.click(button);
    expect(screen.queryByRole("alert")).toBeNull();
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("You can save it instead.");
  });

  it("says when the picture could not be made, and offers nothing to save", async () => {
    canvasDraws(null);
    await open();
    expect(await screen.findByRole("alert")).toHaveTextContent("I couldn’t make the picture.");
    expect(screen.getByRole("button", { name: "Save image" })).toBeDisabled();
  });
});
