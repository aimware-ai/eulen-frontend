import { useEffect } from "react";
import { EulenWordmark } from "../../../src/components/brand";
import { ButtonLink } from "../../../src/components/button";
import { type CharacterState, EulenCharacter } from "../../../src/components/eulen-character";
import { SIGN_IN_ADDRESS } from "../lib/api";
import type { AdminMessageId } from "../lib/messages";
import { useT } from "../lib/t";
import "../components/perch.css";
import "./sign-in.css";

/** Why nobody is signed in: they have not yet, their session ended, or Google's answer was refused. */
export type SignInReason = "start" | "ended" | "not_allowed" | "failed";

const VIEWS: Record<
  SignInReason,
  { eulen: CharacterState; title: AdminMessageId; note: AdminMessageId; action: AdminMessageId }
> = {
  start: {
    eulen: "idle",
    title: "signIn.start",
    note: "signIn.startNote",
    action: "signIn.google",
  },
  ended: {
    eulen: "sleeping",
    title: "signIn.ended",
    note: "signIn.endedNote",
    action: "signIn.google",
  },
  not_allowed: {
    eulen: "failed",
    title: "signIn.notAllowed",
    note: "signIn.notAllowedNote",
    action: "signIn.another",
  },
  failed: {
    eulen: "failed",
    title: "signIn.failed",
    note: "signIn.failedNote",
    action: "signIn.again",
  },
};

/** The door (docs/design/56-admin.md §2): Eulen on its line, and one way in. */
export function SignIn({ reason }: { reason: SignInReason }) {
  const t = useT();
  const { eulen, title, note, action } = VIEWS[reason];
  useEffect(() => {
    document.title = t("app.documentTitle", { page: t("signIn.page") });
  }, [t]);
  return (
    <main className="admin-door" id="main">
      <div className="admin-door-line">
        <span className="admin-perched">
          <EulenCharacter state={eulen} size="large" trackPointer ambient="brief" />
        </span>
      </div>
      <h1>{t(title)}</h1>
      <p>{t(note)}</p>
      <ButtonLink href={SIGN_IN_ADDRESS} variant="primary" size="lg">
        {t(action)}
      </ButtonLink>
      <p className="admin-door-name">
        <EulenWordmark />
        <span>{t("app.place")}</span>
      </p>
    </main>
  );
}
