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

type Tell = (message: SecurityCheckMessage) => void;

/** The check itself, run at once for one token. It is drawn only until it answers. */
function Check({ onStep, tell }: { onStep: (step: Step) => void; tell: Tell }) {
  const { widget, token } = useCaptcha(() => {
    onStep("asking");
    tell({ type: "interaction" });
  });
  useEffect(() => {
    let gone = false;
    token().then(
      (passed) => {
        if (gone) return;
        onStep("passed");
        tell({ type: "token", token: passed });
      },
      () => {
        if (gone) return;
        onStep("unavailable");
        tell({ type: "unavailable" });
      },
    );
    return () => {
      gone = true;
    };
  }, [token, onStep, tell]);
  return widget;
}

/** The page inside the app. Once the check has answered it is taken away: left there, it would try
 * again by itself, after a failure or when its token expired, with nobody waiting for the answer. */
function InApp({ tell }: { tell: Tell }) {
  const t = useT();
  const [step, setStep] = useState<Step>("checking");
  return (
    <main className="eulen-security-check">
      <AuthPanel
        title={t("securityCheck.title")}
        lead={step === "unavailable" ? undefined : <output>{t(LEAD[step])}</output>}
      >
        {step === "checking" || step === "asking" ? <Check onStep={setStep} tell={tell} /> : null}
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
  if (tell !== null) return <InApp tell={tell} />;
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
