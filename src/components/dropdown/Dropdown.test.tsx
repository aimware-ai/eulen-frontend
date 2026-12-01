import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The Dropdown decides which cue to ask for; the sound layer decides whether it plays (15-sound.md §5).
const cues = vi.hoisted(() => [] as [string, Record<string, unknown> | undefined][]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string, options?: Record<string, unknown>) => cues.push([name, options]),
  soundInput: () => "mouse",
}));

const {
  Dropdown,
  DropdownCheckboxItem,
  DropdownContent,
  DropdownGroup,
  DropdownItem,
  DropdownLinkItem,
  DropdownRadioGroup,
  DropdownRadioItem,
  DropdownSeparator,
  DropdownSub,
  DropdownSubTrigger,
  DropdownTrigger,
} = await import("./Dropdown");

afterEach(() => {
  cues.length = 0;
});

function cueNames() {
  return cues.map(([name]) => name);
}

/**
 * Opens a menu from the keyboard. jsdom lays nothing out, so a menu opened by a click would sit on top
 * of its trigger, and the click's release would land on the first row and choose it.
 */
async function openFromKeyboard(user: ReturnType<typeof userEvent.setup>, name: string) {
  const trigger = screen.getByRole("button", { name });
  trigger.focus();
  await user.keyboard("{Enter}");
  return trigger;
}

function Actions({ onDuplicate }: { onDuplicate: () => void }) {
  return (
    <Dropdown>
      <DropdownTrigger>Actions</DropdownTrigger>
      <DropdownContent>
        <DropdownItem shortcut="Alt+Shift+D" aria-keyshortcuts="Alt+Shift+D" onClick={onDuplicate}>
          Duplicate
        </DropdownItem>
        <DropdownItem disabled>Restore</DropdownItem>
        <DropdownLinkItem href="#notes">Open notes</DropdownLinkItem>
        <DropdownSeparator />
        <DropdownItem variant="destructive">Move to trash</DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

/** A view menu with one setting and one choice, each held in state. */
function View() {
  const [sources, setSources] = useState(true);
  const [sort, setSort] = useState("newest");
  return (
    <Dropdown>
      <DropdownTrigger>View</DropdownTrigger>
      <DropdownContent>
        <DropdownGroup label="Show">
          <DropdownCheckboxItem checked={sources} onCheckedChange={setSources}>
            Sources
          </DropdownCheckboxItem>
        </DropdownGroup>
        <DropdownRadioGroup label="Sort by" value={sort} onValueChange={setSort}>
          <DropdownRadioItem value="newest">Newest first</DropdownRadioItem>
          <DropdownRadioItem value="oldest">Oldest first</DropdownRadioItem>
        </DropdownRadioGroup>
      </DropdownContent>
    </Dropdown>
  );
}

describe("Dropdown", () => {
  it("opens a menu of named rows from an Eulen button, and closes it on a choice", async () => {
    const user = userEvent.setup();
    const onDuplicate = vi.fn<() => void>();
    render(<Actions onDuplicate={onDuplicate} />);
    const trigger = screen.getByRole("button", { name: "Actions" });
    expect(trigger).toHaveClass("eulen-button");
    expect(trigger).toHaveAttribute("data-variant", "outline");
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");

    await openFromKeyboard(user, "Actions");
    const menu = await screen.findByRole("menu");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    // The shortcut is shown but not read as part of the name; the row announces it instead.
    const duplicate = within(menu).getByRole("menuitem", { name: "Duplicate" });
    expect(duplicate).toHaveAttribute("aria-keyshortcuts", "Alt+Shift+D");
    expect(within(menu).getByRole("menuitem", { name: "Restore" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(within(menu).getByRole("menuitem", { name: "Open notes" })).toHaveAttribute(
      "href",
      "#notes",
    );
    expect(within(menu).getByRole("menuitem", { name: "Move to trash" })).toHaveAttribute(
      "data-variant",
      "destructive",
    );

    await user.click(duplicate);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    // Enter opens the menu on key down (`select`), then presses the button (`tap`, which the sound
    // layer drops after a richer cue); choosing plays `select`, which outranks the close.
    expect(cueNames()).toEqual(["select", "tap", "select", "close"]);
  });

  it("is driven by the keyboard and returns focus to its trigger on Escape", async () => {
    const user = userEvent.setup();
    render(<Actions onDuplicate={() => undefined} />);
    const trigger = screen.getByRole("button", { name: "Actions" });
    trigger.focus();
    await user.keyboard("{ArrowDown}");
    const menu = await screen.findByRole("menu");
    await waitFor(() =>
      expect(within(menu).getByRole("menuitem", { name: "Duplicate" })).toHaveFocus(),
    );
    await user.keyboard("{ArrowDown}");
    // A disabled row is reached and announced as unavailable (the WAI-ARIA menu pattern), but does
    // nothing; the next row follows.
    const restore = within(menu).getByRole("menuitem", { name: "Restore" });
    expect(restore).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await user.keyboard("{ArrowDown}");
    expect(within(menu).getByRole("menuitem", { name: "Open notes" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("names an icon-only trigger and turns its chevron only when it has words", () => {
    render(
      <>
        <Dropdown>
          <DropdownTrigger iconOnly label="More actions">
            ⋯
          </DropdownTrigger>
          <DropdownContent>
            <DropdownItem>Duplicate</DropdownItem>
          </DropdownContent>
        </Dropdown>
        <Dropdown>
          <DropdownTrigger>Sort</DropdownTrigger>
          <DropdownContent>
            <DropdownItem>Newest</DropdownItem>
          </DropdownContent>
        </Dropdown>
      </>,
    );
    const icon = screen.getByRole("button", { name: "More actions" });
    expect(icon.querySelector(".eulen-dropdown-chevron")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Sort" }).querySelector(".eulen-dropdown-chevron"),
    ).not.toBeNull();
  });

  it("keeps the menu open for checked rows, toggling with direction, and checks one choice", async () => {
    const user = userEvent.setup();
    render(<View />);
    await openFromKeyboard(user, "View");
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("group", { name: "Show" })).toBeInTheDocument();
    const sources = within(menu).getByRole("menuitemcheckbox", { name: "Sources" });
    expect(sources).toHaveAttribute("aria-checked", "true");
    cues.length = 0;

    await user.click(sources);
    expect(sources).toHaveAttribute("aria-checked", "false");
    await user.click(sources);
    expect(sources).toHaveAttribute("aria-checked", "true");
    expect(cues.filter(([name]) => name === "toggle").map(([, o]) => o?.["direction"])).toEqual([
      "back",
      "forward",
    ]);

    const oldest = within(menu).getByRole("menuitemradio", { name: "Oldest first" });
    await user.click(oldest);
    expect(oldest).toHaveAttribute("aria-checked", "true");
    expect(within(menu).getByRole("menuitemradio", { name: "Newest first" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    expect(cues.at(-1)).toEqual(["select", { input: "mouse", direction: "forward" }]);
    // Checked rows leave the menu open.
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("draws a segmented group's choices as segments that the row highlight skips", async () => {
    const user = userEvent.setup();
    render(
      <Dropdown>
        <DropdownTrigger>Reading</DropdownTrigger>
        <DropdownContent>
          <DropdownRadioGroup variant="segmented" label="Text size" defaultValue="medium">
            <DropdownRadioItem value="small">Small</DropdownRadioItem>
            <DropdownRadioItem value="medium">Medium</DropdownRadioItem>
            <DropdownRadioItem value="large" icon="A" aria-label="Large" />
          </DropdownRadioGroup>
        </DropdownContent>
      </Dropdown>,
    );
    await openFromKeyboard(user, "Reading");
    await screen.findByRole("menu");
    const group = screen.getByRole("group", { name: "Text size" });
    const large = within(group).getByRole("menuitemradio", { name: "Large" });
    expect(large).toHaveClass("eulen-menu-segment");
    expect(large).toHaveAttribute("data-highlight", "none");
    await user.click(large);
    expect(large).toHaveAttribute("aria-checked", "true");
    expect(cues.at(-1)).toEqual(["select", { input: "mouse", direction: "forward" }]);
  });

  it("opens a submenu toward the inline end, by pointer and by keyboard", async () => {
    const user = userEvent.setup();
    const onMove = vi.fn<() => void>();
    render(
      <Dropdown>
        <DropdownTrigger>Organize</DropdownTrigger>
        <DropdownContent>
          <DropdownSub>
            <DropdownSubTrigger>Move to</DropdownSubTrigger>
            <DropdownContent>
              <DropdownItem onClick={onMove}>Statistics</DropdownItem>
            </DropdownContent>
          </DropdownSub>
        </DropdownContent>
      </Dropdown>,
    );
    await openFromKeyboard(user, "Organize");
    const moveTo = screen.getByRole("menuitem", { name: "Move to" });
    expect(moveTo).toHaveAttribute("aria-haspopup", "menu");
    moveTo.focus();
    cues.length = 0;
    await user.keyboard("{ArrowRight}");
    const statistics = await screen.findByRole("menuitem", { name: "Statistics" });
    expect(screen.getAllByRole("menu")).toHaveLength(2);
    expect(cueNames()).toEqual(["select"]);
    await user.click(statistics);
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("renders the sliding highlight only with full motion", async () => {
    const user = userEvent.setup();
    document.documentElement.setAttribute("data-reduce-motion", "");
    render(<Actions onDuplicate={() => undefined} />);
    await openFromKeyboard(user, "Actions");
    const menu = await screen.findByRole("menu");
    expect(menu.querySelector(".eulen-menu-highlight")).toBeNull();
    expect(menu).toHaveAttribute("data-reduced-motion");
    document.documentElement.removeAttribute("data-reduce-motion");
  });
});
