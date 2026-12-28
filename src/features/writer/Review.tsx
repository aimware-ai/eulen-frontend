import { Check, X } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/button";
import { Banner } from "../../components/banner";
import type { Proposal } from "./api";
import { compose, hunks, type Stretch } from "./diff";
import type { KindViews } from "./views";
import { isolate } from "../../lib/i18n/isolate";
import { useT } from "./words";

/**
 * Reviewing Eulen's suggestion (32-writer.md §4.4), as tracked changes are reviewed in legal drafting:
 * the document stays in view with each change marked in place, and each change is accepted or rejected
 * on its own, or all at once. Nothing reaches the document until the review is finished, and what is
 * applied is exactly what was accepted.
 */

export type Decision = "accept" | "reject";

/** What the student's decisions add up to: everything accepted, nothing, or a mix (then its content). */
export function outcome<U>(
  stretches: readonly Stretch<U>[],
  decisions: ReadonlyMap<number, Decision>,
): { kind: "all" } | { kind: "none" } | { kind: "some"; units: U[] } {
  const count = hunks(stretches).length;
  const taken = new Set(
    [...decisions].filter(([, decision]) => decision === "accept").map(([index]) => index),
  );
  if (taken.size === 0) return { kind: "none" };
  if (taken.size === count) return { kind: "all" };
  return { kind: "some", units: compose(stretches, taken) };
}

export function ReviewView<U>({
  stretches,
  views,
  proposal,
  busy,
  onFinish,
  onDismiss,
}: {
  /** The document as stored, compared unit by unit with the suggestion. */
  stretches: readonly Stretch<U>[];
  views: KindViews<U>;
  /** What the review says of the suggestion: what the student asked for. */
  proposal: Pick<Proposal, "instruction">;
  busy: boolean;
  /** The decisions are made: apply them. */
  onFinish: (decisions: ReadonlyMap<number, Decision>) => void;
  /** A suggestion with nothing to decide: close it (it is discarded). */
  onDismiss: () => void;
}) {
  const t = useT();
  const { Same, Change, Units } = views;
  const total = hunks(stretches).length;
  const [decisions, setDecisions] = useState<ReadonlyMap<number, Decision>>(new Map());
  const left = total - decisions.size;
  const decide = (index: number, decision: Decision) =>
    setDecisions((previous) => new Map(previous).set(index, decision));
  const decideAll = (decision: Decision) =>
    setDecisions(new Map(Array.from({ length: total }, (_, index) => [index, decision] as const)));

  const header = (
    <div className="eulen-writer-review-bar">
      <div className="eulen-writer-review-heading">
        <h2 className="eulen-writer-review-title">{t("writer.review.title")}</h2>
        <p className="eulen-writer-review-asked" dir="auto">
          {t("writer.review.asked", { instruction: isolate(proposal.instruction) })}
        </p>
        {total > 0 ? (
          <p className="eulen-writer-muted" aria-live="polite">
            {left > 0
              ? t("writer.review.left", { count: left })
              : t("writer.review.count", { count: total })}
          </p>
        ) : null}
      </div>
      {total > 0 ? (
        <div className="eulen-writer-review-actions">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => decideAll("reject")}>
            {t("writer.review.rejectAll")}
          </Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => decideAll("accept")}>
            {t("writer.review.acceptAll")}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={left > 0}
            loading={busy}
            loadingLabel={t("writer.review.applying")}
            onClick={() => onFinish(decisions)}
          >
            {t("writer.review.finish")}
          </Button>
        </div>
      ) : null}
    </div>
  );

  if (total === 0) {
    return (
      <section className="eulen-writer-review" aria-labelledby="eulen-writer-review-none">
        {header}
        <Banner
          tone="info"
          action={
            <Button variant="outline" size="sm" loading={busy} onClick={onDismiss}>
              {t("writer.review.dismiss")}
            </Button>
          }
        >
          <span id="eulen-writer-review-none">{t("writer.review.none")}</span>
        </Banner>
      </section>
    );
  }

  return (
    <section className="eulen-writer-review" aria-label={t("writer.review.title")}>
      {header}
      <div
        className="eulen-writer-surface eulen-writer-readonly"
        data-reading-text={views.reading ? "" : undefined}
      >
        {stretches.map((stretch, index) => {
          if (stretch.kind === "same") {
            return <Same key={index} units={stretch.units} />;
          }
          const decision = decisions.get(stretch.index);
          const label = t("writer.review.change", { n: stretch.index + 1, total });
          return (
            <fieldset key={index} className="eulen-writer-change" data-decision={decision}>
              <legend className="eulen-writer-change-label">{label}</legend>
              <div className="eulen-writer-change-head">
                {decision === undefined ? null : (
                  <span className="eulen-writer-change-state">
                    {decision === "accept" ? (
                      <Check strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <X strokeWidth={2} aria-hidden="true" />
                    )}
                    {t(decision === "accept" ? "writer.review.accepted" : "writer.review.rejected")}
                  </span>
                )}
                <div className="eulen-writer-change-actions">
                  <Button
                    variant={decision === "reject" ? "secondary" : "ghost"}
                    size="sm"
                    aria-pressed={decision === "reject"}
                    disabled={busy}
                    onClick={() => decide(stretch.index, "reject")}
                  >
                    {t("writer.review.reject")}
                  </Button>
                  <Button
                    variant={decision === "accept" ? "secondary" : "ghost"}
                    size="sm"
                    aria-pressed={decision === "accept"}
                    disabled={busy}
                    onClick={() => decide(stretch.index, "accept")}
                  >
                    {t("writer.review.accept")}
                  </Button>
                </div>
              </div>
              {decision === "reject" ? (
                <Units units={stretch.hunk.removed} />
              ) : decision === "accept" ? (
                <Units units={stretch.hunk.added} />
              ) : (
                <Change removed={stretch.hunk.removed} added={stretch.hunk.added} />
              )}
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}
