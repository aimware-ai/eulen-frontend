import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { AssistantMessageProps } from "./Message";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { AssistantMessage, BranchNavigator, UserMessage } = await import("./index");

beforeEach(() => {
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

function Answer(props: Omit<AssistantMessageProps, "children">) {
  return (
    <AssistantMessage {...props}>
      <p>Osmosis moves water across a membrane.</p>
    </AssistantMessage>
  );
}

describe("UserMessage", () => {
  it("shows the student's words with Edit and the versions an edit made", async () => {
    const onEdit = vi.fn<() => void>();
    const onPrevious = vi.fn<() => void>();
    renderIn(
      <UserMessage
        content={"What is osmosis?\nما هو التناضح؟"}
        onEdit={onEdit}
        branch={{ position: 2, total: 3, onPrevious, onNext: () => undefined }}
      />,
    );
    expect(screen.getByText(/What is osmosis\?/)).toHaveAttribute("dir", "auto");
    await userEvent.click(screen.getByRole("button", { name: "Edit message" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("group", { name: "Version 2 of 3" })).toHaveTextContent("2 / 3");
    await userEvent.click(screen.getByRole("button", { name: "Previous version" }));
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("navigate", { emphasis: "subtle", direction: "back" });
  });
});

describe("BranchNavigator", () => {
  it("draws nothing for one version, and turns off a step it cannot take", () => {
    const { container, rerender } = renderIn(<BranchNavigator position={1} total={1} />);
    expect(container).toBeEmptyDOMElement();
    rerender(
      <I18nProvider locale="en">
        <BranchNavigator position={1} total={2} onPrevious={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: "Previous version" })).toBeDisabled();
    // No `onNext` yet (the backend's choice of an older version is still being added): off.
    expect(screen.getByRole("button", { name: "Next version" })).toBeDisabled();
  });

  it("counts in Arabic-Indic digits in Arabic", () => {
    renderIn(<BranchNavigator position={2} total={3} />, "ar");
    expect(screen.getByRole("group", { name: "النسخة ٢ من ٣" })).toHaveTextContent("٢ / ٣");
  });
});

describe("AssistantMessage", () => {
  it("shows the status line while it runs, and its actions only once it has finished", () => {
    const { rerender } = renderIn(
      <Answer
        running
        status="Searching sources"
        copyText="Osmosis…"
        onRegenerate={() => undefined}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Searching sources");
    expect(screen.queryByRole("button", { name: "Copy answer" })).toBeNull();
    rerender(
      <I18nProvider locale="en">
        <Answer copyText="Osmosis…" onRegenerate={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.queryByText("Searching sources")).toBeNull();
    expect(screen.getByRole("button", { name: "Copy answer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Answer again" })).toBeInTheDocument();
  });

  it("plays `ready` when it finishes here, and nothing for an answer read again", () => {
    const { rerender } = renderIn(<Answer />);
    expect(cue).not.toHaveBeenCalled();
    rerender(
      <I18nProvider locale="en">
        <Answer running status="Writing" />
      </I18nProvider>,
    );
    rerender(
      <I18nProvider locale="en">
        <Answer />
      </I18nProvider>,
    );
    expect(cue).toHaveBeenCalledWith("ready", { emphasis: "subtle" });
    expect(cue).toHaveBeenCalledTimes(1);
  });

  it("shows a failure in place, urgently, with its reference and a way to try again", async () => {
    const onRetry = vi.fn<() => void>();
    const { rerender } = renderIn(<Answer running status="Writing" />);
    rerender(
      <I18nProvider locale="en">
        <Answer
          notice={{
            tone: "failure",
            message: "Eulen couldn’t finish this answer. Try again in a moment.",
            reference: "c0ffee-42",
            onRetry,
          }}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Eulen couldn’t finish this answer.");
    expect(screen.getByText("c0ffee-42")).toBeInTheDocument();
    expect(cue).toHaveBeenCalledWith("error");
    expect(cue).not.toHaveBeenCalledWith("ready", expect.anything());
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("copies the answer as written and says so", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderIn(<Answer copyText="**Osmosis** moves water." />);
    await userEvent.click(screen.getByRole("button", { name: "Copy answer" }));
    expect(writeText).toHaveBeenCalledWith("**Osmosis** moves water.");
    expect(await screen.findByRole("button", { name: "Answer copied" })).toBeInTheDocument();
    expect(cue).toHaveBeenCalledWith("success", { emphasis: "subtle" });
  });

  it("closes a notice with Dismiss and its `close` cue", async () => {
    const onDismiss = vi.fn<() => void>();
    renderIn(
      <Answer notice={{ tone: "stopped", message: "You stopped this answer.", onDismiss }} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("You stopped this answer.");
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("close", { emphasis: "subtle" });
  });
});
