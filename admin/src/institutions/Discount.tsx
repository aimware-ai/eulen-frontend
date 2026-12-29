import { NumberField } from "../../../src/components/number-field";
import type { Quote } from "../lib/schemas";
import { useT } from "../lib/t";

export interface DiscountProps {
  /** What the schedule gives this many seats, once the API has said. */
  quote: Quote | undefined;
  /** An agreed share, 0 to 1, or null for the schedule's own. */
  value: number | null;
  onValueChange: (value: number | null) => void;
}

/** What the seats are sold at: the schedule's discount, and one agreed above it where that is allowed. */
export function Discount({ quote, value, onValueChange }: DiscountProps) {
  const t = useT();
  if (quote === undefined) return <p className="admin-clause-note">{t("discount.reading")}</p>;
  return (
    <>
      <output className="admin-discount">
        {t(quote.discount === 0 ? "discount.none" : "discount.schedule", { share: quote.discount })}
      </output>
      {quote.negotiable && !quote.limited_by_cost_ceiling ? (
        <NumberField
          label={t("discount.agreed")}
          description={t("discount.agreedNote", { share: quote.discount })}
          value={value === null ? null : Math.round(value * 1000) / 10}
          onValueChange={(percent) => onValueChange(percent === null ? null : percent / 100)}
          min={Math.round(quote.discount * 1000) / 10}
          max={99}
          decimals={1}
        />
      ) : null}
    </>
  );
}
