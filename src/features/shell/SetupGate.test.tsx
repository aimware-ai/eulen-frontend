import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { appearanceSetting, setAppearance } from "../../lib/appearance/appearance";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setAccountLocale, setDeviceLocale, useLocale } from "../../lib/i18n/preference";
import type { Me } from "../preferences";
import { useMe } from "../preferences/usePreferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
const signOut = vi.fn<() => Promise<void>>(() => Promise.resolve());
vi.mock("../../lib/auth", () => ({ useAuth: () => ({ signOut }) }));

const { SetupGate } = await import("./SetupGate");
// Setup is loaded when it is needed; loaded here first, so no test waits on it.
await import("../setup/SetupScreen");

const USER = "3b0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f";

/** A made-up catalogue: test data, never a real university's. */
const NORTHFIELD = {
  id: "7f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  name_en: "Northfield University",
  name_ar: "جامعة نورثفيلد",
  logo: "northfield",
  aliases: ["NFU"],
};
const BIOLOGY = {
  id: "6f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  name_en: "Biology",
  name_ar: "الأحياء",
  faculty_en: "Faculty of Science",
  faculty_ar: "كلية العلوم",
};

const NEW: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "person@example.com",
  email_verified: true,
  role: null,
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  country: null,
  university: null,
  major: null,
  academic_year: null,
  profile_missing: ["country", "role"],
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: null,
  created_at: "2026-12-21T09:00:00+00:00",
  institution_admin: false,
  university_unlisted: false,
};
const STUDENT: Me = {
  ...NEW,
  role: "student",
  country: "JO",
  university: { id: NORTHFIELD.id, name: NORTHFIELD.name_en },
  major: { id: BIOLOGY.id, name: BIOLOGY.name_en },
  academic_year: 2,
  profile_missing: [],
};

const fetchMock = vi.fn<typeof fetch>();
const edits: unknown[] = [];
const languages: unknown[] = [];
let account: Me | "never" | "failed" = NEW;
let saved: () => Response = () => json({ me: STUDENT, signals: [] });

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  account = NEW;
  saved = () => json({ me: STUDENT, signals: [] });
  fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    switch (url.pathname) {
      case "/v1/me":
        if (account === "never") return new Promise(() => undefined);
        return account === "failed"
          ? json({ error: { code: "bad_request", message: null } }, 400)
          : json(account);
      case "/v1/catalogue/countries":
        return json([{ code: "JO", name_en: "Jordan", name_ar: "الأردن" }]);
      case "/v1/catalogue/universities":
        return json([NORTHFIELD]);
      case `/v1/catalogue/universities/${NORTHFIELD.id}/majors`:
        return json([BIOLOGY]);
      case "/v1/me/preferences":
        languages.push(body);
        return json({ ...NEW, preferred_language: "ar" });
      case "/v1/me/profile":
        edits.push(body);
        return saved();
      default:
        return json({ error: { code: "not_found", message: null } }, 404);
    }
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("scrollTo", vi.fn<() => void>());
  document.documentElement.setAttribute("data-reduce-motion", "");
});

afterEach(() => {
  document.documentElement.removeAttribute("data-reduce-motion");
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  signOut.mockClear();
  edits.length = 0;
  languages.length = 0;
  window.localStorage.clear();
  setAppearance("device");
  setAccountLocale(null);
  setDeviceLocale("en");
});

/** The gate as the app holds it: under the language the account chose, over the workspace. */
function Gated() {
  const locale = useLocale();
  return (
    <I18nProvider locale={locale}>
      <SetupGate userId={USER}>
        <Workspace />
      </SetupGate>
    </I18nProvider>
  );
}

/** Stands in for the workspace, which reads the account itself and offers to read it again. */
function Workspace() {
  const me = useMe();
  return (
    <>
      <p>The workspace</p>
      {me.isError ? (
        <button type="button" onClick={() => void me.refetch()}>
          Read it again
        </button>
      ) : null}
    </>
  );
}

function setup() {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    language: () => "en",
  });
  const router = createRouter({
    routeTree: createRootRoute({ component: Gated }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <ApiProvider client={client} queryClient={createQueryClient()}>
      <RouterProvider router={router} />
    </ApiProvider>,
  );
}

/** How many times the account has been read. */
const reads = () =>
  fetchMock.mock.calls.filter(([input]) =>
    String(input instanceof Request ? input.url : input).endsWith("/v1/me"),
  ).length;
const title = (name: string) => screen.findByRole("heading", { level: 1, name });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

/** The five questions everyone is asked, answered as `role` would. */
async function upToRole(role: string) {
  await title("Where do you study or work?");
  await userEvent.click(await screen.findByRole("radio", { name: "Jordan" }));
  await press("Continue");
  await title("Which language should I show?");
  await press("Continue");
  await title("Light or dark?");
  await press("Continue");
  await title("What should I call you?");
  await userEvent.type(screen.getByRole("textbox", { name: "Name or nickname" }), "Lina");
  await press("Continue");
  await title("What do you do?");
  await userEvent.click(screen.getByRole("radio", { name: role }));
}

async function pick(field: string, typed: string, option: RegExp) {
  const input = await screen.findByRole("combobox", { name: field });
  await waitFor(() => expect(input).toBeEnabled());
  await userEvent.type(input, typed);
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

describe("SetupGate", () => {
  it("asks a student for everything in order, saves it whole, and opens the workspace", async () => {
    setup();
    await title("Where do you study or work?");
    // How many questions there are is not known before the role is, so it is not said.
    expect(screen.getByText("Step 1")).toBeVisible();
    expect(screen.queryByText("The workspace")).toBeNull();
    await upToRole("Student");
    expect(screen.getByText("Step 5 of 8")).toBeVisible();
    await press("Continue");
    expect(await title("Where do you study?")).toHaveFocus();
    await pick("University", "nfu", /Northfield University/);
    await press("Continue");
    await title("What’s your major?");
    await pick("Major", "bio", /Biology/);
    await press("Continue");
    await title("Which year are you in?");
    await userEvent.click(screen.getByRole("radio", { name: "Second year" }));
    await press("Finish");
    expect(await screen.findByText("The workspace")).toBeVisible();
    expect(edits).toEqual([
      {
        display_name: "Lina",
        country: "JO",
        university_id: NORTHFIELD.id,
        major_id: BIOLOGY.id,
        role: "student",
        academic_year: 2,
      },
    ]);
  });

  it("asks a lecturer where they teach, and for no major or year", async () => {
    saved = () => json({ me: { ...STUDENT, role: "lecturer", major: null, academic_year: null } });
    setup();
    await upToRole("Lecturer");
    await press("Continue");
    await title("Where do you teach?");
    expect(screen.getByText("Step 6 of 6")).toBeVisible();
    await press("Finish");
    expect(await screen.findByText("Choose your university to continue.")).toBeVisible();
    expect(edits).toEqual([]);
    await pick("University", "north", /Northfield University/);
    await press("Finish");
    expect(await screen.findByText("The workspace")).toBeVisible();
    expect(edits).toEqual([
      { display_name: "Lina", country: "JO", university_id: NORTHFIELD.id, role: "lecturer" },
    ]);
  });

  it("lets a student whose university is not listed go on to the year, with no major", async () => {
    saved = () =>
      json({ me: { ...STUDENT, university: null, major: null, university_unlisted: true } });
    setup();
    await upToRole("Student");
    await press("Continue");
    await title("Where do you study?");
    expect(screen.getByText("Step 6 of 8")).toBeVisible();
    await pick("University", "nfu", /Northfield University/);
    const unlisted = screen.getByRole("checkbox", { name: /My university isn’t listed/ });
    await userEvent.click(unlisted);
    // Said, there is nothing in the list to pick, and no major to ask for.
    expect(screen.getByRole("combobox", { name: "University" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "University" })).toHaveValue("");
    expect(screen.getByText("Step 6 of 7")).toBeVisible();
    await press("Continue");
    await title("Which year are you in?");
    await userEvent.click(screen.getByRole("radio", { name: "First year" }));
    await press("Finish");
    expect(await screen.findByText("The workspace")).toBeVisible();
    expect(edits).toEqual([
      {
        display_name: "Lina",
        country: "JO",
        role: "student",
        academic_year: 1,
        university_unlisted: true,
      },
    ]);
  });

  it("lets a lecturer whose university is not listed finish, and offers a researcher no such choice", async () => {
    saved = () =>
      json({
        me: {
          ...STUDENT,
          role: "lecturer",
          university: null,
          major: null,
          academic_year: null,
          university_unlisted: true,
        },
      });
    setup();
    await upToRole("Researcher");
    await press("Continue");
    await title("Are you at a university?");
    expect(screen.queryByRole("checkbox")).toBeNull();
    await press("Back");
    await userEvent.click(screen.getByRole("radio", { name: "Lecturer" }));
    await press("Continue");
    await title("Where do you teach?");
    await userEvent.click(screen.getByRole("checkbox", { name: /My university isn’t listed/ }));
    await press("Finish");
    expect(await screen.findByText("The workspace")).toBeVisible();
    expect(edits).toEqual([
      { display_name: "Lina", country: "JO", role: "lecturer", university_unlisted: true },
    ]);
  });

  it("lets a researcher skip the university, and asks no major without one", async () => {
    saved = () =>
      json({
        me: { ...STUDENT, role: "researcher", university: null, major: null, academic_year: null },
      });
    setup();
    await upToRole("Researcher");
    await press("Continue");
    await title("Are you at a university?");
    await press("Skip and finish");
    expect(await screen.findByText("The workspace")).toBeVisible();
    expect(edits).toEqual([{ display_name: "Lina", country: "JO", role: "researcher" }]);
  });

  it("asks a researcher at a university for a field they may leave out", async () => {
    setup();
    await upToRole("Researcher");
    await press("Continue");
    await title("Are you at a university?");
    await pick("University", "north", /Northfield University/);
    await press("Continue");
    await title("What’s your field?");
    expect(screen.getByRole("button", { name: "Skip and finish" })).toBeVisible();
  });

  it("goes back with every answer kept, and signs out from the first question", async () => {
    setup();
    await upToRole("Student");
    await press("Back");
    expect(await screen.findByRole("textbox", { name: "Name or nickname" })).toHaveValue("Lina");
    for (const each of ["Light or dark?", "Which language should I show?"]) {
      await press("Back");
      await title(each);
    }
    await press("Back");
    expect(await screen.findByRole("radio", { name: "Jordan" })).toBeChecked();
    await press("Sign out");
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("shows the language and the look as they are chosen, and keeps what was answered", async () => {
    setup();
    await userEvent.click(await screen.findByRole("radio", { name: "Jordan" }));
    await press("Continue");
    await userEvent.click(await screen.findByRole("radio", { name: "العربية" }));
    expect(await title("بأي لغة أعرض Eulen؟")).toBeVisible();
    await waitFor(() => expect(languages).toEqual([{ preferred_language: "ar" }]));
    await press("متابعة");
    await userEvent.click(await screen.findByRole("radio", { name: "داكن" }));
    expect(appearanceSetting().appearance).toBe("dark");
    await press("رجوع");
    await press("رجوع");
    expect(await screen.findByRole("radio", { name: "الأردن" })).toBeChecked();
  });

  it("asks someone already here only for what their role now needs", async () => {
    account = { ...STUDENT, academic_year: null, profile_missing: ["academic_year"] };
    setup();
    await title("Which year are you in?");
    expect(screen.queryByText(/^Step/)).toBeNull();
    await press("Finish");
    expect(await screen.findByText("Choose your year to continue.")).toBeVisible();
    await userEvent.click(screen.getByRole("radio", { name: "Third year" }));
    await press("Finish");
    expect(await screen.findByText("The workspace")).toBeVisible();
    expect(edits).toEqual([{ academic_year: 3 }]);
  });

  it("keeps the answers when saving fails, and saves them on another try", async () => {
    account = { ...STUDENT, academic_year: null, profile_missing: ["academic_year"] };
    saved = () => json({ error: { code: "invalid_input", message: "That didn’t fit." } }, 422);
    setup();
    await userEvent.click(await screen.findByRole("radio", { name: "Third year" }));
    await press("Finish");
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn’t fit.");
    expect(screen.getByRole("radio", { name: "Third year" })).toBeChecked();
    saved = () => json({ me: STUDENT, signals: [] });
    await press("Finish");
    expect(await screen.findByText("The workspace")).toBeVisible();
  });

  it("opens the workspace at once for an account seen set up here, without waiting to read it", async () => {
    window.localStorage.setItem(`eulen.role.${USER}`, "student");
    account = "never";
    setup();
    expect(await screen.findByText("The workspace")).toBeVisible();
  });

  it("waits for an account not seen here, and opens the workspace if it cannot be read", async () => {
    account = "failed";
    setup();
    expect(await screen.findByText("Opening Eulen")).toBeInTheDocument();
    expect(await screen.findByText("The workspace", {}, { timeout: 5_000 })).toBeVisible();
  });

  it("keeps the workspace open while an account it could not read is read again", async () => {
    account = "failed";
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Read it again" }));
    expect(screen.getByText("The workspace")).toBeVisible();
    expect(screen.queryByText("Opening Eulen")).not.toBeInTheDocument();
    await screen.findByRole("button", { name: "Read it again" });
    // The gate's read, the workspace's own as it opens, and the one asked for: never a loop.
    expect(reads()).toBe(3);
    account = NEW;
    await press("Read it again");
    expect(await title("Where do you study or work?")).toBeVisible();
  });

  it("never asks someone whose profile is whole, and remembers them on this device", async () => {
    account = STUDENT;
    setup();
    expect(await screen.findByText("The workspace")).toBeVisible();
    await waitFor(() => expect(window.localStorage.getItem(`eulen.role.${USER}`)).toBe("student"));
  });
});
