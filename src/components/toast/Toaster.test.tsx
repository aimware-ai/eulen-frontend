import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";
import { SETTLED_TIMEOUT_MS, toast } from "./toast";
import { Toaster } from "./Toaster";

function renderToaster(locale: Locale = "en") {
  return render(
    <I18nProvider locale={locale}>
      <Toaster />
    </I18nProvider>,
  );
}

function show(run: () => unknown) {
  act(() => {
    run();
  });
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** The toast cards on screen, ignoring any that Base UI keeps mounted while they leave. */
function cards() {
  return [...document.querySelectorAll<HTMLElement>(".eulen-toast")].filter(
    (card) => !card.hasAttribute("data-ending-style"),
  );
}

function onlyCard(): HTMLElement {
  const [card, ...rest] = cards();
  expect(rest).toHaveLength(0);
  if (!card) throw new Error("expected one toast on screen");
  return card;
}

function setupUser() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/**
 * F6 moves focus into the notifications region, as a keyboard or screen-reader user does. Until then,
 * Base UI keeps the toasts' controls out of the accessibility tree and announces the toasts through
 * its live regions instead.
 */
async function enterStack(user: ReturnType<typeof setupUser>) {
  await user.keyboard("{F6}");
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  act(() => {
    toast.dismiss();
    vi.runOnlyPendingTimers();
  });
  vi.useRealTimers();
});

describe("Toaster", () => {
  it("labels the stack as a notifications region in the reader's language", () => {
    const english = renderToaster("en");
    expect(screen.getByLabelText("Notifications")).toBeInTheDocument();
    english.unmount();

    renderToaster("ar");
    expect(screen.getByLabelText("الإشعارات")).toBeInTheDocument();
  });

  it("shows, in order, the toasts raised before any toaster was drawn", () => {
    // The app draws its toaster just after the first paint; nothing raised before then is lost.
    show(() => toast({ id: "early", status: "pending", title: "Saving" }));
    show(() => toast.update("early", { status: "success", title: "Saved" }));
    show(() => toast({ status: "failure", title: "Not sent" }));
    renderToaster();
    expect(
      cards()
        .map((card) => card.getAttribute("data-status"))
        .toSorted((a, b) => (a ?? "").localeCompare(b ?? "")),
    ).toEqual(["failure", "success"]);
  });

  it("shows an idle toast and closes it once it has settled for five seconds", () => {
    renderToaster();
    show(() => toast("Link copied"));

    const card = onlyCard();
    expect(card).toHaveAttribute("data-status", "idle");
    expect(
      within(card).getByText("Link copied", { selector: ".eulen-visually-hidden" }),
    ).toBeVisible();

    advance(SETTLED_TIMEOUT_MS - 100);
    expect(cards()).toHaveLength(1);
    advance(200);
    expect(cards()).toHaveLength(0);
  });

  it("keeps a pending toast until it resolves, then changes it in place and closes it after it settles", () => {
    renderToaster();
    let id = "";
    show(() => {
      id = toast.pending("Exporting your summary");
    });
    const card = onlyCard();
    expect(card).toHaveAttribute("data-status", "pending");
    // The title shimmers while the work runs, and only the drawn words, never the announced string.
    const title = () => card.querySelector(".eulen-toast-title .eulen-morph-visual");
    expect(title()).toHaveAttribute("data-shimmer", "loop");
    expect(card.querySelectorAll("[data-shimmer]")).toHaveLength(1);

    advance(SETTLED_TIMEOUT_MS * 3);
    expect(onlyCard()).toBe(card);

    show(() => toast.update(id, { status: "success", title: "Summary exported" }));
    expect(onlyCard()).toBe(card);
    expect(card).toHaveAttribute("data-status", "success");
    expect(title()).not.toHaveAttribute("data-shimmer");

    advance(SETTLED_TIMEOUT_MS + 100);
    expect(cards()).toHaveLength(0);
  });

  it("never closes a failure on a timer and shows its copyable reference", async () => {
    renderToaster();
    const user = setupUser();
    show(() =>
      toast({
        status: "failure",
        title: "Couldn’t upload Lecture 7.pdf",
        description: "Check your connection and try again.",
        referenceId: "7f3c2a9e-1b4d-4c8e-9a0f-2d6b5e8c1a37",
      }),
    );

    advance(SETTLED_TIMEOUT_MS * 6);
    const card = onlyCard();
    expect(card).toHaveAttribute("data-status", "failure");
    expect(within(card).getByText("7f3c2a9e-1b4d-4c8e-9a0f-2d6b5e8c1a37")).toHaveAttribute(
      "dir",
      "ltr",
    );
    await enterStack(user);
    expect(within(card).getByRole("button", { name: "Copy reference" })).toBeInTheDocument();
  });

  it("shows a reference only on failures", () => {
    renderToaster();
    show(() => toast({ status: "success", title: "Saved", referenceId: "abc" }));
    expect(within(onlyCard()).queryByText("Reference")).not.toBeInTheDocument();
  });

  it("updates the existing toast instead of stacking a second one when the same id is shown again", () => {
    renderToaster();
    show(() =>
      toast({ id: "upload-7", status: "failure", title: "Couldn’t upload Lecture 7.pdf" }),
    );
    show(() =>
      toast({ id: "upload-7", status: "failure", title: "Couldn’t upload Lecture 7.pdf" }),
    );
    expect(cards()).toHaveLength(1);
  });

  it("changes a toast still open under the same id in place, to what it says now", async () => {
    renderToaster();
    show(() =>
      toast({
        id: "export-1",
        status: "pending",
        title: "Exporting report…",
      }),
    );
    show(() =>
      toast({
        id: "export-1",
        status: "failure",
        title: "Couldn’t export this report",
        description: "The file couldn’t be made. Try again in a moment.",
      }),
    );
    expect(cards()).toHaveLength(1);
    expect(onlyCard()).toHaveTextContent("Couldn’t export this report");
    expect(onlyCard()).toHaveTextContent("The file couldn’t be made.");
  });

  it("runs the single action and drops it once the toast moves to a state without one", async () => {
    renderToaster();
    const user = setupUser();
    const onAction = vi.fn<() => void>();
    let id = "";
    show(() => {
      id = toast({
        status: "failure",
        title: "Couldn’t upload",
        action: { label: "Try again", onAction },
      });
    });

    await enterStack(user);
    await user.click(within(onlyCard()).getByRole("button", { name: "Try again" }));
    expect(onAction).toHaveBeenCalledTimes(1);

    show(() => toast.update(id, { status: "success", title: "Uploaded" }));
    expect(onlyCard().querySelector(".eulen-toast-action")).toBeNull();
  });

  it("closes from its labelled close button", async () => {
    renderToaster();
    const user = setupUser();
    show(() => toast({ status: "failure", title: "Couldn’t upload" }));

    await enterStack(user);
    await user.click(within(onlyCard()).getByRole("button", { name: "Close notification" }));
    advance(1000);
    expect(cards()).toHaveLength(0);
  });

  it("copies the reference and confirms it", async () => {
    renderToaster();
    const user = setupUser();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    show(() => toast({ status: "failure", title: "Couldn’t upload", referenceId: "ref-42" }));

    await enterStack(user);
    await user.click(within(onlyCard()).getByRole("button", { name: "Copy reference" }));
    expect(writeText).toHaveBeenCalledWith("ref-42");
    expect(
      within(onlyCard()).getByRole("button", { name: "Reference copied" }),
    ).toBeInTheDocument();
  });

  it("lets every text slot resolve its own direction, and uses Arabic labels in Arabic", async () => {
    renderToaster("ar");
    const user = setupUser();
    show(() =>
      toast({ status: "failure", title: "تعذّر رفع Lecture 7.pdf", description: "تحقّق من اتصالك" }),
    );
    const card = onlyCard();
    expect(card.querySelector(".eulen-toast-title")).toHaveAttribute("dir", "auto");
    expect(card.querySelector(".eulen-toast-description")).toHaveAttribute("dir", "auto");
    await enterStack(user);
    expect(within(card).getByRole("button", { name: "إغلاق الإشعار" })).toBeInTheDocument();
  });

  it("writes a description in a stated language in that language and direction, isolated", () => {
    renderToaster("en");
    show(() =>
      toast({
        id: "own-language",
        status: "failure",
        title: "Reduce motion setting not saved",
        description: "أنت غير مسجَّل الدخول. سجِّل الدخول وحاول مرة أخرى.",
        descriptionLanguage: "ar",
      }),
    );
    const description = onlyCard().querySelector(".eulen-toast-description");
    expect(description).toHaveAttribute("lang", "ar");
    expect(description).toHaveAttribute("dir", "rtl");
    // The rest of the card stays in the interface's language.
    expect(onlyCard().querySelector(".eulen-toast-title")).toHaveAttribute("dir", "auto");
    expect(onlyCard().querySelector(".eulen-toast-title")).not.toHaveAttribute("lang");

    // An update without a stated language returns the description to the interface's.
    show(() =>
      toast({
        id: "own-language",
        status: "failure",
        title: "Reduce motion setting not saved",
        description: "Check your connection, then try again.",
      }),
    );
    expect(onlyCard().querySelector(".eulen-toast-description")).not.toHaveAttribute("lang");
  });

  it("shows only the most recent toasts and keeps older ones out of sight", () => {
    renderToaster();
    show(() => {
      for (const n of [1, 2, 3, 4]) toast({ status: "failure", title: `Failure ${n}` });
    });
    const limited = cards().filter((card) => card.hasAttribute("data-limited"));
    expect(cards()).toHaveLength(4);
    expect(limited).toHaveLength(1);
  });
});

describe("toast.promise", () => {
  it("resolves to a success in place", async () => {
    renderToaster();
    const { promise: work, resolve } = Promise.withResolvers<string>();
    let result: Promise<string> = Promise.resolve("");
    show(() => {
      result = toast.promise(work, {
        pending: { title: "Saving your notes" },
        success: (value) => ({ title: `Saved ${value}` }),
        failure: () => ({ title: "Couldn’t save your notes" }),
      });
    });
    expect(onlyCard()).toHaveAttribute("data-status", "pending");

    await act(async () => {
      resolve("notes");
      await result;
    });
    expect(onlyCard()).toHaveAttribute("data-status", "success");
  });

  it("turns a rejection into a failure and passes the rejection on", async () => {
    renderToaster();
    const failure = new Error("network");
    let result: Promise<never> = Promise.reject(failure);
    result.catch(() => undefined);
    show(() => {
      result = toast.promise(Promise.reject(failure), {
        pending: { title: "Saving your notes" },
        success: () => ({ title: "Notes saved" }),
        failure: () => ({ title: "Couldn’t save your notes" }),
      });
    });

    await act(async () => {
      await expect(result).rejects.toBe(failure);
    });
    expect(onlyCard()).toHaveAttribute("data-status", "failure");
  });
});
