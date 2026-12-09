import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({
  cue: () => undefined,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { MemoryReferences } = await import("./MemoryReferences");

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

const FACTS = [
  { id: "1b0b8a8e-0e4f-4f4f-9a51-6d1f6f6f0a01", content: "I study organic chemistry" },
  { id: "2b0b8a8e-0e4f-4f4f-9a51-6d1f6f6f0a02", content: "أفضّل الأمثلة المحلولة" },
];

describe("MemoryReferences", () => {
  it("names how many memories an answer used, and shows them with a way to manage them", async () => {
    renderIn(<MemoryReferences facts={FACTS} manageHref="/settings#memory" />);
    const trigger = screen.getByRole("button", { name: "Used 2 memories" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("I study organic chemistry")).toBeNull();

    await userEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(FACTS.map((fact) => fact.content));
    for (const item of items) expect(item).toHaveAttribute("dir", "auto");
    expect(screen.getByRole("link", { name: "Manage memory" })).toHaveAttribute(
      "href",
      "/settings#memory",
    );
  });

  it("counts in Arabic with its plural forms and Arabic-Indic digits", () => {
    renderIn(<MemoryReferences facts={FACTS} manageHref="/settings#memory" />, "ar");
    expect(screen.getByRole("button", { name: "استُخدمت ذكريان" })).toBeInTheDocument();
    renderIn(
      <MemoryReferences
        facts={[...FACTS, { id: "3b0b8a8e-0e4f-4f4f-9a51-6d1f6f6f0a03", content: "c" }]}
        manageHref="/settings#memory"
      />,
      "ar",
    );
    expect(screen.getByRole("button", { name: "استُخدمت ٣ ذكريات" })).toBeInTheDocument();
  });

  it("draws nothing when the answer drew on no memory", () => {
    const { container } = renderIn(<MemoryReferences facts={[]} manageHref="/settings#memory" />);
    expect(container).toBeEmptyDOMElement();
  });
});
