import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookOpen, MessageSquare } from "lucide-react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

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

/** Answers the frame's two queries: whether the rail and the panel fit beside the content. */
function setViewport({ railBeside, panelBeside }: { railBeside: boolean; panelBeside: boolean }) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("64rem") ? railBeside : query.includes("88rem") ? panelBeside : false,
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

function Workspace({ withPanel = false }: { withPanel?: boolean }) {
  const [railOpen, setRailOpen] = useState(false);
  const [source, setSource] = useState(withPanel);
  return (
    <WorkspaceFrame
      railOpen={railOpen}
      onRailOpenChange={setRailOpen}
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
              title: "Campbell Biology",
              onClose: () => setSource(false),
              content: (
                <SourcePanel
                  title="Campbell Biology"
                  page={14}
                  quote="Water moves across the membrane."
                  picture={{ status: "loading" }}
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

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

describe("WorkspaceFrame, wide", () => {
  it("puts the rail beside the content as navigation, with no bar button, and the title as the h1", () => {
    setViewport({ railBeside: true, panelBeside: true });
    renderIn(<Workspace />);
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    expect(within(nav).getByRole("link", { name: "Chat" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "New chat" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Conversations" })).not.toBeInTheDocument();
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
    expect(within(panel).getByText("Loading the page")).toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: "Close source" }));
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
    expect(cue).toHaveBeenCalledWith("close", { emphasis: "subtle" });
  });
});

describe("WorkspaceFrame, narrow", () => {
  it("puts the rail behind a button in the bar, which opens it as a sheet that closes on a choice", async () => {
    const user = userEvent.setup();
    setViewport({ railBeside: false, panelBeside: false });
    renderIn(<Workspace />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Conversations" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "New chat" })).toBeInTheDocument();
    await user.click(button);
    const sheet = await screen.findByRole("dialog", { name: "Conversations" });
    const library = within(sheet).getByRole("link", { name: "Library" });
    library.addEventListener("click", (event) => event.preventDefault());
    await user.click(library);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("opens a source as a sheet from the inline end, named by its title", async () => {
    setViewport({ railBeside: true, panelBeside: false });
    renderIn(<Workspace withPanel />);
    const sheet = await screen.findByRole("dialog", { name: "Campbell Biology" });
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
