import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { FeedbackRating, FeedbackValue } from "./AnswerFeedback";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { AnswerFeedback } = await import("./AnswerFeedback");

/** jsdom has no `DOMMatrixReadOnly`; a button's label morph reads one: an identity is where it rests. */
class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

const REASONS = [
  { id: "incorrect", label: "Incorrect" },
  { id: "too_long", label: "Too long" },
];

type Details = { reasons: string[]; note: string | null };

/** The screen's part: it keeps the value, as the query cache does. */
function Rated({
  initial = null,
  onRate = vi.fn<(rating: FeedbackRating | null) => void>(),
  onDetails = () => Promise.resolve(),
}: {
  initial?: FeedbackValue | null;
  onRate?: (rating: FeedbackRating | null) => void;
  onDetails?: (details: Details) => Promise<unknown>;
}) {
  const [value, setValue] = useState<FeedbackValue | null>(initial);
  return (
    <AnswerFeedback
      value={value}
      reasons={REASONS}
      onRate={(rating) => {
        onRate(rating);
        setValue(rating === null ? null : { rating, reasons: [], note: null });
      }}
      onDetails={async (details) => {
        await onDetails(details);
        setValue({ rating: "not_helpful", ...details });
      }}
    />
  );
}

// The screen's part when saving fails: the rating shown goes back to none.
function Failing() {
  const [value, setValue] = useState<FeedbackValue | null>(null);
  return (
    <AnswerFeedback
      value={value}
      reasons={REASONS}
      onRate={(rating) => {
        setValue(rating === null ? null : { rating, reasons: [], note: null });
        if (rating !== null) setTimeout(() => setValue(null), 0);
      }}
      onDetails={() => Promise.resolve()}
    />
  );
}

const helpful = () => screen.getByRole("button", { name: "Helpful" });
const notHelpful = () => screen.getByRole("button", { name: "Not helpful" });

describe("AnswerFeedback", () => {
  it("returns focus to Not helpful when a failed save takes the form away", async () => {
    renderIn(<Failing />);
    await userEvent.click(notHelpful());
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    await waitFor(() => expect(notHelpful()).toHaveFocus());
    expect(notHelpful()).toHaveAttribute("aria-pressed", "false");
  });

  it("does not claim to expand while rated Not helpful with the form closed", async () => {
    renderIn(<Rated />);
    await userEvent.click(notHelpful());
    expect(notHelpful()).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(notHelpful()).toHaveAttribute("aria-pressed", "true");
    expect(notHelpful()).not.toHaveAttribute("aria-expanded");
  });

  it("offers Helpful and Not helpful as a named pair of toggles, neither pressed", () => {
    renderIn(<Rated />);
    expect(screen.getByRole("group", { name: "Rate this answer" })).toBeInTheDocument();
    expect(helpful()).toHaveAttribute("aria-pressed", "false");
    expect(notHelpful()).toHaveAttribute("aria-pressed", "false");
  });

  it("rates Helpful at once, says so, and takes it back on a second press", async () => {
    const onRate = vi.fn<(rating: FeedbackRating | null) => void>();
    renderIn(<Rated onRate={onRate} />);
    await userEvent.click(helpful());
    expect(onRate).toHaveBeenLastCalledWith("helpful");
    expect(helpful()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Marked as helpful.")).toBeInTheDocument();
    expect(cue).toHaveBeenLastCalledWith(
      "toggle",
      expect.objectContaining({ direction: "forward" }),
    );

    await userEvent.click(helpful());
    expect(onRate).toHaveBeenLastCalledWith(null);
    expect(helpful()).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Rating removed.")).toBeInTheDocument();
    expect(cue).toHaveBeenLastCalledWith("toggle", expect.objectContaining({ direction: "back" }));
  });

  it("rates Not helpful at once and opens the form, focus on its first reason", async () => {
    const onRate = vi.fn<(rating: FeedbackRating | null) => void>();
    renderIn(<Rated onRate={onRate} />);
    await userEvent.click(notHelpful());
    expect(onRate).toHaveBeenLastCalledWith("not_helpful");
    expect(notHelpful()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("group", { name: "What went wrong?" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Incorrect" })).toHaveFocus());
    expect(screen.getByText(/Only the Eulen team reads this/)).toBeInTheDocument();
  });

  it("sends nothing until a reason or a note is given, then sends both and closes", async () => {
    const onDetails = vi.fn<(details: Details) => Promise<unknown>>(() => Promise.resolve());
    renderIn(<Rated onDetails={onDetails} />);
    await userEvent.click(notHelpful());
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Too long" }));
    await userEvent.type(screen.getByLabelText("Anything else? (optional)"), "  Skip the intro.  ");
    await userEvent.click(send);

    expect(onDetails).toHaveBeenCalledExactlyOnceWith({
      reasons: ["too_long"],
      note: "Skip the intro.",
    });
    await waitFor(() =>
      expect(screen.queryByRole("group", { name: "What went wrong?" })).toBeNull(),
    );
    expect(screen.getByText("Thanks for telling us.")).toBeInTheDocument();
    expect(cue).toHaveBeenCalledWith("success", { emphasis: "subtle" });
    await waitFor(() => expect(notHelpful()).toHaveFocus());
  });

  it("keeps the form and what was written when sending fails", async () => {
    const onDetails = vi.fn<(details: Details) => Promise<unknown>>(() =>
      Promise.reject(new Error("offline")),
    );
    renderIn(<Rated onDetails={onDetails} />);
    await userEvent.click(notHelpful());
    await userEvent.type(screen.getByLabelText("Anything else? (optional)"), "Wrong year");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Send" })).toBeEnabled());
    expect(screen.getByLabelText("Anything else? (optional)")).toHaveValue("Wrong year");
    expect(cue).not.toHaveBeenCalledWith("success", expect.anything());
  });

  it("closes on Not now and on Escape in the note, keeping the rating, focus back on the toggle", async () => {
    renderIn(<Rated />);
    await userEvent.click(notHelpful());
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("group", { name: "What went wrong?" })).toBeNull();
    expect(notHelpful()).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(notHelpful()).toHaveFocus());

    await userEvent.click(notHelpful()); // takes the rating back
    await userEvent.click(notHelpful()); // and gives it again: the form opens
    await userEvent.click(screen.getByLabelText("Anything else? (optional)"));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: "What went wrong?" })).toBeNull();
    expect(cue).toHaveBeenLastCalledWith("close", { emphasis: "subtle" });
  });

  it("closes the form when the answer is rated otherwise", async () => {
    renderIn(<Rated />);
    await userEvent.click(notHelpful());
    await userEvent.click(helpful());
    expect(screen.queryByRole("group", { name: "What went wrong?" })).toBeNull();
    expect(helpful()).toHaveAttribute("aria-pressed", "true");
    expect(notHelpful()).toHaveAttribute("aria-pressed", "false");
  });

  it("speaks Arabic", async () => {
    renderIn(<Rated />, "ar");
    expect(screen.getByRole("group", { name: "قيّم هذه الإجابة" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "غير مفيدة" }));
    expect(screen.getByRole("group", { name: "ما المشكلة في الإجابة؟" })).toBeInTheDocument();
  });
});
