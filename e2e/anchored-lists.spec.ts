/// <reference lib="dom" />
import { expect, type Page, type Route, test } from "@playwright/test";
import { API_ORIGIN, signedIn } from "./session";

/**
 * A list that opens over the workspace never makes the page itself scroll. The workspace fills the
 * window and scrolls inside; a list laid out past the window's edge once gave the page a scroll of its
 * own, which was taken back as the list closed: what the student was about to press moved from under
 * the pointer, and Save did nothing.
 */

const UNIVERSITY = {
  id: "2b0d4a53-6d0e-4c0f-9b1a-0a7c3f1e5d01",
  name_en: "Example University",
  name_ar: "جامعة المثال",
};
const major = (index: number) => ({
  id: `2b0d4a53-6d0e-4c0f-9b1a-0a7c3f1e5e${String(index).padStart(2, "0")}`,
  name_en: `Major ${index}`,
  name_ar: `تخصص ${index}`,
});
const MAJORS = Array.from({ length: 20 }, (_, index) => major(index + 10));

const ME = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: "student",
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: { id: UNIVERSITY.id, name: UNIVERSITY.name_en },
  major: { id: major(10).id, name: major(10).name_en },
  country: "JO",
  academic_year: 2,
  profile_missing: [],
  preferred_language: "en",
  web_search_enabled: true,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "medium",
  council_reasoning_default: "medium",
  timezone: "Asia/Amman",
  created_at: "2026-12-03T09:00:00+00:00",
};

/** Stands in for the backend's account and catalogue; every other read is refused, which Settings says. */
async function answer(route: Route, saved: unknown[]) {
  const request = route.request();
  const path = new URL(request.url()).pathname;
  const json = (body: unknown, status = 200) =>
    route.fulfill({ status, json: body, headers: { "X-Correlation-ID": "corr-lists" } });
  if (path === "/v1/me/profile") {
    saved.push(request.postDataJSON());
    return json({ me: ME, signals: [] });
  }
  if (path === "/v1/me") return json(ME);
  if (path === "/v1/catalogue/countries") {
    return json([{ code: "JO", name_en: "Jordan", name_ar: "الأردن" }]);
  }
  if (path === "/v1/catalogue/universities") return json([UNIVERSITY]);
  if (path === `/v1/catalogue/universities/${UNIVERSITY.id}/majors`) return json(MAJORS);
  return json({ error: { code: "not_found", message: null, details: null } }, 404);
}

async function openSettings(page: Page, saved: unknown[] = []) {
  await page.route(`${API_ORIGIN}/v1/**`, (route) => answer(route, saved));
  await signedIn(page);
  await page.goto("/settings");
}

/** How far the page itself could scroll. */
const pageScroll = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );

for (const name of ["Major", "Year of study"]) {
  test(`the page keeps still while the list of ${name} is open past its edge`, async ({ page }) => {
    await openSettings(page);
    const field = page.getByRole("combobox", { name });
    await expect(field).toBeEnabled({ timeout: 15_000 });
    await field.click();
    await expect(page.getByRole("option").first()).toBeVisible();
    // The field, and its list with it, is carried below the window's edge.
    await page.locator(".eulen-settings-view").evaluate((view) => view.scrollTo({ top: 0 }));
    await expect
      .poll(async () => (await field.boundingBox())?.y ?? 0)
      .toBeGreaterThan(page.viewportSize()?.height ?? 0);
    for (let look = 0; look < 5; look += 1) {
      expect(await pageScroll(page)).toBe(0);
      await page.waitForTimeout(50);
    }
  });
}

test("Save pressed right after a major is chosen saves it", async ({ page }) => {
  const saved: unknown[] = [];
  await openSettings(page, saved);
  const field = page.getByRole("combobox", { name: "Major" });
  await expect(field).toBeEnabled({ timeout: 15_000 });
  const chosen = major(15);
  await field.click();
  await field.fill(chosen.name_en);
  await page.getByRole("option", { name: chosen.name_en }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => saved).toContainEqual(expect.objectContaining({ major_id: chosen.id }));
});
