import { Chip } from "../../../src/components/chip";
import { useDates } from "../lib/dates";
import type { InstitutionEvent } from "../lib/schemas";
import { useT } from "../lib/t";

/** The entries of an institution's record that gave it seats, each with keys of its own. */
export const seatBatches = (events: readonly InstitutionEvent[]): InstitutionEvent[] =>
  events.filter(({ kind }) => kind === "provisioned" || kind === "seats_added");

export interface KeyBatchesProps {
  batches: readonly InstitutionEvent[];
  /** The batch whose keys are replaced, by its entry in the record, or null for every unused key. */
  value: string | null;
  onValueChange: (value: string | null) => void;
}

/** Which seats get new keys: a list that was lost can be replaced without stopping the others. */
export function KeyBatches({ batches, value, onValueChange }: KeyBatchesProps) {
  const t = useT();
  const dates = useDates();
  const choices = [
    { id: null, label: t("seats.batch.all") },
    ...batches.map(({ event_id, kind, seats, at }) => {
      const count = seats ?? 0;
      if (kind === "provisioned") return { id: event_id, label: t("seats.batch.first", { count }) };
      const day = dates.short(at);
      const twin = batches.some(
        (other) =>
          other.event_id !== event_id && other.seats === seats && dates.short(other.at) === day,
      );
      return {
        id: event_id,
        label: t("seats.batch.added", { count, when: twin ? dates.moment(at) : day }),
      };
    }),
  ];
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a row of chips, not a form's own fieldset.
    <div className="admin-choices" role="group" aria-label={t("seats.batch.label")}>
      {choices.map(({ id, label }) => (
        <Chip
          key={id ?? "all"}
          size="lg"
          variant="outline"
          selected={value === id}
          onClick={() => onValueChange(id)}
        >
          {label}
        </Chip>
      ))}
    </div>
  );
}
