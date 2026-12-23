import {
  AuthClient,
  type AuthChangeEvent,
  isAuthRefreshDiscardedError,
  isAuthRetryableFetchError,
  type Session,
} from "@supabase/auth-js";
import { createStore, type StoreApi } from "zustand/vanilla";
import { ApiError, type AccessTokenSource } from "../api";
import { logger } from "../log/log";
import { type AuthFailure, describeError, failureOf, failureOfRedirect } from "./failures";
import {
  type AuthRedirect,
  type EmailFlow,
  OAUTH_CALLBACK_PATH,
  rememberReturnPath,
  takeReturnPath,
  takeSignUpReturn,
  VERIFY_PATH,
} from "./redirect";

/**
 * Sign-in, as `eulen-backend` defines it (FRONTEND_TECH_STACK.md §3.15, §4.1, §8.2): the self-hosted
 * Supabase Auth server, reached with `@supabase/auth-js` on its own and only from this module
 * (§2.1 rule 6). PKCE for every redirect, the session in the library's own browser storage, refreshed
 * before it expires and on demand, never copied anywhere else: not into the session store below, the
 * query cache, an address, a log or error monitoring.
 */

const log = logger("auth");

/** Where the signed-in state stands. It holds no token: tokens stay inside the sign-in library. */
export type SessionState =
  | { status: "pending" }
  | { status: "signed_out" }
  | {
      status: "signed_in";
      userId: string;
      /**
       * Signed in through a password-recovery link: the one state in which the reset-password screen
       * may set a new password without the old one. Held in memory only; a reload ends it.
       */
      recovery: boolean;
    };

/** Why the session ended, which decides where the student goes next. */
export type SignOutCause =
  /** The student signed out in this tab. */
  | "requested"
  /** The session ended elsewhere: another tab signed out, or the server refused to refresh it. */
  | "ended";

export type Outcome = { ok: true } | { ok: false; failure: AuthFailure };

export type SignUpOutcome =
  { ok: true; confirmationSent: boolean } | { ok: false; failure: AuthFailure };

/** How a redirect back from the sign-in server ended. */
export type RedirectOutcome =
  | {
      ok: true;
      recovery: boolean;
      returnTo: string | null;
      /**
       * An email-change link: `partial` when the other address must still confirm (the server's secure
       * change asks both), `done` when the email has changed; null for any other link.
       */
      emailChange: "partial" | "done" | null;
    }
  | { ok: false; failure: AuthFailure; flow: EmailFlow | null };

/** How the signed-in account signs in, and an email change waiting for its confirmations. */
export interface SignInMethods {
  /** The account has a password (an email-and-password identity). */
  password: boolean;
  /** The providers it signs in with besides, in the order the server lists them. */
  providers: string[];
  /** The address an email change is waiting to move to, until both addresses confirm. */
  pendingEmail: string | null;
}

export type OAuthProvider = "google" | "facebook";

export interface Auth {
  /** The token source the API client asks on every request (`lib/api` `AccessTokenSource`). */
  readonly tokens: AccessTokenSource;
  readonly session: StoreApi<SessionState>;
  /** Settles once the stored session has been read (and refreshed, if it had expired). */
  ready(): Promise<void>;
  signUp(input: {
    email: string;
    password: string;
    captchaToken: string;
    /** The interface language, which the backend uses for emails sent before the account exists (D23). */
    locale: "en" | "ar";
  }): Promise<SignUpOutcome>;
  signIn(input: { email: string; password: string; captchaToken: string }): Promise<Outcome>;
  /** Leaves for the provider's sign-in page; on failure it stays and says why. */
  signInWith(provider: OAuthProvider, returnTo: string | null): Promise<Outcome>;
  resendConfirmation(input: { email: string; captchaToken: string }): Promise<Outcome>;
  requestPasswordReset(input: { email: string; captchaToken: string }): Promise<Outcome>;
  /** Sets a new password; only while signed in through a recovery link. */
  updatePassword(password: string): Promise<Outcome>;
  /** How the signed-in account signs in, read from the sign-in server. */
  signInMethods(): Promise<SignInMethods>;
  /**
   * Asks to move the account to `email`. The server's secure change sends a link to each address, and
   * the email changes once both are opened (`completeRedirect`).
   */
  changeEmail(email: string): Promise<Outcome>;
  /**
   * Sends a code to the account's email, for `changePassword` when the server asks for one
   * (23-settings-account.md S5).
   */
  sendReauthenticationCode(): Promise<Outcome>;
  /**
   * Sets a new password while signed in. Without a code first; the server refuses it `code_required`
   * when its policy asks for reauthentication, and the same password is then sent with the code
   * `sendReauthenticationCode` emailed. The server, not the client, decides when a code is needed.
   */
  changePassword(password: string, code: string | null): Promise<Outcome>;
  /** Finishes an email link or an OAuth redirect with the values `captureAuthRedirect` took. */
  completeRedirect(redirect: AuthRedirect | null): Promise<RedirectOutcome>;
  /** Signs out on this device only (`scope: 'local'`), whatever the network does. */
  signOut(): Promise<void>;
  /** Ends every other session of the account (`scope: 'others'`); this one stays signed in. */
  signOutOthers(): Promise<Outcome>;
  /** Runs `listener` each time a signed-in session ends, before the screens move on. */
  onSignOut(listener: (cause: SignOutCause) => void): () => void;
}

export interface AuthOptions {
  /** The sign-in server's origin. */
  url: string;
  /** This app's origin, where email links and OAuth redirects return. */
  origin: string;
  /** For tests: the fetch the sign-in library uses. */
  fetch?: typeof fetch;
  /** For tests: where the session is stored (the browser's local storage by default). */
  storage?: Storage;
  /** For tests: leaves the page for an OAuth provider. */
  navigate?: (url: string) => void;
}

/**
 * The type `verifyOtp` takes for an email link's `type`, or null for one this client does not finish.
 * eulen-backend's links name the server's own types (`account_email.VerificationType`); a sign-in link
 * (`magiclink`, kept supported by D21) is verified as `email`, as the sign-in library names it.
 */
function linkType(type: string | null): "signup" | "recovery" | "email" | "email_change" | null {
  switch (type) {
    case "signup":
    case "recovery":
    case "email":
    case "email_change":
      return type;
    case "magiclink":
      return "email";
    default:
      return null;
  }
}

/** A connection failure while getting a token: the session stays, and the request says it could not connect. */
function unreachable(error: unknown): ApiError {
  return new ApiError("The sign-in server could not be reached", {
    kind: "network",
    retryable: false,
    cause: error,
  });
}

/** The key the session is stored under, and the name of the channel tabs share its changes on. */
export const STORAGE_KEY = "eulen.auth";

/**
 * The sign-in server stores at most 72 bytes of a password (GoTrue v2.197 `MaxPasswordLength`,
 * bcrypt's limit) and refuses a longer one as `validation_failed`, the code it also gives an address
 * it does not accept: checked here, before sending, so a long passphrase is never told its email is
 * wrong. Bytes, as the server counts them: an Arabic letter is two.
 */
function passwordTooLong(password: string): boolean {
  return new TextEncoder().encode(password).length > 72;
}

export function createAuth(options: AuthOptions): Auth {
  const client = new AuthClient({
    url: options.url,
    storageKey: STORAGE_KEY,
    flowType: "pkce",
    autoRefreshToken: true,
    persistSession: true,
    // The callback routes take the values themselves, after removing them from the address bar
    // (`redirect.ts`); the library must not read or rewrite the address on its own.
    detectSessionInUrl: false,
    ...(options.storage === undefined ? {} : { storage: options.storage }),
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
  });
  const navigate = options.navigate ?? ((url: string) => window.location.assign(url));

  const session = createStore<SessionState>(() => ({ status: "pending" }));
  const signOutListeners = new Set<(cause: SignOutCause) => void>();
  let requestedSignOut = false;
  let recovery = false;

  /** Runs every sign-out step for the account leaving this device: its data, its monitoring scope. */
  function accountLeft(cause: SignOutCause): void {
    for (const listener of signOutListeners) {
      try {
        listener(cause);
      } catch (error) {
        log.error("A sign-out step failed: {error}", { error: describeError(error) });
      }
    }
  }

  function signedIn(value: Session): void {
    const current = session.getState();
    // A token refresh or a profile update keeps the same account: nothing for the screens to redo.
    if (
      current.status === "signed_in" &&
      current.userId === value.user.id &&
      current.recovery === recovery
    ) {
      return;
    }
    // Another account took this device's session without a sign-out (an email link for it opened while
    // signed in, here or in another tab): the one it replaced has left, and goes as a sign-out would.
    if (current.status === "signed_in" && current.userId !== value.user.id) accountLeft("ended");
    session.setState({ status: "signed_in", userId: value.user.id, recovery }, true);
  }

  function signedOut(): void {
    const wasSignedIn = session.getState().status === "signed_in";
    recovery = false;
    const cause: SignOutCause = requestedSignOut ? "requested" : "ended";
    requestedSignOut = false;
    if (wasSignedIn) accountLeft(cause);
    session.setState({ status: "signed_out" }, true);
  }

  /**
   * After a redirect signed this device in again, revokes on the server the session it replaced, whose
   * refresh token is no longer stored anywhere but would otherwise stay valid. It cannot be signed out
   * first: signing out removes the PKCE verifier the exchange needs.
   */
  async function revokeReplaced(replaced: Session | null): Promise<void> {
    if (replaced === null) return;
    // Best effort: the student is signed in either way, so a failure here is only logged.
    try {
      const { data } = await client.getSession();
      if (data.session?.access_token === replaced.access_token) return;
      const { error } = await client.admin.signOut(replaced.access_token, "local");
      if (error !== null) {
        log.info("The replaced session was not revoked: {error}", { error: describeError(error) });
      }
    } catch (error) {
      log.info("The replaced session was not revoked: {error}", { error: describeError(error) });
    }
  }

  // Every change reaches here, from this tab or, through the library's BroadcastChannel, from the
  // others: a sign-out in one tab signs out them all. The handler only records state; calling back
  // into the library from here would wait on the library's own lock.
  client.onAuthStateChange((event: AuthChangeEvent, value: Session | null) => {
    if (event === "PASSWORD_RECOVERY") recovery = true;
    if (value === null || event === "SIGNED_OUT") signedOut();
    else signedIn(value);
  });

  // A tab whose channel message is missed still sees the stored session disappear: site data cleared,
  // or a browser without BroadcastChannel delivery between these tabs.
  if (typeof window !== "undefined" && options.storage === undefined) {
    window.addEventListener("storage", (event) => {
      if ((event.key === STORAGE_KEY && event.newValue === null) || event.key === null) {
        if (session.getState().status === "signed_in") signedOut();
      }
    });
  }

  const initialized = client.initialize().then(
    async () => {
      const { data } = await client.getSession();
      if (data.session === null) signedOut();
      else signedIn(data.session);
    },
    (error: unknown) => {
      log.warn("Reading the stored session failed: {error}", { error: describeError(error) });
      signedOut();
    },
  );

  const tokens: AccessTokenSource = {
    async getAccessToken() {
      await initialized;
      const { data, error } = await client.getSession();
      if (data.session !== null) return data.session.access_token;
      if (error !== null && isAuthRetryableFetchError(error)) throw unreachable(error);
      return null;
    },
    async refreshAccessToken() {
      await initialized;
      const { data, error } = await client.refreshSession();
      if (data.session !== null) return data.session.access_token;
      if (error !== null) {
        if (isAuthRetryableFetchError(error)) throw unreachable(error);
        if (isAuthRefreshDiscardedError(error)) {
          // Another tab refreshed first and stored the new pair: use it.
          const current = await client.getSession();
          if (current.data.session !== null) return current.data.session.access_token;
        }
        log.warn("The session could not be refreshed: {error}", { error: describeError(error) });
      }
      // The server refused the refresh: the session is over. The library keeps a session whose access
      // token has not reached its expiry, so this device signs out itself (§3.15 rule 2).
      if (session.getState().status === "signed_in") {
        await client.signOut({ scope: "local" });
      }
      return null;
    },
  };

  async function run(step: string, action: () => Promise<{ error: unknown }>): Promise<Outcome> {
    await initialized;
    try {
      const { error } = await action();
      if (error === null) return { ok: true };
      const failure = failureOf(error);
      log.info("{step} was refused: {failure} {error}", {
        step,
        failure,
        error: describeError(error),
      });
      return { ok: false, failure };
    } catch (error) {
      log.warn("{step} failed: {error}", { step, error: describeError(error) });
      return { ok: false, failure: failureOf(error) };
    }
  }

  const verifyUrl = (flow: EmailFlow) => `${options.origin}${VERIFY_PATH}?flow=${flow}`;

  return {
    tokens,
    session,
    ready: () => initialized,

    async signUp({ email, password, captchaToken, locale }) {
      if (passwordTooLong(password)) return { ok: false, failure: "password_too_long" };
      let confirmationSent = false;
      const outcome = await run("Sign-up", async () => {
        const { data, error } = await client.signUp({
          email,
          password,
          options: { emailRedirectTo: verifyUrl("signup"), captchaToken, data: { locale } },
        });
        // The server confirms by email: no session until the link is opened (`MAILER_AUTOCONFIRM`
        // is off in eulen-backend's configuration).
        confirmationSent = error === null && data.session === null;
        return { error };
      });
      return outcome.ok ? { ok: true, confirmationSent } : outcome;
    },

    signIn: ({ email, password, captchaToken }) =>
      run("Sign-in", () =>
        client.signInWithPassword({ email, password, options: { captchaToken } }),
      ),

    async signInWith(provider, returnTo) {
      let url: string | null = null;
      const outcome = await run(`Sign-in with ${provider}`, async () => {
        const { data, error } = await client.signInWithOAuth({
          provider,
          options: {
            redirectTo: `${options.origin}${OAUTH_CALLBACK_PATH}`,
            skipBrowserRedirect: true,
          },
        });
        url = data.url;
        return { error };
      });
      if (!outcome.ok) return outcome;
      if (url === null) return { ok: false, failure: "unexpected" };
      rememberReturnPath(returnTo);
      navigate(url);
      return { ok: true };
    },

    resendConfirmation: ({ email, captchaToken }) =>
      run("Resending the confirmation", () =>
        client.resend({
          type: "signup",
          email,
          options: { emailRedirectTo: verifyUrl("signup"), captchaToken },
        }),
      ),

    requestPasswordReset: ({ email, captchaToken }) =>
      run("Requesting a password reset", () =>
        client.resetPasswordForEmail(email, { redirectTo: verifyUrl("recovery"), captchaToken }),
      ),

    async updatePassword(password) {
      if (passwordTooLong(password)) return { ok: false, failure: "password_too_long" };
      const outcome = await run("Setting a new password", () => client.updateUser({ password }));
      if (outcome.ok) {
        recovery = false;
        const current = session.getState();
        if (current.status === "signed_in") session.setState({ ...current, recovery: false }, true);
      }
      return outcome;
    },

    async signInMethods() {
      await initialized;
      const { data, error } = await client.getUser();
      if (error !== null) throw unreachable(error);
      const identities = data.user.identities ?? [];
      return {
        password: identities.some((identity) => identity.provider === "email"),
        providers: identities
          .map((identity) => identity.provider)
          .filter((provider) => provider !== "email"),
        pendingEmail: data.user.new_email ?? null,
      };
    },

    changeEmail: (email) =>
      run("Changing the email", () =>
        client.updateUser({ email }, { emailRedirectTo: verifyUrl("email_change") }),
      ),

    sendReauthenticationCode: () => run("Sending a code", () => client.reauthenticate()),

    changePassword: (password, code) =>
      passwordTooLong(password)
        ? Promise.resolve({ ok: false, failure: "password_too_long" })
        : run("Changing the password", () =>
            client.updateUser(code === null ? { password } : { password, nonce: code }),
          ),

    async completeRedirect(redirect) {
      await initialized;
      const flow = redirect?.flow ?? null;
      const returnTo = redirect?.path === OAUTH_CALLBACK_PATH ? takeReturnPath() : null;
      // A confirmed email sign-up goes on to where it was headed (a plan chosen on the marketing site),
      // taken only once the link has worked, so a resent link still finds it.
      const confirmed = () => returnTo ?? (flow === "signup" ? takeSignUpReturn() : null);
      if (redirect === null) return { ok: false, failure: "link_expired", flow };
      if (redirect.error !== null) {
        const failure = failureOfRedirect(redirect.error, redirect.errorCode);
        log.info("A sign-in redirect reported {error} {code}", {
          error: redirect.error,
          code: redirect.errorCode,
        });
        return { ok: false, failure, flow };
      }
      try {
        const { data: before } = await client.getSession();
        if (redirect.code !== null) {
          const { error } = await client.exchangeCodeForSession(redirect.code);
          if (error !== null) {
            log.info("A sign-in code was refused: {error}", { error: describeError(error) });
            return { ok: false, failure: failureOf(error), flow };
          }
          await revokeReplaced(before.session);
          // The library announces a recovery exchange (`PASSWORD_RECOVERY`) before it returns.
          if (flow === "email_change") {
            return { ok: true, recovery: false, returnTo: "/settings", emailChange: "done" };
          }
          return { ok: true, recovery, returnTo: confirmed(), emailChange: null };
        }
        // The sign-in server's own link for an email change (its templates, where eulen-backend's
        // email hook is not in front of it) confirms the first address with a redirect that carries
        // nothing to finish: the other address must still confirm.
        if (flow === "email_change" && redirect.tokenHash === null) {
          return { ok: true, recovery: false, returnTo: null, emailChange: "partial" };
        }
        const type = linkType(redirect.type);
        if (redirect.tokenHash !== null && type !== null) {
          const { data, error } = await client.verifyOtp({ token_hash: redirect.tokenHash, type });
          if (error !== null) {
            log.info("An email link was refused: {error}", { error: describeError(error) });
            return { ok: false, failure: failureOf(error), flow };
          }
          if (type === "email_change") {
            // The server's secure change asks both addresses: the first link opened confirms one side
            // and signs nothing in; the second changes the email and returns the session with it.
            if (data.session === null) {
              return { ok: true, recovery: false, returnTo: null, emailChange: "partial" };
            }
            await revokeReplaced(before.session);
            return { ok: true, recovery: false, returnTo: "/settings", emailChange: "done" };
          }
          await revokeReplaced(before.session);
          return {
            ok: true,
            recovery: type === "recovery",
            returnTo: confirmed(),
            emailChange: null,
          };
        }
      } catch (error) {
        log.warn("Finishing a sign-in redirect failed: {error}", { error: describeError(error) });
        return { ok: false, failure: failureOf(error), flow };
      }
      return { ok: false, failure: "link_expired", flow };
    },

    async signOut() {
      await initialized;
      requestedSignOut = true;
      const { error } = await client.signOut({ scope: "local" });
      // The local session is removed before the server is asked to revoke its refresh token, so a
      // failure here only means the revocation did not reach the server; this device is signed out.
      if (error !== null) {
        log.info("The server did not confirm the sign-out: {error}", {
          error: describeError(error),
        });
      }
      if (session.getState().status === "signed_in") signedOut();
      requestedSignOut = false;
    },

    async signOutOthers() {
      await initialized;
      try {
        const { data, error: unread } = await client.getSession();
        if (unread !== null) return { ok: false, failure: failureOf(unread) };
        if (data.session === null) return { ok: false, failure: "unexpected" };
        // Not the library's own `signOut`: it reports a refusal (401, 403, 404) as done, though no other
        // session was ended.
        const { error } = await client.admin.signOut(data.session.access_token, "others");
        if (error === null) return { ok: true };
        log.info("The other sessions were not ended: {error}", { error: describeError(error) });
        return { ok: false, failure: failureOf(error) };
      } catch (error) {
        log.warn("Ending the other sessions failed: {error}", { error: describeError(error) });
        return { ok: false, failure: failureOf(error) };
      }
    },

    onSignOut(listener) {
      signOutListeners.add(listener);
      return () => signOutListeners.delete(listener);
    },
  };
}
