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
 * WCAG 2.2 AA violations on the page, from every rule in those tags.
 *
 * Two passes, color contrast and then the rest, cover exactly what one pass would. In one pass over the
 * whole design playground, Playwright's Firefox crashes the page (reproduced 2026-11-30; each half alone,
 * and every section alone, completes).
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
  // contrast, so finite animations finish first; endless ones (spinners, the pending shimmer) do not.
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
  const contrast = await scan().withRules(["color-contrast"]).analyze();
  const rest = await scan()
    .disableRules(["color-contrast", ...without])
    .analyze();
  return withoutCollapsedToasts([...contrast.violations, ...rest.violations]);
}
