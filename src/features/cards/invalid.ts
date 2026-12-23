/**
 * Takes focus to the first field of `form` that needs the student, once its error is drawn, unless
 * they have moved on by then: a frame can come late, and their next field is theirs.
 */
export function focusFirstInvalid(form: HTMLElement | null | undefined): void {
  const from = document.activeElement;
  requestAnimationFrame(() => {
    if (document.activeElement !== from) return;
    form?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
  });
}
