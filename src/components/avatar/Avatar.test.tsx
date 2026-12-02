import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";
import { Avatar, AvatarGroup } from "./Avatar";

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

function picture(container: HTMLElement): HTMLImageElement {
  const image = container.querySelector<HTMLImageElement>(".eulen-avatar-image");
  if (!image) throw new Error("no picture rendered");
  return image;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("Avatar", () => {
  it("is one image named for the person, with their initials drawn but not read", () => {
    const { container } = renderIn(<Avatar name="Lina Farah" />);
    const avatar = screen.getByRole("img", { name: "Lina Farah" });
    expect(avatar).toHaveAttribute("data-size", "md");
    expect(avatar).toHaveAttribute("data-shape", "circle");
    expect(container.querySelector(".eulen-avatar-fallback")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(avatar).toHaveTextContent("LF");
  });

  it("joins the status word to the name, in either language or the caller's words", () => {
    const english = renderIn(<Avatar name="Lina Farah" status="away" />);
    expect(screen.getByRole("img", { name: "Lina Farah, away" })).toHaveAttribute(
      "data-status",
      "away",
    );
    english.unmount();

    const arabic = renderIn(<Avatar name="لينا فرح" status="online" />, "ar");
    expect(screen.getByRole("img", { name: "لينا فرح، متصل" })).toBeInTheDocument();
    arabic.unmount();

    renderIn(<Avatar name="Lina Farah" status="busy" statusLabel="in a session" />);
    expect(screen.getByRole("img", { name: "Lina Farah, in a session" })).toBeInTheDocument();
  });

  it("prefers alt over name, and is decorative with neither", () => {
    const named = renderIn(<Avatar name="Lina Farah" alt="Your profile picture" />);
    expect(screen.getByRole("img", { name: "Your profile picture" })).toBeInTheDocument();
    named.unmount();

    const { container } = renderIn(<Avatar />);
    const avatar = container.querySelector(".eulen-avatar");
    expect(avatar).toHaveAttribute("aria-hidden", "true");
    expect(avatar).not.toHaveAttribute("role");
    expect(container.querySelector(".eulen-avatar-person")).toBeInTheDocument();
  });

  it("fades the picture in over the initials once it loads", () => {
    const { container } = renderIn(<Avatar name="Lina Farah" src="/lina.png" />);
    const image = picture(container);
    expect(image).toHaveAttribute("alt", "");
    expect(image).not.toHaveAttribute("data-loaded");
    act(() => {
      fireEvent.load(image);
    });
    expect(image).toHaveAttribute("data-loaded", "");
    // The initials stay beneath, so the picture fades in over them rather than over an empty circle.
    expect(container.querySelector(".eulen-avatar-fallback")).toHaveTextContent("LF");
  });

  it("keeps the initials when the picture fails", () => {
    const { container } = renderIn(<Avatar name="Omar Nasser" src="/missing.png" />);
    act(() => {
      fireEvent.error(picture(container));
    });
    expect(container.querySelector(".eulen-avatar-image")).toBeNull();
    expect(screen.getByRole("img", { name: "Omar Nasser" })).toHaveTextContent("ON");
  });

  it("waits out the fallback delay before showing initials while the picture loads", () => {
    vi.useFakeTimers();
    const { container } = renderIn(
      <Avatar name="Lina Farah" src="/lina.png" fallbackDelay={600} />,
    );
    expect(container.querySelector(".eulen-avatar-fallback")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(container.querySelector(".eulen-avatar-fallback")).toHaveTextContent("LF");
  });

  it("starts over when the picture's address changes", () => {
    const { container, rerender } = renderIn(<Avatar name="Lina Farah" src="/a.png" />);
    act(() => {
      fireEvent.error(picture(container));
    });
    rerender(
      <I18nProvider locale="en">
        <Avatar name="Lina Farah" src="/b.png" />
      </I18nProvider>,
    );
    expect(picture(container)).toHaveAttribute("src", "/b.png");
  });

  it("shows a custom fallback in place of initials", () => {
    renderIn(<Avatar alt="Everyone" fallback={<span data-testid="people" />} />);
    expect(screen.getByTestId("people")).toBeInTheDocument();
  });

  it("passes image attributes through to the picture", () => {
    const { container } = renderIn(
      <Avatar name="Lina Farah" src="/lina.png" imageProps={{ loading: "lazy" }} />,
    );
    expect(picture(container)).toHaveAttribute("loading", "lazy");
  });
});

describe("AvatarGroup", () => {
  it("is a named group whose members take its size and shape unless they set their own", () => {
    renderIn(
      <AvatarGroup aria-label="Study group" size="sm" shape="square">
        <Avatar name="Lina Farah" />
        <Avatar name="Sami Haddad" size="lg" />
      </AvatarGroup>,
    );
    expect(screen.getByRole("group", { name: "Study group" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Lina Farah" })).toHaveAttribute("data-size", "sm");
    expect(screen.getByRole("img", { name: "Lina Farah" })).toHaveAttribute("data-shape", "square");
    expect(screen.getByRole("img", { name: "Sami Haddad" })).toHaveAttribute("data-size", "lg");
  });

  it("shows at most max avatars and counts the rest, with plural forms in Arabic", () => {
    const english = renderIn(
      <AvatarGroup aria-label="Study group" max={2}>
        <Avatar name="Lina Farah" />
        <Avatar name="Sami Haddad" />
        <Avatar name="Nora Khalil" />
        <Avatar name="Omar Nasser" />
      </AvatarGroup>,
    );
    expect(screen.getAllByRole("img")).toHaveLength(3);
    expect(screen.getByRole("img", { name: "and 2 more" })).toHaveTextContent("+2");
    expect(screen.queryByRole("img", { name: "Nora Khalil" })).toBeNull();
    english.unmount();

    renderIn(
      <AvatarGroup aria-label="مجموعة" max={1}>
        <Avatar name="لينا فرح" />
        <Avatar name="سامي حداد" />
        <Avatar name="نورة الخليل" />
      </AvatarGroup>,
      "ar",
    );
    expect(screen.getByRole("img", { name: "وشخصان آخران" })).toHaveTextContent("+٢");
  });

  it("names the count in the caller's words", () => {
    renderIn(
      <AvatarGroup
        aria-label="Reviewers"
        max={1}
        countLabel={(hidden) => `${hidden} other reviewer`}
      >
        <Avatar name="Lina Farah" />
        <Avatar name="Sami Haddad" />
      </AvatarGroup>,
    );
    expect(screen.getByRole("img", { name: "1 other reviewer" })).toBeInTheDocument();
  });

  it("stacks each avatar over the next, so every presence dot stays in view", () => {
    renderIn(
      <AvatarGroup aria-label="Study group">
        <Avatar name="Lina Farah" status="online" />
        <Avatar name="Sami Haddad" />
        <Avatar name="Nora Khalil" />
      </AvatarGroup>,
    );
    const levels = screen.getAllByRole("img").map((avatar) => Number(avatar.style.zIndex));
    expect(levels).toEqual([3, 2, 1]);
  });

  it("lifts the pointed avatar under a mouse, its neighbours less, and settles on leave", () => {
    renderIn(
      <AvatarGroup aria-label="Study group">
        <Avatar name="Lina Farah" />
        <Avatar name="Sami Haddad" />
        <Avatar name="Nora Khalil" />
      </AvatarGroup>,
    );
    const group = screen.getByRole("group", { name: "Study group" });
    const [lina, sami, nora] = screen.getAllByRole("img");
    if (!lina || !sami || !nora) throw new Error("expected three avatars");

    fireEvent.pointerMove(sami, { pointerType: "mouse" });
    const lifted = [lina, sami, nora].map((avatar) =>
      avatar.style.getPropertyValue("--avatar-shift"),
    );
    expect(lifted).toEqual(["-1.800px", "-4.000px", "-1.800px"]);
    expect(sami.style.getPropertyValue("--avatar-active-scale")).toBe("1.05");

    fireEvent.pointerLeave(group);
    expect(sami.style.getPropertyValue("--avatar-shift")).toBe("");
  });

  it("holds still when motion is reduced", () => {
    document.documentElement.setAttribute("data-reduce-motion", "");
    try {
      renderIn(
        <AvatarGroup aria-label="Study group">
          <Avatar name="Lina Farah" />
          <Avatar name="Sami Haddad" />
        </AvatarGroup>,
      );
      const sami = screen.getByRole("img", { name: "Sami Haddad" });
      fireEvent.pointerMove(sami, { pointerType: "mouse" });
      expect(sami.style.getPropertyValue("--avatar-shift")).toBe("");
    } finally {
      document.documentElement.removeAttribute("data-reduce-motion");
    }
  });

  it("ignores touch and pen, which have no hover", () => {
    renderIn(
      <AvatarGroup aria-label="Study group">
        <Avatar name="Lina Farah" />
        <Avatar name="Sami Haddad" />
      </AvatarGroup>,
    );
    const sami = screen.getByRole("img", { name: "Sami Haddad" });
    fireEvent.pointerMove(sami, { pointerType: "touch" });
    expect(sami.style.getPropertyValue("--avatar-shift")).toBe("");
  });
});
