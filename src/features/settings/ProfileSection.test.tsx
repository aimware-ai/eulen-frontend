import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ToastInput } from "../../components/toast/toast";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import { ME_KEY, type Me } from "../preferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
vi.mock("../../lib/auth", () => ({ useAuth: () => ({ onSignOut: () => () => undefined }) }));
const toastMock = vi.fn<(input: ToastInput) => void>();
vi.mock("../../components/toast/toast", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../components/toast/toast")>()),
  toast: (input: ToastInput) => toastMock(input),
}));

const { ProfileSection } = await import("./ProfileSection");

/** A made-up catalogue: test data, never a real university's. */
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

const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: "student",
  display_name: "Lina",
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
  country: "JO",
  academic_year: 2,
  profile_missing: [],
  institution_admin: false,
  university_unlisted: false,
};

const PICKED: Me = {
  ...ME,
  university: { id: NORTHFIELD.id, name: NORTHFIELD.name_en },
  major: { id: BIOLOGY.id, name: BIOLOGY.name_en },
};

const fetchMock = vi.fn<typeof fetch>();
const edits: unknown[] = [];
let answer: Me = PICKED;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  edits.length = 0;
  answer = PICKED;
  fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.pathname === "/v1/catalogue/countries") {
      return json([{ code: "JO", name_en: "Jordan", name_ar: "الأردن" }]);
    }
    if (url.pathname === "/v1/catalogue/universities") return json([NORTHFIELD, SOUTHGATE]);
    if (url.pathname === `/v1/catalogue/universities/${NORTHFIELD.id}/majors`) {
      return json([BIOLOGY]);
    }
    if (url.pathname.endsWith("/majors")) return json([]);
    if (url.pathname === "/v1/me/profile" && init?.method === "PATCH") {
      edits.push(typeof init.body === "string" ? JSON.parse(init.body) : null);
      return json({ me: answer, signals: [] });
    }
    return json({ error: { code: "not_found", message: null } }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  // Save's content changes without its morph, which reads transforms jsdom does not draw.
  document.documentElement.setAttribute("data-reduce-motion", "");
});

afterEach(() => {
  document.documentElement.removeAttribute("data-reduce-motion");
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  toastMock.mockReset();
  setDeviceLocale("en");
});

function setup(me: Me = ME, locale: "en" | "ar" = "en") {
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
  render(
    <ApiProvider client={client} queryClient={queryClient}>
      <I18nProvider locale={locale}>
        <ProfileSection me={me} />
      </I18nProvider>
    </ApiProvider>,
  );
}

async function pick(field: string, typed: string, option: string | RegExp) {
  const input = screen.getByRole("combobox", { name: field });
  await waitFor(() => expect(input).toBeEnabled());
  await userEvent.clear(input);
  await userEvent.type(input, typed);
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

describe("ProfileSection's studies", () => {
  it("picks a university, then one of its majors, and saves both as catalogue ids", async () => {
    setup();
    expect(screen.getByRole("combobox", { name: "Major" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Major" })).toHaveAccessibleDescription(
      "Choose your university first.",
    );
    await pick("University", "north", "Northfield University");
    await pick("Major", "bio", /Biology/);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(edits).toEqual([{ university_id: NORTHFIELD.id, major_id: BIOLOGY.id }]),
    );
    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ title: "Profile saved" })),
    );
  });

  it("clears the major when another university is chosen, and asks for one of its own before saving", async () => {
    setup(PICKED);
    const major = screen.getByRole("combobox", { name: "Major" });
    await waitFor(() => expect(major).toHaveValue("Biology"));
    await pick("University", "south", "Southgate University");
    expect(major).toHaveValue("");
    expect(await screen.findByText("No majors are listed for this university yet.")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Choose your major.")).toBeVisible();
    expect(edits).toEqual([]);
  });

  it("drops the major and the year when the role is a lecturer's, and saves the rest", async () => {
    answer = { ...PICKED, role: "lecturer", major: null, academic_year: null };
    setup(PICKED);
    await userEvent.click(screen.getByRole("radio", { name: "Lecturer" }));
    expect(screen.queryByRole("combobox", { name: "Major" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Year of study" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(edits).toEqual([{ major_id: null, role: "lecturer", academic_year: null }]),
    );
  });

  it("says a student's university is not listed, clearing it and the major, and saves that", async () => {
    answer = { ...PICKED, university: null, major: null, university_unlisted: true };
    setup(PICKED);
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "University" })).toHaveValue(
        "Northfield University",
      ),
    );
    await userEvent.click(screen.getByRole("checkbox", { name: /My university isn’t listed/ }));
    expect(screen.getByRole("combobox", { name: "University" })).toBeDisabled();
    expect(screen.queryByRole("combobox", { name: "Major" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(edits).toEqual([{ university_id: null, major_id: null, university_unlisted: true }]),
    );
  });

  it("takes an unlisted university back when one is picked, and offers a researcher no such choice", async () => {
    answer = { ...PICKED, university_unlisted: false };
    setup({ ...ME, university: null, major: null, university_unlisted: true });
    const unlisted = screen.getByRole("checkbox", { name: /My university isn’t listed/ });
    expect(unlisted).toBeChecked();
    await userEvent.click(unlisted);
    await pick("University", "north", /Northfield University/);
    await pick("Major", "bio", /Biology/);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(edits).toEqual([
        { university_id: NORTHFIELD.id, major_id: BIOLOGY.id, university_unlisted: false },
      ]),
    );
    await userEvent.click(screen.getByRole("radio", { name: "Researcher" }));
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("asks someone who becomes a student for what a student's profile needs", async () => {
    setup({ ...ME, role: "researcher", academic_year: null });
    await userEvent.click(screen.getByRole("radio", { name: "Student" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Choose your university.")).toBeVisible();
    expect(screen.getByText("Choose your major.")).toBeVisible();
    expect(screen.getByText("Choose your year.")).toBeVisible();
    expect(edits).toEqual([]);
  });

  it("lets a researcher leave out the major, or the university with it", async () => {
    answer = { ...PICKED, role: "researcher", major: null, academic_year: null };
    setup({ ...PICKED, role: "researcher", academic_year: null });
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Major" })).toHaveValue("Biology"),
    );
    await userEvent.click(screen.getByRole("button", { name: "Clear Major" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(edits).toEqual([{ major_id: null }]));
  });

  it("saves a name on its own, whatever the studies still lack", async () => {
    answer = { ...ME, display_name: "Noor" };
    setup();
    const name = screen.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Noor");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(edits).toEqual([{ display_name: "Noor" }]));
  });

  it("keeps what is typed while a save is on its way", async () => {
    answer = { ...ME, display_name: "Noor" };
    const respond = fetchMock.getMockImplementation();
    const held = Promise.withResolvers<void>();
    setup();
    fetchMock.mockImplementation(async (input, init) => {
      if (init?.method === "PATCH") await held.promise;
      return respond?.(input, init) ?? json(null, 404);
    });
    const name = screen.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Noor");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await userEvent.type(name, " Ali");
    held.resolve();
    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    expect(name).toHaveValue("Noor Ali");
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("finds a university by its Arabic name and shows the catalogue's names in Arabic", async () => {
    setDeviceLocale("ar");
    setup({ ...ME, preferred_language: "ar" }, "ar");
    await pick("الجامعة", "ساوث", "جامعة ساوثغيت");
    expect(screen.getByRole("combobox", { name: "الجامعة" })).toHaveValue("جامعة ساوثغيت");
  });
});
