import { Button, ButtonLink } from "../../components/button";
import { ReferenceId } from "../../components/reference-id";
import { useRouterAnchor } from "../chat/anchor";
import type { Refusal } from "./failures";
import { useT } from "./words";
import "./cards.css";

/** Why a set was not made or saved, said under the button that tried (§9 "refused", "failed"). */
export function RefusalNote({
  title,
  refusal,
  onRetry,
}: {
  title: string;
  refusal: Refusal;
  onRetry?: (() => void) | undefined;
}) {
  const t = useT();
  const renderLink = useRouterAnchor();
  return (
    <div className="eulen-cards-error" role="alert">
      <p>{title}</p>
      <p {...(refusal.language === null ? {} : { lang: refusal.language })}>{refusal.message}</p>
      {refusal.plan || (refusal.retryable && onRetry !== undefined) ? (
        <div className="eulen-cards-actions">
          {refusal.retryable && onRetry !== undefined ? (
            <Button variant="outline" size="sm" onClick={onRetry}>
              {t("cards.tryAgain")}
            </Button>
          ) : null}
          {refusal.plan ? (
            <ButtonLink href="/plan" render={renderLink} variant="outline" size="sm">
              {t("cards.make.plan")}
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
      {refusal.reference === null ? null : <ReferenceId id={refusal.reference} />}
    </div>
  );
}
