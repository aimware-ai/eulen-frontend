import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { FollowUps } = await import("./FollowUps");

beforeEach(() => {
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

const FIRST = "Why does the enzyme slow down?";
const SECOND = "What happens above 60 °C?";
const QUESTIONS = [FIRST, SECOND];

describe("FollowUps", () => {
  it("draws nothing when there are no questions", () => {
    const { container } = renderIn(
      <FollowUps questions={[]} onAsk={vi.fn<(question: string) => void>()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("names the group and lists each question as a button", () => {
    renderIn(<FollowUps questions={QUESTIONS} onAsk={vi.fn<(question: string) => void>()} />);
    const group = screen.getByRole("group", { name: "Ask next" });
    expect(group).toBeInTheDocument();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(QUESTIONS);
  });

  it("sends the question pressed, with the send sound", async () => {
    const onAsk = vi.fn<(question: string) => void>();
    renderIn(<FollowUps questions={QUESTIONS} onAsk={onAsk} />);
    await userEvent.click(screen.getByRole("button", { name: SECOND }));
    expect(onAsk).toHaveBeenCalledExactlyOnceWith(SECOND);
    expect(cue).toHaveBeenCalledWith("tap", expect.objectContaining({ emphasis: "subtle" }));
  });

  it("keeps the questions readable but not pressable while nothing can be sent", async () => {
    const onAsk = vi.fn<(question: string) => void>();
    renderIn(<FollowUps questions={QUESTIONS} onAsk={onAsk} disabled />);
    const first = screen.getByRole("button", { name: FIRST });
    expect(first).toBeDisabled();
    await userEvent.click(first);
    expect(onAsk).not.toHaveBeenCalled();
  });

  it("speaks Arabic, and lets each question take its own direction", () => {
    renderIn(
      <FollowUps
        questions={["ما الذي يبطئ الإنزيم؟"]}
        onAsk={vi.fn<(question: string) => void>()}
      />,
      "ar",
    );
    expect(screen.getByRole("group", { name: "أسئلة للمتابعة" })).toBeInTheDocument();
    expect(screen.getByText("ما الذي يبطئ الإنزيم؟")).toHaveAttribute("dir", "auto");
  });
});
