/**
 * Signs in with a password at the real sign-in server (`auth`), as the end-to-end suites do outside
 * the page. The server's captcha check asks Cloudflare's live verifier (with the always-passing test
 * secret), so a runner's brief loss of the internet fails the sign-in with a 500 "captcha verification
 * process failed" that has nothing to do with the test (seen 2026-12-15 on PR #106's Firefox run).
 * That answer alone is retried, twice, a second apart; anything else is the server's real answer and
 * is returned as it is.
 */
export async function signInWithPassword(
  auth: string,
  email: string,
  password: string,
): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(`${auth}/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        gotrue_meta_security: { captcha_token: "e2e-captcha-token" },
      }),
    });
    const unverified =
      response.status === 500 && /captcha verification/i.test(await response.clone().text());
    if (!unverified || attempt === 3) return response;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}
