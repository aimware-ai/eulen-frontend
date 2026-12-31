import { useQueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient, useApiClient } from "../../lib/api";
import { z } from "../../lib/api/zod";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Consent, Me } from "../preferences/api";
import { ME_KEY } from "../preferences/usePreferences";
import { TextsSection } from "../settings/TextsSection";
import { tellAccountRefused } from "../consent/refused";
import { useLooking } from "./ConsentGate";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));
const signOut = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
vi.mock("../../lib/auth", () => ({ useAuth: () => ({ signOut }) }));
const toast = vi.hoisted(() => vi.fn<(input: { action?: { onAction: () => void } }) => void>());
vi.mock("../../components/toast/toast", () => ({ toast }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn<() => void>() }));
// The frame's own parts need the router; the frame is tested by the app's end-to-end tests.
vi.mock("./PublicFrame", () => ({
  PublicLayout: ({ children }: { children: React.ReactNode }) => (
    <main id="main" tabIndex={-1}>
      {children}
    </main>
  ),
}));

const { ConsentGate } = await import("./ConsentGate");
// Loaded when it is needed; loaded here first, so no test waits on it.
await import("../consent/ConsentScreen");

const ASKED: Consent = {
  required: true,
  reason: "not_given",
  version: "2026-12-25",
  accepted_version: null,
  accepted_at: null,
};
const GIVEN: Consent = {
  required: false,
  reason: null,
  version: "2026-12-25",
  accepted_version: "2026-12-25",
  accepted_at: "2026-12-26T09:00:00+00:00",
};
const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "person@example.com",
  email_verified: true,
  role: "student",
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  country: "JO",
  university: null,
  major: null,
  academic_year: 2,
  profile_missing: [],
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: null,
  created_at: "2026-12-21T09:00:00+00:00",
  institution_admin: false,
  university_unlisted: true,
};
const NEW: Me = {
  ...ME,
  created_at: "2026-12-26T09:00:00+00:00",
  role: null,
  profile_missing: ["country", "role"],
};

const fetchMock = vi.fn<typeof fetch>();
const recorded: unknown[] = [];
let sent = false;
let account: Me;
let answer: () => Response;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "X-Correlation-ID": "corr-1" },
  });

beforeEach(() => {
  document.documentElement.setAttribute("data-reduce-motion", "");
  account = { ...ME, consent: ASKED };
  answer = () => json(GIVEN);
  fetchMock.mockImplementation((input, init) => {
    const { pathname } = new URL(input instanceof Request ? input.url : String(input));
    if (pathname.startsWith("/v1/things")) {
      sent = true;
      return Promise.resolve(json({ error: { code: "consent_required", message: null } }, 403));
    }
    if (pathname !== "/v1/me/consent") return Promise.resolve(json(account));
    recorded.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
    return Promise.resolve(answer());
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  document.documentElement.removeAttribute("data-reduce-motion");
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  toast.mockReset();
  signOut.mockClear();
  recorded.length = 0;
  sent = false;
});

/** Work in the app: something the person does, something the app sends by itself, and Settings. */
function App() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const send = (automatic: boolean) =>
    void client
      .request({ method: "PUT", path: "/v1/things/a", schema: z.unknown(), automatic })
      .catch(() => undefined);
  return (
    <main id="main" tabIndex={-1}>
      <p>The app{useLooking() ? ", to look at" : ""}</p>
      <button type="button" onClick={() => send(false)}>
        Save
      </button>
      <button type="button" onClick={() => send(true)}>
        Automatic
      </button>
      <TextsSection me={queryClient.getQueryData<Me>(ME_KEY) ?? account} />
    </main>
  );
}

function setup() {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
    onRefused: tellAccountRefused,
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <ConsentGate>
          <App />
        </ConsentGate>
      </ApiProvider>
    </I18nProvider>,
  );
  return userEvent.setup();
}

const called = (method: string, path: string) =>
  fetchMock.mock.calls.filter(
    ([input, init]) =>
      new URL(input instanceof Request ? input.url : input).pathname === path &&
      (init?.method ?? "GET") === method,
  );
const save = () => screen.getByRole("button", { name: "Save" });
const agree = () => screen.getByRole("button", { name: "Agree and continue" });
async function tickAll(user: ReturnType<typeof userEvent.setup>) {
  for (const box of await screen.findAllByRole("checkbox")) await user.click(box);
}

async function look(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "If you don’t agree" }));
  await user.click(screen.getByRole("button", { name: "Open my work" }));
  expect(screen.getByText("The app, to look at")).toBeInTheDocument();
}

describe("ConsentGate", () => {
  it.each([
    ["has agreed", { ...ME, consent: GIVEN }],
    ["belongs to a backend that asks nothing", ME],
  ])("keeps the app open for an account that %s", async (_, served) => {
    account = served;
    setup();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    // The step, when it is due, takes the app's place once the answer is read.
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.getByText("The app")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("asks with nothing ticked, sends nothing until all is, then records what was shown", async () => {
    account = { ...NEW, consent: ASKED };
    const user = setup();
    expect(await screen.findByRole("heading", { name: "Before we start" })).toBeInTheDocument();
    expect(screen.queryByText("The app")).not.toBeInTheDocument();
    const boxes = screen.getAllByRole("checkbox");
    for (const box of boxes) expect(box).not.toBeChecked();
    // The law makes this statement a condition of the consent being valid.
    expect(screen.getByText(/don’t give personal data the level of protection/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Terms" })).toHaveAttribute(
      "href",
      "https://eulen.ai/terms",
    );

    await user.click(agree());
    expect(screen.getAllByText("Tick this to continue.")).toHaveLength(3);
    expect(recorded).toEqual([]);

    await tickAll(user);
    await user.click(agree());
    expect(await screen.findByText("The app")).toBeInTheDocument();
    expect(recorded).toEqual([
      {
        version: "2026-12-25",
        language: "en",
        terms: true,
        privacy_policy: true,
        processing_abroad: true,
        adult: true,
      },
    ]);
  });

  describe("with texts that turn web search on", () => {
    const COMING = /^I search the web when I look for sources/;
    it("says so before agreeing, and keeps it off when asked", async () => {
      account = { ...ME, consent: ASKED, web_search_on_from: ASKED.version };
      const user = setup();
      expect(await screen.findByText(COMING)).toBeInTheDocument();
      account = { ...account, web_search_on_from: null };
      await user.click(screen.getByRole("button", { name: "Keep it off" }));
      const kept = await screen.findByText(
        "I won’t search the web. You can turn it on in Settings.",
      );
      expect(kept).toHaveFocus();
      expect(screen.queryByRole("button", { name: "Keep it off" })).not.toBeInTheDocument();
      expect(called("PATCH", "/v1/me/preferences").map(([, init]) => init?.body)).toEqual([
        JSON.stringify({ web_search_enabled: false }),
      ]);
      expect(recorded).toEqual([]);
    });

    it("does not take their agreement while that is being saved", async () => {
      account = { ...ME, consent: ASKED, web_search_on_from: ASKED.version };
      const user = setup();
      await tickAll(user);
      const usual = fetchMock.getMockImplementation();
      let answerSave: (() => void) | undefined;
      fetchMock.mockImplementation((input, init) =>
        init?.method === "PATCH"
          ? new Promise((resolve) => {
              answerSave = () => resolve(json({ ...account, web_search_on_from: null }));
            })
          : (usual?.(input, init) ?? Promise.reject(new Error("no answer"))),
      );
      await user.click(screen.getByRole("button", { name: "Keep it off" }));
      const waiting = await screen.findByRole("button", { name: "Saving" });
      await user.click(waiting);
      expect(recorded).toEqual([]);

      act(() => answerSave?.());
      await user.click(await screen.findByRole("button", { name: "Agree and continue" }));
      await waitFor(() => expect(recorded).toHaveLength(1));
    });

    it("reads the account again once they agree, which is what turned it on", async () => {
      account = { ...ME, consent: ASKED, web_search_on_from: ASKED.version };
      const user = setup();
      await tickAll(user);
      const before = called("GET", "/v1/me").length;
      account = { ...ME, consent: GIVEN, web_search_enabled: true, web_search_on_from: null };
      await user.click(agree());
      expect(await screen.findByText("The app")).toBeInTheDocument();
      await waitFor(() => expect(called("GET", "/v1/me")).toHaveLength(before + 1));
    });

    it.each([
      ["chose already", null],
      ["is asked for texts that do not", "2027-02-08"],
    ])("says nothing of it to someone who %s", async (_, from) => {
      account = { ...ME, consent: ASKED, web_search_on_from: from };
      setup();
      await screen.findAllByRole("checkbox");
      expect(screen.queryByText(COMING)).not.toBeInTheDocument();
    });
  });

  it("offers a new account signing out or deleting it, and no work to open", async () => {
    account = { ...NEW, consent: ASKED };
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "If you don’t agree" }));
    expect(screen.queryByRole("button", { name: "Open my work" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("opens existing work without agreeing, and leads back when something they do is refused", async () => {
    const user = setup();
    await look(user);
    expect(screen.getByRole("main")).toHaveFocus();
    expect(recorded).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Automatic" }));
    await waitFor(() => expect(sent).toBe(true));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(toast).not.toHaveBeenCalled();

    await user.click(save());
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    expect(screen.getByText("The app, to look at")).toBeInTheDocument();
    act(() => toast.mock.calls[0]?.[0].action?.onAction());
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "One thing I need from you",
    );
  });

  it("asks for a later version after they agreed in another tab", async () => {
    const user = setup();
    await look(user);
    account = { ...ME, consent: GIVEN };
    act(() => {
      window.dispatchEvent(new Event("visibilitychange"));
    });
    // Agreed: no longer only looking.
    expect(await screen.findByText("The app")).toBeInTheDocument();
    account = { ...ME, consent: { ...GIVEN, required: true, version: "2027-02-01" } };
    await user.click(save());
    expect(await screen.findAllByRole("checkbox")).toHaveLength(3);
  });

  it("leads back to the step from Settings", async () => {
    const user = setup();
    await look(user);
    await user.click(screen.getByRole("button", { name: "Read and agree" }));
    expect(await screen.findAllByRole("checkbox")).toHaveLength(3);
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("opens the work of an account older than the texts whose profile is incomplete", async () => {
    account = { ...ME, profile_missing: ["country"], consent: ASKED };
    await look(setup());
    expect(recorded).toEqual([]);
  });

  it("asks in the middle of a visit when a new version comes into force", async () => {
    account = { ...ME, consent: GIVEN };
    const user = setup();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    account = {
      ...ME,
      consent: { ...GIVEN, required: true, reason: "outdated", version: "2027-02-01" },
    };
    await user.click(save());
    expect(
      await screen.findByRole("heading", { name: "The Terms and Privacy Policy have changed" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/version of December 25, 2026/)).toBeInTheDocument();
    expect(toast).not.toHaveBeenCalled();
  });

  it("keeps nothing ticked when the account is read again and the texts have changed", async () => {
    const user = setup();
    await tickAll(user);
    account = { ...ME, consent: { ...ASKED, version: "2027-02-01" } };
    act(() => {
      window.dispatchEvent(new Event("visibilitychange"));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("The texts changed");
    for (const box of screen.getAllByRole("checkbox")) expect(box).not.toBeChecked();
    await user.click(agree());
    expect(recorded).toEqual([]);
  });

  it("asks again, with nothing ticked, when the texts changed while the page was open", async () => {
    const user = setup();
    await tickAll(user);
    answer = () => {
      account = { ...ME, consent: { ...ASKED, version: "2027-02-01" } };
      return json(
        {
          error: {
            code: "consent_version_outdated",
            message: null,
            details: { version: "2027-02-01" },
          },
        },
        409,
      );
    };
    await user.click(agree());
    expect(await screen.findByRole("alert")).toHaveTextContent("The texts changed");
    for (const box of screen.getAllByRole("checkbox")) expect(box).not.toBeChecked();
    answer = () => json({ ...GIVEN, version: "2027-02-01", accepted_version: "2027-02-01" });
    await waitFor(async () => {
      await tickAll(user);
      await user.click(agree());
      expect(recorded.at(-1)).toMatchObject({ version: "2027-02-01" });
    });
    expect(await screen.findByText("The app")).toBeInTheDocument();
  });

  it("keeps what was ticked when saving fails, with the reference", async () => {
    const user = setup();
    await tickAll(user);
    answer = () => json({ error: { code: "bad_request", message: null } }, 400);
    await user.click(agree());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn’t save your agreement. Try again.");
    expect(alert).toHaveTextContent("corr-1");
    for (const box of screen.getAllByRole("checkbox")) expect(box).toBeChecked();
  });
});
