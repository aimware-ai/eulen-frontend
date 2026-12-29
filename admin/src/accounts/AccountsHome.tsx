import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "../../../src/components/button";
import { ItemHighlight } from "../../../src/components/highlight/ItemHighlight";
import { RouterAnchor } from "../../../src/features/chat/anchor";
import { isComposing } from "../../../src/lib/composing";
import { cue, soundInput, TYPING_FIELD_PROPS } from "../../../src/lib/sound/sound";
import { Failure, readFailureText } from "../components/act-form";
import { PerchedEulen, useMood, useSetMood } from "../components/perch";
import { isAddress } from "../lib/address";
import { useDates } from "../lib/dates";
import { accountQuery, findAccounts, pictureQuery, standingQuery } from "../lib/queries";
import type { AccountSummary } from "../lib/schemas";
import { useT } from "../lib/t";
import "./accounts-home.css";

type Found = { email: string; accounts: readonly AccountSummary[] };

/** An account that is no longer in use says so beside its name. */
function useFate() {
  const t = useT();
  const dates = useDates();
  return ({ deleted_at, closed_at, suspended_at, created_at }: AccountSummary) => {
    if (deleted_at !== null) return t("find.deleted", { day: dates.day(deleted_at) });
    if (closed_at !== null) return t("find.closed", { day: dates.day(closed_at) });
    if (suspended_at !== null) return t("find.suspended", { day: dates.day(suspended_at) });
    return t("find.opened", { day: dates.day(created_at) });
  };
}

/**
 * Where work on an account starts (docs/design/56-admin.md §5): one line, an address written on it, and
 * Eulen at its end. Found, the line becomes the account's own, and Eulen flies to it.
 */
export function AccountsHome() {
  const t = useT();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const looking = useMood() === "looking";
  const setMood = useSetMood();
  const fate = useFate();
  const field = useRef<HTMLInputElement>(null);
  const asked = useRef(0);
  const messageId = useId();
  const [email, setEmail] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // The page is this one field: it is ready to write in. A look-up under way when the page goes is
  // dropped, and Eulen stops looking.
  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    return () => {
      asked.current += 1;
      setMood((mood) => (mood === "looking" ? "still" : mood));
    };
  }, [setMood]);

  async function look() {
    const address = email.trim();
    if (looking) return;
    setFound(null);
    if (!isAddress(address)) {
      setProblem(t("find.wholeAddress"));
      field.current?.focus();
      return;
    }
    setProblem(null);
    setMood("looking");
    const turn = (asked.current += 1);
    try {
      const accounts = await findAccounts(address);
      if (turn !== asked.current) return;
      const [only] = accounts;
      if (only !== undefined && accounts.length === 1) {
        // Its page is ready before it is shown, so the line changes hands in one moment.
        void queryClient.prefetchQuery(standingQuery(only.user_id));
        void queryClient.prefetchQuery(pictureQuery(only.user_id));
        await queryClient.prefetchQuery(accountQuery(only.user_id));
        if (turn !== asked.current) return;
        cue("ready");
        setMood("done");
        await navigate({ to: "/accounts/$userId", params: { userId: only.user_id } });
        return;
      }
      cue(accounts.length === 0 ? "warning" : "ready", { emphasis: "subtle" });
      setMood(accounts.length === 0 ? "refused" : "done");
      setFound({ email: address, accounts });
    } catch (error) {
      if (turn !== asked.current) return;
      cue("error");
      setMood("refused");
      setProblem(readFailureText(t, error));
    }
  }

  return (
    <search className="admin-find">
      <form
        className="admin-find-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void look();
        }}
      >
        <div className="admin-find-line" data-looking={looking ? "" : undefined}>
          <div className="admin-find-write">
            <label className="admin-find-question" htmlFor="admin-find-email">
              {t("find.question")}
            </label>
            <input
              ref={field}
              id="admin-find-email"
              className="admin-find-field"
              type="text"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              dir="ltr"
              maxLength={320}
              placeholder={t("find.placeholder")}
              aria-describedby={messageId}
              aria-invalid={problem === null ? undefined : true}
              value={email}
              {...TYPING_FIELD_PROPS}
              onKeyDown={(event) => {
                // A word still being composed ends on this Enter; the look-up waits for the next.
                if (event.key === "Enter" && isComposing(event)) event.preventDefault();
              }}
              onChange={(event) => {
                const next = event.target.value;
                asked.current += 1;
                setEmail(next);
                setProblem(null);
                setFound(null);
                setMood(next === "" ? "still" : "writing");
              }}
            />
          </div>
          <PerchedEulen size="large" className="admin-find-eulen" />
        </div>
        <div className="admin-find-below">
          <div id={messageId} className="admin-find-message">
            {problem === null ? <p>{t("find.hint")}</p> : <Failure>{problem}</Failure>}
          </div>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={looking}
            loadingLabel={t("find.looking")}
          >
            {t("find.look")}
          </Button>
        </div>
      </form>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- it holds a list, which output cannot. */}
      <div role="status" className="admin-find-answer">
        {found === null ? null : found.accounts.length === 0 ? (
          <p className="admin-find-none">{t("find.none", { email: found.email })}</p>
        ) : (
          <>
            <p className="admin-find-none">
              {t("find.several", { count: found.accounts.length, email: found.email })}
            </p>
            <div className="admin-find-options">
              <ItemHighlight items=".admin-find-option" className="admin-find-highlight" />
              <ul>
                {found.accounts.map((account) => (
                  <li key={account.user_id}>
                    <RouterAnchor
                      className="admin-find-option"
                      href={`/accounts/${encodeURIComponent(account.user_id)}`}
                      onClick={(event) =>
                        cue("navigate", { emphasis: "subtle", input: soundInput(event) })
                      }
                    >
                      <bdi>{account.display_name ?? account.email}</bdi>
                      <span>{fate(account)}</span>
                    </RouterAnchor>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </search>
  );
}
