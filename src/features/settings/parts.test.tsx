import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: unknown) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { CHAPTERS } = await import("./chapters");
const { SettingsAddress, SettingsBlock, SettingsChapter, SettingsContents, useSettingsPlace } =
  await import("./parts");

/**
 * The page's composition (23-settings-account.md §3): its contents, its chapters and their parts, and
 * how a part the address names is brought into view and kept there.
 */

const scrollIntoView = vi.fn<(options?: ScrollIntoViewOptions) => void>();

/**
 * The observers made, each with the callback its part is kept in place by. A browser reports once as
 * observing starts and again at each change of size; here a test makes each report itself.
 */
const observers: { report: () => void; connected: boolean }[] = [];

/** The page's height, which jsdom does not lay out: what `offsetHeight` answers for the page. */
let pageHeight = 0;

/**
 * How far down its scrolling column a part lies, which jsdom does not lay out either: 0 is where
 * bringing it into view leaves it.
 */
let partTop = 0;

/** How far down the scrolling column stands, once a test has given it sizes (`columnPartWayDown`). */
let columnTop = 0;

beforeEach(() => {
  // jsdom lays nothing out: scrolling and sizes are stood in for, and their calls read.
  Element.prototype.scrollIntoView = scrollIntoView;
  pageHeight = 2000;
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains("eulen-settings") ? pageHeight : 0;
  });
  partTop = 0;
  columnTop = 1200;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const part = this.matches(".eulen-settings-chapter, section.eulen-settings-block");
    return new DOMRect(0, part ? partTop : 0, 0, 0);
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly entry: { report: () => void; connected: boolean };
      constructor(callback: () => void) {
        const entry = {
          report: () => {
            if (entry.connected) callback();
          },
          connected: false,
        };
        this.entry = entry;
        observers.push(entry);
      }
      observe() {
        this.entry.connected = true;
      }
      disconnect() {
        this.entry.connected = false;
      }
    },
  );
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  document.documentElement.removeAttribute("data-reduce-motion");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  scrollIntoView.mockReset();
  cue.mockReset();
  observers.length = 0;
});

function Page({
  locale = "en",
  hash = "",
  jumps = 0,
  children,
}: {
  locale?: Locale;
  hash?: string;
  jumps?: number;
  children: ReactNode;
}) {
  return (
    <I18nProvider locale={locale}>
      <Place hash={hash} jumps={jumps}>
        {children}
      </Place>
    </I18nProvider>
  );
}

/** The page as the Settings screen makes it: its place from the address, its scrolling column. */
function Place({ hash, jumps, children }: { hash: string; jumps: number; children: ReactNode }) {
  return (
    <SettingsAddress value={useSettingsPlace(hash, jumps)}>
      <div className="eulen-settings-page">
        <div className="eulen-settings">{children}</div>
      </div>
    </SettingsAddress>
  );
}

describe("Settings' contents", () => {
  it("lists the chapters in order, each a link to its place on the page", () => {
    render(
      <Page>
        <SettingsContents onJump={() => undefined} />
      </Page>,
    );
    // Named by the page's title, with no label of its own on the page: its links are all it shows.
    const contents = screen.getByRole("navigation", { name: "Settings" });
    expect(contents.textContent).toBe("01Profile02Eulen03Look and sound04Notifications05Account");
    const links = within(contents).getAllByRole("link");
    // Named by the chapter alone: the list numbers its items, and the numeral is only drawn.
    expect(links.map((link) => link.textContent)).toEqual([
      "01Profile",
      "02Eulen",
      "03Look and sound",
      "04Notifications",
      "05Account",
    ]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      CHAPTERS.map((chapter) => `/settings#${chapter.id}`),
    );
    expect(within(contents).getByRole("link", { name: "Look and sound" })).toBe(links[2]);
  });

  it("writes the numerals in Arabic's own digits", () => {
    render(
      <Page locale="ar">
        <SettingsContents onJump={() => undefined} />
      </Page>,
    );
    const links = within(screen.getByRole("navigation", { name: "الإعدادات" })).getAllByRole(
      "link",
    );
    expect(links[0]?.textContent).toBe("٠١الملف الشخصي");
    expect(links[4]?.textContent).toBe("٠٥الحساب");
  });

  it("takes the student to a chapter in place, and leaves a link opened another way alone", async () => {
    const onJump = vi.fn<(chapter: string) => void>();
    render(
      <Page>
        <SettingsContents onJump={onJump} />
      </Page>,
    );
    const link = screen.getByRole("link", { name: "Notifications" });
    await userEvent.click(link);
    expect(onJump).toHaveBeenCalledExactlyOnceWith("notifications");
    expect(cue).toHaveBeenCalledExactlyOnceWith("navigate", { emphasis: "subtle", input: "mouse" });

    // Opened in another tab: the browser's own, with nothing heard or moved here. (jsdom opens no
    // tab, so the click is stopped once it has passed the link untouched.)
    let leftToTheBrowser = false;
    document.addEventListener(
      "click",
      (event) => {
        leftToTheBrowser = !event.defaultPrevented;
        event.preventDefault();
      },
      { once: true },
    );
    fireEvent.click(link, { ctrlKey: true });
    expect(leftToTheBrowser).toBe(true);
    expect(onJump).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledTimes(1);
  });
});

describe("a chapter of Settings", () => {
  it("is a region named by its level-2 heading, with its number only drawn", () => {
    render(
      <Page>
        <SettingsChapter id="eulen">
          <SettingsBlock title="Answers">
            <p>How much Eulen thinks first</p>
          </SettingsBlock>
          <SettingsBlock>
            <p>An opening with no name of its own</p>
          </SettingsBlock>
        </SettingsChapter>
      </Page>,
    );
    const chapter = screen.getByRole("region", { name: "Eulen" });
    // Its address is not its `id`: only the page's own code brings a part into view, never the
    // browser's handling of the address, which differs between engines.
    expect(document.getElementById("eulen")).toBeNull();
    expect(within(chapter).getByRole("heading", { level: 2, name: "Eulen" })).toBeDefined();
    expect(within(chapter).getByText("02")).toHaveAttribute("aria-hidden", "true");
    expect(
      within(chapter).getByText("How it answers, and what it remembers about you."),
    ).toBeDefined();
    // A named part is a region under a level-3 heading; an unnamed one is neither.
    expect(
      within(within(chapter).getByRole("region", { name: "Answers" })).getByRole("heading", {
        level: 3,
        name: "Answers",
      }),
    ).toBeDefined();
    expect(within(chapter).getAllByRole("heading")).toHaveLength(2);
  });

  it("heads a part at level 2 where the part stands on the page alone", () => {
    render(
      <Page>
        <SettingsBlock title="Display" headingLevel={2}>
          <p>Appearance</p>
        </SettingsBlock>
      </Page>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Display" })).toBeDefined();
  });
});

/** A chapter with one part of its own address, as Memory is in the Eulen chapter. */
function Memory({ ready }: { ready: boolean }) {
  return (
    <SettingsChapter id="eulen">
      <SettingsBlock title="Memory" anchor="memory" ready={ready}>
        <p>What Eulen remembers</p>
      </SettingsBlock>
    </SettingsChapter>
  );
}

/**
 * The page's scrolling column with more below it than it shows, part of the way down: not at its end,
 * where a part may rest short of its place. jsdom gives a column no sizes of its own.
 */
function columnPartWayDown(): Element {
  const column = document.querySelector(".eulen-settings-page");
  if (column === null) throw new Error("The page has no scrolling column");
  Object.defineProperties(column, {
    scrollHeight: { value: 3000 },
    clientHeight: { value: 800 },
    scrollTop: { get: () => columnTop },
  });
  return column;
}

describe("a part the address names", () => {
  it("is brought into view at once when the page opens there, once it is ready, with its heading focused", () => {
    const { rerender } = render(
      <Page hash="memory">
        <Memory ready={false} />
      </Page>,
    );
    expect(scrollIntoView).not.toHaveBeenCalled();

    rerender(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "start", behavior: "auto" });
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole("region", { name: "Memory" }));
    expect(screen.getByRole("heading", { level: 3, name: "Memory" })).toHaveFocus();

    // Drawn again with nothing new in the address: it is not brought back.
    rerender(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("travels into view when the page's contents were used, and again for the part already named", () => {
    const { rerender } = render(
      <Page hash="#eulen" jumps={1}>
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "start", behavior: "smooth" });
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole("region", { name: "Eulen" }));
    expect(screen.getByRole("heading", { level: 2, name: "Eulen" })).toHaveFocus();

    rerender(
      <Page hash="#eulen" jumps={2}>
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it("arrives at once where motion is reduced", () => {
    document.documentElement.setAttribute("data-reduce-motion", "");
    render(
      <Page hash="eulen" jumps={1}>
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "start", behavior: "auto" });
  });

  it("is kept in place while the page takes shape, until the student moves through it themselves", () => {
    render(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    const [observer] = observers;
    if (observer === undefined) throw new Error("Nothing watches the page's size");

    // The observer's first report, of the size the page already had: nothing has moved.
    act(() => observer.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    // What was loading above it arrives, and the page grows: it is brought back, at once.
    pageHeight = 2430;
    act(() => observer.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "auto" });

    // The student scrolls: from then on the page is theirs, and nothing watches it any more.
    fireEvent.wheel(window);
    pageHeight = 2600;
    act(() => observer.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(observer.connected).toBe(false);
  });

  it("is not brought into view again when its content is read again, and goes on being kept in place", () => {
    const { rerender } = render(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    // A read that failed is tried again, or read again when the window is looked at: the part is
    // not ready for a moment, then ready again, at the same address. Something above it changes
    // size in that same moment (another part being read again): the keeping is the naming's, not
    // one drawing of the part's, so the part is brought back while its own content is still away.
    pageHeight = 2140;
    rerender(
      <Page hash="memory">
        <Memory ready={false} />
      </Page>,
    );
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "auto" });
    expect(screen.getByRole("heading", { level: 3, name: "Memory" })).toHaveFocus();

    rerender(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    // Ready again: no second arrival, and still kept in place while the page takes shape.
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    pageHeight = 2300;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(3);
  });

  it("leaves a student who moved on while it loaded where they are", async () => {
    const { rerender } = render(
      <Page hash="memory">
        <Memory ready={false} />
      </Page>,
    );
    // Typing in another part of the page, say, before this one has loaded.
    await userEvent.keyboard("a");
    rerender(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 3, name: "Memory" })).not.toHaveFocus();
    expect(observers).toHaveLength(0);
  });

  it("does not take a key that does nothing alone for a move", async () => {
    const { rerender } = render(
      <Page hash="memory">
        <Memory ready={false} />
      </Page>,
    );
    // The keyboard's language changed while the part loads (Alt and Shift, as a student writing in
    // Arabic and English does), and keys held for another: none of them moves through the page.
    await userEvent.keyboard("{Alt>}{Shift}{/Alt}{Control}{Meta}{CapsLock}");
    rerender(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { level: 3, name: "Memory" })).toHaveFocus();
  });

  it("takes an activation made any way for the student's own move", () => {
    render(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    // A screen reader's or a voice's activation arrives as a click, with no key or pointer before it.
    fireEvent.click(document.body);
    pageHeight = 2300;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("stops keeping it in place at a scroll that is not its own", () => {
    render(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    const column = columnPartWayDown();
    // Its own scroll leaves the part at rest: still kept.
    fireEvent.scroll(column);
    pageHeight = 2300;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);

    // A scroll that leaves it elsewhere with the page the size it was (a script's, a screen
    // reader's) is the page being moved by someone else: it is not brought back afterwards.
    partTop = 640;
    fireEvent.scroll(column);
    pageHeight = 2600;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(observers.at(-1)?.connected).toBe(false);
  });

  it("is brought back when a scroll is reported after the page has grown, ahead of the page's new size", () => {
    render(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    const column = columnPartWayDown();
    // Several answers land within a frame of each other. The scroll that brought the part back
    // after one is reported once the next has already pushed it: the part is away from its place,
    // and the page is no longer the size it was. That is the page taking shape, not someone else's
    // scroll (it was taken for one on CI, run 49965235408, and the chapter left 287.67 px away).
    pageHeight = 2288;
    partTop = 288;
    fireEvent.scroll(column);
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "auto" });

    // The observer's report of that size follows, with nothing left to do, and the keeping goes on.
    partTop = 0;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    pageHeight = 2500;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(3);
  });

  it("goes on travelling to where the part now is when more arrives on the way", () => {
    // An earlier chapter, from further down the page: above its place, and travelled to.
    partTop = -900;
    render(
      <Page hash="memory" jumps={1}>
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "start", behavior: "smooth" });
    const column = columnPartWayDown();
    // A step of the travel: away from its place still, with the page the size it was. Its own.
    partTop = -500;
    fireEvent.scroll(column);
    // More arrives above it on the way. The travel goes on to where the part now is, rather than
    // ending with a jump.
    pageHeight = 2300;
    partTop = -200;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "smooth" });

    // The travel ends at the part's place. From here on it is brought back at once.
    partTop = 0;
    fireEvent(column, new Event("scrollend"));
    pageHeight = 2400;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(3);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "auto" });
  });

  it("takes a travel cut short for someone else's doing, and leaves the page where that put it", () => {
    partTop = -900;
    render(
      <Page hash="memory" jumps={1}>
        <Memory ready />
      </Page>,
    );
    const column = columnPartWayDown();
    partTop = -500;
    fireEvent.scroll(column);
    // A scroll that is not the travel's (a script's, a screen reader's, a voice's) ends it somewhere
    // else: the scroll is over, the part is not at its place, and the page is the size it was.
    partTop = -1400;
    columnTop = 0;
    fireEvent.scroll(column);
    fireEvent(column, new Event("scrollend"));
    // WebKit reports a scroll after its end, where Chromium and Firefox report it before: the same
    // scroll, with the column where the end left it, and no sign that the travel goes on.
    fireEvent.scroll(column);
    pageHeight = 2600;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(observers.at(-1)?.connected).toBe(false);
  });

  it("does not take the end of an earlier scroll, heard on the way, for the travel's own", () => {
    partTop = -900;
    render(
      <Page hash="memory" jumps={1}>
        <Memory ready />
      </Page>,
    );
    const column = columnPartWayDown();
    partTop = -500;
    fireEvent.scroll(column);
    // The end of a scroll made before the travel began (the student's wheel a moment earlier, or
    // the travel's own first leg) is heard in the middle of it, and the travel goes on.
    fireEvent(column, new Event("scrollend"));
    partTop = -300;
    columnTop = 1500;
    fireEvent.scroll(column);
    // Still travelling, and still kept: more arriving sends the travel on.
    pageHeight = 2300;
    act(() => observers.at(-1)?.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "smooth" });
  });

  it("is brought back when the page had already grown by the observer's first report", () => {
    render(
      <Page hash="memory">
        <Memory ready />
      </Page>,
    );
    const [observer] = observers;
    if (observer === undefined) throw new Error("Nothing watches the page's size");
    // The page grew between the part's arrival and the first report, which is then the only one.
    pageHeight = 2215;
    act(() => observer.report());
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "auto" });
  });

  it("leaves a part the address does not name where it is", () => {
    render(
      <Page hash="notifications">
        <Memory ready />
      </Page>,
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(observers).toHaveLength(0);
  });
});
