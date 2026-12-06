import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { ThreadListItem, ThreadListProps } from "./ThreadList";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { ThreadList, groupOf } = await import("./index");

const NOW = new Date("2026-12-06T15:00:00Z");
const DAY = 86_400_000;
const at = (daysAgo: number) => new Date(NOW.getTime() - daysAgo * DAY);

const THREADS: ThreadListItem[] = [
  { id: "t1", title: "Thermo HW 3", lastActivityAt: at(0), canManage: true, answering: true },
  { id: "t2", title: null, lastActivityAt: at(0.5), canManage: true },
  { id: "t3", title: "Cell Bio midterm", lastActivityAt: at(1), shared: true },
  { id: "t4", title: "Organic chemistry", lastActivityAt: at(5), canManage: true },
  { id: "t5", title: "Linear algebra", lastActivityAt: at(20), canManage: true },
  { id: "t6", title: "Essay outline", lastActivityAt: at(70), canManage: true },
];

beforeEach(() => {
  cue.mockClear();
  // jsdom lays nothing out: the scroller gets a view's size, so the virtualizer draws what is in it.
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(280);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(44);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function Harness(props: Partial<ThreadListProps> & { locale?: "en" | "ar" }) {
  const [items, setItems] = useState(props.items ?? THREADS);
  return (
    <I18nProvider locale={props.locale ?? "en"}>
      <ThreadList
        status="ready"
        currentId="t3"
        getHref={(id) => `/chat/${id}`}
        now={NOW}
        timeZone="UTC"
        {...props}
        items={items}
        onRename={(id, title) => {
          props.onRename?.(id, title);
          setItems((list) => list.map((item) => (item.id === id ? { ...item, title } : item)));
        }}
        onArchive={(id) => {
          props.onArchive?.(id);
          setItems((list) => list.filter((item) => item.id !== id));
        }}
      />
    </I18nProvider>
  );
}

/** A list that has more pages, showing `pages` of them: a page arriving is more threads. */
function Paged({ onLoadMore, pages }: { onLoadMore: () => void; pages: number }) {
  return (
    <I18nProvider locale="en">
      <ThreadList
        status="ready"
        items={THREADS.slice(0, 3 * pages)}
        getHref={(id) => `/chat/${id}`}
        now={NOW}
        timeZone="UTC"
        hasMore
        onLoadMore={onLoadMore}
        onRename={() => undefined}
        onArchive={() => undefined}
      />
    </I18nProvider>
  );
}

function renderIn(ui: ReactNode) {
  return render(ui);
}

describe("groupOf", () => {
  it("groups by the student's calendar day: today, yesterday, the previous 7 and 30 days, months", () => {
    expect(groupOf(at(0), NOW, "UTC").key).toBe("today");
    expect(groupOf(at(1), NOW, "UTC").key).toBe("yesterday");
    expect(groupOf(at(6), NOW, "UTC").key).toBe("week");
    expect(groupOf(at(25), NOW, "UTC").key).toBe("month");
    expect(groupOf(at(70), NOW, "UTC").key).toBe("older:2026-09");
  });

  it("reads the day in the student's own time zone", () => {
    // 23:30 UTC on the 5th is already the 6th in Riyadh (UTC+3): today there, yesterday in UTC.
    const late = new Date("2026-12-05T23:30:00Z");
    expect(groupOf(late, NOW, "Asia/Riyadh").key).toBe("today");
    expect(groupOf(late, NOW, "UTC").key).toBe("yesterday");
  });

  it("counts a moment ahead of the clock as today", () => {
    expect(groupOf(new Date(NOW.getTime() + 60_000), NOW, "UTC").key).toBe("today");
  });
});

describe("ThreadList", () => {
  it("lists threads as links under their groups, the current one marked", () => {
    renderIn(<Harness />);
    for (const name of ["Today", "Yesterday", "Previous 7 days", "Previous 30 days", "September"]) {
      expect(screen.getByRole("heading", { level: 3, name })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: /Cell Bio midterm/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: /Cell Bio midterm/ })).toHaveAttribute(
      "href",
      "/chat/t3",
    );
  });

  it("names an untitled thread as untitled, never with an invented title", () => {
    renderIn(<Harness />);
    expect(screen.getByRole("link", { name: "Untitled" })).toBeInTheDocument();
  });

  it("says in words which thread is answering and which is shared", () => {
    renderIn(<Harness />);
    expect(screen.getByRole("link", { name: "Thermo HW 3 Answering now" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Cell Bio midterm Shared with a study group" }),
    ).toBeInTheDocument();
  });

  it("offers Rename and Archive only on threads the reader created", () => {
    renderIn(<Harness />);
    expect(
      screen.getByRole("button", { name: "More options for Thermo HW 3" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "More options for Cell Bio midterm" }),
    ).not.toBeInTheDocument();
  });

  it("is one tab stop: the current thread; the arrows, Home and End move between threads", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <Harness />
        <button type="button">After the list</button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole("link", { name: /Cell Bio midterm/ })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Organic chemistry" })).toHaveFocus(),
    );
    await user.keyboard("{Home}");
    await waitFor(() => expect(screen.getByRole("link", { name: /Thermo HW 3/ })).toHaveFocus());
    await user.keyboard("{End}");
    await waitFor(() => expect(screen.getByRole("link", { name: "Essay outline" })).toHaveFocus());
    // Tab goes from the thread to its More button, then out of the list.
    await user.tab();
    expect(screen.getByRole("button", { name: "More options for Essay outline" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "After the list" })).toHaveFocus();
  });

  it("renames in place from the menu, saving on Enter, and returns focus to the thread", async () => {
    const user = userEvent.setup();
    const onRename = vi.fn<(id: string, title: string) => void>();
    renderIn(<Harness onRename={onRename} />);
    await user.click(screen.getByRole("button", { name: "More options for Organic chemistry" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename" }));
    const field = await screen.findByRole("textbox", { name: "Conversation title" });
    await waitFor(() => expect(field).toHaveFocus());
    await user.clear(field);
    await user.type(field, "Orgo final{Enter}");
    expect(onRename).toHaveBeenCalledWith("t4", "Orgo final");
    await waitFor(() => expect(screen.getByRole("link", { name: "Orgo final" })).toHaveFocus());
  });

  it("archives at once and gives focus to the thread that takes its place", async () => {
    const user = userEvent.setup();
    const onArchive = vi.fn<(id: string) => void>();
    renderIn(<Harness onArchive={onArchive} />);
    await user.click(screen.getByRole("button", { name: "More options for Organic chemistry" }));
    await user.click(await screen.findByRole("menuitem", { name: "Archive" }));
    expect(onArchive).toHaveBeenCalledWith("t4");
    expect(screen.queryByRole("link", { name: "Organic chemistry" })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("link", { name: "Linear algebra" })).toHaveFocus());
  });

  it("sounds `navigate`, subtle, when a thread is chosen, and reports the choice", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn<(id: string) => void>();
    renderIn(<Harness onNavigate={onNavigate} />);
    const link = screen.getByRole("link", { name: "Organic chemistry" });
    link.addEventListener("click", (event) => event.preventDefault());
    await user.click(link);
    expect(onNavigate).toHaveBeenCalledWith("t4");
    expect(cue).toHaveBeenCalledWith("navigate", { emphasis: "subtle", input: "mouse" });
  });

  it("names its groups in Arabic, with the plural and the digits Arabic needs", () => {
    renderIn(<Harness locale="ar" />);
    expect(screen.getByRole("heading", { name: "اليوم" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "أمس" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "آخر ٧ أيام" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "آخر ٣٠ يومًا" })).toBeInTheDocument();
  });

  it("asks for the next page as its end comes near, once until more threads arrive", async () => {
    const onLoadMore = vi.fn<() => void>();
    // The same list, given more threads: no remount, so only the arrival can ask again.
    const { rerender } = renderIn(<Paged onLoadMore={onLoadMore} pages={1} />);
    await waitFor(() => expect(onLoadMore).toHaveBeenCalledTimes(1));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    rerender(<Paged onLoadMore={onLoadMore} pages={2} />);
    await waitFor(() => expect(onLoadMore).toHaveBeenCalledTimes(2));
  });

  it("says when a later page failed, asks for nothing more on its own, and tries again on request", async () => {
    const user = userEvent.setup();
    const onLoadMore = vi.fn<() => void>();
    const onRetry = vi.fn<() => void>();
    renderIn(<Harness hasMore onLoadMore={onLoadMore} moreFailure={{ onRetry }} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Couldn’t load older conversations.");
    expect(onLoadMore).not.toHaveBeenCalled();
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("gives focus to the empty list's words when the last thread is archived", async () => {
    const user = userEvent.setup();
    renderIn(
      <Harness
        items={[{ id: "only", title: "Only one", lastActivityAt: at(0), canManage: true }]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "More options for Only one" }));
    await user.click(await screen.findByRole("menuitem", { name: "Archive" }));
    await waitFor(() =>
      expect(screen.getByText("Your conversations will appear here.")).toHaveFocus(),
    );
  });

  it("keeps focus where the student clicked when a rename ends by leaving the field", async () => {
    const user = userEvent.setup();
    const onRename = vi.fn<(id: string, title: string) => void>();
    renderIn(
      <>
        <Harness onRename={onRename} />
        <button type="button">Elsewhere</button>
      </>,
    );
    await user.click(screen.getByRole("button", { name: "More options for Organic chemistry" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename" }));
    const field = await screen.findByRole("textbox", { name: "Conversation title" });
    await waitFor(() => expect(field).toHaveFocus());
    await user.type(field, " II");
    await user.click(screen.getByRole("button", { name: "Elsewhere" }));
    expect(onRename).toHaveBeenCalledWith("t4", "Organic chemistry II");
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
  });

  it("does not report a choice for a link opened in another tab", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn<(id: string) => void>();
    renderIn(<Harness onNavigate={onNavigate} />);
    const link = screen.getByRole("link", { name: "Organic chemistry" });
    link.addEventListener("click", (event) => event.preventDefault());
    await user.keyboard("{Control>}");
    await user.click(link);
    await user.keyboard("{/Control}");
    expect(onNavigate).not.toHaveBeenCalled();
    expect(cue).not.toHaveBeenCalledWith("navigate", expect.anything());
  });

  it("does not ask for more while offline, and says why", () => {
    const onLoadMore = vi.fn<() => void>();
    renderIn(<Harness hasMore offline onLoadMore={onLoadMore} />);
    expect(onLoadMore).not.toHaveBeenCalled();
    expect(
      screen.getByText("You’re offline. Older conversations will load when you’re back online."),
    ).toBeInTheDocument();
  });

  it("holds its place while loading, and says so", () => {
    renderIn(<Harness status="loading" items={[]} />);
    expect(screen.getByText("Loading your conversations")).toBeInTheDocument();
  });

  it("says when the list could not load, with Try again and the reference", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn<() => void>();
    renderIn(<Harness status="failed" items={[]} failure={{ reference: "req_9", onRetry }} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Couldn’t load your conversations.");
    expect(alert).toHaveTextContent("req_9");
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("says where conversations will appear when there are none", () => {
    renderIn(<Harness items={[]} />);
    expect(screen.getByText("Your conversations will appear here.")).toBeInTheDocument();
  });
});
