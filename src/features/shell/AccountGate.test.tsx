import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  ApiProvider,
  createApiClient,
  createQueryClient,
  useApiClient,
} from "../../lib/api";
import { z } from "../../lib/api/zod";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const signOut = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
vi.mock("../../lib/auth", () => ({ useAuth: () => ({ signOut }) }));

const token = vi.fn<() => Promise<string>>().mockResolvedValue("check-token");
vi.mock("../auth/useCaptcha", () => ({
  CaptchaUnavailable: class extends Error {},
  useCaptcha: () => ({ widget: null, token, reset: vi.fn<() => void>(), unavailable: false }),
}));

// The frame's own parts need the router; the gate's frame is tested by the app's end-to-end tests.
vi.mock("./PublicFrame", () => ({
  PublicLayout: ({ children }: { children: React.ReactNode }) => (
    <main id="main" tabIndex={-1}>
      {children}
    </main>
  ),
}));

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn<() => void>() }));
const assign = vi.hoisted(() => vi.fn<(url: string) => void>());
vi.mock("../billing/leave", () => ({ paymentNavigation: { assign } }));

const { AccountGate } = await import("./AccountGate");
const { tellAccountRefused } = await import("../consent/refused");
// Loaded when it is needed; loaded here first, so no test waits on it.
await import("./ShutOut");

const ME = {
  id: "4fcdb152-8f5e-4a7d-9e95-a15dadad4e45",
  email: "student@eulen.test",
  email_verified: true,
  role: "student",
  display_name: null,
  picture: null,
  picture_suspended: false,
  presence_mode: "automatic",
  residence: null,
  university: null,
  major: null,
  country: "JO",
  academic_year: null,
  profile_missing: [],
  preferred_language: "en",
  web_search_enabled: true,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: null,
  created_at: "2026-12-07T10:00:00+00:00",
};

const fetchMock = vi.fn<typeof fetch>();
/** What `GET /v1/me` answers without a check's token. */
let refusal: string | null = null;
let portal: () => Response;
/** Whether the account can be read at all. */
let connected = true;
let opened = 0;
/** How long the account's read takes, in milliseconds. */
let reading = 0;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "X-Correlation-ID": "corr-1" },
  });
}

beforeEach(() => {
  // Motion is not what this tests; reduced, the buttons change their labels without measuring a move.
  document.documentElement.setAttribute("data-reduce-motion", "");
  refusal = null;
  connected = true;
  opened = 0;
  reading = 0;
  portal = () => json(200, { portal_url: "https://billing.stripe.com/session" });
  fetchMock.mockImplementation((input, init) => {
    const { pathname } = new URL(input instanceof Request ? input.url : String(input));
    if (pathname === "/v1/billing/portal") return Promise.resolve(portal());
    if (pathname === "/v1/reports") {
      // Slower than the account's read, as a report of presence can be.
      const answer = json(403, { error: { code: refusal, message: null } });
      return new Promise((resolve) => setTimeout(() => resolve(answer), 60));
    }
    if (!connected) return Promise.reject(new TypeError("Failed to fetch"));
    const checked = new Headers(init?.headers).get("X-Turnstile-Token") === "check-token";
    if (refusal !== null && !(refusal === "captcha_required" && checked)) {
      const answer = json(403, { error: { code: refusal, message: null } });
      if (reading === 0) return Promise.resolve(answer);
      return new Promise((resolve) => setTimeout(() => resolve(answer), reading));
    }
    return Promise.resolve(json(200, ME));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  document.documentElement.removeAttribute("data-reduce-motion");
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  signOut.mockClear();
  assign.mockClear();
  token.mockClear();
});

/** A workspace that reports on its own as it opens, as the real one does (`PresenceProvider`). */
function Workspace() {
  const client = useApiClient();
  useEffect(() => {
    opened += 1;
    client
      .request({ method: "POST", path: "/v1/reports", schema: z.unknown(), automatic: true })
      .catch(() => undefined);
  }, [client]);
  return <button type="button">The workspace</button>;
}

/** Coming back to the tab, which reads the account again. */
const lookAgain = () =>
  act(() => {
    window.dispatchEvent(new Event("visibilitychange"));
  });

const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const reads = () =>
  fetchMock.mock.calls.filter(([input]) => new Request(input).url.endsWith("/v1/me")).length;

function setup(workspace = <p>The workspace</p>) {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
    onRefused: tellAccountRefused,
  });
  return render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <AccountGate>{workspace}</AccountGate>
      </ApiProvider>
    </I18nProvider>,
  );
}

describe("AccountGate", () => {
  it("opens the workspace at once for an account the backend admits", () => {
    setup();
    expect(screen.getByText("The workspace")).toBeInTheDocument();
  });

  it("asks a challenged new account for the security check, then opens the workspace", async () => {
    refusal = "captcha_required";
    setup();
    expect(await screen.findByRole("heading", { name: "One more step" })).toBeInTheDocument();
    expect(screen.queryByText("The workspace")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("The workspace")).toBeInTheDocument();
    expect(token).toHaveBeenCalledTimes(1);
    const checked = fetchMock.mock.calls.filter(
      ([, init]) => new Headers(init?.headers).get("X-Turnstile-Token") === "check-token",
    );
    expect(checked).toHaveLength(1);
  });

  it("says a check the backend did not accept, with its reference, and stays", async () => {
    refusal = "captcha_required";
    token.mockResolvedValueOnce("refused-token");
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That check didn’t go through. Try it again.",
    );
    expect(screen.queryByText("The workspace")).not.toBeInTheDocument();
  });

  it("says an account can't be made from this connection, and can try again or sign out", async () => {
    refusal = "account_restricted";
    setup();
    expect(
      await screen.findByRole("heading", { name: "We can’t set up your account from here" }),
    ).toBeInTheDocument();
    refusal = null;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("The workspace")).toBeInTheDocument();
  });

  it("says a deleted account is gone and offers only Sign out", async () => {
    refusal = "account_deleted";
    setup();
    expect(
      await screen.findByRole("heading", { name: "This account was deleted" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["account_suspended", "This account is suspended"],
    ["account_closed", "This account is closed"],
  ])("leaves %s its plan and its deletion, and says who to write to", async (code, title) => {
    refusal = code;
    setup();
    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.queryByText("The workspace")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /support@eulen\.ai/ })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Go to billing" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://billing.stripe.com/session"));
    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    expect(
      await screen.findByRole("alertdialog", { name: "Delete this account?" }),
    ).toBeInTheDocument();
  });

  it("lets a suspended account cancel its plan, owed for or not", async () => {
    refusal = "account_suspended";
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Cancel your plan" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://billing.stripe.com/session"));
    expect(fetchMock.mock.calls.map(([input]) => new Request(input).url)).toContain(
      "https://api.test/v1/billing/portal?action=cancel",
    );
  });

  it("says so when a suspended account has no plan to manage", async () => {
    refusal = "account_suspended";
    portal = () => json(409, { error: { code: "no_billing_account", message: null } });
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Go to billing" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This account has no plan to manage.",
    );
    expect(assign).not.toHaveBeenCalled();
  });

  it("closes the workspace when the account is suspended in the middle of a visit", async () => {
    setup();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    refusal = "account_suspended";
    act(() => {
      tellAccountRefused(
        new ApiError("Refused", { kind: "http", code: "account_suspended", retryable: false }),
        true,
      );
    });
    expect(
      await screen.findByRole("heading", { name: "This account is suspended" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("The workspace")).not.toBeInTheDocument();
  });

  it("stays on the notice while what the workspace had sent is refused after it", async () => {
    refusal = "account_suspended";
    reading = 20;
    setup(<Workspace />);
    const title = { name: "This account is suspended" };
    expect(await screen.findByRole("heading", title)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    await wait(400);
    expect(opened).toBe(1);
    expect(reads()).toBeLessThanOrEqual(2);
    expect(screen.getByRole("alertdialog", { name: "Delete this account?" })).toBeInTheDocument();
    // Coming back to the tab reads the account again, and closes nothing.
    act(() => {
      window.dispatchEvent(new Event("visibilitychange"));
    });
    await wait(200);
    expect(opened).toBe(1);
    expect(screen.getByRole("alertdialog", { name: "Delete this account?" })).toBeInTheDocument();
  });

  it("moves focus to the notice, and keeps it when the account can't be read, until it opens", async () => {
    setup(<Workspace />);
    await wait(100);
    screen.getByRole("button", { name: "The workspace" }).focus();
    refusal = "account_suspended";
    act(() => {
      tellAccountRefused(
        new ApiError("Refused", { kind: "http", code: "account_suspended", retryable: false }),
        true,
      );
    });
    expect(
      await screen.findByRole("heading", { name: "This account is suspended" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();

    connected = false;
    lookAgain();
    // Longer than the read's own retries, after which its error is the connection's.
    await wait(4_000);
    expect(screen.queryByRole("button", { name: "The workspace" })).not.toBeInTheDocument();

    connected = true;
    refusal = null;
    lookAgain();
    expect(
      await screen.findByRole("button", { name: "The workspace" }, { timeout: 8_000 }),
    ).toBeInTheDocument();
  }, 20_000);

  it("says the account was deleted when that happens elsewhere, during a visit or after a suspension", async () => {
    setup(<Workspace />);
    await wait(100);
    for (const [code, title] of [
      ["account_suspended", "This account is suspended"],
      ["account_deleted", "This account was deleted"],
    ] as const) {
      refusal = code;
      lookAgain();
      expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "The workspace" })).not.toBeInTheDocument();
    }
    // Read again, it stays said.
    reading = 100;
    lookAgain();
    await wait(50);
    expect(screen.getByRole("heading", { name: "This account was deleted" })).toBeInTheDocument();
    await wait(100);
  });
});
