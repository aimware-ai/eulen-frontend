import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { ButtonLink } from "../../components/button";
import { useRouterAnchor } from "../chat/anchor";

/**
 * On a page that offers asking or adding files, that the free plan's one answer is used, said before
 * either is tried (46-courses.md §4.3.2): what needs a plan now, and where the plans are. The page shows it
 * only while `useFreeAnswer()` is `used`.
 */
export function FreeAnswerUsed() {
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  return (
    <Banner
      tone="info"
      action={
        <ButtonLink href="/plans" render={renderLink} variant="outline" size="sm">
          {intl.formatMessage({ id: "composerControls.seePlans" })}
        </ButtonLink>
      }
    >
      {intl.formatMessage({ id: "freeAnswer.used" })}
    </Banner>
  );
}
