import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { Announcement } = await import("./Announcement");

beforeEach(() => {
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

function Controlled() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)}>
        Toggle
      </button>
      <Announcement open={open} onOpenChange={setOpen} title="Answers show their sources" />
    </>
  );
}

/** A page that closes the announcement itself, as the app does when it learns it was closed elsewhere. */
function ClosedElsewhere({ open }: { open: boolean }) {
  return (
    <I18nProvider locale="en">
      <Announcement open={open} title="Tip" />
      <a href="#library">Library</a>
    </I18nProvider>
  );
}

describe("Announcement", () => {
  it("is a region named by its title, with a hidden icon, words, an action and a close button", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn<() => void>();
    renderIn(
      <Announcement
        icon={<svg data-testid="icon" />}
        title="Sounds you can turn off"
        description="Controls make a short sound."
        action={{ label: "Sound settings", onAction }}
      />,
    );
    const region = screen.getByRole("region", { name: "Sounds you can turn off" });
    expect(region).toHaveAttribute("data-state", "open");
    expect(screen.getByTestId("icon").parentElement).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Controls make a short sound.")).toHaveAttribute("dir", "auto");
    await user.click(screen.getByRole("button", { name: "Sound settings" }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("names its close button in Arabic, or with the words it is given", () => {
    renderIn(<Announcement title="أصوات يمكنك إيقافها" />, "ar");
    expect(screen.getByRole("button", { name: "إغلاق" })).toBeInTheDocument();
    renderIn(<Announcement title="Tip" dismissLabel="Close the tip" />);
    expect(screen.getByRole("button", { name: "Close the tip" })).toBeInTheDocument();
  });

  it("makes a link of an action with an address", () => {
    renderIn(
      <Announcement title="Less motion" action={{ label: "Motion settings", href: "#top" }} />,
    );
    expect(screen.getByRole("link", { name: "Motion settings" })).toHaveAttribute("href", "#top");
  });

  it("has no close button when it cannot be dismissed", () => {
    renderIn(<Announcement title="Tip" dismissible={false} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("closes by itself when uncontrolled, sounding a close rather than a tap", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn<() => void>();
    renderIn(<Announcement title="Tip" onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(cue.mock.calls).toEqual([["close", { input: "mouse", emphasis: "subtle" }]]);
    await waitFor(() => expect(screen.queryByRole("region")).toBeNull());
  });

  it("starts closed when asked", () => {
    renderIn(<Announcement title="Tip" defaultOpen={false} />);
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("follows its controlled state, and opens from its closed drawing", async () => {
    const user = userEvent.setup();
    renderIn(<Controlled />);
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("region")).toBeNull());
    await user.click(screen.getByRole("button", { name: "Toggle" }));
    const region = screen.getByRole("region", { name: "Answers show their sources" });
    // One frame in its closed drawing, so it has somewhere to open from.
    expect(region).toHaveAttribute("data-state", "closed");
    await waitFor(() => expect(region).toHaveAttribute("data-state", "open"));
    expect(region).not.toHaveAttribute("inert");
  });

  it("moves focus to the next control when closed from inside, so the keyboard keeps its place", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <a href="#chats">Chats</a>
        <Announcement title="Tip" />
        <a href="#writer">Writer</a>
      </>,
    );
    screen.getByRole("button", { name: "Close" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("link", { name: "Writer" })).toHaveFocus();
  });

  it("moves focus to the control before it when nothing follows", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <a href="#chats">Chats</a>
        <Announcement title="Tip" />
      </>,
    );
    screen.getByRole("button", { name: "Close" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("link", { name: "Chats" })).toHaveFocus();
  });

  it("keeps the keyboard's place when the page closes it while focus is inside", () => {
    const { rerender } = render(<ClosedElsewhere open />);
    screen.getByRole("button", { name: "Close" }).focus();
    rerender(<ClosedElsewhere open={false} />);
    expect(screen.getByRole("link", { name: "Library" })).toHaveFocus();
  });

  it("can be a status, so one that appears while the student works is announced", () => {
    // The role a page passes, not an element: the component draws its own.
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
    renderIn(<Announcement role="status" title="Tip" />);
    expect(screen.getByRole("status", { name: "Tip" })).toBeInTheDocument();
  });

  it("lifts above the page when floating, and marks the media it carries", () => {
    renderIn(<Announcement title="Tip" floating media={<img src="data:," alt="" />} />);
    const region = screen.getByRole("region", { name: "Tip" });
    expect(region).toHaveAttribute("data-floating", "");
    expect(region).toHaveAttribute("data-media", "");
    expect(region.querySelector(".eulen-card-media")).toHaveAttribute("data-bleed", "");
  });
});
