import { useQueryClient } from "@tanstack/react-query";
import { lazy, type ReactNode, Suspense, useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { ReferenceId } from "../../components/reference-id";
import { ApiError, useApiClient } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { MessageId } from "../../lib/i18n/messages";
import { AuthNotice, AuthPanel } from "../auth/AuthPanel";
import { CaptchaUnavailable, useCaptcha } from "../auth/useCaptcha";
import { onAccountCall } from "../consent/refused";
import { fetchMe } from "../preferences/api";
import { ME_KEY, useMe } from "../preferences/usePreferences";
import { BootSkeleton } from "./BootSkeleton";
import { focusMain } from "./focus-main";
import { PublicLayout } from "./PublicFrame";

const ShutOut = lazy(() => import("./ShutOut").then((module) => ({ default: module.ShutOut })));

/** The account states that keep the workspace closed (23-settings-account.md §6, S7). */
type GateState = "captcha_required" | "account_restricted";

const GATED: ReadonlySet<string> = new Set<GateState>(["captcha_required", "account_restricted"]);

/** The states that also close it over an account already read, in the middle of a visit. */
type ShutState = "account_suspended" | "account_closed" | "account_deleted";

function shutState(code: string | null): ShutState | null {
  return code === "account_suspended" || code === "account_closed" || code === "account_deleted"
    ? code
    : null;
}

function useT() {
  const intl = useIntl();
  return (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
}

function SignOutButton() {
  const t = useT();
  const auth = useAuth();
  return (
    <Button variant="outline" size="lg" fullWidth onClick={() => void auth.signOut()}>
      {t("app.signOut")}
    </Button>
  );
}

/**
 * One more step before the account is made: the backend asks for proof of a person from a connection
 * it is wary of (`captcha_required`, eulen-backend `_provision`). The security check runs, then the
 * account is read again with its token, and the workspace opens.
 */
function Challenge() {
  const t = useT();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const captcha = useCaptcha();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<{ words: MessageId; reference: string | null } | null>(
    null,
  );

  async function proceed() {
    setPending(true);
    setFailure(null);
    try {
      const token = await captcha.token();
      const me = await fetchMe(client, undefined, token);
      queryClient.setQueryData(ME_KEY, me);
      // Whatever the workspace asked for before the account existed was refused: it asks again.
      await queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== ME_KEY[0],
      });
    } catch (error) {
      captcha.reset();
      if (error instanceof CaptchaUnavailable) {
        setFailure({ words: "account.gate.check.unavailable", reference: null });
      } else if (error instanceof ApiError && error.code === "captcha_required") {
        setFailure({ words: "account.gate.check.refused", reference: error.correlationId });
      } else {
        setFailure({
          words:
            error instanceof ApiError && (error.kind === "network" || error.kind === "timeout")
              ? "account.gate.connection"
              : "account.gate.failed",
          reference: error instanceof ApiError ? error.correlationId : null,
        });
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthPanel title={t("account.gate.check.title")} lead={<p>{t("account.gate.check.body")}</p>}>
      {captcha.widget}
      {failure === null ? null : (
        <AuthNotice tone="failure">
          {t(failure.words)}
          {failure.reference === null ? null : <ReferenceId id={failure.reference} />}
        </AuthNotice>
      )}
      <Button
        variant="primary"
        size="lg"
        fullWidth
        loading={pending}
        loadingLabel={t("account.gate.check.pending")}
        onClick={() => void proceed()}
      >
        {t("account.gate.check.continue")}
      </Button>
      <SignOutButton />
    </AuthPanel>
  );
}

/** The account cannot be made from this connection (`account_restricted`). */
function Restricted({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const t = useT();
  return (
    <AuthPanel
      title={t("account.gate.restricted.title")}
      lead={<p>{t("account.gate.restricted.body")}</p>}
    >
      <Button variant="primary" size="lg" fullWidth loading={retrying} onClick={onRetry}>
        {t("account.gate.tryAgain")}
      </Button>
      <SignOutButton />
    </AuthPanel>
  );
}

/** The account was deleted (`account_deleted`): nothing in it can be opened again. */
function Deleted() {
  const t = useT();
  useEffect(focusMain, []);
  return (
    <AuthPanel
      title={t("account.gate.deleted.title")}
      lead={<p>{t("account.gate.deleted.body")}</p>}
    >
      <SignOutButton />
    </AuthPanel>
  );
}

/**
 * Keeps the workspace closed while the account cannot open it (23-settings-account.md §6): its own read
 * (`GET /v1/me`, made on every signed-in page) says why, and the state takes the workspace's place, in
 * the public frame, with one way forward. Every other account sees the workspace as soon as it would
 * have: nothing waits on this read.
 */
export function AccountGate({ children }: { children: ReactNode }) {
  const me = useMe();
  const queryClient = useQueryClient();
  const refusal = me.error instanceof ApiError ? me.error.code : null;
  const refused = shutState(refusal);
  // The notice stays until a read succeeds: while the account is read again, or can't be, its last answer
  // stands, and opening the workspace would only have everything in it refused.
  const [shut, setShut] = useState<ShutState | null>(null);
  if (refused !== null && refused !== shut) setShut(refused);
  else if (shut !== null && me.isSuccess) setShut(null);

  // Shut out in the middle of a visit: whatever was refused says so first, and the account is read again.
  useEffect(
    () =>
      onAccountCall((call) => {
        // A read of the account that was itself refused is the answer, not a reason to ask again.
        if (
          call === "shut_out" &&
          shut === null &&
          queryClient.getQueryState(ME_KEY)?.fetchStatus !== "fetching"
        )
          void queryClient.invalidateQueries({ queryKey: ME_KEY });
      }),
    [queryClient, shut],
  );
  if (shut === "account_deleted") {
    return (
      <PublicLayout>
        <Deleted />
      </PublicLayout>
    );
  }
  if (shut !== null) {
    return (
      <Suspense fallback={<BootSkeleton />}>
        <PublicLayout>
          <ShutOut
            state={shut === "account_closed" ? "closed" : "suspended"}
            email={me.data?.email ?? null}
          />
        </PublicLayout>
      </Suspense>
    );
  }
  const code = me.data === undefined ? refusal : null;
  if (code === null || !GATED.has(code)) return children;
  return (
    <PublicLayout>
      {code === "captcha_required" ? (
        <Challenge />
      ) : (
        <Restricted onRetry={() => void me.refetch()} retrying={me.isFetching} />
      )}
    </PublicLayout>
  );
}
