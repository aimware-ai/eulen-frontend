import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, type ApiClient, createQueryClient, type RequestOptions } from "../../lib/api";
import type { z } from "../../lib/api/zod";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { ResearchRun } from "./api";
import type { FollowedRun } from "./follow-store";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { ReportTrail, ResearchRunItem, runStatus } = await import("./ResearchRun");
const { followStore } = await import("./follow");
const { runKey, stepsOf, trailKey } = await import("./trail");
const { focusAtHandOver } = await import("./follow-store");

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
    settled: true,
    connection: "open",
    unavailable: false,
    ...fields,
  };
}

const inIntl = (ui: ReactNode) => <I18nProvider locale="en">{ui}</I18nProvider>;

afterEach(() => {
  followStore.reset();
  focusAtHandOver.clear();
});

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
    expect(runStatus("running", { kind: "failed" })).toBe("failed");
    expect(runStatus("queued", null)).toBe("queued");
    // Its first step shows it running before the thread's reading says so.
    expect(runStatus("queued", null, true)).toBe("running");
    expect(runStatus("paused", null)).toBe("failed");
  });
});

/** A client whose reads never answer, or answer as `answer` says. */
const unused = () => Promise.reject(new Error("unused"));

function clientOf(answer: () => Promise<unknown>): ApiClient {
  return {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) =>
      answer().then((value) => call.schema.parse(value)),
    requestPage: unused,
    requestBytes: unused,
    upload: unused,
    putToStorage: unused,
    readFromStorage: unused,
    readFileFromStorage: unused,
    stream: () => ({ close: () => undefined, lastEventId: null }),
    turnStream: () => ({ close: () => undefined, lastEventId: null }),
  };
}

/** A thread's view of the run: its row while it works, then, handed over, its stored report's trail. */
function handOverView(fields: Partial<FollowedRun>) {
  followStore.set({ [RUN.id]: followed(fields) });
  const queryClient = createQueryClient();
  queryClient.setQueryData(runKey(RUN.id), { ...RUN, status: "completed" });
  queryClient.setQueryData(trailKey(RUN.id), {
    runId: RUN.id,
    status: "completed",
    steps: followed({}).trail?.steps ?? [],
    lastSeq: 1,
  });
  return (shown: "row" | "report" | "nothing") => (
    <ApiProvider client={clientOf(() => new Promise(() => undefined))} queryClient={queryClient}>
      {inIntl(
        shown === "report" ? (
          <ReportTrail runId={RUN.id} />
        ) : shown === "row" ? (
          <ResearchRunItem
            run={{ ...RUN, status: "completed" }}
            own
            cancelling={false}
            away={false}
          />
        ) : null,
      )}
    </ApiProvider>
  );
}

describe("a stored report's run", () => {
  it("keeps its place, busy, until the run is read, and says so in place if it cannot be", async () => {
    const queryClient = createQueryClient();
    const waiting = render(
      <ApiProvider client={clientOf(() => new Promise(() => undefined))} queryClient={queryClient}>
        {inIntl(<ReportTrail runId={RUN.id} />)}
      </ApiProvider>,
    );
    const kept = waiting.container.querySelector("section.eulen-run");
    expect(kept).toHaveAttribute("aria-busy", "true");
    expect(kept).toHaveAccessibleName("Loading how this report was researched");
    // Only what the report proves: a Deep research run, finished; no question or steps invented.
    expect(kept).toHaveTextContent(/^Deep research\s*Finished$/u);
    waiting.unmount();

    // Where the report names its run's question, it is drawn from the first frame, in its direction.
    const named = render(
      <ApiProvider
        client={clientOf(() => new Promise(() => undefined))}
        queryClient={createQueryClient()}
      >
        {inIntl(<ReportTrail runId={RUN.id} question="كيف تنقسم الخلية؟" />)}
      </ApiProvider>,
    );
    const question = named.container.querySelector(".eulen-run-question");
    expect(question).toHaveTextContent("كيف تنقسم الخلية؟");
    expect(question).toHaveAttribute("dir", "auto");
    named.unmount();

    const refused = render(
      <ApiProvider
        client={clientOf(() => Promise.reject(new Error("refused")))}
        queryClient={createQueryClient()}
      >
        {inIntl(<ReportTrail runId={RUN.id} />)}
      </ApiProvider>,
    );
    expect(
      await screen.findByText("How this report was researched couldn’t be loaded."),
    ).toBeVisible();
    expect(refused.container.querySelector("section.eulen-run")).not.toHaveAttribute("aria-busy");
  });

  it("says in its kept place that a run from before steps were kept has none", () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(runKey(RUN.id), { ...RUN, status: "completed" });
    queryClient.setQueryData(trailKey(RUN.id), {
      runId: RUN.id,
      status: "completed",
      steps: [],
      lastSeq: 0,
    });
    render(
      <ApiProvider client={clientOf(() => new Promise(() => undefined))} queryClient={queryClient}>
        {inIntl(<ReportTrail runId={RUN.id} />)}
      </ApiProvider>,
    );
    expect(screen.getByText("The steps of this research weren’t kept.")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("takes the focus the run's card held when it handed over", async () => {
    followStore.set({
      [RUN.id]: followed({
        report: "Mitosis separates the chromosomes.",
        outcome: { kind: "done", messageId: "6d1f0000-0000-4000-8000-0000000000aa" },
      }),
    });
    const queryClient = createQueryClient();
    queryClient.setQueryData(runKey(RUN.id), { ...RUN, status: "completed" });
    queryClient.setQueryData(trailKey(RUN.id), {
      runId: RUN.id,
      status: "completed",
      steps: followed({}).trail?.steps ?? [],
      lastSeq: 1,
    });
    const view = (handedOver: boolean) => (
      <ApiProvider client={clientOf(() => new Promise(() => undefined))} queryClient={queryClient}>
        {inIntl(
          handedOver ? (
            <ReportTrail runId={RUN.id} />
          ) : (
            <ResearchRunItem
              run={{ ...RUN, status: "completed" }}
              own
              cancelling={false}
              away={false}
            />
          ),
        )}
      </ApiProvider>
    );
    const { rerender } = render(view(false));
    await userEvent.click(screen.getByRole("button", { name: "Show the research steps" }));
    expect(screen.getByRole("button", { name: "Hide the research steps" })).toHaveFocus();
    rerender(view(true));
    expect(screen.getByRole("button", { name: "Show the research steps" })).toHaveFocus();
  });
  it("passes no focus on when its row leaves before the run is done", async () => {
    const view = handOverView({ outcome: null });
    const { rerender } = render(view("row"));
    await userEvent.click(screen.getByRole("button", { name: "Show the research steps" }));
    // The row scrolled away, or the conversation left, with focus in it: nothing is passed on.
    rerender(view("nothing"));
    expect(focusAtHandOver.has(RUN.id)).toBe(false);
    rerender(view("report"));
    expect(screen.getByRole("button", { name: "Show the research steps" })).not.toHaveFocus();
  });

  it("takes back the focus it passed on when its row is drawn again", async () => {
    const view = handOverView({
      outcome: { kind: "done", messageId: "6d1f0000-0000-4000-8000-0000000000aa" },
    });
    const { rerender } = render(view("row"));
    await userEvent.click(screen.getByRole("button", { name: "Show the research steps" }));
    rerender(view("nothing"));
    expect(focusAtHandOver.has(RUN.id)).toBe(true);
    rerender(view("row"));
    expect(focusAtHandOver.has(RUN.id)).toBe(false);
  });

  it("takes the hand-over's focus on its first draw only, never on a later one", async () => {
    const view = handOverView({
      outcome: { kind: "done", messageId: "6d1f0000-0000-4000-8000-0000000000aa" },
    });
    const { rerender } = render(view("row"));
    await userEvent.click(screen.getByRole("button", { name: "Show the research steps" }));
    // Handed over to a report's trail whose run is still being read: the hand-over is its.
    rerender(
      <ApiProvider
        client={clientOf(() => new Promise(() => undefined))}
        queryClient={createQueryClient()}
      >
        {inIntl(<ReportTrail runId={RUN.id} />)}
      </ApiProvider>,
    );
    expect(focusAtHandOver.has(RUN.id)).toBe(false);
    // That trail left before it was read; drawn again later (scrolled back to), it takes no focus.
    rerender(view("nothing"));
    rerender(view("report"));
    expect(screen.getByRole("button", { name: "Show the research steps" })).not.toHaveFocus();
  });
});
