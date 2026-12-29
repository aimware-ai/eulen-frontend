import type { UseQueryResult } from "@tanstack/react-query";
import { useRef } from "react";
import { Button } from "../../../src/components/button";
import { NumberField } from "../../../src/components/number-field";
import type { Quote } from "../lib/schemas";
import { useT } from "../lib/t";

export interface DiscountProps {
  /** What the schedule gives this many seats, as it is read from the API. */
  quote: UseQueryResult<Quote>;
  /** An agreed share, 0 to 1, or null for the schedule's own. */
  value: number | null;
  onValueChange: (value: number | null) => void;
}

/** What the seats are sold at: the schedule's discount, and one agreed above it where that is allowed. */
export function Discount({
  quote: { data, isError, refetch },
  value,
  onValueChange,
}: DiscountProps) {
  const t = useT();
  const said = useRef<HTMLOutputElement>(null);
  return (
    <>
      <output
        ref={said}
        className={data === undefined ? "admin-discount admin-clause-note" : "admin-discount"}
        tabIndex={-1}
      >
        {data === undefined
          ? t(isError ? "discount.failed" : "discount.reading")
          : t(data.discount === 0 ? "discount.none" : "discount.schedule", {
              share: data.discount,
            })}
      </output>
      {data === undefined && isError ? (
        <Button
          variant="outline"
          onClick={() => {
            // The button goes while it is read again: the keyboard waits where the answer will be.
            said.current?.focus();
            void refetch();
          }}
        >
          {t("problem.retry")}
        </Button>
      ) : null}
      {data?.negotiable === true && !data.limited_by_cost_ceiling ? (
        <NumberField
          label={t("discount.agreed")}
          description={t("discount.agreedNote", { share: data.discount })}
          value={value === null ? null : Math.round(value * 1000) / 10}
          onValueChange={(percent) => onValueChange(percent === null ? null : percent / 100)}
          min={Math.round(data.discount * 1000) / 10}
          max={99}
          decimals={1}
        />
      ) : null}
    </>
  );
}
