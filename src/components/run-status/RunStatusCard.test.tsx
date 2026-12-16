import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { RunStatusCardProps } from "./RunStatusCard";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { RunStatusCard } = await import("./index");
const { setDeviceReduceMotion } = await import("../../lib/motion/preference");
const { lapLength } = await import("./working-light");

beforeEach(() => {
  cue.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

function inIntl(ui: ReactNode, locale: "en" | "ar" = "en") {
  return <I18nProvider locale={locale}>{ui}</I18nProvider>;
}

const QUESTION = "How do coral reefs recover after bleaching?";

function research(props: Partial<RunStatusCardProps> & { rounds?: number } = {}) {
  const { rounds = 0, ...rest } = props;
  return (
    <RunStatusCard
      kind="research"
      status="running"
      question={QUESTION}
      rounds={rounds}
      {...(rest as object)}
    />
  );
}

const light = () => document.querySelector(".eulen-run-light");

/** Eulen at the run's card. */
const character = () => document.querySelector(".eulen-run .eulen-character");

describe("RunStatusCard", () => {
  it("reports research as rounds done, never against a total", () => {
    const { rerender } = render(inIntl(research({ rounds: 0 })));
    expect(screen.getByRole("status")).toHaveTextContent("Starting the research");
    rerender(inIntl(research({ rounds: 1 })));
    expect(screen.getByRole("status")).toHaveTextContent("1 round done");
    rerender(inIntl(research({ rounds: 4 })));
    expect(screen.getByRole("status")).toHaveTextContent("4 rounds done");
    expect(screen.getByRole("region", { name: QUESTION })).not.toHaveTextContent(/of \d/);
  });

  it("shows Eulen in the run's state, decorative, still until the light laps", () => {
    const { rerender } = render(inIntl(research({ status: "queued" })));
    expect(character()).toHaveAttribute("data-state", "idle");
    expect(character()).toHaveAttribute("aria-hidden", "true");
    rerender(inIntl(research({ rounds: 1 })));
    expect(character()).toHaveAttribute("data-state", "working");
    for (const [status, state] of [
      ["completed", "completed"],
      ["cancelled", "idle"],
      ["failed", "failed"],
    ] as const) {
      rerender(inIntl(research({ status })));
      expect(character()).toHaveAttribute("data-state", state);
    }
  });

  it("tells a member watching Council that it works, claiming no step, in Arabic", () => {
    render(inIntl(<RunStatusCard kind="council" status="running" question="لماذا؟" />, "ar"));
    expect(screen.getByRole("status")).toHaveTextContent("يوازن المجلس السؤال");
    expect(screen.getByRole("status")).not.toHaveTextContent("الخطوة");
  });

  it("laps once at the start and on real progress, at most once every 15 s, and never on arrival", () => {
    vi.useFakeTimers();
    const { rerender } = render(inIntl(research({ status: "running", rounds: 0 })));
    // Opened mid-run: still.
    expect(light()).toBeNull();
    rerender(inIntl(research({ status: "completed", rounds: 0 })));

    const second = render(inIntl(research({ status: "queued", rounds: 0 })));
    second.rerender(inIntl(research({ status: "running", rounds: 0 })));
    expect(light()).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(3_000);
    });
    expect(light()).toBeNull();
    // Progress 5 s after the last lap: words only.
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    second.rerender(inIntl(research({ status: "running", rounds: 1 })));
    expect(light()).toBeNull();
    expect(screen.getAllByRole("status").at(-1)).toHaveTextContent("1 round done");
    // Progress after 15 s: a lap.
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    second.rerender(inIntl(research({ status: "running", rounds: 2 })));
    expect(light()).not.toBeNull();
  });

  it("ends a lap when motion becomes reduced, and never redraws it when motion returns", () => {
    vi.useFakeTimers();
    const { rerender } = render(inIntl(research({ status: "queued" })));
    rerender(inIntl(research({ status: "running", rounds: 0 })));
    expect(light()).not.toBeNull();
    act(() => setDeviceReduceMotion(true));
    act(() => {
      vi.advanceTimersByTime(1);
    });
    act(() => setDeviceReduceMotion(false));
    expect(light()).toBeNull();
  });

  it("never runs two laps at once on the page", () => {
    vi.useFakeTimers();
    const a = render(inIntl(research({ status: "queued" })));
    const b = render(inIntl(<RunStatusCard kind="council" status="queued" question="Q" />));
    a.rerender(inIntl(research({ status: "running" })));
    b.rerender(inIntl(<RunStatusCard kind="council" status="running" question="Q" />));
    expect(document.querySelectorAll(".eulen-run-light")).toHaveLength(1);
  });

  it("sounds its start and its end, and `ready`, strong, when the student is elsewhere", () => {
    const { rerender } = render(inIntl(research({ status: "queued" })));
    rerender(inIntl(research({ status: "running" })));
    expect(cue).toHaveBeenLastCalledWith("loading", { emphasis: "subtle" });
    rerender(inIntl(research({ status: "completed", rounds: 3, away: true })));
    expect(cue).toHaveBeenLastCalledWith("ready", { emphasis: "strong" });
    expect(screen.getByRole("status")).toHaveTextContent("Finished after 3 rounds");
  });

  it("cancels while it runs, shows the cancel in progress, and offers the outcome's action after", async () => {
    const onCancel = vi.fn<() => void>();
    const { rerender } = render(inIntl(research({ onCancel })));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("close");
    rerender(inIntl(research({ onCancel, cancelling: true })));
    expect(screen.getByRole("button", { name: "Cancelling…" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    rerender(
      inIntl(
        research({
          status: "cancelled",
          rounds: 2,
          action: <button type="button">Read it</button>,
        }),
      ),
    );
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Stopped after 2 rounds");
    expect(screen.getByRole("button", { name: "Read it" })).toBeInTheDocument();
  });

  it("says why it failed, in the caller's words", () => {
    render(
      inIntl(
        research({ status: "failed", failureMessage: "The research stopped early. Try again." }),
      ),
    );
    expect(screen.getByRole("status")).toHaveTextContent("The research stopped early. Try again.");
  });
});

describe("the lap's length", () => {
  it("reads `motion.working` in either unit a stylesheet writes it in", () => {
    const element = document.createElement("div");
    document.body.append(element);
    element.style.setProperty("--motion-working", "3000ms");
    expect(lapLength(element)).toBe(3000);
    // A minified build writes 3000ms as 3s (found in the design-preview build, 2026-12-05).
    element.style.setProperty("--motion-working", "3s");
    expect(lapLength(element)).toBe(3000);
    element.style.setProperty("--motion-working", "");
    expect(lapLength(element)).toBe(3000);
    element.remove();
  });
});
