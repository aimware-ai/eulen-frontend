import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";
import { Avatar, AvatarGroup } from "./Avatar";

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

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
    expect(container.querySelector("img")).toBeNull();
  });

  it("draws Arabic initials apart, skipping the article", () => {
    renderIn(<Avatar name="نورة الخليل" />, "ar");
    expect(screen.getByRole("img", { name: "نورة الخليل" })).toHaveTextContent("ن‌خ");
  });

  it("prefers alt over name, and is decorative with neither", () => {
    const named = renderIn(<Avatar name="Lina Farah" alt="Your profile" />);
    expect(screen.getByRole("img", { name: "Your profile" })).toHaveTextContent("LF");
    named.unmount();

    const blank = renderIn(<Avatar name="  " />);
    expect(blank.container.querySelector(".eulen-avatar")).toHaveAttribute("aria-hidden", "true");
    blank.unmount();

    const { container } = renderIn(<Avatar />);
    const avatar = container.querySelector(".eulen-avatar");
    expect(avatar).toHaveAttribute("aria-hidden", "true");
    expect(avatar).not.toHaveAttribute("role");
    expect(container.querySelector(".eulen-avatar-person")).toBeInTheDocument();
  });
});

describe("Avatar picture", () => {
  it("keeps the initials until the picture has loaded, then shows the picture over them", () => {
    const { container } = renderIn(<Avatar name="Lina Farah" src="blob:http://x/1" />);
    const avatar = screen.getByRole("img", { name: "Lina Farah" });
    const picture = container.querySelector("img");
    if (picture === null) throw new Error("no picture");
    expect(picture).toHaveAttribute("alt", "");
    expect(avatar).not.toHaveAttribute("data-picture");
    expect(avatar).toHaveTextContent("LF");

    fireEvent.load(picture);
    expect(avatar).toHaveAttribute("data-picture", "shown");
    // Still one image with one name: the picture is how it is drawn, not a second image.
    expect(screen.getAllByRole("img")).toHaveLength(1);
  });

  it("falls back to the initials when the picture fails, and starts again for a new address", () => {
    const { container, rerender } = renderIn(<Avatar name="Lina Farah" src="blob:http://x/1" />);
    const failing = container.querySelector("img");
    if (failing === null) throw new Error("no picture");
    fireEvent.error(failing);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: "Lina Farah" })).toHaveTextContent("LF");

    rerender(
      <I18nProvider locale="en">
        <Avatar name="Lina Farah" src="blob:http://x/2" />
      </I18nProvider>,
    );
    expect(container.querySelector("img")).toHaveAttribute("src", "blob:http://x/2");
    expect(screen.getByRole("img", { name: "Lina Farah" })).not.toHaveAttribute("data-picture");
  });

  it("ignores an empty address", () => {
    const { container } = renderIn(<Avatar name="Lina Farah" src="" />);
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("Avatar presence", () => {
  it.each([
    ["online", "Lina Farah, online"],
    ["away", "Lina Farah, away"],
    ["busy", "Lina Farah, busy"],
    ["offline", "Lina Farah, offline"],
  ] as const)("draws %s and reads it with the name", (presence, name) => {
    const { container } = renderIn(<Avatar name="Lina Farah" presence={presence} />);
    expect(screen.getByRole("img", { name })).toBeInTheDocument();
    const mark = container.querySelector(".eulen-avatar-presence");
    expect(mark).toHaveAttribute("data-presence", presence);
    expect(mark).toHaveAttribute("aria-hidden", "true");
  });

  it.each([
    ["online", "نورة الخليل، متصل"],
    ["away", "نورة الخليل، غير نشط"],
    ["busy", "نورة الخليل، مشغول"],
    ["offline", "نورة الخليل، غير متصل"],
  ] as const)("reads %s in Arabic", (presence, name) => {
    renderIn(<Avatar name="نورة الخليل" presence={presence} />, "ar");
    expect(screen.getByRole("img", { name })).toBeInTheDocument();
  });

  it("is neither drawn nor read in a group, where the next avatar would cover it", () => {
    const { container } = renderIn(
      <AvatarGroup aria-label="Study group">
        <Avatar name="Lina Farah" presence="online" />
      </AvatarGroup>,
    );
    expect(screen.getByRole("img", { name: "Lina Farah" })).toBeInTheDocument();
    expect(container.querySelector(".eulen-avatar-presence")).toBeNull();
  });

  it("leaves a decorative avatar decorative", () => {
    const { container } = renderIn(<Avatar presence="online" />);
    expect(container.querySelector(".eulen-avatar")).toHaveAttribute("aria-hidden", "true");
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
