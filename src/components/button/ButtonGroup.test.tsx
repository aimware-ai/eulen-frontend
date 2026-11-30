import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Bold } from "lucide-react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ButtonGroup, ButtonGroupItem } from "./ButtonGroup";
import { LinkButton } from "./LinkButton";
import {
  SplitButton,
  SplitButtonAction,
  SplitButtonMenu,
  SplitButtonMenuItem,
} from "./SplitButton";

/** A view switch with one choice at a time, and an icon-only action. */
function Views() {
  const [view, setView] = useState("list");
  return (
    <ButtonGroup aria-label="View" size="sm">
      <ButtonGroupItem selected={view === "list"} onClick={() => setView("list")}>
        List
      </ButtonGroupItem>
      <ButtonGroupItem selected={view === "grid"} onClick={() => setView("grid")}>
        Grid
      </ButtonGroupItem>
      <ButtonGroupItem iconOnly aria-label="Bold">
        <Bold />
      </ButtonGroupItem>
    </ButtonGroup>
  );
}

/** An export split button: PDF by default, Word and Discard in its menu. */
function ExportSplit({ onPdf, onWord }: { onPdf: () => void; onWord: () => void }) {
  return (
    <SplitButton variant="secondary" aria-label="Export">
      <SplitButtonAction onClick={onPdf}>Export PDF</SplitButtonAction>
      <SplitButtonMenu label="More export options">
        <SplitButtonMenuItem onClick={onWord}>Export as Word</SplitButtonMenuItem>
        <SplitButtonMenuItem variant="destructive">Discard draft</SplitButtonMenuItem>
      </SplitButtonMenu>
    </SplitButton>
  );
}

describe("ButtonGroup", () => {
  it("is a named group whose items take its size, and marks the current choice as pressed", async () => {
    const user = userEvent.setup();
    render(<Views />);
    const group = screen.getByRole("group", { name: "View" });
    const list = within(group).getByRole("button", { name: "List" });
    const grid = within(group).getByRole("button", { name: "Grid" });
    expect(list).toHaveAttribute("aria-pressed", "true");
    expect(grid).toHaveAttribute("aria-pressed", "false");
    expect(grid).toHaveAttribute("data-size", "sm");
    expect(grid).toHaveAttribute("data-variant", "outline");
    expect(grid).toHaveAttribute("data-static");

    await user.click(grid);
    expect(grid).toHaveAttribute("aria-pressed", "true");
    expect(list).toHaveAttribute("aria-pressed", "false");

    const bold = within(group).getByRole("button", { name: "Bold" });
    expect(bold).not.toHaveAttribute("aria-pressed");
    expect(bold).toHaveAttribute("data-icon-only");
  });
});

describe("SplitButton", () => {
  it("runs the default action, and opens the menu from the named arrow", async () => {
    const user = userEvent.setup();
    const onPdf = vi.fn<() => void>();
    const onWord = vi.fn<() => void>();
    render(<ExportSplit onPdf={onPdf} onWord={onWord} />);

    await user.click(screen.getByRole("button", { name: "Export PDF" }));
    expect(onPdf).toHaveBeenCalledTimes(1);

    const arrow = screen.getByRole("button", { name: "More export options" });
    expect(arrow).toHaveAttribute("data-variant", "secondary");
    await user.click(arrow);
    const menu = await screen.findByRole("menu");
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(2);
    await user.click(within(menu).getByRole("menuitem", { name: "Export as Word" }));
    expect(onWord).toHaveBeenCalledTimes(1);
  });

  it("opens from the keyboard and closes with Escape, returning focus to the arrow", async () => {
    const user = userEvent.setup();
    render(<ExportSplit onPdf={() => undefined} onWord={() => undefined} />);
    const arrow = screen.getByRole("button", { name: "More export options" });
    arrow.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(arrow).toHaveFocus();
  });
});

describe("LinkButton", () => {
  it("is a link with an address, and a button without one", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    render(
      <>
        <LinkButton href="/sources">View sources</LinkButton>
        <LinkButton onClick={onClick}>Open it</LinkButton>
      </>,
    );
    expect(screen.getByRole("link", { name: "View sources" })).toHaveAttribute("href", "/sources");
    const action = screen.getByRole("button", { name: "Open it" });
    expect(action).toHaveAttribute("type", "button");
    await user.click(action);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("when disabled, a link loses its address and its tab stop but stays a link", () => {
    render(
      <LinkButton href="/sources" disabled>
        View sources
      </LinkButton>,
    );
    const link = screen.getByRole("link", { name: "View sources" });
    expect(link).not.toHaveAttribute("href");
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("tabindex", "-1");
  });
});
