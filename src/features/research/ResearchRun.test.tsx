import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { ResearchRun } from "./api";
import type { FollowedRun } from "./follow-store";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { ResearchRunItem, runStatus } = await import("./ResearchRun");
const { followStore } = await import("./follow");
const { stepsOf } = await import("./trail");

const RUN: ResearchRun = {
  id: "6d1f0000-0000-4000-8000-000000000001",
  thread_id: "6d1f0000-0000-4000-8000-000000000002",
  user_id: "6d1f0000-0000-4000-8000-000000000003",
  status: "running",
  query: "How do cells divide?",
  batches_completed: 2,
  message_id: null,
  cancel_requested: false,
};

function followed(fields: Partial<FollowedRun>): FollowedRun {
  return {
    trail: {
      steps: stepsOf([
        {
          id: "00000000-0000-4000-8000-000000000001",
          seq: 1,
          round: 1,
          kind: "plan",
          sub_question_id: null,
          sub_questions: [{ id: "1", text: "What separates the chromosomes" }],
        },
      ]),
      cursor: 1,
      stale: false,
    },
    report: "",
    revealFrom: null,
    revealFor: 0,
    revealed: false,
    outcome: null,
    connection: "open",
    unavailable: false,
    ...fields,
  };
}

const inIntl = (ui: ReactNode) => <I18nProvider locale="en">{ui}</I18nProvider>;

afterEach(() => followStore.reset());

describe("a run in its thread", () => {
  it("shows a member who did not start it where it stands, never an empty trail", () => {
    render(inIntl(<ResearchRunItem run={RUN} own={false} cancelling={false} away={false} />));
    expect(screen.getByText("2 rounds done")).toBeInTheDocument();
    expect(screen.getByText("The report will appear here when it’s ready.")).toBeVisible();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("shows its student the trail, and the report as it is revealed", () => {
    followStore.set({ [RUN.id]: followed({}) });
    const { rerender } = render(
      inIntl(
        <ResearchRunItem
          run={RUN}
          own
          cancelling={false}
          away={false}
          onCancel={vi.fn<() => void>()}
        />,
      ),
    );
    expect(screen.getByRole("list", { name: "Research steps" })).toHaveTextContent(
      "What separates the chromosomes",
    );
    followStore.set({
      [RUN.id]: followed({
        report: "Mitosis separates the chromosomes.",
        revealFrom: 0,
        revealFor: 0,
        outcome: { kind: "done", messageId: "6d1f0000-0000-4000-8000-0000000000aa" },
      }),
    });
    rerender(inIntl(<ResearchRunItem run={RUN} own cancelling={false} away={false} />));
    expect(document.querySelector(".eulen-run-status")).toHaveTextContent("Finished");
    expect(screen.getByText("Mitosis separates the chromosomes.")).toBeInTheDocument();
  });

  it("falls back to where it stands when its trail cannot be read", () => {
    followStore.set({ [RUN.id]: followed({ unavailable: true }) });
    render(inIntl(<ResearchRunItem run={RUN} own cancelling={false} away={false} />));
    expect(screen.getByText("2 rounds done")).toBeInTheDocument();
    expect(screen.queryByText(/The report will appear here/u)).toBeNull();
  });

  it("takes how the stream ended over the thread's older reading", () => {
    expect(runStatus("running", { kind: "stopped" })).toBe("cancelled");
    expect(runStatus("running", { kind: "failed", code: "x" })).toBe("failed");
    expect(runStatus("queued", null)).toBe("queued");
    // Its first step shows it running before the thread's reading says so.
    expect(runStatus("queued", null, true)).toBe("running");
    expect(runStatus("paused", null)).toBe("failed");
  });
});
