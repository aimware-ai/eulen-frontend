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
  major: null,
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
  university_id: "",
  major_id: "",
  residence: "",
  role: "",
} as const;

/** A catalogue made up for these tests: two universities, and the majors of the first. */
const NORTHFIELD = {
  id: "7f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  name_en: "Northfield University",
  name_ar: "جامعة نورثفيلد",
};
const SOUTHGATE = {
  id: "8a0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  name_en: "Southgate University",
  name_ar: "جامعة ساوثغيت",
};
const BIOLOGY = {
  id: "6f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  name_en: "Biology",
  name_ar: "الأحياء",
  faculty_en: "Faculty of Science",
  faculty_ar: "كلية العلوم",
};
const CHEMISTRY = {
  id: "9b0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  name_en: "Chemistry",
  name_ar: "الكيمياء",
  faculty_en: null,
  faculty_ar: null,
};

const fetchMock = vi.fn<typeof fetch>();
const bodies: unknown[] = [];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** How the profile edit is answered: the account as given, or a failure. */
let profileAnswer: () => Response = () => json({ me: ME, signals: [] });

/** Answers every profile edit with the account as `me`, recording what was sent. */
function answerWith(me: Me, signals: { name: string; message: string }[] = []) {
  profileAnswer = () => json({ me, signals });
}

/** The catalogue's lists from the made-up catalogue; every profile edit by `profileAnswer`. */
function serve() {
  fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.pathname === "/v1/catalogue/universities") return json([NORTHFIELD, SOUTHGATE]);
    if (url.pathname === `/v1/catalogue/universities/${NORTHFIELD.id}/majors`) {
      return json([BIOLOGY, CHEMISTRY]);
    }
    if (url.pathname.endsWith("/majors")) return json([]);
    bodies.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
    return profileAnswer();
  });
}

/** The edits the profile was sent. */
function profileEdits() {
  return bodies;
}

beforeEach(() => {
  bodies.length = 0;
  profileAnswer = () => json({ me: ME, signals: [] });
  serve();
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

/** Presses Next (or Done on the last step). */
async function next(name = "Next") {
  await userEvent.click(screen.getByRole("button", { name }));
}

/** Types into a catalogue field and picks the option named `option` from what it offers. */
async function pick(field: string, typed: string, option: string | RegExp) {
  const input = screen.getByRole("combobox", { name: field });
  await waitFor(() => expect(input).toBeEnabled());
  await userEvent.clear(input);
  await userEvent.type(input, typed);
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

const PICKED = { university_id: NORTHFIELD.id };
const NORTHFIELD_ME = { ...ME, university: { id: NORTHFIELD.id, name: NORTHFIELD.name_en } };

describe("the studies nudge", () => {
  it("never sends back a field changed elsewhere while the steps were open", async () => {
    answerWith({ ...NORTHFIELD_ME, display_name: "Lina" });
    const { wrap } = providers();
    const { rerender } = render(wrap(<StudiesNudge me={ME} onSkip={() => undefined} />));
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    // The name is set in Settings, in another tab, and the account is read again here.
    rerender(wrap(<StudiesNudge me={{ ...ME, display_name: "Lina" }} onSkip={() => undefined} />));
    await next();
    await pick("University", "north", "Northfield University");
    await next();
    await screen.findByText("Step 3 of 4");
    await next();
    await next("Done");
    await screen.findByRole("status");
    // Only what the student changed in these steps: the name is not cleared.
    expect(profileEdits()).toEqual([PICKED]);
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

  it("asks how the student uses Eulen first, then their studies, saying which step of four", async () => {
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    // Said politely, in place, as each step comes.
    expect(screen.getByRole("status")).toHaveTextContent("Step 1 of 4");
    const role = screen.getByRole("radiogroup", { name: "You use Eulen" });
    expect(role).toHaveAccessibleDescription("This only changes how I explain things.");
    expect(within(role).getByRole("radio", { name: "To study" })).toHaveFocus();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();

    // Nothing changed on a step: Next moves on and sends nothing.
    await next();
    expect(screen.getByText("Step 2 of 4")).toBeVisible();
    const university = screen.getByRole("combobox", { name: "University" });
    expect(university).toHaveFocus();
    // The major waits for the university: each university offers its own.
    expect(screen.getByRole("combobox", { name: "Major" })).toBeDisabled();
    expect(screen.getByText("Choose your university first.")).toBeVisible();
    expect(
      screen.getByText("I use your university and major to find what fits your courses."),
    ).toBeVisible();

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
    expect(profileEdits()).toEqual([]);
  });

  it("finds a university by its name in either language, folded, and offers only its majors", async () => {
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await next();
    const university = screen.getByRole("combobox", { name: "University" });
    // Arabic typed in the English interface, with the teh marbuta typed as heh: still found.
    await userEvent.type(university, "جامعه نورث");
    expect(await screen.findByRole("option", { name: "Northfield University" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "Southgate University" })).toBeNull();
    await userEvent.clear(university);
    await userEvent.type(university, "nowhere");
    expect(await screen.findByText("No university by that name is listed")).toBeVisible();

    await pick("University", "north", "Northfield University");
    await pick("Major", "bio", /^Biology/);
    await userEvent.click(screen.getByRole("combobox", { name: "Major" }));
    expect(await screen.findByRole("option", { name: "Chemistry" })).toBeVisible();
  });

  it("saves each step as it goes, sending only that step's changes, then says so", async () => {
    answerWith({ ...ME, role: "teacher" });
    const { queryClient } = renderNudge();
    expect(
      screen.getByText("Tell me what you’re studying and I’ll get sharper about it."),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.click(screen.getByRole("radio", { name: "To teach" }));
    await next();
    await screen.findByText("Step 2 of 4");
    expect(profileEdits()).toEqual([{ role: "teacher" }]);
    expect(queryClient.getQueryData<Me>(ME_KEY)?.role).toBe("teacher");
    // Answered once a step is saved, even with the rest left: never offered again on this device.
    expect(studiesNudgeState(ME.id)).toBe("answered");

    answerWith({
      ...NORTHFIELD_ME,
      major: { id: BIOLOGY.id, name: BIOLOGY.name_en },
    });
    await pick("University", "north", "Northfield University");
    await pick("Major", "bio", /^Biology/);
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
    expect(profileEdits()).toEqual([
      { role: "teacher" },
      { university_id: NORTHFIELD.id, major_id: BIOLOGY.id },
      { display_name: "Lina" },
      { residence: "Amman" },
    ]);
    // Focus moves from the form that left to what it said.
    expect(screen.getByRole("status")).toHaveFocus();
  });

  it("takes the major away with the university it belonged to", async () => {
    const studying = {
      ...NORTHFIELD_ME,
      major: { id: BIOLOGY.id, name: BIOLOGY.name_en },
    };
    answerWith({
      ...studying,
      university: { id: SOUTHGATE.id, name: SOUTHGATE.name_en },
      major: null,
    });
    renderNudge({ me: studying });
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await next();
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Major" })).toHaveValue("Biology"),
    );
    await pick("University", "south", "Southgate University");
    expect(screen.getByRole("combobox", { name: "Major" })).toHaveValue("");
    expect(await screen.findByText("No majors are listed for this university yet.")).toBeVisible();
    await next();
    await screen.findByText("Step 3 of 4");
    expect(profileEdits()).toEqual([{ university_id: SOUTHGATE.id, major_id: null }]);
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
    expect(profileEdits()).toEqual([{ display_name: null }]);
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
            fields: { ...emptyFields, display_name: "Lina" },
            from: { ...emptyFields, display_name: "Lina" },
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
    answerWith(NORTHFIELD_ME, [
      { name: "profile.context_changed", message: "Got it — new course, new focus." },
    ]);
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await next();
    await pick("University", "north", "Northfield University");
    await next();
    await screen.findByText("Step 3 of 4");
    answerWith(NORTHFIELD_ME);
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
    expect(profileEdits()).toEqual([]);

    await userEvent.type(screen.getByRole("textbox", { name: "Where you live" }), "Amman");
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.getByRole("button", { name: "Add it" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    expect(screen.getByText("Step 1 of 4")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(profileEdits()).toEqual([]);
  });

  it("keeps what earlier steps saved when the student leaves part-way", async () => {
    answerWith({ ...ME, role: "student" });
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.click(screen.getByRole("radio", { name: "To study" }));
    await next();
    await screen.findByText("Step 2 of 4");
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Saved. You can change it any time in Settings.",
    );
    expect(profileEdits()).toEqual([{ role: "student" }]);
  });

  it("says a choice the backend would not take under the step, in its words", async () => {
    profileAnswer = () =>
      json(
        { error: { code: "not_in_catalogue", message: "That major isn’t offered there." } },
        422,
      );
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await next();
    await pick("University", "north", "Northfield University");
    await next();
    expect(await screen.findByRole("alert")).toHaveTextContent("That major isn’t offered there.");
    expect(toastMock).not.toHaveBeenCalled();
    expect(screen.getByText("Step 2 of 4")).toBeVisible();
    expect(screen.getByRole("combobox", { name: "University" })).toHaveValue(
      "Northfield University",
    );
  });

  it("Try again sends the step as it is then, choices made after the failure included", async () => {
    // Unavailable through the client's own retries, so the toast offers Try again.
    profileAnswer = () => json({ error: { code: "service_unavailable", message: null } }, 503);
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await next();
    await pick("University", "north", "Northfield University");
    await next();
    await waitFor(() => expect(toastMock).toHaveBeenCalledOnce(), { timeout: 4_000 });
    await waitFor(() => expect(screen.getByRole("button", { name: "Next" })).toBeEnabled());
    expect(toastMock.mock.calls[0]?.[0].action?.label).toBe("Try again");

    answerWith({ ...NORTHFIELD_ME, major: { id: CHEMISTRY.id, name: CHEMISTRY.name_en } });
    await pick("Major", "chem", "Chemistry");
    act(() => toastMock.mock.calls[0]?.[0].action?.onAction());
    await screen.findByText("Step 3 of 4");
    expect(profileEdits().at(-1)).toEqual({ university_id: NORTHFIELD.id, major_id: CHEMISTRY.id });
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
    expect(screen.getByRole("radiogroup", { name: "تستخدم Eulen" })).toHaveAccessibleDescription(
      "هذا يغيّر طريقة شرحي فقط.",
    );
    expect(screen.getByRole("radio", { name: "للدراسة" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "للتدريس" })).toBeInTheDocument();

    await next("التالي");
    // The catalogue's names in the interface's language, found by the other language's too.
    const university = screen.getByRole("combobox", { name: "الجامعة" });
    await userEvent.type(university, "south");
    expect(await screen.findByRole("option", { name: "جامعة ساوثغيت" })).toBeVisible();
    await userEvent.clear(university);
    // The list closes as a person closes it, and the rest of the step is theirs again.
    await userEvent.keyboard("{Escape}");
    expect(screen.getByText("أستخدم جامعتك وتخصصك لأجد ما يناسب مقرراتك.")).toBeVisible();
    expect(screen.getByText("اختر جامعتك أولًا.")).toBeVisible();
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
    expect(profileEdits()).toEqual([{ residence: "عمّان" }]);
  });

  it("says a refusal in Arabic under the step, and Not now returns to the offer", async () => {
    profileAnswer = () => json({ detail: [] }, 422);
    renderNudge({ locale: "ar" });
    await userEvent.click(screen.getByRole("button", { name: "أضِفه" }));
    await userEvent.click(screen.getByRole("radio", { name: "للتدريس" }));
    await next("التالي");
    expect(await screen.findByRole("alert")).toHaveTextContent("تعذّر حفظ تغييراتك");
    await userEvent.click(screen.getByRole("button", { name: "ليس الآن" }));
    expect(screen.getByRole("button", { name: "أضِفه" })).toHaveFocus();
  });
});

describe("the studies nudge's memory on this device", () => {
  it("offers while the university or the major is missing, and keeps the answer per account", () => {
    expect(missingStudies(ME)).toBe(true);
    expect(missingStudies(NORTHFIELD_ME)).toBe(true);
    expect(
      missingStudies({ ...NORTHFIELD_ME, major: { id: BIOLOGY.id, name: BIOLOGY.name_en } }),
    ).toBe(false);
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
