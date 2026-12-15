import { FormattedMessage } from "react-intl";
import { Banner } from "../../components/banner";
import { ResendLink } from "../auth/ResendLink";
import { useCaptcha } from "../auth/useCaptcha";

/**
 * The account's email is not confirmed: the backend refuses any work that spends credits
 * (`email_unverified`), so the composer says so above itself, where its consequence is felt, with a
 * new link to confirm it (19-workspace-architecture.md §3, 20-chat.md §5.6).
 */
export function UnverifiedBanner({ email }: { email: string }) {
  const captcha = useCaptcha();
  return (
    <Banner
      tone="warning"
      action={
        <>
          {captcha.widget}
          <ResendLink
            email={email}
            captcha={captcha}
            label="chat.unverified.resend"
            sent="chat.unverified.sent"
          />
        </>
      }
    >
      <FormattedMessage
        id="chat.unverified.body"
        values={{ email: <bdi dir="ltr">{email}</bdi> }}
      />
    </Banner>
  );
}
