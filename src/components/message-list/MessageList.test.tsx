import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { MessageList } = await import("./index");

beforeEach(() => {
  cue.mockClear();
  // jsdom lays nothing out: the scroller gets a view's size, so the virtualizer draws what is in it.
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(120);
});

afterEach(() => {
  vi.restoreAllMocks();
});

interface Line {
  id: string;
  author: "student" | "eulen";
  text: string;
}

const LINES: Line[] = [
  { id: "m1", author: "student", text: "What is osmosis?" },
  { id: "m2", author: "eulen", text: "Water moving across a membrane." },
];

function renderList(props: {
  items?: Line[];
  announcement?: string;
  hasOlder?: boolean;
}): ReturnType<typeof render> {
  const ui: ReactNode = (
    <I18nProvider locale="en">
      <MessageList
        items={props.items ?? LINES}
        getKey={(line) => line.id}
        getItemLabel={(line) => (line.author === "student" ? "Your message" : "Answer")}
        renderItem={(line) => <p>{line.text}</p>}
        hasOlder={props.hasOlder}
        announcement={props.announcement}
      />
    </I18nProvider>
  );
  return render(ui);
}

describe("MessageList", () => {
  it("is a named feed whose messages are articles with their place in it", () => {
    renderList({});
    expect(screen.getByRole("feed", { name: "Conversation" })).toBeInTheDocument();
    const articles = screen.getAllByRole("article");
    expect(articles.length).toBeGreaterThan(0);
    expect(articles[0]).toHaveAttribute("aria-posinset", "1");
    expect(articles[0]).toHaveAttribute("aria-setsize", "2");
    expect(articles[0]).toHaveAccessibleName("Your message");
  });

  it("does not know its length while earlier messages remain", () => {
    renderList({ hasOlder: true });
    expect(screen.getAllByRole("article")[0]).toHaveAttribute("aria-setsize", "-1");
  });

  it("holds one tab stop among its messages: the latest", () => {
    renderList({});
    const stops = screen.getAllByRole("article").filter((article) => article.tabIndex === 0);
    expect(stops).toHaveLength(1);
    expect(stops[0]).toHaveAttribute("aria-posinset", String(LINES.length));
  });

  it("says the caller's announcement politely, not the words as they stream", () => {
    renderList({ announcement: "Answer ready" });
    expect(screen.getByRole("status")).toHaveTextContent("Answer ready");
  });
});
