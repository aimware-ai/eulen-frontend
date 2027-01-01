import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "../../components/button";
import { PublicLayout } from "../shell/PublicFrame";
import { AuthNotice, AuthPanel } from "./AuthPanel";
import { useT } from "./copy";
import { iosApp, type SecurityCheckMessage } from "./ios-app";
import "./security-check.css";
import { useCaptcha } from "./useCaptcha";

type Step = "checking" | "asking" | "passed" | "unavailable";

const LEAD = {
  checking: "securityCheck.checking",
  asking: "securityCheck.asking",
  passed: "securityCheck.passed",
} as const;

/** The check itself: run at once, its token handed to the app, which closes the page. */
function Check({ tell }: { tell: (message: SecurityCheckMessage) => void }) {
  const t = useT();
  const [step, setStep] = useState<Step>("checking");
  const captcha = useCaptcha(() => {
    setStep("asking");
    tell({ type: "interaction" });
  });

  const { token } = captcha;
  useEffect(() => {
    let gone = false;
    token().then(
      (passed) => {
        if (gone) return;
        setStep("passed");
        tell({ type: "token", token: passed });
      },
      () => {
        if (gone) return;
        setStep("unavailable");
        tell({ type: "unavailable" });
      },
    );
    return () => {
      gone = true;
    };
  }, [token, tell]);

  return (
    <main className="eulen-security-check">
      <AuthPanel
        title={t("securityCheck.title")}
        lead={step === "unavailable" ? undefined : <output>{t(LEAD[step])}</output>}
      >
        {captcha.widget}
        {step === "unavailable" ? (
          <>
            <AuthNotice tone="failure">{t("securityCheck.unavailable")}</AuthNotice>
            <Button variant="primary" size="lg" fullWidth onClick={() => window.location.reload()}>
              {t("account.gate.tryAgain")}
            </Button>
          </>
        ) : null}
      </AuthPanel>
    </main>
  );
}

/**
 * `/security-check`: the security check for the Eulen iOS app, which cannot run it itself
 * (docs/design/57-ios-security-check.md). Opened in a browser there is no app to hand a token to, so no
 * check runs, and the page says where to go instead.
 */
export function SecurityCheckScreen() {
  const t = useT();
  const [tell] = useState(iosApp);
  if (tell !== null) return <Check tell={tell} />;
  return (
    <PublicLayout>
      <AuthPanel title={t("securityCheck.title")} lead={<p>{t("securityCheck.browser")}</p>}>
        <ButtonLink variant="primary" size="lg" fullWidth render={<Link to="/" />} href="/">
          {t("securityCheck.browser.open")}
        </ButtonLink>
      </AuthPanel>
    </PublicLayout>
  );
}
