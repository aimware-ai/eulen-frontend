import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { Chip, ChipGroup } = await import("./Chip");

beforeEach(() => {
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

function Filter() {
  const [on, setOn] = useState(false);
  return (
    <Chip selected={on} onClick={() => setOn(!on)}>
      Biology
    </Chip>
  );
}

function Tags() {
  const [tags, setTags] = useState(["Biology", "Exam", "Lab"]);
  return (
    <ChipGroup aria-label="Tags">
      {tags.map((tag) => (
        <Chip key={tag} onRemove={() => setTags(tags.filter((item) => item !== tag))}>
          {tag}
        </Chip>
      ))}
    </ChipGroup>
  );
}

/** A group holding one removable tag and nothing else. */
function LastTag() {
  const [shown, setShown] = useState(true);
  return (
    <ChipGroup aria-label="Tags">
      {shown ? <Chip onRemove={() => setShown(false)}>Exam</Chip> : null}
    </ChipGroup>
  );
}

describe("Chip", () => {
  it("is inline text by default, with no role and no tab stop", () => {
    const { container } = renderIn(<Chip>Draft</Chip>);
    const chip = container.querySelector(".eulen-chip");
    expect(chip?.tagName).toBe("SPAN");
    expect(chip).not.toHaveAttribute("data-interactive");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("toggles as a button that reports aria-pressed, sounding forward then back", async () => {
    const user = userEvent.setup();
    renderIn(<Filter />);
    const chip = screen.getByRole("button", { name: "Biology" });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(chip).toHaveAttribute("data-selected", "");
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "false");
    expect(cue.mock.calls).toEqual([
      ["toggle", { input: "mouse", emphasis: "subtle", direction: "forward" }],
      ["toggle", { input: "mouse", emphasis: "subtle", direction: "back" }],
    ]);
  });

  it("runs an action as a plain button with a quiet press", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    renderIn(<Chip onClick={onClick}>Add tag</Chip>);
    const chip = screen.getByRole("button", { name: "Add tag" });
    expect(chip).not.toHaveAttribute("aria-pressed");
    await user.click(chip);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("tap", { input: "mouse", emphasis: "subtle" });
  });

  it("is a link with an address, marking the current page, and travels when followed", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <Chip href="#notes" selected>
          Notes
        </Chip>
        <Chip href="#cards">Flashcards</Chip>
      </>,
    );
    expect(screen.getByRole("link", { name: "Notes" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Flashcards" })).not.toHaveAttribute("aria-current");
    await user.click(screen.getByRole("link", { name: "Flashcards" }));
    expect(cue).toHaveBeenCalledWith("navigate", { input: "mouse", emphasis: "subtle" });
  });

  it("drops a disabled link's address and tab stop, and stays silent", async () => {
    const user = userEvent.setup();
    renderIn(
      <Chip href="#archive" disabled>
        Archive
      </Chip>,
    );
    const link = screen.getByRole("link", { name: "Archive" });
    expect(link).not.toHaveAttribute("href");
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("tabindex", "-1");
    await user.click(link);
    expect(cue).not.toHaveBeenCalled();
  });

  it("disables a button chip natively", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    renderIn(
      <Chip selected={false} disabled onClick={onClick}>
        Biology
      </Chip>,
    );
    const chip = screen.getByRole("button", { name: "Biology" });
    expect(chip).toBeDisabled();
    await user.click(chip);
    expect(onClick).not.toHaveBeenCalled();
    expect(cue).not.toHaveBeenCalled();
  });

  it("removes a tag from its whole surface, named for it, and keeps focus in the group", async () => {
    const user = userEvent.setup();
    renderIn(<Tags />);
    const exam = screen.getByRole("button", { name: "Remove Exam" });
    await user.click(exam);
    expect(screen.queryByRole("button", { name: "Remove Exam" })).toBeNull();
    expect(cue).toHaveBeenCalledWith("close", { input: "mouse", emphasis: "subtle" });
    await vi.waitFor(() => {
      expect(screen.getByRole("button", { name: "Remove Lab" })).toHaveFocus();
    });

    // The last tag hands focus back to the one before it.
    await user.click(screen.getByRole("button", { name: "Remove Lab" }));
    await vi.waitFor(() => {
      expect(screen.getByRole("button", { name: "Remove Biology" })).toHaveFocus();
    });
  });

  it("rests focus on the group when its last tag is removed", async () => {
    const user = userEvent.setup();
    renderIn(<LastTag />);
    await user.click(screen.getByRole("button", { name: "Remove Exam" }));
    await vi.waitFor(() => {
      expect(screen.getByRole("group", { name: "Tags" })).toHaveFocus();
    });
  });

  it("names the remove action in Arabic, or with the caller's own words", () => {
    renderIn(
      <>
        <Chip onRemove={() => undefined}>الأحياء</Chip>
        <Chip onRemove={() => undefined} removeLabel="Remove the Exam filter">
          Exam
        </Chip>
      </>,
      "ar",
    );
    expect(screen.getByRole("button", { name: "إزالة الأحياء" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove the Exam filter" })).toBeInTheDocument();
  });

  it("marks the shimmer and capitals for its stylesheet, and hides icons", () => {
    const { container } = renderIn(
      <Chip uppercase shimmer leadingIcon={<svg />}>
        New
      </Chip>,
    );
    expect(container.querySelector(".eulen-chip")).toHaveAttribute("data-uppercase", "");
    expect(container.querySelector(".eulen-chip-label")).toHaveAttribute("data-shimmer", "brief");
    expect(container.querySelector(".eulen-chip-icon")).toHaveAttribute("aria-hidden", "true");
  });

  it("draws no shimmer on a selected or disabled chip, whose label has no room to brighten", () => {
    const { container } = renderIn(
      <>
        <Chip shimmer selected onClick={() => undefined}>
          Biology
        </Chip>
        <Chip shimmer disabled onClick={() => undefined}>
          Archive
        </Chip>
        <Chip shimmer onClick={() => undefined}>
          Reading
        </Chip>
      </>,
    );
    const labels = [...container.querySelectorAll(".eulen-chip-label")];
    expect(labels.map((label) => label.getAttribute("data-shimmer"))).toEqual([
      null,
      null,
      "brief",
    ]);
  });

  it("groups chips under a name, spaced or joined", () => {
    renderIn(
      <>
        <ChipGroup aria-label="Show">
          <Chip>All</Chip>
        </ChipGroup>
        <ChipGroup aria-label="Added" joined>
          <Chip>New</Chip>
        </ChipGroup>
      </>,
    );
    expect(screen.getByRole("group", { name: "Show" })).not.toHaveAttribute("data-joined");
    expect(screen.getByRole("group", { name: "Added" })).toHaveAttribute("data-joined", "");
  });
});
