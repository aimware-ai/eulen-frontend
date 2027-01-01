/// <reference lib="dom" />
import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

declare global {
  interface Window {
    policyBroken: (what: string) => void;
  }
}

/**
 * The page under the Content Security Policy production sends (FRONTEND_TECH_STACK.md §8.2), which the
 * preview server does not: what the policy refuses, a cut or a paste among them, passed every test here
 * and did nothing in the app. Read from the snippet the build wrote with these very files. Before the
 * page is opened. Returns what the page broke of it.
 */
export async function underPolicy(page: Page): Promise<string[]> {
  const snippet = readFileSync("server/generated/csp.caddy", "utf8");
  const policy = /^header \S+ "(.+)"$/m.exec(snippet)?.[1];
  if (policy === undefined) throw new Error("The build wrote no policy");
  const broken: string[] = [];
  await page.exposeFunction("policyBroken", (what: string) => broken.push(what));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      window.policyBroken(`${event.effectiveDirective}: ${event.blockedURI} ${event.sample}`);
    });
  });
  await page.route(
    () => true,
    async (route) => {
      if (route.request().resourceType() !== "document") {
        await route.fallback();
        return;
      }
      const response = await route.fetch();
      expect(response.headers()["content-security-policy"]).toBeUndefined();
      await route.fulfill({
        response,
        headers: { ...response.headers(), "content-security-policy": policy },
      });
    },
  );
  return broken;
}
