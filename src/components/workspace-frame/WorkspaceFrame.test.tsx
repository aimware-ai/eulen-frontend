import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookOpen, MessageSquare } from "lucide-react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { minViewportWidth, PANEL_BESIDE_REM } from "../../lib/layout/scale";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { WorkspaceFrame, WorkspaceDock } = await import("./index");
const { Rail } = await import("../rail");
const { ThreadHeader } = await import("../thread-header");
const { SourcePanel } = await import("../source");

/**
 * Answers the frame's queries: whether the rail and the panel fit beside the content, and whether the
 * device has a pointer that hovers.
 */
function setViewport({
  railBeside,
  panelBeside,
  hover = true,
}: {
  railBeside: boolean;
  panelBeside: boolean;
  hover?: boolean;
}) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches:
      query === minViewportWidth(64)
        ? railBeside
        : query === minViewportWidth(PANEL_BESIDE_REM)
          ? panelBeside
          : query.includes("hover")
            ? hover
            : false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));
}

beforeEach(() => {
  cue.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Workspace({
  withPanel = false,
  startCollapsed = false,
}: {
  withPanel?: boolean;
  startCollapsed?: boolean;
}) {
  const [railOpen, setRailOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const [source, setSource] = useState(withPanel);
  return (
    <WorkspaceFrame
      railOpen={railOpen}
      onRailOpenChange={setRailOpen}
      railCollapsed={collapsed}
      onRailCollapsedChange={setCollapsed}
      rail={
        <Rail
          newChatHref="/"
          surfaces={[
            {
              id: "chat",
              label: "Chat",
              icon: <MessageSquare />,
              href: "/",
              current: true,
            },
            { id: "library", label: "Library", icon: <BookOpen />, href: "/library" },
          ]}
          onNavigate={() => setRailOpen(false)}
          threads={<p>Threads</p>}
          account={<button type="button">Account</button>}
        />
      }
      header={
        <ThreadHeader
          title="Thermo HW 3"
          canManage
          onRename={() => undefined}
          onArchive={() => undefined}
        />
      }
      newChat={<a href="/">New chat</a>}
      panel={
        source
          ? {
              key: "c1",
              label: "Source",
              title: "Campbell Biology",
              onClose: () => setSource(false),
              content: (
                <SourcePanel
                  title="Campbell Biology"
                  page={14}
                  quote="Water moves across the membrane."
                  picture={{ status: "none" }}
                />
              ),
            }
          : null
      }
    >
      <button type="button" onClick={() => setSource(true)}>
        Open source
      </button>
      <WorkspaceDock>
        <p>Composer</p>
      </WorkspaceDock>
    </WorkspaceFrame>
  );
}

/** The element, or a failed test: a missing one is never passed on as if it were there. */
function present(element: Element | null | undefined): Element {
  if (element == null) throw new Error("the element is not in the page");
  return element;
}

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

describe("WorkspaceFrame, wide", () => {
  it("puts the rail beside the content as navigation, with its button in the corner, and the title as the h1", () => {
    setViewport({ railBeside: true, panelBeside: true });
    renderIn(<Workspace />);
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    expect(within(nav).getByRole("link", { name: "Chat" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "New chat" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close sidebar" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("heading", { level: 1, name: "Thermo HW 3" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
  });

  it("opens a source beside the conversation, moves focus to it, and gives it back on close", async () => {
    const user = userEvent.setup();
    setViewport({ railBeside: true, panelBeside: true });
    renderIn(<Workspace />);
    const opener = screen.getByRole("button", { name: "Open source" });
    await user.click(opener);
    const panel = screen.getByRole("complementary", { name: "Campbell Biology" });
    await waitFor(() =>
      expect(within(panel).getByRole("heading", { name: "Campbell Biology" })).toHaveFocus(),
    );
    expect(within(panel).getByText("Page 14")).toBeInTheDocument();
    // The bar says what the panel is; the title heads what is under it.
    const title = within(panel).getByRole("heading", { name: "Campbell Biology" });
    expect(
      within(panel).getByText("Source").closest(".eulen-workspace-panel-header"),
    ).not.toBeNull();
    expect(title.closest(".eulen-workspace-panel-header")).toBeNull();
    await user.click(within(panel).getByRole("button", { name: "Close source" }));
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
    expect(cue).toHaveBeenCalledWith("close", { emphasis: "subtle" });
  });
});

describe("WorkspaceFrame, the rail collapsed", () => {
  it("takes the rail away entirely, and brings it back from the corner's button", async () => {
    const user = userEvent.setup();
    setViewport({ railBeside: true, panelBeside: true });
    renderIn(<Workspace />);
    await user.click(screen.getByRole("button", { name: "Close sidebar" }));
    // It leaves by the motion it came with: marked as leaving and out of reach, then out of the page.
    const leaving = screen
      .getByRole("navigation", { name: "Workspace" })
      .closest(".eulen-workspace-rail");
    expect(leaving).toHaveAttribute("data-leaving");
    expect(leaving).toHaveAttribute("inert");
    await waitFor(() => expect(screen.queryByRole("navigation")).not.toBeInTheDocument());
    const open = screen.getByRole("button", { name: "Open sidebar" });
    expect(open).toHaveAttribute("aria-expanded", "false");
    // The heading is still the page's, with the corner's button before it.
    expect(screen.getByRole("heading", { level: 1, name: "Thermo HW 3" })).toBeInTheDocument();
    await user.click(open);
    // Coming back after the first paint, it arrives.
    expect(
      screen.getByRole("navigation", { name: "Workspace" }).closest(".eulen-workspace-rail"),
    ).toHaveAttribute("data-arriving");
  });

  it("shows the rail over the content while the pointer is at the starting edge, and takes it away after", async () => {
    setViewport({ railBeside: true, panelBeside: true });
    const { container } = renderIn(<Workspace startCollapsed />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    const edge = container.querySelector(".eulen-workspace-edge");
    expect(edge).not.toBeNull();
    fireEvent.pointerEnter(present(edge));
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    const shown = nav.closest(".eulen-workspace-rail");
    expect(shown).toHaveAttribute("data-peek");
    // Still collapsed: the button offers to open it for good.
    expect(screen.getByRole("button", { name: "Open sidebar" })).toBeInTheDocument();
    // The pointer over the rail keeps it; the pointer anywhere else lets it go.
    fireEvent.pointerMove(nav);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(present(shown)).not.toHaveAttribute("data-leaving");
    fireEvent.pointerMove(screen.getByRole("button", { name: "Open source" }));
    await waitFor(() => expect(screen.queryByRole("navigation")).not.toBeInTheDocument());
  });

  it("keeps the rail shown while a menu opened from it is open", async () => {
    setViewport({ railBeside: true, panelBeside: true });
    const { container } = renderIn(<Workspace startCollapsed />);
    fireEvent.pointerEnter(present(container.querySelector(".eulen-workspace-edge")));
    const account = screen.getByRole("button", { name: "Account" });
    account.setAttribute("aria-expanded", "true");
    // The pointer left for the menu, which is drawn outside the rail.
    fireEvent.pointerMove(document.body);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.getByRole("navigation", { name: "Workspace" })).toBeInTheDocument();
    account.setAttribute("aria-expanded", "false");
    await waitFor(() => expect(screen.queryByRole("navigation")).not.toBeInTheDocument(), {
      timeout: 2_000,
    });
  });

  it("offers no hover edge where the pointer cannot hover: the button alone opens it", () => {
    setViewport({ railBeside: true, panelBeside: true, hover: false });
    const { container } = renderIn(<Workspace startCollapsed />);
    expect(container.querySelector(".eulen-workspace-edge")).toBeNull();
    expect(screen.getByRole("button", { name: "Open sidebar" })).toBeInTheDocument();
  });

  it("pins the rail open when the button is pressed while it is shown on hover", async () => {
    const user = userEvent.setup();
    setViewport({ railBeside: true, panelBeside: true });
    const { container } = renderIn(<Workspace startCollapsed />);
    fireEvent.pointerEnter(present(container.querySelector(".eulen-workspace-edge")));
    await user.click(screen.getByRole("button", { name: "Open sidebar" }));
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    expect(nav.closest(".eulen-workspace-rail")).not.toHaveAttribute("data-peek");
    expect(screen.getByRole("button", { name: "Close sidebar" })).toBeInTheDocument();
  });
});

describe("WorkspaceFrame, narrow", () => {
  it("puts the rail behind the corner's button, which opens it as a sheet that closes on a choice", async () => {
    const user = userEvent.setup();
    setViewport({ railBeside: false, panelBeside: false });
    renderIn(<Workspace />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Open sidebar" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "New chat" })).toBeInTheDocument();
    await user.click(button);
    const sheet = await screen.findByRole("dialog", { name: "Conversations" });
    const library = within(sheet).getByRole("link", { name: "Library" });
    library.addEventListener("click", (event) => event.preventDefault());
    await user.click(library);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("opens a source as a sheet from the inline end, its title heading what it holds", async () => {
    setViewport({ railBeside: true, panelBeside: false });
    renderIn(<Workspace withPanel />);
    const sheet = await screen.findByRole("dialog", { name: "Source" });
    const heading = within(sheet).getByRole("heading", { level: 2, name: "Campbell Biology" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(within(sheet).getByText("Water moves across the membrane.")).toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });
});

describe("ThreadHeader", () => {
  it("renames the title in place and returns focus to it", async () => {
    const user = userEvent.setup();
    const onRename = vi.fn<(title: string) => void>();
    renderIn(
      <ThreadHeader
        title="Thermo HW 3"
        canManage
        onRename={onRename}
        onArchive={() => undefined}
      />,
    );
    await user.click(screen.getByRole("button", { name: "More options for Thermo HW 3" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename" }));
    const field = await screen.findByRole("textbox", { name: "Conversation title" });
    await user.clear(field);
    await user.type(field, "Thermodynamics{Enter}");
    expect(onRename).toHaveBeenCalledWith("Thermodynamics");
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveFocus());
  });

  it("says New chat on a new chat, with no menu, and Untitled before the backend names a thread", () => {
    const { unmount } = renderIn(<ThreadHeader newChat />);
    expect(screen.getByRole("heading", { level: 1, name: "New chat" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    unmount();
    renderIn(<ThreadHeader title={null} />);
    expect(screen.getByRole("heading", { level: 1, name: "Untitled" })).toBeInTheDocument();
  });

  it("offers no menu to a member who did not create the thread", () => {
    renderIn(
      <ThreadHeader title="Group notes" onRename={() => undefined} onArchive={() => undefined} />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("SourcePanel", () => {
  it("holds the place of a picture on its way at that picture's own size, and says so", () => {
    const { container } = renderIn(
      <SourcePanel
        title="Campbell Biology"
        page={14}
        quote="Water moves."
        picture={{ status: "loading", width: 1275, height: 1650 }}
      />,
    );
    expect(screen.getByText("Loading the page")).toBeInTheDocument();
    expect(container.querySelector<HTMLElement>(".eulen-placeholder")?.style.aspectRatio).toContain(
      "0.7727",
    );
  });

  it("names the page's picture by its title and page", () => {
    renderIn(
      <SourcePanel
        title="Campbell Biology"
        page={14}
        quote="Water moves."
        picture={{ status: "ready", src: "blob:page" }}
      />,
    );
    expect(screen.getByRole("img", { name: "Page 14 of Campbell Biology" })).toHaveAttribute(
      "src",
      "blob:page",
    );
  });

  it("says when the page could not be shown, with Try again, and keeps the quote", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn<() => void>();
    renderIn(
      <SourcePanel
        title="Campbell Biology"
        page={14}
        quote="Water moves."
        picture={{ status: "failed", onRetry }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t show this page.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Water moves.")).toBeInTheDocument();
  });

  it("keeps a page in the digits it was written with, in Arabic too", () => {
    renderIn(<SourcePanel title="كتاب" page={14} picture={{ status: "none" }} />, "ar");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText(/14/)).toBeInTheDocument();
  });

  it("draws the passage's area over the page, at its place as fractions of the page", () => {
    const { container } = renderIn(
      <SourcePanel
        title="Campbell Biology"
        page={14}
        picture={{
          status: "ready",
          src: "blob:page",
          highlight: { top: 0.25, left: 0.1, width: 0.5, height: 0.05 },
        }}
      />,
    );
    const area = container.querySelector<HTMLElement>(".eulen-source-panel-area");
    expect(area).toHaveAttribute("aria-hidden", "true");
    expect(area?.style.insetBlockStart).toBe("25%");
    expect(area?.style.insetInlineStart).toBe("10%");
    expect(area?.style.inlineSize).toBe("50%");
    // Placed from the page's own left edge, in Arabic too: the picture's plate does not mirror.
    expect(area?.parentElement).toHaveAttribute("dir", "ltr");
  });

  it("shows the student's own file in the picture's place, after the quote and its action", () => {
    renderIn(
      <SourcePanel
        title="Lecture 4"
        page={3}
        quote="Water moves."
        picture={{ status: "none" }}
        action={<button type="button">Save to Library</button>}
        document={<div role="document" aria-label="The file" />}
      />,
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    const file = screen.getByRole("document", { name: "The file" });
    expect(
      screen.getByRole("button", { name: "Save to Library" }).compareDocumentPosition(file) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
