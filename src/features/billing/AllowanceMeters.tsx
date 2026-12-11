import { useIntl } from "react-intl";
import { UsageMeter } from "../../components/usage-meter";
import type { Usage } from "../capabilities/api";
import type { AllowanceMessageId } from "./allowance-messages";
import "./allowance.css";

/**
 * The allowance, one meter per pool (doc 21 §11.1): the tighter window as the figure, both windows below
 * it. Plan and usage and the Dashboard both draw it from `GET /v1/usage`, with these words
 * (`allowance-messages.ts`), so the two can never disagree (33-dashboard.md D5).
 */
export function AllowanceMeters({ usage }: { usage: Usage }) {
  const intl = useIntl();
  const t = (id: AllowanceMessageId, values?: Record<string, number>) =>
    intl.formatMessage({ id }, values);
  return (
    <div className="eulen-allowance-meters">
      <PoolMeter title={t("plan.pool.general")} pool={usage.general} t={t} />
      <PoolMeter title={t("plan.pool.webSearch")} pool={usage.web_search} t={t} />
    </div>
  );
}

/** How much of one window is used, from 0 to 1: drawing only, never a limit of the client's own. */
function usedShare(remaining: string, capacity: string): number {
  const whole = Number(capacity);
  return whole > 0 ? Math.min(1, Math.max(0, 1 - Number(remaining) / whole)) : 1;
}

function PoolMeter({
  title,
  pool,
  t,
}: {
  title: string;
  pool: Usage["general"];
  t: (id: AllowanceMessageId, values?: Record<string, number>) => string;
}) {
  return (
    <UsageMeter
      title={title}
      total={1}
      used={Math.min(1, Math.max(0, 1 - Number(pool.fraction_remaining)))}
      format={{ style: "percent", maximumFractionDigits: 0 }}
      // "Near" is the backend's judgment (`near`), never a threshold of the client's own.
      nearAt={pool.near ? 0 : 1}
      forecast={false}
      limits={[
        {
          id: "5h",
          label: t("plan.window.hours", { hours: 5 }),
          used: usedShare(pool.remaining_5h, pool.capacity_5h),
          total: 1,
          format: { style: "percent", maximumFractionDigits: 0 },
        },
        {
          id: "5d",
          label: t("plan.window.days", { days: 5 }),
          used: usedShare(pool.remaining_5d, pool.capacity_5d),
          total: 1,
          format: { style: "percent", maximumFractionDigits: 0 },
        },
      ]}
    />
  );
}
