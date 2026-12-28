import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { forgetKey, keepKey, waitingKey } from "../institution/key";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const signUp =
  vi.fn<() => Promise<{ ok: true; confirmationSent: boolean } | { ok: false; failure: string }>>();
const signInWith = vi.fn<() => Promise<{ ok: true }>>();
const rememberSignUpReturn = vi.fn<(path: string | null) => void>();
vi.mock("../../lib/auth", () => ({
  useAuth: () => ({ signUp, signInWith }),
  rememberSignUpReturn,
}));
vi.mock("./useCaptcha", () => ({
  useCaptcha: () => ({
    token: () => Promise.resolve("captcha"),
    reset: () => undefined,
    widget: null,
  }),
}));
vi.mock("./ResendLink", () => ({ ResendLink: () => null }));

const { SignUpForm } = await import("./SignUpForm");

/** jsdom has no `DOMMatrixReadOnly`: a button whose words change mid-transition reads one, at rest. */
class RestingMatrix {
  m41 = 0;
  m42 = 0;
  a = 1;
  d = 1;
}

afterEach(() => {
  forgetKey();
  signUp.mockReset();
  signInWith.mockReset();
  vi.unstubAllEnvs();
  rememberSignUpReturn.mockReset();
  vi.unstubAllGlobals();
});

function setup(returnTo: string | null = null) {
  vi.stubGlobal("DOMMatrixReadOnly", RestingMatrix);
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <SignUpForm returnTo={returnTo} /> }),
    history: createMemoryHistory({ initialEntries: ["/sign-up"] }),
  });
  render(
    <I18nProvider locale="en">
      <RouterProvider router={router} />
    </I18nProvider>,
  );
  return userEvent.setup();
}

async function fillAccount(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("Email"), "lina@example.edu");
  await user.type(screen.getByLabelText("Password"), "a long enough passphrase");
}

describe("SignUpForm's activation key (36-institution.md §6.1)", () => {
  it("keeps no key and says nothing of one when none was given", async () => {
    signUp.mockResolvedValue({ ok: true, confirmationSent: true });
    const user = setup();
    const disclosure = await screen.findByRole("button", { name: "Have an activation key?" });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await fillAccount(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(waitingKey()).toBeNull();
    expect(screen.queryByText(/your key will be waiting/)).toBeNull();
  });

  it("keeps a typed key before the account is asked for, and says where it will wait", async () => {
    signUp.mockImplementation(() => {
      // Kept already: a server that signs in at once moves the router on by itself.
      expect(waitingKey()?.key).toBe("ABCDE-FGHJK");
      return Promise.resolve({ ok: true, confirmationSent: true });
    });
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "Have an activation key?" }));
    const field = await screen.findByRole("textbox", { name: "Activation key" });
    await user.type(field, "abcde fghjk");
    expect(field).toHaveAccessibleDescription("Read as ABCDE-FGHJK");
    await fillAccount(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(
      await screen.findByText(
        "Open the link on this device and your key will be waiting. Somewhere else, you can enter it after you sign in.",
      ),
    ).toBeInTheDocument();
    expect(waitingKey()).toEqual({ key: "ABCDE-FGHJK", offered: false, email: "lina@example.edu" });
  });

  it("keeps a typed key as the student leaves for Google", async () => {
    signInWith.mockReturnValue(new Promise(() => undefined));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "Have an activation key?" }));
    await user.type(await screen.findByRole("textbox", { name: "Activation key" }), "ZZZZZ");
    await user.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(waitingKey()?.key).toBe("ZZZZZ");
  });

  it("offers Facebook only where the sign-in server has it on", async () => {
    vi.stubEnv("VITE_FACEBOOK_SIGN_IN", "false");
    setup();
    expect(await screen.findByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue with Facebook" })).toBeNull();
  });

  it("opens with a link's key filled in and says it is ready; clearing it keeps nothing", async () => {
    signUp.mockResolvedValue({ ok: true, confirmationSent: true });
    keepKey("ABCDE-FGHJK");
    const user = setup();
    const field = await screen.findByRole("textbox", { name: "Activation key" });
    expect(field).toHaveValue("ABCDE-FGHJK");
    expect(
      screen.getByText("Your key is ready. It’s used after your account is set up."),
    ).toBeInTheDocument();
    await user.clear(field);
    await fillAccount(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByRole("heading", { name: "Check your email" });
    expect(waitingKey()).toBeNull();
  });

  it("keeps the typed key bound to the typed address, and none at all when sign-up fails", async () => {
    signUp.mockResolvedValue({ ok: false, failure: "weak_password" });
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "Have an activation key?" }));
    await user.type(await screen.findByRole("textbox", { name: "Activation key" }), "ABCDE");
    await fillAccount(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByRole("alert");
    expect(waitingKey()).toBeNull();
    // The field still holds it for the next try.
    expect(screen.getByRole("textbox", { name: "Activation key" })).toHaveValue("ABCDE");

    signUp.mockResolvedValue({ ok: true, confirmationSent: true });
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByRole("heading", { name: "Check your email" });
    expect(waitingKey()).toEqual({ key: "ABCDE", offered: false, email: "lina@example.edu" });
  });

  it("never fills in a key someone else typed here at sign-up", async () => {
    keepKey("ABCDE", Date.now(), "omar@example.edu");
    setup();
    const disclosure = await screen.findByRole("button", { name: "Have an activation key?" });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await userEvent.setup().click(disclosure);
    expect(await screen.findByRole("textbox", { name: "Activation key" })).toHaveValue("");
  });

  it("keeps where the sign-up was headed for its confirmation link (38-site-structure.md Q12)", async () => {
    signUp.mockResolvedValue({ ok: true, confirmationSent: true });
    const user = setup("/plans?interval=month");
    await fillAccount(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(rememberSignUpReturn).toHaveBeenCalledWith("/plans?interval=month");
  });
});
