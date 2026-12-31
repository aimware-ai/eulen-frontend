import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { FormattedMessage, IntlProvider, useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Checkbox } from "../../components/checkbox";
import { Disclosure } from "../../components/disclosure";
import { ReferenceId } from "../../components/reference-id";
import { ApiError, useApiClient } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useLocale } from "../../lib/i18n/preference";
import { AuthNotice, AuthPanel } from "../auth/AuthPanel";
import type { Consent, Me } from "../preferences/api";
import { ME_KEY, useSetAccountPreference } from "../preferences/usePreferences";
import { focusMain } from "../shell/focus-main";
import { DeleteAccount } from "../settings/DeleteAccountSection";
import { acceptTexts } from "./api";
import { TEXT_LINKS } from "./links";
import { CONSENT_MESSAGES, type MessageId } from "./messages";
import "./consent.css";

const STATEMENTS = ["texts", "abroad", "adult"] as const;
type Statement = (typeof STATEMENTS)[number];

function useT() {
  const intl = useIntl();
  return (id: MessageId) => intl.formatMessage({ id });
}

/**
 * What agreeing turns on, for someone who never chose (`web_search_on_from`): said before they agree, with
 * the way to keep it off, which holds once they have agreed.
 */
function WebSearch({ me, version }: { me: Me; version: string }) {
  const t = useT();
  const setWebSearch = useSetAccountPreference("web_search_enabled");
  const from = me.web_search_on_from;
  const coming = typeof from === "string" && from <= version;
  const [told] = useState(coming);
  const words = useRef<HTMLOutputElement>(null);
  if (!told) return null;
  return (
    <div className="eulen-consent-change">
      <output ref={words} tabIndex={-1}>
        {t(coming ? "consent.webSearch" : "consent.webSearch.kept")}
      </output>
      {coming ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setWebSearch(false);
            // The button goes once this is saved: focus stays with the words that then say so.
            words.current?.focus();
          }}
        >
          {t("consent.webSearch.keepOff")}
        </Button>
      ) : null}
    </div>
  );
}

export interface ConsentScreenProps {
  me: Me;
  consent: Consent;
  /** The version is recorded: the app opens. */
  onAccepted: (version: string) => void;
  /** Opens the person's work to read and export without agreeing; absent for an account with none yet. */
  onLook?: (() => void) | undefined;
}

function Step({
  me,
  consent,
  onAccepted,
  onLook,
  changed,
}: ConsentScreenProps & { changed: boolean }) {
  const t = useT();
  const intl = useIntl();
  const locale = useLocale();
  const auth = useAuth();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [given, setGiven] = useState<ReadonlySet<Statement>>(new Set());
  const [asked, setAsked] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<{ words: MessageId; reference: string | null } | null>(
    changed ? { words: "consent.changed", reference: null } : null,
  );
  useEffect(focusMain, []);
  const boxes = useRef<Partial<Record<Statement, HTMLInputElement | null>>>({});

  async function accept() {
    setPending(true);
    setFailure(null);
    try {
      const recorded = await acceptTexts(client, consent.version, locale, crypto.randomUUID());
      // A read of the account made before this must not land after it and ask again.
      await queryClient.cancelQueries({ queryKey: ME_KEY });
      queryClient.setQueryData<Me>(ME_KEY, (current) =>
        current === undefined ? current : { ...current, consent: recorded },
      );
      // Agreeing can change more of the account than its consent: web search turns on with some texts.
      void queryClient.invalidateQueries({ queryKey: ME_KEY });
      onAccepted(consent.version);
    } catch (error) {
      const refused = error instanceof ApiError ? error : null;
      if (refused?.code === "consent_version_outdated") {
        // What they ticked was said of texts no longer in force.
        setGiven(new Set());
        setAsked(false);
        void queryClient.invalidateQueries({ queryKey: ME_KEY });
      }
      setFailure({
        words:
          refused?.code === "consent_version_outdated"
            ? "consent.changed"
            : refused?.kind === "network" || refused?.kind === "timeout"
              ? "consent.failed.connection"
              : "consent.failed",
        reference:
          refused?.code === "consent_version_outdated" ? null : (refused?.correlationId ?? null),
      });
      setPending(false);
    }
  }

  // Agreeing waits for "Keep it off" to be saved: agreeing first would turn web search on until it was.
  const choosing = useIsMutating({ mutationKey: ["preferences", "web_search_enabled"] }) > 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (choosing) return;
    const missing = STATEMENTS.find((statement) => !given.has(statement));
    if (missing === undefined) {
      void accept();
      return;
    }
    setAsked(true);
    boxes.current[missing]?.focus();
  };

  const box = (statement: Statement, note?: string) => (
    <Checkbox
      label={t(`consent.${statement}`)}
      {...(note === undefined ? {} : { description: note })}
      checked={given.has(statement)}
      disabled={pending}
      required
      onCheckedChange={(checked) =>
        setGiven((current) => {
          const next = new Set(current);
          if (checked) next.add(statement);
          else next.delete(statement);
          return next;
        })
      }
      inputRef={(input) => {
        boxes.current[statement] = input;
      }}
      {...(asked && !given.has(statement) ? { error: t("consent.missing") } : {})}
    />
  );

  const state =
    consent.reason === "outdated" ? "outdated" : onLook === undefined ? "new" : "existing";
  const day = (date: string) =>
    intl.formatDate(`${date}T00:00:00Z`, { dateStyle: "long", timeZone: "UTC" });
  return (
    <AuthPanel
      title={t(`consent.${state}.title`)}
      lead={
        <p>
          <FormattedMessage
            id={`consent.${state}.lead`}
            values={{
              ...TEXT_LINKS,
              version: day(consent.version),
              accepted: consent.accepted_version === null ? "" : day(consent.accepted_version),
            }}
          />
        </p>
      }
    >
      <form className="eulen-consent" onSubmit={submit} noValidate>
        <WebSearch me={me} version={consent.version} />
        <div className="eulen-consent-statements">
          {box("texts")}
          {box("abroad", t("consent.abroad.note"))}
          {box("adult")}
        </div>
        {failure === null ? null : (
          <AuthNotice tone="failure">
            {t(failure.words)}
            {failure.reference === null ? null : <ReferenceId id={failure.reference} />}
          </AuthNotice>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={pending || choosing}
          loadingLabel={t("consent.accepting")}
        >
          {t("consent.accept")}
        </Button>
      </form>
      <Disclosure label={t("consent.otherwise")}>
        <div className="eulen-consent-otherwise">
          <p>{t(onLook === undefined ? "consent.otherwise.new" : "consent.otherwise.existing")}</p>
          {onLook === undefined ? (
            <DeleteAccount email={me.email} column="outline" />
          ) : (
            <Button variant="outline" size="lg" fullWidth onClick={onLook}>
              {t("consent.look")}
            </Button>
          )}
          <Button variant="ghost" size="lg" fullWidth onClick={() => void auth.signOut()}>
            {t("app.signOut")}
          </Button>
        </div>
      </Disclosure>
    </AuthPanel>
  );
}

/**
 * The one step in which a person accepts the Terms and the Privacy Policy, agrees to processing outside
 * the Kingdom and confirms being 18 or over (docs/design/55-consent.md). Nothing is ticked for them.
 */
export function ConsentScreen(props: ConsentScreenProps) {
  const intl = useIntl();
  const locale = useLocale();
  const [first] = useState(props.consent.version);
  const messages = useMemo(
    () => ({ ...intl.messages, ...CONSENT_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {/* What was ticked was said of one version, in one language: another starts with nothing ticked. */}
      <Step
        key={`${props.consent.version} ${locale}`}
        {...props}
        changed={props.consent.version !== first}
      />
    </IntlProvider>
  );
}
