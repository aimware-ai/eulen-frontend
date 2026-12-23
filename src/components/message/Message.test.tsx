import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { LOCALES } from "../../lib/i18n/locales";
import type { AssistantMessageProps } from "./Message";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { AssistantMessage, BranchNavigator, QueuedMessage, UserMessage } = await import("./index");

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
    const onPrevious = vi.fn<() => void>();
    renderIn(
      <UserMessage
        content={"What is osmosis?\nما هو التناضح؟"}
        onEdit={() => undefined}
        branch={{ position: 2, total: 3, onPrevious, onNext: () => undefined }}
      />,
    );
    expect(screen.getByText(/What is osmosis\?/)).toHaveAttribute("dir", "auto");
    expect(screen.getByRole("group", { name: "Version 2 of 3" })).toHaveTextContent("2 / 3");
    await userEvent.click(screen.getByRole("button", { name: "Previous version" }));
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("navigate", { emphasis: "subtle", direction: "back" });
  });

  it("edits in place: Enter sends the new words, which fork as an edit", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn<(content: string, mode: string) => void>();
    renderIn(<UserMessage content="What is osmosis?" onEdit={onEdit} />);
    await user.click(screen.getByRole("button", { name: "Edit message" }));
    const field = screen.getByRole("textbox", { name: "Edit your message" });
    expect(field).toHaveFocus();
    expect(field).toHaveValue("What is osmosis?");
    await user.clear(field);
    await user.type(field, "What is diffusion?{Enter}");
    expect(onEdit).toHaveBeenCalledWith("What is diffusion?", "queue");
    expect(screen.queryByRole("textbox", { name: "Edit your message" })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit message" })).toHaveFocus());
  });

  it("puts the words back on Escape, and returns focus to Edit", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn<(content: string, mode: string) => void>();
    renderIn(<UserMessage content="What is osmosis?" onEdit={onEdit} />);
    await user.click(screen.getByRole("button", { name: "Edit message" }));
    await user.type(screen.getByRole("textbox", { name: "Edit your message" }), " Explain");
    await user.keyboard("{Escape}");
    expect(onEdit).not.toHaveBeenCalled();
    expect(screen.getByText("What is osmosis?")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit message" })).toHaveFocus());
  });

  it("treats Send with nothing changed as Cancel", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn<(content: string, mode: string) => void>();
    renderIn(<UserMessage content="What is osmosis?" onEdit={onEdit} />);
    await user.click(screen.getByRole("button", { name: "Edit message" }));
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("offers After this answer or Now while an answer runs, and sends the choice", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn<(content: string, mode: string) => void>();
    renderIn(<UserMessage content="What is osmosis?" onEdit={onEdit} running />);
    await user.click(screen.getByRole("button", { name: "Edit message" }));
    await user.click(screen.getByRole("button", { name: /When to send/ }));
    await user.click(await screen.findByRole("menuitemradio", { name: /Now/ }));
    const field = screen.getByRole("textbox", { name: "Edit your message" });
    await user.type(field, " Briefly.{Enter}");
    expect(onEdit).toHaveBeenCalledWith("What is osmosis? Briefly.", "steer");
  });

  it("names its author in a shared thread and shows the skills it carried", () => {
    renderIn(
      <UserMessage content="Cite these." author={{ name: "Lina", you: true }} skills={["APA 7"]} />,
    );
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Skills" })).toHaveTextContent("APA 7");
  });

  it("offers Delete only when given, named for what it removes, in both languages", async () => {
    const onDelete = vi.fn<() => void>();
    const { unmount } = renderIn(<UserMessage content="What is osmosis?" />);
    expect(screen.queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
    unmount();
    renderIn(<UserMessage content="What is osmosis?" onDelete={onDelete} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete message and its answer" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("offers Report only when given, in both languages", async () => {
    const onReport = vi.fn<() => void>();
    const { unmount } = renderIn(<UserMessage content="Copy my notes" />);
    expect(screen.queryByRole("button", { name: /Report/ })).not.toBeInTheDocument();
    unmount();
    const english = renderIn(<UserMessage content="Copy my notes" onReport={onReport} />);
    await userEvent.click(screen.getByRole("button", { name: "Report to the group's owner" }));
    expect(onReport).toHaveBeenCalledTimes(1);
    english.unmount();
    renderIn(<UserMessage content="انسخ ملاحظاتي" onReport={onReport} />, "ar");
    expect(screen.getByRole("button", { name: "الإبلاغ إلى مالك المجموعة" })).toBeInTheDocument();
  });

  it("names Delete in Arabic", () => {
    renderIn(<UserMessage content="ما هو التناضح؟" onDelete={() => undefined} />, "ar");
    expect(screen.getByRole("button", { name: "احذف الرسالة وإجابتها" })).toBeInTheDocument();
  });
});

describe("QueuedMessage", () => {
  it("says it is waiting and its place in line, in words and in Arabic digits", () => {
    const { unmount } = renderIn(<QueuedMessage content="And osmosis?" position={2} />);
    expect(screen.getByText("Waiting · 2nd in line")).toBeInTheDocument();
    // Read-only without its author's actions.
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    unmount();
    renderIn(<QueuedMessage content="والتناضح؟" position={2} />, "ar");
    expect(screen.getByText("في الانتظار · الترتيب ٢")).toBeInTheDocument();
  });

  it("names when a message waiting for the allowance will be sent, for its author and for others", () => {
    const at = new Date("2026-12-14T18:30:00Z");
    const when = (locale: string) =>
      new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(at);
    const { unmount } = renderIn(
      <QueuedMessage content="And osmosis?" position={1} resumes={{ at, own: true }} />,
    );
    expect(
      screen.getByText(`Waiting for your allowance · Sends after ${when(LOCALES.en.intlLocale)}`),
    ).toBeInTheDocument();
    expect(screen.queryByText(/in line/)).not.toBeInTheDocument();
    unmount();
    const other = renderIn(
      <QueuedMessage content="And osmosis?" position={1} resumes={{ at, own: false }} />,
    );
    expect(
      screen.getByText(`Waiting · Sends after ${when(LOCALES.en.intlLocale)}`),
    ).toBeInTheDocument();
    other.unmount();
    const arabic = renderIn(
      <QueuedMessage content="والتناضح؟" position={1} resumes={{ at, own: true }} />,
      "ar",
    );
    expect(
      screen.getByText(`بانتظار تجدّد رصيدك · تُرسَل بعد ${when(LOCALES.ar.intlLocale)}`),
    ).toBeInTheDocument();
    arabic.unmount();
    renderIn(<QueuedMessage content="والتناضح؟" position={1} resumes={{ at, own: false }} />, "ar");
    expect(
      screen.getByText(`في الانتظار · تُرسَل بعد ${when(LOCALES.ar.intlLocale)}`),
    ).toBeInTheDocument();
    // Arabic-Indic digits, never Latin ones, in the time.
    expect(screen.getByText(/تُرسَل بعد/).textContent).not.toMatch(/[0-9]/);
  });

  it("rewords in place and withdraws, for its author", async () => {
    const user = userEvent.setup();
    const onReword = vi.fn<(content: string) => void>();
    const onWithdraw = vi.fn<() => void>();
    renderIn(
      <QueuedMessage
        content="And osmosis?"
        position={1}
        onReword={onReword}
        onWithdraw={onWithdraw}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Reword" }));
    const field = screen.getByRole("textbox", { name: "Reword your waiting message" });
    await user.clear(field);
    await user.type(field, "And diffusion?");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onReword).toHaveBeenCalledWith("And diffusion?");
    await user.click(screen.getByRole("button", { name: "Withdraw" }));
    expect(onWithdraw).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("close", { emphasis: "subtle" });
  });
});

describe("AssistantMessage, thinking and skills", () => {
  it("keeps its thinking closed by default, opens it in place, and names the skills it followed", async () => {
    const user = userEvent.setup();
    renderIn(
      <Answer
        reasoning={{ text: "First, recall the membrane.\n\nThen, the gradient." }}
        skills={["APA 7", "Harvard"]}
      />,
    );
    const toggle = screen.getByRole("button", { name: "Show thinking" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("First, recall the membrane.")).not.toBeInTheDocument();
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Hide thinking" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText("First, recall the membrane.")).toHaveAttribute("dir", "auto");
    expect(cue).toHaveBeenCalledWith("toggle", expect.objectContaining({ direction: "forward" }));
    expect(screen.getByText("Skills: APA 7 and Harvard")).toBeInTheDocument();
  });

  it("says it is thinking while the thinking streams, and holds the skills until it finishes", () => {
    renderIn(<Answer running reasoning={{ text: "Recall", streaming: true }} skills={["APA 7"]} />);
    expect(screen.getByRole("button", { name: "Thinking" })).toBeInTheDocument();
    expect(screen.queryByText(/Skills:/)).not.toBeInTheDocument();
  });

  it("names whose turn it answered in a shared thread, isolated in its own direction", () => {
    renderIn(<Answer answeredFor={{ name: "لينا" }} />);
    expect(screen.getByText("Answer for ⁨لينا⁩")).toBeInTheDocument();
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
    // Without `onNext` (at the newest version, or before the screen supplies it): off.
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

  it("offers Export only for a report, and asks for the chosen file", async () => {
    const user = userEvent.setup();
    const { unmount } = renderIn(<Answer copyText="An answer." />);
    expect(screen.queryByRole("button", { name: "Export report" })).not.toBeInTheDocument();
    unmount();
    const onExport = vi.fn<(format: "docx" | "pdf") => void>();
    renderIn(<Answer copyText="A report." onExport={onExport} />);
    await user.click(screen.getByRole("button", { name: "Export report" }));
    await user.click(await screen.findByRole("menuitem", { name: "PDF (.pdf)" }));
    expect(onExport).toHaveBeenCalledWith("pdf");
  });

  it("turns while the file is made, says so, and does not offer a second", async () => {
    const user = userEvent.setup();
    const onExport = vi.fn<(format: "docx" | "pdf") => void>();
    renderIn(<Answer copyText="A report." onExport={onExport} exporting />);
    const button = screen.getByRole("button", { name: "Exporting report…" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Exporting report…", { selector: "output" })).toBeInTheDocument();
    await user.click(button);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onExport).not.toHaveBeenCalled();
  });

  it("offers Make flashcards on a finished answer only, in both languages", async () => {
    const user = userEvent.setup();
    const onMakeCards = vi.fn<() => void>();
    const { rerender, unmount } = renderIn(
      <Answer running status="Answering" copyText="Osmosis…" onMakeCards={onMakeCards} />,
    );
    expect(
      screen.queryByRole("button", { name: "Make flashcards from this answer" }),
    ).not.toBeInTheDocument();
    rerender(
      <I18nProvider locale="en">
        <Answer copyText="Osmosis…" onMakeCards={onMakeCards} />
      </I18nProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Make flashcards from this answer" }));
    expect(onMakeCards).toHaveBeenCalledTimes(1);
    unmount();
    renderIn(<Answer copyText="Osmosis…" />);
    expect(
      screen.queryByRole("button", { name: "Make flashcards from this answer" }),
    ).not.toBeInTheDocument();
    renderIn(<Answer copyText="تناضح…" onMakeCards={() => undefined} />, "ar");
    expect(screen.getByRole("button", { name: "أنشئ بطاقات من هذه الإجابة" })).toBeInTheDocument();
  });

  it("saves a finished answer to Writer, once per press, in both languages", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn<() => void>();
    const { rerender, unmount } = renderIn(<Answer copyText="Osmosis…" onSave={onSave} />);
    await user.click(screen.getByRole("button", { name: "Save to Writer" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    rerender(
      <I18nProvider locale="en">
        <Answer copyText="Osmosis…" onSave={onSave} saving />
      </I18nProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Saving to Writer…" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    unmount();
    renderIn(<Answer copyText="تناضح…" onSave={onSave} />, "ar");
    expect(screen.getByRole("button", { name: "احفظ في الكتابة" })).toBeInTheDocument();
  });

  it("names Export and its files in Arabic", async () => {
    renderIn(<Answer copyText="تقرير." onExport={() => undefined} />, "ar");
    await userEvent.click(screen.getByRole("button", { name: "صدّر التقرير" }));
    expect(await screen.findByRole("menuitem", { name: /PDF/ })).toBeInTheDocument();
  });
});
