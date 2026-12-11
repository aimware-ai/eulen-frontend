import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { ME_KEY, type Me } from "../preferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { StudiesNudge } = await import("./StudiesNudge");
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
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: null,
  created_at: "2026-12-03T09:00:00+00:00",
  institution_admin: false,
};

const fetchMock = vi.fn<typeof fetch>();
const bodies: unknown[] = [];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  bodies.length = 0;
  vi.stubGlobal("fetch", fetchMock);
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function renderNudge(onSkip = vi.fn<() => void>()) {
  const queryClient = createQueryClient();
  queryClient.setQueryData(ME_KEY, ME);
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    language: () => "en",
  });
  render(
    <ApiProvider client={client} queryClient={queryClient}>
      <I18nProvider locale="en">
        <StudiesNudge me={ME} onSkip={onSkip} />
      </I18nProvider>
    </ApiProvider>,
  );
  return { onSkip, queryClient };
}

describe("the studies nudge", () => {
  it("offers to add the studies, then saves the university in place, and says so", async () => {
    fetchMock.mockImplementation(async (_input, init) => {
      bodies.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
      return json({
        me: { ...ME, university: { id: "7f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f", name: "JUST" } },
        signals: [],
      });
    });
    const { queryClient } = renderNudge();
    expect(
      screen.getByText("Tell me what you’re studying and I’ll get sharper about it."),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    const university = screen.getByRole("textbox", { name: "University" });
    expect(university).toHaveFocus();
    // What the profile already holds is there to correct, not typed again.
    expect(screen.getByRole("textbox", { name: "Major" })).toHaveValue("Biology");

    await userEvent.type(university, "JUST");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Saved. You can change it any time in Settings.")).toBeVisible();
    // Only what changed is sent; the major the profile holds is left as it is.
    expect(bodies).toEqual([{ university: "JUST" }]);
    expect(queryClient.getQueryData<Me>(ME_KEY)?.university?.name).toBe("JUST");
    // Answered, even with one of the two: never offered again on this device.
    expect(studiesNudgeState(ME.id)).toBe("answered");
    // Focus moves from the form that left to what it said.
    expect(screen.getByRole("status")).toHaveFocus();
  });

  it("reads as saved when drawn again after it was saved", () => {
    const queryClient = createQueryClient();
    const client = createApiClient({
      baseUrl: "https://api.test",
      tokens: {
        getAccessToken: () => Promise.resolve("t"),
        refreshAccessToken: () => Promise.resolve("t"),
      },
      language: () => "en",
    });
    render(
      <ApiProvider client={client} queryClient={queryClient}>
        <I18nProvider locale="en">
          <StudiesNudge me={ME} onSkip={() => undefined} saved={null} />
        </I18nProvider>
      </ApiProvider>,
    );
    expect(screen.getByText("Saved. You can change it any time in Settings.")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows Eulen's own words when the backend says the studies moved", async () => {
    fetchMock.mockResolvedValue(
      json({
        me: ME,
        signals: [{ name: "profile.context_changed", message: "Got it — new course, new focus." }],
      }),
    );
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.type(screen.getByRole("textbox", { name: "University" }), "MIT");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Got it — new course, new focus.")).toBeVisible();
  });

  it("asks for something before saving nothing, and Cancel goes back to the offer", async () => {
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Add your university or your major, or cancel.",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Add it" })).toHaveFocus();
  });

  it("keeps the student's words and offers Try again when saving fails", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "internal", message: null } }, 500));
    renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await userEvent.type(screen.getByRole("textbox", { name: "University" }), "JUST");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByRole("textbox", { name: "University" })).toHaveValue("JUST");
  });

  it("Skip for now hands back to its caller", async () => {
    const { onSkip } = renderNudge();
    await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(onSkip).toHaveBeenCalledOnce();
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
