import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { Tabs, TabsList, TabsPanel, TabsSeparator, TabsTab } = await import("./Tabs");

beforeEach(() => {
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(
    <I18nProvider locale={locale}>
      <div dir={locale === "ar" ? "rtl" : "ltr"}>{ui}</div>
    </I18nProvider>,
  );
}

function Course({ activateOnFocus }: { activateOnFocus?: boolean }) {
  return (
    <Tabs defaultValue="notes">
      <TabsList
        aria-label="Course views"
        {...(activateOnFocus === undefined ? {} : { activateOnFocus })}
      >
        <TabsTab value="notes">Notes</TabsTab>
        <TabsTab value="cards">Flashcards</TabsTab>
        <TabsTab value="sources">Sources</TabsTab>
      </TabsList>
      <TabsPanel value="notes">Your notes</TabsPanel>
      <TabsPanel value="cards">Your flashcards</TabsPanel>
      <TabsPanel value="sources">Your sources</TabsPanel>
    </Tabs>
  );
}

function CourseHeldByPage() {
  const [value, setValue] = useState("notes");
  return (
    <>
      <Tabs value={value} onValueChange={setValue}>
        <TabsList aria-label="Course views">
          <TabsTab value="notes">Notes</TabsTab>
          <TabsTab value="cards">Flashcards</TabsTab>
        </TabsList>
        <TabsPanel value="notes">Your notes</TabsPanel>
        <TabsPanel value="cards">Your flashcards</TabsPanel>
      </Tabs>
      <button type="button" onClick={() => setValue("cards")}>
        Open flashcards
      </button>
    </>
  );
}

describe("Tabs", () => {
  it("is a named tablist whose tabs control their panels", () => {
    renderIn(<Course />);
    const list = screen.getByRole("tablist", { name: "Course views" });
    const notes = screen.getByRole("tab", { name: "Notes" });
    expect(notes).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveTextContent("Your notes");
    expect(notes).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveAccessibleName("Notes");
    expect(list.closest(".eulen-tabs")).toHaveAttribute("data-variant", "segmented");
    expect(list.closest(".eulen-tabs")).toHaveAttribute("data-size", "md");
  });

  it("opens a tab on a press, sounding select toward the end, then back", async () => {
    const user = userEvent.setup();
    renderIn(<Course />);
    await user.click(screen.getByRole("tab", { name: "Sources" }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Your sources");
    expect(cue).toHaveBeenLastCalledWith("select", { direction: "forward" });
    await user.click(screen.getByRole("tab", { name: "Notes" }));
    expect(cue).toHaveBeenLastCalledWith("select", { direction: "back" });
    // A press on the open tab changes nothing and sounds nothing.
    await user.click(screen.getByRole("tab", { name: "Notes" }));
    expect(cue).toHaveBeenCalledTimes(2);
  });

  it("follows the arrow keys at once, with Home and End, as one tab stop", async () => {
    const user = userEvent.setup();
    renderIn(<Course />);
    await user.tab();
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Flashcards" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Your flashcards");
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Sources" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveAttribute("aria-selected", "true");
    // Tab leaves the list for the panel.
    await user.tab();
    expect(screen.getByRole("tabpanel")).toHaveFocus();
  });

  it("turns the arrow keys around in Arabic", async () => {
    const user = userEvent.setup();
    renderIn(<Course />, "ar");
    await user.tab();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Flashcards" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Flashcards" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("with activation on focus off, moves with the arrows and opens with Enter", async () => {
    const user = userEvent.setup();
    renderIn(<Course activateOnFocus={false} />);
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Flashcards" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveAttribute("aria-selected", "true");
    expect(cue).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("tab", { name: "Flashcards" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(cue).toHaveBeenLastCalledWith("select", { direction: "forward" });
  });

  it("keeps a disabled tab closed, with its reason as its description", async () => {
    const user = userEvent.setup();
    renderIn(
      <Tabs defaultValue="notes">
        <TabsList aria-label="Course views">
          <TabsTab value="notes">Notes</TabsTab>
          <TabsTab value="quiz" disabled aria-describedby="reason">
            Quiz
          </TabsTab>
        </TabsList>
        <p id="reason">Add a reading to this course first.</p>
        <TabsPanel value="notes">Your notes</TabsPanel>
      </Tabs>,
    );
    const quiz = screen.getByRole("tab", { name: "Quiz" });
    expect(quiz).toHaveAttribute("aria-disabled", "true");
    expect(quiz).toHaveAccessibleDescription("Add a reading to this course first.");
    await user.click(quiz);
    expect(quiz).toHaveAttribute("aria-selected", "false");
    expect(cue).not.toHaveBeenCalled();
  });

  it("follows a page that holds the choice, and sounds only what the student chose", async () => {
    const user = userEvent.setup();
    renderIn(<CourseHeldByPage />);
    await user.click(screen.getByRole("button", { name: "Open flashcards" }));
    expect(screen.getByRole("tab", { name: "Flashcards" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Your flashcards");
    expect(cue).not.toHaveBeenCalled();
    await user.click(screen.getByRole("tab", { name: "Notes" }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Your notes");
    expect(cue).toHaveBeenCalledWith("select", { direction: "back" });
  });

  it("draws a separator that the keyboard and screen readers pass over", async () => {
    const user = userEvent.setup();
    renderIn(
      <Tabs defaultValue="overview" variant="line" size="lg">
        <TabsList aria-label="Course views">
          <TabsTab value="overview">Overview</TabsTab>
          <TabsSeparator />
          <TabsTab value="notes">Notes</TabsTab>
        </TabsList>
      </Tabs>,
    );
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(document.querySelector(".eulen-tabs-separator")).toHaveAttribute("aria-hidden", "true");
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveFocus();
    expect(document.querySelector(".eulen-tabs")).toHaveAttribute("data-variant", "line");
  });

  it("puts an icon before the label, hidden from assistive technology", () => {
    renderIn(
      <Tabs defaultValue="next" orientation="vertical">
        <TabsList aria-label="Library views">
          <TabsTab value="next" icon={<svg data-testid="arrow" />}>
            Up next
          </TabsTab>
        </TabsList>
      </Tabs>,
    );
    const tab = screen.getByRole("tab", { name: "Up next" });
    expect(screen.getByTestId("arrow").parentElement).toHaveAttribute("aria-hidden", "true");
    expect(tab.closest('[role="tablist"]')).toHaveAttribute("aria-orientation", "vertical");
  });
});
