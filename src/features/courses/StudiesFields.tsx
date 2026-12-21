import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Combobox, type ComboboxOption } from "../../components/combobox";
import type { MessageId } from "../../lib/i18n/messages";
import type { Me } from "../preferences/api";
import { languageOf, nameIn, otherName } from "./api";
import { useMajors, useUniversities } from "./queries";
import "./studies-fields.css";

export interface StudiesFieldsProps {
  /** The university and major picked, by id ("" for none). */
  universityId: string;
  majorId: string;
  onUniversityChange: (id: string) => void;
  onMajorChange: (id: string) => void;
  /** The account as saved: a university or major it holds that the lists do not is still shown. */
  me: Me;
  /** Said under both fields: why Eulen asks. */
  description: string;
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

/**
 * The university and the major, each picked from the catalogue by typing in either language (46-courses.md
 * §4.1): the university first, then the majors it offers. The lists come from the founders' curated data;
 * nothing can be typed in that the catalogue does not hold.
 */
export function StudiesFields({
  universityId,
  majorId,
  onUniversityChange,
  onMajorChange,
  me,
  description,
}: StudiesFieldsProps) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  const locale = languageOf(intl);
  const universities = useUniversities();
  const majors = useMajors(universityId === "" ? null : universityId);

  const universityOptions = held(
    (universities.data ?? []).map((university) => ({
      value: university.id,
      label: nameIn(locale, university),
      keywords: [otherName(locale, university)],
    })),
    universityId,
    me.university,
  );
  const majorOptions = held(
    (majors.data ?? []).map((major) => {
      const faculty =
        locale === "ar"
          ? (major.faculty_ar ?? major.faculty_en)
          : (major.faculty_en ?? major.faculty_ar);
      return {
        value: major.id,
        label: nameIn(locale, major),
        description: faculty ?? undefined,
        keywords: [otherName(locale, major)],
      };
    }),
    majorId,
    me.major,
  );

  const failed = (retry: () => void) => (
    <div className="eulen-studies-fields-failed" role="alert">
      <span>{t("settings.profile.catalogue.failed")}</span>
      <Button variant="outline" size="sm" onClick={retry}>
        {t("settings.profile.catalogue.retry")}
      </Button>
    </div>
  );

  const universityLabel = t("settings.profile.university");
  const majorLabel = t("settings.profile.major");
  const universityHint = universities.isPending
    ? t("settings.profile.catalogue.loading")
    : universities.data?.length === 0
      ? t("settings.profile.university.unlisted")
      : undefined;
  const majorHint =
    universityId === ""
      ? t("settings.profile.major.first")
      : majors.isPending
        ? t("settings.profile.catalogue.loading")
        : majors.data?.length === 0
          ? t("settings.profile.major.unlisted")
          : undefined;

  return (
    <div className="eulen-studies-fields">
      <Combobox
        label={universityLabel}
        options={universityOptions}
        value={universityId === "" ? null : universityId}
        onValueChange={(id) => onUniversityChange(id ?? "")}
        placeholder={t("settings.profile.university.search")}
        empty={t("settings.profile.university.none")}
        clearLabel={t("settings.profile.clear", { field: universityLabel })}
        {...(universityHint === undefined ? {} : { description: universityHint })}
      />
      {universities.isError && universities.data === undefined
        ? failed(() => void universities.refetch())
        : null}
      <Combobox
        label={majorLabel}
        options={majorOptions}
        value={majorId === "" ? null : majorId}
        onValueChange={(id) => onMajorChange(id ?? "")}
        placeholder={t("settings.profile.major.search")}
        empty={t("settings.profile.major.none")}
        clearLabel={t("settings.profile.clear", { field: majorLabel })}
        disabled={universityId === ""}
        {...(majorHint === undefined ? {} : { description: majorHint })}
      />
      {majors.isError && majors.data === undefined ? failed(() => void majors.refetch()) : null}
      <p className="eulen-studies-fields-why" dir="auto">
        {description}
      </p>
    </div>
  );
}
