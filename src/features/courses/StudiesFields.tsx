import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Checkbox } from "../../components/checkbox";
import { Combobox, type ComboboxOption } from "../../components/combobox";
import type { MessageId } from "../../lib/i18n/messages";
import { languageOf, nameIn, otherName } from "./api";
import { MajorMark, UniversityLogo } from "./marks";
import { useMajors, useUniversities } from "./queries";
import "./studies-fields.css";

/**
 * The university and the major, each picked from the catalogue by typing in either language (46-courses.md
 * §4.1): the university first, then the majors it offers. The lists come from the founders' curated data;
 * nothing can be typed in that the catalogue does not hold. Setup asks for one at a time and Settings
 * shows both, so each is its own field.
 */
interface FieldProps {
  /** The entry picked, by id ("" for none). */
  value: string;
  onValueChange: (id: string) => void;
  /** What the account holds, still shown where the list does not offer it (any more). */
  saved: { id: string; name: string } | null;
  /** Under the field: why it is asked for. */
  description?: string | undefined;
  error?: string | undefined;
}

function useT() {
  const intl = useIntl();
  return (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
}

/** An option for what the account already holds and the catalogue does not offer, so it still shows. */
function held(
  options: ComboboxOption[],
  id: string,
  saved: { id: string; name: string } | null,
): ComboboxOption[] {
  if (id === "" || options.some((option) => option.value === id)) return options;
  return saved !== null && saved.id === id
    ? [{ value: saved.id, label: saved.name }, ...options]
    : options;
}

/** The part every catalogue list shares when it cannot be read: said in place, with Try again. */
export function CatalogueFailed({ onRetry }: { onRetry: () => void }): ReactNode {
  const t = useT();
  return (
    <div className="eulen-studies-fields-failed" role="alert">
      <span>{t("settings.profile.catalogue.failed")}</span>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {t("settings.profile.catalogue.retry")}
      </Button>
    </div>
  );
}

const hint = (text: string | undefined) => (text === undefined ? {} : { description: text });
const problem = (text: string | undefined) => (text === undefined ? {} : { error: text });

/**
 * One country's universities, each with its logo; none are offered before a country is chosen. Where the
 * role owes a university, `unlisted` offers to say it is not in the list (§32.24): said, none is picked.
 */
export function UniversityField({
  country,
  value,
  onValueChange,
  saved,
  description,
  error,
  unlisted,
}: FieldProps & {
  country: string;
  unlisted?: { checked: boolean; onCheckedChange: (checked: boolean) => void } | undefined;
}) {
  const t = useT();
  const locale = languageOf(useIntl());
  const universities = useUniversities(country === "" ? null : country);
  const label = t("settings.profile.university");
  const options = held(
    (universities.data ?? []).map((university) => ({
      value: university.id,
      label: nameIn(locale, university),
      icon: <UniversityLogo university={university} />,
      keywords: [otherName(locale, university), ...university.aliases],
    })),
    value,
    saved,
  );
  const notListed = unlisted?.checked === true;
  const state =
    country === ""
      ? t("settings.profile.university.first")
      : universities.isPending
        ? t("settings.profile.catalogue.loading")
        : universities.data?.length === 0
          ? t("settings.profile.university.unlisted")
          : description;
  return (
    <div className="eulen-studies-field">
      <Combobox
        label={label}
        options={options}
        value={value === "" ? null : value}
        onValueChange={(id) => onValueChange(id ?? "")}
        placeholder={t("settings.profile.university.search")}
        empty={t("settings.profile.university.none")}
        clearLabel={t("settings.profile.clear", { field: label })}
        disabled={country === "" || notListed}
        {...hint(state)}
        {...problem(notListed ? undefined : error)}
      />
      {unlisted === undefined || country === "" ? null : (
        <Checkbox
          label={t("settings.profile.university.notListed")}
          description={t("settings.profile.university.notListed.description")}
          checked={notListed}
          onCheckedChange={(checked) => unlisted.onCheckedChange(checked)}
        />
      )}
      {universities.isError && universities.data === undefined ? (
        <CatalogueFailed onRetry={() => void universities.refetch()} />
      ) : null}
    </div>
  );
}

/** The majors one university offers, each with an icon of its field and its faculty under it. */
export function MajorField({
  universityId,
  value,
  onValueChange,
  saved,
  description,
  error,
}: FieldProps & { universityId: string }) {
  const t = useT();
  const locale = languageOf(useIntl());
  const majors = useMajors(universityId === "" ? null : universityId);
  const label = t("settings.profile.major");
  const options = held(
    (majors.data ?? []).map((major) => ({
      value: major.id,
      label: nameIn(locale, major),
      icon: <MajorMark major={major} />,
      description:
        (locale === "ar"
          ? (major.faculty_ar ?? major.faculty_en)
          : (major.faculty_en ?? major.faculty_ar)) ?? undefined,
      keywords: [otherName(locale, major)],
    })),
    value,
    saved,
  );
  const state =
    universityId === ""
      ? t("settings.profile.major.first")
      : majors.isPending
        ? t("settings.profile.catalogue.loading")
        : majors.data?.length === 0
          ? t("settings.profile.major.unlisted")
          : description;
  return (
    <div className="eulen-studies-field">
      <Combobox
        label={label}
        options={options}
        value={value === "" ? null : value}
        onValueChange={(id) => onValueChange(id ?? "")}
        placeholder={t("settings.profile.major.search")}
        empty={t("settings.profile.major.none")}
        clearLabel={t("settings.profile.clear", { field: label })}
        disabled={universityId === ""}
        {...hint(state)}
        {...problem(error)}
      />
      {majors.isError && majors.data === undefined ? (
        <CatalogueFailed onRetry={() => void majors.refetch()} />
      ) : null}
    </div>
  );
}
