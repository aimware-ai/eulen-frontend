import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type KeyboardEvent, type ReactNode, createRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cues = vi.hoisted(() => [] as [string, Record<string, unknown> | undefined][]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string, options?: Record<string, unknown>) => cues.push([name, options]),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: { "data-cuelume-type": "" },
}));

const { SearchField } = await import("./SearchField");
const { Modal, ModalBody, ModalContent, ModalHeader, ModalTitle, ModalTrigger } =
  await import("../modal");

afterEach(() => {
  cues.length = 0;
});

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(
    <I18nProvider locale={locale}>
      <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
        {ui}
      </div>
    </I18nProvider>,
  );
}

function Held({ onValueChange }: { onValueChange?: (value: string) => void }) {
  const [query, setQuery] = useState("");
  return (
    <SearchField
      aria-label="Search your notes"
      value={query}
      onValueChange={(next) => {
        setQuery(next);
        onValueChange?.(next);
      }}
    />
  );
}

const CLEARED = [["close", { emphasis: "subtle", input: "mouse" }]];

describe("SearchField", () => {
  it("is a named search box that hands over every change, with Clear only while there are words", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(<Held onValueChange={onValueChange} />);
    const field = screen.getByRole("searchbox", { name: "Search your notes" });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    await user.type(field, "ce");
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual(["c", "ce"]);
    expect(screen.getByRole("button", { name: "Clear text" })).toBeInTheDocument();
  });

  it("clears by its button, keeps the focus in the field, and is heard once, as close", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(<Held onValueChange={onValueChange} />);
    const field = screen.getByRole("searchbox");
    await user.type(field, "cell");
    await user.click(screen.getByRole("button", { name: "Clear text" }));
    expect(field).toHaveValue("");
    expect(field).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith("");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(cues).toEqual(CLEARED);
  });

  it("reaches Clear by Tab, and gives the focus back to the field when it goes", async () => {
    const user = userEvent.setup();
    renderIn(<SearchField label="Find a term" defaultValue="enzyme" />);
    await user.tab();
    expect(screen.getByRole("searchbox", { name: "Find a term" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Clear text" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("searchbox")).toHaveFocus();
  });

  it("clears on Escape before a dialog around it closes, and lets the next Escape close it", async () => {
    const user = userEvent.setup();
    renderIn(
      <Modal>
        <ModalTrigger>Open</ModalTrigger>
        <ModalContent>
          <ModalHeader>
            <ModalTitle>Choose a course</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <SearchField aria-label="Search courses" />
          </ModalBody>
        </ModalContent>
      </Modal>,
    );
    await user.click(screen.getByRole("button", { name: "Open" }));
    await screen.findByRole("dialog");
    await user.type(screen.getByRole("searchbox"), "bio");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("leaves Escape to a page that has taken it", async () => {
    const user = userEvent.setup();
    renderIn(
      <SearchField
        aria-label="Search"
        defaultValue="cell"
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => event.preventDefault()}
      />,
    );
    await user.click(screen.getByRole("searchbox"));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("searchbox")).toHaveValue("cell");
    expect(cues).toEqual([]);
  });

  it("offers no Clear, and keeps its words on Escape, when it cannot be edited", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <SearchField aria-label="Read" defaultValue="cell" readOnly />
        <SearchField aria-label="Off" defaultValue="cell" disabled />
      </>,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    await user.click(screen.getByRole("searchbox", { name: "Read" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("searchbox", { name: "Read" })).toHaveValue("cell");
  });

  it("speaks Arabic, forwards its ref, and takes the Input's hint and error", () => {
    const ref = createRef<HTMLInputElement>();
    renderIn(
      <SearchField
        ref={ref}
        label="ابحث في ملاحظاتك"
        defaultValue="خلية"
        description="بالاسم أو الرمز"
        error="اختر ملاحظة"
      />,
      "ar",
    );
    expect(ref.current).toBe(screen.getByRole("searchbox", { name: "ابحث في ملاحظاتك" }));
    expect(ref.current).toHaveAccessibleDescription("بالاسم أو الرمز اختر ملاحظة");
    expect(ref.current).toHaveAttribute("dir", "auto");
    expect(screen.getByRole("button", { name: "امسح النص" })).toBeInTheDocument();
  });
});
