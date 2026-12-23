import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { ThreadHeader } = await import("./ThreadHeader");

/** A made-up course link, as the chat feature draws one. */
const COURSE = <a href="/courses/c1">Cell biology · BIO 201</a>;

describe("ThreadHeader", () => {
  it("shows the course the conversation is filed under beside its title", () => {
    render(
      <I18nProvider locale="en">
        <ThreadHeader title="Enzymes" course={COURSE} />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Enzymes" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cell biology · BIO 201" })).toHaveAttribute(
      "href",
      "/courses/c1",
    );
  });

  it("offers Remove from course in its menu when given, even with nothing else to manage", async () => {
    const onLeaveCourse = vi.fn<() => void>();
    render(
      <I18nProvider locale="en">
        <ThreadHeader title="Enzymes" course={COURSE} onLeaveCourse={onLeaveCourse} />
      </I18nProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "More options for Enzymes" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Remove from course" }));
    expect(onLeaveCourse).toHaveBeenCalledOnce();
  });

  it("has no menu without an action, and names the item in Arabic", async () => {
    const { unmount } = render(
      <I18nProvider locale="en">
        <ThreadHeader title="Enzymes" course={COURSE} />
      </I18nProvider>,
    );
    expect(screen.queryByRole("button", { name: "More options for Enzymes" })).toBeNull();
    unmount();

    render(
      <I18nProvider locale="ar">
        <ThreadHeader title="الإنزيمات" course={COURSE} onLeaveCourse={() => undefined} />
      </I18nProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: /الإنزيمات/ }));
    expect(await screen.findByRole("menuitem", { name: "إزالة من المقرر" })).toBeInTheDocument();
  });
});
