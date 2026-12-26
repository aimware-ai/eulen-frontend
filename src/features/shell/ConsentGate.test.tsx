import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Consent, Me } from "../preferences/api";
import { tellConsentRefused } from "../consent/refused";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));
const signOut = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
vi.mock("../../lib/auth", () => ({ useAuth: () => ({ signOut }) }));
const toast = vi.hoisted(() => vi.fn<(input: { action?: { onAction: () => void } }) => void>());
vi.mock("../../components/toast/toast", () => ({ toast }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn<() => void>() }));
// The frame's own parts need the router; the frame is tested by the app's end-to-end tests.
vi.mock("./PublicFrame", () => ({
  PublicLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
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
const NEW: Me = { ...ME, role: null, profile_missing: ["country", "role"] };

const fetchMock = vi.fn<typeof fetch>();
const recorded: unknown[] = [];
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
});

function setup() {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
    onRefused: tellConsentRefused,
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <ConsentGate>
          <p>The app</p>
        </ConsentGate>
      </ApiProvider>
    </I18nProvider>,
  );
  return userEvent.setup();
}

const refuse = () =>
  act(() => {
    tellConsentRefused(
      new ApiError("Refused", { kind: "http", code: "consent_required", retryable: false }),
    );
  });
const agree = () => screen.getByRole("button", { name: "Agree and continue" });
async function tickAll(user: ReturnType<typeof userEvent.setup>) {
  for (const box of await screen.findAllByRole("checkbox")) await user.click(box);
}

describe("ConsentGate", () => {
  it("opens the app for an account that has agreed, or a backend that asks nothing", async () => {
    account = ME;
    setup();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByText("The app")).toBeInTheDocument();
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

  it("offers a new account signing out or deleting it, and no work to open", async () => {
    account = { ...NEW, consent: ASKED };
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "If you don’t agree" }));
    expect(screen.queryByRole("button", { name: "Open my work" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("opens existing work without agreeing, and leads back when something is refused", async () => {
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "If you don’t agree" }));
    await user.click(screen.getByRole("button", { name: "Open my work" }));
    expect(screen.getByText("The app")).toBeInTheDocument();
    expect(recorded).toEqual([]);
    refuse();
    expect(screen.getByText("The app")).toBeInTheDocument();
    act(() => toast.mock.calls[0]?.[0].action?.onAction());
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "One thing I need from you",
    );
  });

  it("asks in the middle of a visit when a new version comes into force", async () => {
    account = { ...ME, consent: GIVEN };
    setup();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    account = {
      ...ME,
      consent: { ...GIVEN, required: true, reason: "outdated", version: "2027-02-01" },
    };
    refuse();
    expect(
      await screen.findByRole("heading", { name: "The Terms and Privacy Policy have changed" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/version of December 25, 2026/)).toBeInTheDocument();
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
