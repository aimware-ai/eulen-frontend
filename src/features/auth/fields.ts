import type { MessageId } from "../../lib/i18n/messages";

/** What is missing from a form before it is sent: the field and the sentence saying how to fix it. */
export type FieldErrors<Field extends string> = Partial<Record<Field, MessageId>>;

/**
 * The first field in `order` that has an error, so focus can go to it: the student reads the problem
 * where they fix it.
 */
export function firstInvalid<Field extends string>(
  errors: FieldErrors<Field>,
  order: readonly Field[],
): Field | null {
  return order.find((field) => errors[field] !== undefined) ?? null;
}

/**
 * Checks only that the fields are filled in. What makes an address or a password acceptable is the
 * sign-in server's rule, and its answer is shown as it gives it (CLAUDE.md §1.1: no business rules
 * reimplemented in the client).
 */
export function requireFilled<Field extends string>(
  order: readonly Field[],
  values: Record<Field, string>,
  messages: Record<Field, MessageId>,
): FieldErrors<Field> {
  const errors: FieldErrors<Field> = {};
  for (const field of order) {
    if (values[field] === "") errors[field] = messages[field];
  }
  return errors;
}
