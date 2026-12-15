/// <reference lib="dom" />
import { AxeBuilder } from "@axe-core/playwright";
import type { Page } from "@playwright/test";

export const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

type Violation = Awaited<ReturnType<AxeBuilder["analyze"]>>["violations"][number];

/**
 * A collapsed toast and its close button are `aria-hidden` but stay in the tab order: Base UI hides the
 * stack from screen readers until the reader enters it (they hear each toast through its live region),
 * and removes `aria-hidden` the moment focus arrives, by Tab or by F6 (verified 2026-11-30 in the
 * playground). A reader therefore never lands on a hidden element; axe's static rule cannot see that.
 */
function isCollapsedToast(node: Violation["nodes"][number]): boolean {
  return /class="eulen-toast(-close)?"/.test(node.html);
}

function withoutCollapsedToasts(violations: Violation[]): Violation[] {
  return violations.flatMap((violation) => {
    if (violation.id !== "aria-hidden-focus") return [violation];
    const nodes = violation.nodes.filter((node) => !isCollapsedToast(node));
    return nodes.length > 0 ? [{ ...violation, nodes }] : [];
  });
}

/**
 * Firefox 159 (Playwright's build 1572) crashes the page when a script reads an ARIA element-reflection
 * property, such as `ariaLabelledByElements` on an element whose `aria-labelledby` names another, and
 * axe-core 4.13 and later read them while computing accessible names (`getIdrefsValue`). Reported
 * upstream as dequelabs/axe-core#5549; the fix, dequelabs/axe-core#5561 (read the attribute before the
 * property), is not released. Reproduced here 2026-12-03: reading `ariaLabelledByElements` of an
 * Announcement's region, with axe not loaded, crashed the page in 5 of 20 runs; axe 4.12.1, which reads
 * only the attribute, never did.
 *
 * Until it is fixed, Firefox runs hide those properties from page scripts before the page loads, so axe
 * takes the attribute path #5561 makes the default. No page code reads them, and every other browser
 * scans unchanged. Call before `page.goto`.
 *
 * **Remove this guard, and its calls, once a released axe-core contains dequelabs/axe-core#5561** and
 * `@axe-core/playwright` depends on that release: from then on axe reads the attribute first and never
 * reaches the crashing property for an element that has one.
 */
export async function guardFirefoxAriaReflection(page: Page, browserName: string): Promise<void> {
  if (browserName !== "firefox") return;
  await page.addInitScript(() => {
    for (const name of Object.getOwnPropertyNames(Element.prototype)) {
      if (/^aria[A-Z]\w*Elements?$/.test(name)) {
        Object.defineProperty(Element.prototype, name, {
          configurable: true,
          get: () => undefined,
        });
      }
    }
  });
}

/**
 * WCAG 2.2 AA violations on the page, from every rule in those tags.
 *
 * Two passes, color contrast and then the rest, cover exactly what one pass would. In one pass over the
 * whole design playground, Playwright's Firefox crashed the page (reproduced 2026-11-30; each half alone,
 * and every section alone, completed).
 *
 * Kept, although the crash no longer reproduces, because its cause is not established. On 2026-12-03
 * (Firefox 159, build 1572; axe-core 4.14.1) one pass over the whole playground completed in every run
 * in Firefox, with and without `guardFirefoxAriaReflection`: 12 of 12 each at load, and 12 of 12 each
 * after switching to Arabic, raising two toasts and entering the stack (F6), as `appearance.spec.ts`
 * scans. Since the crash is absent with and without the guard, those runs cannot show that the
 * `ariaLabelledByElements` crash (dequelabs/axe-core#5549) was its cause, so the split stays until a
 * reproduction says which.
 *
 * Left out: Base UI's focus guards, the invisible sentinels at each end of a focus scope (the entered
 * toast stack, an open menu). They are `aria-hidden` with `tabindex="0"` by design: the moment one
 * receives focus it hands focus on, so it is never a stop a reader lands on. And the collapsed-toast
 * case above. Nothing else is filtered.
 */
export async function wcagViolations(
  page: Page,
  /**
   * Rules to leave out. Scans with a menu open leave out `target-size`: an open popup covers the
   * controls beneath it, which axe reports as too small to hit, depending only on where the popup
   * lands. Menu rows are measured at 44 px by their own tests, and every control's target is scanned
   * with menus closed in the whole-playground scans.
   */
  without: readonly string[] = [],
  /**
   * Selectors to scan instead of the whole page: a component's own section and the popups it puts in a
   * portal (a menu, the toast stack). A component's test scans what it opened; the whole playground is
   * scanned in every appearance by appearance.spec.ts, so a component's scan need not grow with every
   * section the playground gains. Empty scans the whole page.
   */
  within: readonly string[] = [],
): Promise<Violation[]> {
  // Text caught mid-fade (a toast title changing words) would be measured at a fraction of its
  // contrast, so finite animations finish first; endless ones (spinners, a pending toast's shimmer) do not.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  const scan = () => {
    const builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
    for (const selector of within) builder.include(selector);
    return builder.exclude("[data-base-ui-focus-guard]");
  };
  // Left out where a test says contrast is not the page's to measure (forced colors, writer-visual.spec.ts).
  const contrast = without.includes("color-contrast")
    ? { violations: [] }
    : await scan().withRules(["color-contrast"]).analyze();
  const rest = await scan()
    .disableRules(["color-contrast", ...without])
    .analyze();
  return withoutCollapsedToasts([...contrast.violations, ...rest.violations]);
}
