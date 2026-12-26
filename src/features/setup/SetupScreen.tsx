import { useQueryClient } from "@tanstack/react-query";
import { GraduationCap, Microscope, Monitor, Moon, Presentation, Sun } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import { Placeholder } from "../../components/placeholder";
import { Radio, RadioGroup } from "../../components/radio";
import { ReferenceId } from "../../components/reference-id";
import { ApiError, useApiClient } from "../../lib/api";
import {
  type Appearance,
  setAppearance,
  useAppearanceSetting,
} from "../../lib/appearance/appearance";
import { useAuth } from "../../lib/auth";
import { useLocale } from "../../lib/i18n/preference";
import { AuthNotice } from "../auth/AuthPanel";
import { languageOf, nameIn } from "../courses/api";
import { CountryFlag } from "../courses/marks";
import { useCountries } from "../courses/queries";
import { CatalogueFailed, MajorField, UniversityField } from "../courses/StudiesFields";
import { type Me, ROLES, type Role, updateProfile } from "../preferences/api";
import {
  ACADEMIC_YEARS,
  canBeUnlisted,
  profileChangeOf,
  type ProfileFields,
  profileFieldsOf,
  profileRefusal,
  withCountry,
  withProfile,
  withRole,
  withUniversity,
  withUnlisted,
} from "../preferences/profile";
import { ME_KEY, useSetLanguage } from "../preferences/usePreferences";
import { type MessageId, SETUP_MESSAGES } from "./messages";
import { optional, type Step, stepsFor } from "./steps";
import { focusMain } from "../shell/focus-main";
import "./setup.css";

/** The longest name the profile takes (eulen-backend `reference.MAX_NAME_LENGTH`). */
const MAX_NAME_LENGTH = 200;

const ROLE_ICON: Record<Role, ReactNode> = {
  student: <GraduationCap strokeWidth={2} />,
  lecturer: <Presentation strokeWidth={2} />,
  researcher: <Microscope strokeWidth={2} />,
};

const APPEARANCES: readonly { value: Appearance; label: MessageId; icon: ReactNode }[] = [
  { value: "device", label: "settings.appearance.device", icon: <Monitor strokeWidth={2} /> },
  { value: "light", label: "settings.appearance.light", icon: <Sun strokeWidth={2} /> },
  { value: "dark", label: "settings.appearance.dark", icon: <Moon strokeWidth={2} /> },
];

/** Which field each question answers; the language and the look are kept as they are chosen. */
const ANSWERED_IN: Partial<Record<Step, Exclude<keyof ProfileFields, "university_unlisted">>> = {
  country: "country",
  name: "display_name",
  role: "role",
  university: "university_id",
  major: "major_id",
  academic_year: "academic_year",
};

const MISSING: Partial<Record<Step, MessageId>> = {
  country: "setup.country.missing",
  role: "setup.role.missing",
  university: "setup.university.missing",
  major: "setup.major.missing",
  academic_year: "setup.academic_year.missing",
};

/** The question and why it is asked: the studies are asked of each role in its own terms. */
function wordsOf(step: Step, role: ProfileFields["role"]): { title: MessageId; lead: MessageId } {
  if (step === "university" && role !== "") {
    return {
      title: `setup.university.${role}.title`,
      lead: `setup.university.${role}.lead`,
    };
  }
  if (step === "major") {
    const asked = role === "researcher" ? "researcher" : "student";
    return { title: `setup.major.${asked}.title`, lead: `setup.major.${asked}.lead` };
  }
  const plain = step === "university" ? "university.student" : step;
  return { title: `setup.${plain}.title`, lead: `setup.${plain}.lead` };
}

function useT() {
  const intl = useIntl();
  return (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
}

function CountryChoice({
  value,
  onValueChange,
  title,
  error,
}: {
  value: string;
  onValueChange: (code: string) => void;
  title: string;
  error: string | undefined;
}) {
  const locale = languageOf(useIntl());
  const countries = useCountries();
  if (countries.isError && countries.data === undefined) {
    return <CatalogueFailed onRetry={() => void countries.refetch()} />;
  }
  if (countries.data === undefined) return <Placeholder variant="rows" count={1} />;
  return (
    <RadioGroup
      aria-label={title}
      variant="cards"
      value={value === "" ? null : value}
      onValueChange={onValueChange}
      {...(error === undefined ? {} : { error })}
    >
      {countries.data.map((country) => (
        <Radio
          key={country.code}
          value={country.code}
          label={nameIn(locale, country)}
          icon={<CountryFlag code={country.code} />}
        />
      ))}
    </RadioGroup>
  );
}

function Setup({ me, onFinished }: { me: Me; onFinished: () => void }) {
  const t = useT();
  const auth = useAuth();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const locale = useLocale();
  const setLanguage = useSetLanguage();
  const { appearance } = useAppearanceSetting();

  // What the profile held and lacked as setup opened. The account is read again meanwhile (a language
  // chosen here answers with it), and what is being asked must not change under the person's hands.
  const [saved] = useState(() => profileFieldsOf(me));
  const [missing] = useState(() => me.profile_missing);
  const [fields, setFields] = useState(saved);
  const steps = stepsFor(fields, missing);
  const [step, setStep] = useState<Step>(() => steps[0] ?? "country");
  const [unanswered, setUnanswered] = useState(false);
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const [failure, setFailure] = useState<{ words: string; reference: string | null } | null>(null);

  const at = steps.indexOf(step);
  const next = steps[at + 1];
  const previous = steps[at - 1];

  // Each new question takes focus, so it is read aloud and the keyboard goes on from it.
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  useEffect(focusMain, []);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);

  const go = (to: Step) => {
    setUnanswered(false);
    setFailure(null);
    setStep(to);
  };

  /** Takes an answer; it settles the "choose one" the question may have shown. */
  const answer = (change: (current: ProfileFields) => ProfileFields) => {
    setUnanswered(false);
    setFields(change);
  };

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setPending(true);
    setFailure(null);
    try {
      const saveAnswer = await updateProfile(
        client,
        profileChangeOf(saved, fields),
        crypto.randomUUID(),
      );
      // A read of the account made before this save must not land after it and put setup back.
      await queryClient.cancelQueries({ queryKey: ME_KEY });
      queryClient.setQueryData<Me>(ME_KEY, (current) => withProfile(current, saveAnswer.me));
      onFinished();
    } catch (error) {
      const unreachable =
        error instanceof ApiError && (error.kind === "network" || error.kind === "timeout");
      setFailure({
        words:
          profileRefusal(error, t("setup.failed")) ??
          t(unreachable ? "setup.failed.connection" : "setup.failed"),
        reference: error instanceof ApiError ? error.correlationId : null,
      });
      saving.current = false;
      setPending(false);
    }
  }

  const answeredIn = ANSWERED_IN[step];
  // A university said to be unlisted answers its question: there is none in the list to pick.
  const empty =
    answeredIn !== undefined &&
    fields[answeredIn].trim() === "" &&
    !(step === "university" && fields.university_unlisted);
  const skippable = optional(step, fields);

  const proceed = (event: FormEvent) => {
    event.preventDefault();
    if (empty && !skippable) {
      setUnanswered(true);
      return;
    }
    if (next === undefined) void save();
    else go(next);
  };

  const words = wordsOf(step, fields.role);
  const title = t(words.title);
  const refusal = MISSING[step];
  const error = unanswered && refusal !== undefined ? t(refusal) : undefined;

  let question: ReactNode;
  switch (step) {
    case "country":
      question = (
        <CountryChoice
          value={fields.country}
          onValueChange={(code) => answer((current) => withCountry(current, code))}
          title={title}
          error={error}
        />
      );
      break;
    case "language":
      question = (
        <RadioGroup
          aria-label={title}
          variant="cards"
          value={locale}
          onValueChange={(value) => {
            if (value === "en" || value === "ar") setLanguage(value);
          }}
        >
          {(["ar", "en"] as const).map((language) => (
            <Radio
              key={language}
              value={language}
              label={<span lang={language}>{t(`app.language.${language}`)}</span>}
            />
          ))}
        </RadioGroup>
      );
      break;
    case "theme":
      question = (
        <RadioGroup
          aria-label={title}
          variant="cards"
          value={appearance}
          onValueChange={(value) => {
            const chosen = APPEARANCES.find((each) => each.value === value);
            if (chosen !== undefined) setAppearance(chosen.value);
          }}
        >
          {APPEARANCES.map((each) => (
            <Radio key={each.value} value={each.value} label={t(each.label)} icon={each.icon} />
          ))}
        </RadioGroup>
      );
      break;
    case "name":
      question = (
        <Input
          label={t("setup.name.label")}
          value={fields.display_name}
          onValueChange={(value) => answer((current) => ({ ...current, display_name: value }))}
          autoComplete="nickname"
          maxLength={MAX_NAME_LENGTH}
          dir="auto"
        />
      );
      break;
    case "role":
      question = (
        <RadioGroup
          aria-label={title}
          variant="cards"
          value={fields.role === "" ? null : fields.role}
          onValueChange={(value) => {
            const role = ROLES.find((each) => each === value);
            if (role !== undefined) answer((current) => withRole(current, role));
          }}
          {...(error === undefined ? {} : { error })}
        >
          {ROLES.map((role) => (
            <Radio
              key={role}
              value={role}
              label={t(`settings.profile.role.${role}`)}
              description={t(`setup.role.${role}.description`)}
              icon={ROLE_ICON[role]}
            />
          ))}
        </RadioGroup>
      );
      break;
    case "university":
      question = (
        <UniversityField
          country={fields.country}
          value={fields.university_id}
          onValueChange={(id) => answer((current) => withUniversity(current, id))}
          saved={me.university}
          error={error}
          unlisted={
            canBeUnlisted(fields.role)
              ? {
                  checked: fields.university_unlisted,
                  onCheckedChange: (checked) => answer((current) => withUnlisted(current, checked)),
                }
              : undefined
          }
        />
      );
      break;
    case "major":
      question = (
        <MajorField
          universityId={fields.university_id}
          value={fields.major_id}
          onValueChange={(id) => answer((current) => ({ ...current, major_id: id }))}
          saved={me.major}
          error={error}
        />
      );
      break;
    case "academic_year":
      question = (
        <RadioGroup
          aria-label={title}
          variant="cards"
          value={fields.academic_year === "" ? null : fields.academic_year}
          onValueChange={(value) => answer((current) => ({ ...current, academic_year: value }))}
          {...(error === undefined ? {} : { error })}
        >
          {ACADEMIC_YEARS.map((year) => (
            <Radio key={year} value={String(year)} label={t(`settings.profile.year.${year}`)} />
          ))}
        </RadioGroup>
      );
      break;
  }

  // How many there are is known once the role is: before that, only which one this is.
  const progress =
    fields.role === ""
      ? t("setup.progress.open", { step: at + 1 })
      : t("setup.progress", { step: at + 1, total: steps.length });
  const skipping = empty && skippable;

  return (
    <form className="eulen-setup" onSubmit={proceed} noValidate>
      <div className="eulen-setup-head">
        {steps.length > 1 ? <p className="eulen-setup-progress">{progress}</p> : null}
        <h1 ref={heading} className="eulen-setup-title" tabIndex={-1}>
          {title}
        </h1>
        <p className="eulen-setup-lead">{t(words.lead)}</p>
      </div>
      {question}
      {failure === null ? null : (
        <AuthNotice tone="failure">
          <span dir="auto">{failure.words}</span>
          {failure.reference === null ? null : <ReferenceId id={failure.reference} />}
        </AuthNotice>
      )}
      <div className="eulen-setup-actions">
        {previous === undefined ? (
          <Button variant="ghost" size="lg" onClick={() => void auth.signOut()}>
            {t("app.signOut")}
          </Button>
        ) : (
          <Button variant="ghost" size="lg" disabled={pending} onClick={() => go(previous)}>
            {t("setup.back")}
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={pending}
          loadingLabel={t("setup.saving")}
        >
          {t(
            next === undefined
              ? skipping
                ? "setup.skipFinish"
                : "setup.finish"
              : skipping
                ? "setup.skip"
                : "setup.continue",
          )}
        </Button>
      </div>
    </form>
  );
}

/**
 * Setup (47-setup.md): the few things Eulen has to know before it can work for someone, asked one at a
 * time, and saved together at the end, since a profile is only taken whole (eulen-backend §5.4). The
 * language and the look apply as they are chosen. Nothing in it is asked again.
 */
export function SetupScreen({ me, onFinished }: { me: Me; onFinished: () => void }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...SETUP_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      <Setup me={me} onFinished={onFinished} />
    </IntlProvider>
  );
}
