import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";
import { Badge } from "./Badge";

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

function badge(container: HTMLElement): HTMLElement {
  const found = container.querySelector<HTMLElement>(".eulen-badge");
  if (!found) throw new Error("no badge rendered");
  return found;
}

describe("Badge", () => {
  it("is plain text with its variant and size, never focusable", () => {
    const { container } = renderIn(<Badge>Draft</Badge>);
    const element = badge(container);
    expect(element.tagName).toBe("SPAN");
    expect(element).toHaveAttribute("data-variant", "neutral");
    expect(element).toHaveAttribute("data-size", "md");
    expect(element).not.toHaveAttribute("tabindex");
    expect(screen.getByText("Draft")).toBeInTheDocument();
  });

  it("draws one character as a circle, and anything longer as a pill", () => {
    const { container, rerender } = renderIn(<Badge count={7} />);
    expect(badge(container)).toHaveAttribute("data-circle", "");
    rerender(
      <I18nProvider locale="en">
        <Badge count={12} />
      </I18nProvider>,
    );
    expect(badge(container)).not.toHaveAttribute("data-circle");
    rerender(
      <I18nProvider locale="en">
        <Badge dot>4</Badge>
      </I18nProvider>,
    );
    expect(badge(container)).not.toHaveAttribute("data-circle");
  });

  it("formats a count in the interface's digits and caps it at its maximum", () => {
    const english = renderIn(<Badge count={152} />);
    expect(badge(english.container)).toHaveTextContent("99+");
    english.unmount();

    const arabic = renderIn(<Badge count={7} />, "ar");
    expect(badge(arabic.container)).toHaveTextContent("٧");
    arabic.unmount();

    const capped = renderIn(<Badge count={1200} max={999} />, "ar");
    expect(badge(capped.container)).toHaveTextContent("٩٩٩+");
  });

  it("reads its label instead of its digits when given one", () => {
    const { container } = renderIn(<Badge count={3} label="3 unread" />);
    expect(screen.getByText("3 unread")).toHaveClass("eulen-visually-hidden");
    expect(container.querySelector(".eulen-badge-label")).toHaveAttribute("aria-hidden", "true");
  });

  it("hides its dot and icons from assistive technology", () => {
    const { container } = renderIn(
      <Badge variant="success" dot leadingIcon={<svg />} trailingIcon={<svg />}>
        Synced
      </Badge>,
    );
    const decorations = container.querySelectorAll(".eulen-badge-dot, .eulen-badge-icon");
    expect(decorations).toHaveLength(3);
    for (const decoration of decorations) expect(decoration).toHaveAttribute("aria-hidden", "true");
  });

  it("lets each text resolve its own direction", () => {
    const { container } = renderIn(<Badge>تمت المزامنة</Badge>, "ar");
    expect(container.querySelector(".eulen-badge-label")).toHaveAttribute("dir", "auto");
  });
});
