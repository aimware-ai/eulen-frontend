import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { ActionCard, ActionCardMedia, ActionCardMenu } = await import("./ActionCard");
const { DropdownRadioGroup, DropdownRadioItem } = await import("../dropdown/Dropdown");

beforeEach(() => {
  cue.mockClear();
});

afterEach(() => {
  // Unmount first: a video still mounted would answer the setting changing back by playing.
  cleanup();
  document.documentElement.removeAttribute("data-reduce-motion");
  vi.restoreAllMocks();
});

function Filter() {
  const [on, setOn] = useState(false);
  return (
    <ActionCard preview={<svg data-testid="icon" />} selected={on} onClick={() => setOn(!on)}>
      Notes
    </ActionCard>
  );
}

describe("ActionCard", () => {
  it("is a native button named by its label, its preview hidden, tapping when pressed", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    render(
      <ActionCard preview={<svg data-testid="icon" />} onClick={onClick}>
        New note
      </ActionCard>,
    );
    const card = screen.getByRole("button", { name: "New note" });
    expect(card).toHaveAttribute("type", "button");
    expect(card).not.toHaveAttribute("aria-pressed");
    expect(card).toHaveAttribute("data-size", "md");
    expect(screen.getByTestId("icon").parentElement).toHaveAttribute("aria-hidden", "true");
    await user.click(card);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("tap", { input: "mouse", emphasis: "subtle" });
  });

  it("as a filter reports whether it is on, and sounds forward on and back off", async () => {
    const user = userEvent.setup();
    render(<Filter />);
    const card = screen.getByRole("button", { name: "Notes" });
    expect(card).toHaveAttribute("aria-pressed", "false");
    await user.click(card);
    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(card).toHaveAttribute("data-selected", "");
    expect(cue).toHaveBeenLastCalledWith("toggle", {
      input: "mouse",
      emphasis: "subtle",
      direction: "forward",
    });
    await user.click(card);
    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(cue).toHaveBeenLastCalledWith("toggle", {
      input: "mouse",
      emphasis: "subtle",
      direction: "back",
    });
  });

  it("as a link marks the page you are on, and sounds a navigation", async () => {
    const user = userEvent.setup();
    render(
      <>
        <ActionCard href="#notes" selected>
          Notes
        </ActionCard>
        <ActionCard href="#flashcards" selected={false}>
          Flashcards
        </ActionCard>
      </>,
    );
    const current = screen.getByRole("link", { name: "Notes" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).not.toHaveAttribute("aria-pressed");
    expect(screen.getByRole("link", { name: "Flashcards" })).not.toHaveAttribute("aria-current");
    await user.click(current);
    expect(cue).toHaveBeenCalledWith("navigate", { input: "mouse", emphasis: "subtle" });
  });

  it("disabled, a button cannot be pressed and a link loses its address and tab stop", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    render(
      <>
        <ActionCard disabled onClick={onClick}>
          Unavailable
        </ActionCard>
        <ActionCard href="#archive" disabled>
          Archive
        </ActionCard>
      </>,
    );
    const button = screen.getByRole("button", { name: "Unavailable" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
    const link = screen.getByRole("link", { name: "Archive" });
    expect(link).not.toHaveAttribute("href");
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("tabindex", "-1");
    await user.click(link);
    expect(cue).not.toHaveBeenCalled();
  });
});

function SortMenu({ disabled = false }: { disabled?: boolean }) {
  const [sort, setSort] = useState("newest");
  const label = sort === "newest" ? "Newest first" : "Oldest first";
  return (
    <ActionCardMenu label={label} aria-label={`Sort by: ${label}`} disabled={disabled}>
      <DropdownRadioGroup
        label="Sort by"
        value={sort}
        onValueChange={(value: string) => setSort(value)}
      >
        <DropdownRadioItem value="newest">Newest first</DropdownRadioItem>
        <DropdownRadioItem value="oldest">Oldest first</DropdownRadioItem>
      </DropdownRadioGroup>
    </ActionCardMenu>
  );
}

describe("ActionCardMenu", () => {
  it("opens the Dropdown's menu from the card, and the card shows the choice", async () => {
    const user = userEvent.setup();
    render(<SortMenu />);
    const card = screen.getByRole("button", { name: "Sort by: Newest first" });
    expect(card).toHaveClass("eulen-action-card");
    expect(card).toHaveAttribute("aria-haspopup", "menu");
    card.focus();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    expect(card).toHaveAttribute("aria-expanded", "true");
    // The menu sounds its own opening; the card adds no tap.
    expect(cue.mock.calls.map(([name]) => name)).toEqual(["select"]);
    await user.click(within(menu).getByRole("menuitemradio", { name: "Oldest first" }));
    expect(screen.getByRole("button", { name: "Sort by: Oldest first" })).toBeInTheDocument();
  });

  it("does not open when disabled", async () => {
    const user = userEvent.setup();
    render(<SortMenu disabled />);
    const card = screen.getByRole("button", { name: "Sort by: Newest first" });
    expect(card).toHaveAttribute("data-disabled", "");
    await user.click(card);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("ActionCardMedia", () => {
  it("is a decorative picture by default", () => {
    const { container } = render(<ActionCardMedia src="/library.png" />);
    const image = container.querySelector("img");
    expect(image).toHaveAttribute("alt", "");
    expect(image).toHaveAttribute("src", "/library.png");
  });

  it("plays a video once, muted and hidden, and stops it by 5 s", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined);
    const { container } = render(<ActionCardMedia src="/reading.webm" poster="/reading.png" />);
    const video = container.querySelector("video");
    if (!video) throw new Error("no video");
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(false);
    expect(video).toHaveAttribute("autoplay");
    expect(video).toHaveAttribute("aria-hidden", "true");
    expect(video).toHaveAttribute("poster", "/reading.png");
    expect(play).toHaveBeenCalled();
    Object.defineProperty(video, "currentTime", { value: 5, configurable: true });
    fireEvent.timeUpdate(video);
    expect(pause).toHaveBeenCalled();
  });

  it("holds a video still while motion is reduced", () => {
    document.documentElement.setAttribute("data-reduce-motion", "");
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined);
    const { container } = render(<ActionCardMedia src="/reading.webm" />);
    expect(container.querySelector("video")).not.toHaveAttribute("autoplay");
    expect(play).not.toHaveBeenCalled();
    expect(pause).toHaveBeenCalled();
  });
});
