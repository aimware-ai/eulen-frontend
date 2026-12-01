import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  TYPING_FIELD_PROPS: { "data-cuelume-type": "" },
}));

const { NumberField } = await import("./NumberField");

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

beforeEach(() => cue.mockClear());

describe("probe", () => {
  it("A: at max, typing beyond and leaving", async () => {
    const calls: unknown[] = [];
    renderIn(
      <NumberField
        label="Cards"
        defaultValue={50}
        min={5}
        max={50}
        onValueChange={(v, d) => calls.push([v, d.reason])}
      />,
    );
    const user = userEvent.setup();
    const field = screen.getByRole("spinbutton");
    await user.click(field);
    await user.keyboard("{End}0");
    console.log("A text while typing", (field as HTMLInputElement).value, field.getAttribute("aria-valuenow"));
    await user.tab();
    console.log("A after blur", (field as HTMLInputElement).value, JSON.stringify(calls), JSON.stringify(screen.getByRole("status").textContent));
  });

  it("A2: clamp twice in a row", async () => {
    renderIn(<NumberField label="Cards" min={5} max={50} />);
    const user = userEvent.setup();
    const field = screen.getByRole("spinbutton");
    await user.click(field);
    await user.keyboard("500");
    await user.tab();
    console.log("A2 first", JSON.stringify(screen.getByRole("status").textContent));
    await user.click(field);
    await user.keyboard("{End}9");
    console.log("A2 typing", (field as HTMLInputElement).value, JSON.stringify(screen.getByRole("status").textContent));
    await user.tab();
    console.log("A2 second", (field as HTMLInputElement).value, JSON.stringify(screen.getByRole("status").textContent));
  });

  it("A3: typing out of range, valuenow during typing", async () => {
    const calls: unknown[] = [];
    renderIn(<NumberField label="Cards" min={5} max={50} onValueChange={(v, d) => calls.push([v, d.reason])} />);
    const user = userEvent.setup();
    const field = screen.getByRole("spinbutton");
    await user.click(field);
    await user.keyboard("500");
    console.log("A3", (field as HTMLInputElement).value, field.getAttribute("aria-valuenow"), JSON.stringify(calls));
  });

  it("B: keyboard-like click (detail 0) on a stepper sounds", () => {
    renderIn(<NumberField label="Cards" defaultValue={5} />);
    const inc = screen.getByRole("button", { name: "Increase" });
    fireEvent.click(inc, { detail: 0 });
    console.log("B value", (screen.getByRole("spinbutton") as HTMLInputElement).value, "cue calls", cue.mock.calls.length, inc.getAttribute("tabindex"));
  });

  it("F: space in the middle and caret", async () => {
    renderIn(<NumberField label="Cards" />);
    const user = userEvent.setup();
    const field = screen.getByRole("spinbutton") as HTMLInputElement;
    await user.click(field);
    await user.keyboard("1234");
    field.setSelectionRange(2, 2);
    await user.keyboard(" ");
    console.log("F", JSON.stringify(field.value), field.selectionStart);
    await user.keyboard("9");
    console.log("F2", JSON.stringify(field.value), field.selectionStart);
  });

  it("G: paste a decimal into a whole-number field", async () => {
    renderIn(<NumberField label="Cards" defaultValue={7} />);
    const user = userEvent.setup();
    const field = screen.getByRole("spinbutton") as HTMLInputElement;
    await user.click(field);
    await user.paste("1.5");
    console.log("G", JSON.stringify(field.value));
  });

  it("H: Arabic negative", async () => {
    const calls: unknown[] = [];
    renderIn(<NumberField label="x" min={-100} onValueChange={(v) => calls.push(v)} />, "ar");
    const user = userEvent.setup();
    const field = screen.getByRole("spinbutton") as HTMLInputElement;
    await user.click(field);
    await user.keyboard("-5");
    await user.tab();
    console.log("H", JSON.stringify(field.value), JSON.stringify(calls));
    await user.click(field);
    await user.keyboard("{End}0");
    await user.tab();
    console.log("H2", JSON.stringify(field.value), JSON.stringify(calls));
  });

  it("I: controlled value, parent ignores change", async () => {
    renderIn(<NumberField label="Q" value={10} min={1} max={100} />);
    const user = userEvent.setup();
    const field = screen.getByRole("spinbutton") as HTMLInputElement;
    await user.click(screen.getByRole("button", { name: "Increase" }));
    console.log("I", field.value, field.getAttribute("aria-valuenow"));
  });
});
