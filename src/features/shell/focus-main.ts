/**
 * Moves focus to the page's main part when what held it has just been replaced, so a keyboard or screen
 * reader goes on from the new content (WCAG 2.4.3). Focus that is somewhere is left where it is.
 */
export function focusMain(): void {
  if (document.activeElement === null || document.activeElement === document.body)
    document.getElementById("main")?.focus();
}
