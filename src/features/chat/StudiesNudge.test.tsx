import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ToastInput } from "../../components/toast/toast";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { ME_KEY, type Me } from "../preferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const toastMock = vi.fn<(input: ToastInput) => void>();
vi.mock("../../components/toast/toast", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../components/toast/toast")>()),
  toast: (input: ToastInput) => toastMock(input),
}));

const { StudiesNudge } = await import("./StudiesNudge");
type View = NonNullable<import("./StudiesNudge").StudiesNudgeProps["view"]>;
const { keepStudiesNudgeState, missingStudies, studiesNudgeState } = await import("./studies");

const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: null,
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: null,
  major: { id: "6f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f", name: "Biology" },
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: null,
  created_at: "2026-12-03T09:00:00+00:00",
  institution_admin: false,
};

const emptyFields = {
  display_name: "",
  university: "",
  major: "",
  residence: "",
  role: "",
} as const;

const fetchMock = vi.fn<typeof fetch>();
const bodies: unknown[] = [];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Answers every profile edit with the account as `me`, recording what was sent. */
function answerWith(me: Me, signals: { name: string; message: string }[] = []) {
  fetchMock.mockImplementation(async (_input, init) => {
    bodies.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
    return json({ me, signals });
  });
}

beforeEach(() => {
  bodies.length = 0;
  vi.stubGlobal("fetch", fetchMock);
  window.localStorage.clear();
  // Save's content changes without its morph, which reads transforms jsdom does not draw.
  document.documentElement.setAttribute("data-reduce-motion", "");
});

afterEach(() => {
  document.documentElement.removeAttribute("data-reduce-motion");
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  toastMock.mockReset();
});

function providers(locale: "en" | "ar" = "en", me: Me = ME) {
  const queryClient = createQueryClient();
  queryClient.setQueryData(ME_KEY, me);
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    language: () => locale,
  });
  const wrap = (children: ReactNode) => (
    <ApiProvider client={client} queryClient={queryClient}>
      <I18nProvider locale={locale}>{children}</I18nProvider>
    </ApiProvider>
  );
  return { queryClient, wrap };
}

function renderNudge({
  onSkip = vi.fn<() => void>(),
  locale = "en",
  me = ME,
}: { onSkip?: () => void; locale?: "en" | "ar"; me?: Me } = {}) {
  const { queryClient, wrap } = providers(locale, me);
  const result = render(wrap(<StudiesNudge me={me} onSkip={onSkip} />));
  return { onSkip, queryClient, ...result };
}

/** A conversation's row holding the nudge, which it can stop drawing and draw again, as scrolling does. */
function Row() {
  const [view, setView] = useState<View | undefined>(undefined);
  const [drawn, setDrawn] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setDrawn((now) => !now)}>
        redraw
      </button>
      {drawn ? (
        <StudiesNudge me={ME} onSkip={() => undefined} view={view} onViewChange={setView} />
      ) : null}
    </>
  );
}

/** Presses Next (or Done on the last step) and waits for the step to change. */
async function next(name = "Next") {
  await userEvent.click(screen.getByRole("button", { name }));
}

describe("the studies nudge", () => {
  it("never sends back a field changed elsewhere while the steps were open", async () => {
    answerWith({ ...ME, display_name: "Lina", university: { id: ME.id, name: "JUST" } });
    const { wrap } = providers();
    const { rerender } = render(wrap(<StudiesNudge me={ME} onSkip={() => undefined} />));
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    // The name is set in Settings, in another tab, and the account is read again here.
    rerender(wrap(<StudiesNudge me={{ ...ME, display_name: "Lina" }} onSkip={() => undefined} />));
    await userEvent.type(screen.getByRole("textbox", { name: "University" }), "JUST");
    await next();
    await screen.findByText("Step 2 of 4");
    await next();
    await next();
    await next("Done");
    await screen.findByRole("status");
    // Only what the student changed in these steps: the name is not cleared.
    expect(bodies).toEqual([{ university: "JUST" }]);
  });

  it("opens on the profile as it is when Add it is pressed", async () => {
    const { wrap } = providers();
    const { rerender } = render(wrap(<StudiesNudge me={ME} onSkip={() => undefined} />));
    rerender(wrap(<StudiesNudge me={{ ...ME, display_name: "Lina" }} onSkip={() => undefined} />));
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await next();
    await next();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Lina");
  });

  it("asks one thing at a time, in the blueprint's order, saying which step of four", async () => {
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    // Said politely, in place, as each step comes.
    expect(screen.getByRole("status")).toHaveTextContent("Step 1 of 4");
    // The studies first: the university and the major, with their one why read with each.
    const university = screen.getByRole("textbox", { name: "University" });
    expect(university).toHaveFocus();
    expect(university).toHaveAccessibleDescription(
      "I use your university and major to find what fits your courses.",
    );
    expect(screen.getByRole("textbox", { name: "Major" })).toHaveValue("Biology");
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();

    // Nothing changed on a step: Next moves on and sends nothing.
    await next();
    expect(screen.getByText("Step 2 of 4")).toBeVisible();
    const role = screen.getByRole("radiogroup", { name: "You use Eulen" });
    expect(role).toHaveAccessibleDescription("This only changes how I explain things.");
    expect(within(role).getByRole("radio", { name: "To study" })).toHaveFocus();
    expect(screen.queryByRole("textbox", { name: "University" })).toBeNull();

    await next();
    expect(screen.getByText("Step 3 of 4")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription(
      "What I’ll call you. People you study with see it too.",
    );
    await next();
    expect(screen.getByText("Step 4 of 4")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Where you live" })).toHaveAccessibleDescription(
      "So practical answers fit where you live.",
    );
    expect(screen.getByRole("button", { name: "Done" })).toBeVisible();

    // Back returns to the step before, with what it held.
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("Step 3 of 4")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves each step as it goes, sending only that step's changes, then says so", async () => {
    answerWith({ ...ME, university: { id: "7f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f", name: "JUST" } });
    const { queryClient } = renderNudge();
    expect(
      screen.getByText("Tell me what you’re studying and I’ll get sharper about it."),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.type(screen.getByRole("textbox", { name: "University" }), "JUST");
    await next();
    await screen.findByText("Step 2 of 4");
    expect(bodies).toEqual([{ university: "JUST" }]);
    expect(queryClient.getQueryData<Me>(ME_KEY)?.university?.name).toBe("JUST");
    // Answered once a step is saved, even with the rest left: never offered again on this device.
    expect(studiesNudgeState(ME.id)).toBe("answered");

    answerWith({ ...ME, role: "teacher" });
    await userEvent.click(screen.getByRole("radio", { name: "To teach" }));
    await next();
    await screen.findByText("Step 3 of 4");
    answerWith({ ...ME, display_name: "Lina" });
    await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "  Lina ");
    await next();
    await screen.findByText("Step 4 of 4");
    answerWith({ ...ME, residence: "Amman" });
    await userEvent.type(screen.getByRole("textbox", { name: "Where you live" }), "Amman");
    await next("Done");

    expect(await screen.findByText("Saved. You can change it any time in Settings.")).toBeVisible();
    expect(bodies).toEqual([
      { university: "JUST" },
      { role: "teacher" },
      { display_name: "Lina" },
      { residence: "Amman" },
    ]);
    // Focus moves from the form that left to what it said.
    expect(screen.getByRole("status")).toHaveFocus();
  });

  it("clears a field the student empties, as Settings does", async () => {
    const named = { ...ME, display_name: "Lina" };
    answerWith({ ...named, display_name: null });
    renderNudge({ me: named });
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await next();
    await next();
    const name = screen.getByRole("textbox", { name: "Name" });
    expect(name).toHaveValue("Lina");
    await userEvent.clear(name);
    await next();
    await screen.findByText("Step 4 of 4");
    expect(bodies).toEqual([{ display_name: null }]);
  });

  it("reads as saved when drawn again after it was saved", () => {
    const { wrap } = providers();
    render(
      wrap(
        <StudiesNudge
          me={ME}
          onSkip={() => undefined}
          view={{
            step: "saved",
            at: 3,
            fields: { ...emptyFields, major: "Biology" },
            from: { ...emptyFields, major: "Biology" },
            savedAny: true,
            said: null,
          }}
        />,
      ),
    );
    expect(screen.getByText("Saved. You can change it any time in Settings.")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("comes back on the step the student left, with what was typed, when its row is drawn again", async () => {
    const { wrap } = providers();
    render(wrap(<Row />));
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await next();
    await next();
    await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "Lina");

    await userEvent.click(screen.getByRole("button", { name: "redraw" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "redraw" }));
    expect(screen.getByText("Step 3 of 4")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Lina");
  });

  it("shows Eulen's own words when the backend says the studies moved, at the end", async () => {
    answerWith(ME, [
      { name: "profile.context_changed", message: "Got it — new course, new focus." },
    ]);
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.type(screen.getByRole("textbox", { name: "University" }), "MIT");
    await next();
    await screen.findByText("Step 2 of 4");
    answerWith(ME);
    await next();
    await next();
    await next("Done");
    expect(await screen.findByText("Got it — new course, new focus.")).toBeVisible();
  });

  it("says nothing was added at Done with nothing given, and Not now lets go of what was typed", async () => {
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await next();
    await next();
    await next();
    await next("Done");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Nothing’s changed yet. Add or change something, or choose Not now.",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.type(screen.getByRole("textbox", { name: "Where you live" }), "Amman");
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.getByRole("button", { name: "Add it" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    expect(screen.getByText("Step 1 of 4")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps what earlier steps saved when the student leaves part-way", async () => {
    answerWith({ ...ME, university: { id: ME.id, name: "JUST" } });
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.type(screen.getByRole("textbox", { name: "University" }), "JUST");
    await next();
    await screen.findByText("Step 2 of 4");
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Saved. You can change it any time in Settings.",
    );
    expect(bodies).toEqual([{ university: "JUST" }]);
  });

  it("says a field the backend would not take under the step, as Settings does", async () => {
    fetchMock.mockResolvedValue(json({ detail: [{ type: "string_too_long" }] }, 422));
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.type(screen.getByRole("textbox", { name: "University" }), "JUST");
    await next();
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t save your changes");
    expect(toastMock).not.toHaveBeenCalled();
    expect(screen.getByText("Step 1 of 4")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "University" })).toHaveValue("JUST");
  });

  it("Try again sends the step as it is then, edits made after the failure included", async () => {
    // Unavailable through the client's own retries, so the toast offers Try again.
    fetchMock.mockImplementation(async () =>
      json({ error: { code: "service_unavailable", message: null } }, 503),
    );
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.type(screen.getByRole("textbox", { name: "University" }), "JUST");
    await next();
    await waitFor(() => expect(toastMock).toHaveBeenCalledOnce(), { timeout: 4_000 });
    await waitFor(() => expect(screen.getByRole("button", { name: "Next" })).toBeEnabled());
    expect(toastMock.mock.calls[0]?.[0].action?.label).toBe("Try again");

    answerWith({
      ...ME,
      university: { id: ME.id, name: "JUST" },
      major: { id: ME.id, name: "Chemistry" },
    });
    const major = screen.getByRole("textbox", { name: "Major" });
    await userEvent.clear(major);
    await userEvent.type(major, "Chemistry");
    act(() => toastMock.mock.calls[0]?.[0].action?.onAction());
    await screen.findByText("Step 2 of 4");
    expect(bodies.at(-1)).toEqual({ university: "JUST", major: "Chemistry" });
  });

  it("Skip for now hands back to its caller", async () => {
    const { onSkip } = renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(onSkip).toHaveBeenCalledOnce();
  });
});

describe("the studies nudge in Arabic", () => {
  it("offers, steps through every question, refuses nothing given, and saves, in Arabic", async () => {
    answerWith({ ...ME, residence: "عمّان" });
    renderNudge({ locale: "ar" });
    expect(screen.getByText("أخبرني بما تدرسه، وسأصبح أدقّ في مساعدتك.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تخطَّ مؤقتًا" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "أضِفه" }));
    // The step in the interface's digits.
    expect(screen.getByText("الخطوة ١ من ٤")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "الجامعة" })).toHaveAccessibleDescription(
      "أستخدم جامعتك وتخصصك لأجد ما يناسب مقرراتك.",
    );
    expect(screen.getByRole("textbox", { name: "التخصص" })).toHaveValue("Biology");

    await next("التالي");
    expect(screen.getByRole("radiogroup", { name: "تستخدم Eulen" })).toHaveAccessibleDescription(
      "هذا يغيّر طريقة شرحي فقط.",
    );
    expect(screen.getByRole("radio", { name: "للدراسة" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "للتدريس" })).toBeInTheDocument();
    await next("التالي");
    expect(screen.getByRole("textbox", { name: "الاسم" })).toHaveAccessibleDescription(
      "الاسم الذي سأناديك به، ويراه أيضًا من تدرس معهم.",
    );
    await next("التالي");
    await next("تم");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "لم يتغيّر شيء بعد. أضِف شيئًا أو غيّره، أو اختر «ليس الآن».",
    );
    const residence = screen.getByRole("textbox", { name: "مكان الإقامة" });
    expect(residence).toHaveAccessibleDescription("لتناسب الإجابات العملية مكان إقامتك.");
    await userEvent.type(residence, "عمّان");
    await next("تم");
    expect(await screen.findByText("تم الحفظ. يمكنك تغييره في أي وقت من الإعدادات.")).toBeVisible();
    expect(bodies).toEqual([{ residence: "عمّان" }]);
  });

  it("says a refusal in Arabic under the step, and Not now returns to the offer", async () => {
    fetchMock.mockResolvedValue(json({ detail: [] }, 422));
    renderNudge({ locale: "ar" });
    await userEvent.click(screen.getByRole("button", { name: "أضِفه" }));
    await userEvent.type(screen.getByRole("textbox", { name: "الجامعة" }), "JUST");
    await next("التالي");
    expect(await screen.findByRole("alert")).toHaveTextContent("تعذّر حفظ تغييراتك");
    await userEvent.click(screen.getByRole("button", { name: "ليس الآن" }));
    expect(screen.getByRole("button", { name: "أضِفه" })).toHaveFocus();
  });
});

describe("the studies nudge's memory on this device", () => {
  it("offers while the university or the major is missing, and keeps the answer per account", () => {
    expect(missingStudies(ME)).toBe(true);
    expect(missingStudies({ ...ME, university: { id: ME.id, name: "JUST" } })).toBe(false);
    // An account this file has not answered for (the page keeps answers beside storage).
    const fresh = "8f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f";
    expect(studiesNudgeState(fresh)).toBeNull();
    keepStudiesNudgeState(fresh, "skipped");
    expect(studiesNudgeState(fresh)).toBe("skipped");
    expect(studiesNudgeState("another")).toBeNull();
    keepStudiesNudgeState(fresh, "resurfaced");
    expect(studiesNudgeState(fresh)).toBe("resurfaced");
  });
});
