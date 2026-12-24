import { useQueryClient } from "@tanstack/react-query";
import { type ChangeEvent, type FormEvent, type ReactNode, useId, useRef, useState } from "react";
import { type IntlShape, useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import { ConfirmModal } from "../../components/modal";
import { Radio, RadioGroup } from "../../components/radio";
import { ReferenceId } from "../../components/reference-id";
import { Select } from "../../components/select";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import {
  checkPicture,
  PersonAvatar,
  pictureFailure,
  problemMessage,
  usePictureCapabilities,
  useRemovePicture,
  useUploadPicture,
} from "../people";
import { ME_KEY, type Me } from "../preferences";
import { type ProfileField, ROLES, updateProfile } from "../preferences/api";
import {
  ACADEMIC_YEARS,
  canBeUnlisted,
  changesStudies,
  hasMajor,
  missingFrom,
  type ProfileFields,
  profileChangeOf,
  profileFieldsOf,
  profileRefusal,
  withCountry,
  withProfile,
  withRole,
  withUniversity,
  withUnlisted,
} from "../preferences/profile";
import { failureToast } from "../chat/failures";
import { languageOf, nameIn } from "../courses/api";
import { CountryFlag } from "../courses/marks";
import { MY_COURSES_KEY, useCountries } from "../courses/queries";
import { CatalogueFailed, MajorField, UniversityField } from "../courses/StudiesFields";
import { SettingsBlock, useT } from "./parts";

interface Said {
  message: string;
  reference: string | null;
}

/**
 * What the account says it studies, as one line: its major and university, whichever it names. Each
 * name keeps its own direction inside the sentence.
 */
function studiesOf(me: Me, intl: IntlShape): ReactNode {
  const university = me.university === null ? null : <bdi>{me.university.name}</bdi>;
  const major = me.major === null ? null : <bdi>{me.major.name}</bdi>;
  if (university !== null && major !== null) {
    return intl.formatMessage({ id: "settings.identity.studies" }, { major, university });
  }
  return major ?? university;
}

/**
 * The profile's opening: the account's picture, with the way to change or remove it
 * (components/Avatar.md §Picture), beside the name and studies the account holds now, which follow
 * what is saved below.
 */
function Identity({ me }: { me: Me }) {
  const t = useT();
  const intl = useIntl();
  const capabilities = usePictureCapabilities();
  const { upload, progress, pending: uploading } = useUploadPicture();
  const { remove } = useRemovePicture();
  const [said, setSaid] = useState<Said | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hintId = useId();

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    // Cleared at once, so choosing the same file again is a new choice.
    event.currentTarget.value = "";
    if (file === undefined) return;
    const problem = capabilities === undefined ? null : checkPicture(file, capabilities);
    if (problem !== null) {
      setSaid({ message: problemMessage(problem, intl), reference: null });
      return;
    }
    setSaid(null);
    upload(file).then(
      () => setSaid({ message: t("picture.uploaded"), reference: null }),
      (error: unknown) => setSaid(pictureFailure(error, intl)),
    );
  };

  const onRemove = () =>
    remove().then(
      (shown) =>
        setSaid({
          message: t(shown === null ? "picture.removed.initials" : "picture.removed.provider"),
          reference: null,
        }),
      (error: unknown) => {
        setSaid(pictureFailure(error, intl, { removing: true }));
        throw error;
      },
    );

  const studies = studiesOf(me, intl);
  return (
    <div className="eulen-settings-identity">
      <PersonAvatar
        size="2xl"
        showPresence={false}
        person={{ user_id: me.id, display_name: me.display_name, picture: me.picture }}
      />
      <div className="eulen-settings-identity-text">
        {me.display_name === null ? (
          // No name yet: the address the account signs in with stands for it, set quieter than a
          // name, since an address is long and is not what the student is called.
          <p className="eulen-settings-identity-name" data-kind="address">
            <bdi dir="ltr">{me.email}</bdi>
          </p>
        ) : (
          <p className="eulen-settings-identity-name">
            <bdi dir="auto">{me.display_name}</bdi>
          </p>
        )}
        {studies === null ? null : <p className="eulen-settings-identity-studies">{studies}</p>}
        <div className="eulen-settings-identity-picture">
          <input
            ref={fileRef}
            className="eulen-visually-hidden"
            type="file"
            tabIndex={-1}
            aria-hidden="true"
            accept={capabilities?.accepted_types.join(",")}
            onChange={onFile}
          />
          {me.picture_suspended ? (
            <p className="eulen-settings-said">{t("picture.error.suspended")}</p>
          ) : null}
          <div className="eulen-settings-actions">
            {me.picture_suspended ? null : (
              <Button
                variant="outline"
                size="sm"
                {...(capabilities === undefined ? {} : { "aria-describedby": hintId })}
                loading={uploading}
                loadingLabel={intl.formatMessage(
                  { id: "picture.uploading" },
                  { progress: progress ?? 0 },
                )}
                onClick={() => fileRef.current?.click()}
              >
                {t(me.picture === null ? "picture.choose" : "picture.change")}
              </Button>
            )}
            {me.picture === null ? null : (
              <ConfirmModal
                trigger={
                  <Button variant="ghost" size="sm" disabled={uploading}>
                    {t("picture.remove")}
                  </Button>
                }
                title={t("picture.remove.title")}
                description={t(
                  me.picture.source === "upload"
                    ? "picture.remove.upload"
                    : "picture.remove.provider",
                )}
                confirmLabel={t("picture.remove.confirm")}
                pendingLabel={t("picture.remove.pending")}
                onConfirm={onRemove}
              />
            )}
          </div>
          {me.picture_suspended ? null : (
            // The limits are read after the page is drawn: their line is kept meanwhile, so nothing
            // under the profile moves when they arrive.
            <p id={hintId} className="eulen-settings-identity-hint">
              {capabilities === undefined
                ? null
                : intl.formatMessage(
                    { id: "picture.hint" },
                    { size: capabilities.max_bytes / 1_000_000 },
                  )}
            </p>
          )}
          <p className="eulen-settings-said" aria-live="polite">
            {said?.message}
          </p>
          {said?.reference ? <ReferenceId id={said.reference} /> : null}
        </div>
      </div>
    </div>
  );
}

/** The country whose universities are offered, from the ones Eulen is offered in. */
function CountryField({
  value,
  onValueChange,
  error,
}: {
  value: string;
  onValueChange: (code: string) => void;
  error: string | undefined;
}) {
  const t = useT();
  const locale = languageOf(useIntl());
  const countries = useCountries();
  if (countries.isError && countries.data === undefined) {
    return <CatalogueFailed onRetry={() => void countries.refetch()} />;
  }
  return (
    <Select
      label={t("settings.profile.country")}
      options={(countries.data ?? []).map((country) => ({
        value: country.code,
        label: nameIn(locale, country),
        icon: <CountryFlag code={country.code} />,
      }))}
      value={value === "" ? null : value}
      onValueChange={(code) => {
        if (code !== null) onValueChange(code);
      }}
      placeholder={t("settings.profile.country.choose")}
      disabled={countries.data === undefined}
      fullWidth
      {...(error === undefined ? {} : { error })}
    />
  );
}

/** What each role is asked for that the form can lack; the role itself is always held (setup asks it). */
const MISSING = {
  country: "settings.profile.missing.country",
  university: "settings.profile.missing.university",
  major: "settings.profile.missing.major",
  academic_year: "settings.profile.missing.academic_year",
} as const satisfies Partial<Record<ProfileField, string>>;

/** Name, where they live, the role and what it studies or teaches: one form with Save (S2). */
function Details({ me }: { me: Me }) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState<ProfileFields>(() => profileFieldsOf(me));
  const [fields, setFields] = useState<ProfileFields>(() => profileFieldsOf(me));
  const [pending, setPending] = useState(false);
  /** A save under way, read by the handler itself: a second submit while one is out sends nothing. */
  const saving = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const change = profileChangeOf(saved, fields);
  const changed = Object.keys(change).length > 0;
  /** Said once a save was tried: until then an unfinished form is only unfinished. */
  const [tried, setTried] = useState(false);
  const missing = missingFrom(fields);
  const problem = (field: keyof typeof MISSING) =>
    tried && missing.includes(field) ? t(MISSING[field]) : undefined;
  const set = (key: keyof ProfileFields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!changed || saving.current) return;
    // The backend takes the studies whole or not at all: what is missing is said beside its field.
    if (changesStudies(change) || "academic_year" in change) {
      setTried(true);
      if (missing.length > 0) return;
    }
    saving.current = true;
    setPending(true);
    setRefused(null);
    try {
      const answer = await updateProfile(client, change, crypto.randomUUID());
      queryClient.setQueryData<Me>(ME_KEY, (current) => withProfile(current, answer.me));
      // The student's own courses follow their role, university and major.
      if (changesStudies(change)) {
        void queryClient.invalidateQueries({ queryKey: MY_COURSES_KEY });
      }
      const now = profileFieldsOf(answer.me);
      setSaved(now);
      // What was changed while this was on its way is kept, to be saved next.
      setFields((current) => (current === fields ? now : current));
      setTried(false);
      // Eulen's own words when the student's studies moved (blueprint §5.10), else a plain "Saved".
      const signal = answer.signals.find((each) => each.name === "profile.context_changed");
      toast({
        id: "settings-profile",
        status: "success",
        title: signal?.message ?? t("settings.profile.saved"),
      });
    } catch (error) {
      const refusal = profileRefusal(error, t("settings.profile.failed"));
      if (refusal !== null) {
        setRefused(refusal);
      } else {
        // Try again submits the form as it is then, with anything changed since.
        toast(
          failureToast(
            error,
            intl,
            t("settings.profile.failed"),
            () => form.current?.requestSubmit(),
            "settings-profile",
          ),
        );
      }
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <form
      ref={form}
      className="eulen-settings-form"
      onSubmit={(event) => void save(event)}
      noValidate
    >
      <p className="eulen-settings-said">{t("settings.profile.description")}</p>
      <div className="eulen-settings-fields">
        <Input
          label={t("settings.profile.name")}
          value={fields.display_name}
          onValueChange={set("display_name")}
          autoComplete="name"
          dir="auto"
        />
        <Input
          label={t("settings.profile.residence")}
          value={fields.residence}
          onValueChange={set("residence")}
          autoComplete="country-name"
          dir="auto"
        />
      </div>
      <RadioGroup
        legend={t("settings.profile.role")}
        value={fields.role === "" ? null : fields.role}
        onValueChange={(value) => {
          const role = ROLES.find((each) => each === value);
          if (role !== undefined) setFields((current) => withRole(current, role));
        }}
        orientation="horizontal"
      >
        {ROLES.map((role) => (
          <Radio key={role} value={role} label={t(`settings.profile.role.${role}`)} />
        ))}
      </RadioGroup>
      <CountryField
        value={fields.country}
        onValueChange={(code) => setFields((current) => withCountry(current, code))}
        error={problem("country")}
      />
      <UniversityField
        country={fields.country}
        value={fields.university_id}
        onValueChange={(id) => setFields((current) => withUniversity(current, id))}
        saved={me.university}
        error={problem("university")}
        unlisted={
          canBeUnlisted(fields.role)
            ? {
                checked: fields.university_unlisted,
                onCheckedChange: (checked) =>
                  setFields((current) => withUnlisted(current, checked)),
              }
            : undefined
        }
      />
      {hasMajor(fields.role) && !fields.university_unlisted ? (
        <MajorField
          universityId={fields.university_id}
          value={fields.major_id}
          onValueChange={set("major_id")}
          saved={me.major}
          error={problem("major")}
        />
      ) : null}
      {fields.role === "student" ? (
        <Select
          label={t("settings.profile.year")}
          options={ACADEMIC_YEARS.map((year) => ({
            value: String(year),
            label: t(`settings.profile.year.${year}`),
          }))}
          value={fields.academic_year === "" ? null : fields.academic_year}
          onValueChange={(year) => {
            if (year !== null) set("academic_year")(year);
          }}
          placeholder={t("settings.profile.year.choose")}
          fullWidth
          {...(problem("academic_year") === undefined
            ? {}
            : { error: problem("academic_year") ?? "" })}
        />
      ) : null}
      {refused === null ? null : (
        <p className="eulen-settings-said" role="alert" dir="auto">
          {refused}
        </p>
      )}
      <div className="eulen-settings-actions">
        <Button
          type="submit"
          variant="primary"
          disabled={!changed}
          loading={pending}
          loadingLabel={t("settings.profile.saving")}
        >
          {t("settings.profile.save")}
        </Button>
      </div>
    </form>
  );
}

/**
 * The student's profile (23-settings-account.md §4.1), the opening of its chapter: the picture beside
 * who the account says it is, then their details.
 */
export function ProfileSection({ me }: { me: Me }) {
  return (
    <>
      <SettingsBlock>
        <Identity me={me} />
      </SettingsBlock>
      <SettingsBlock>
        <Details me={me} />
      </SettingsBlock>
    </>
  );
}
