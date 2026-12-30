import { LOCALES } from "../../../src/lib/i18n/locales";
import { LegalText } from "../components/legal/LegalText";
import {
  DAY_IN_FORCE,
  dayOf,
  LEGAL_DAYS,
  type LegalDay,
  type LegalPath,
  versionPath,
} from "../legal-days";
import { localePath } from "../locales";
import { VERSION_WORDS } from "./legal-common";
import { legalWords } from "./legal-versions";
import { longDate } from "./long-date";
import { SitePage, useSiteLocale } from "./SitePage";

/* The legal texts (docs/design/54-site-legal-texts.md): the text, and nothing that sells. */

/** One text: the version in force, or the one an address names, saying how it stands to the others. */
function LegalPage({ path, day }: { path: LegalPath; day?: LegalDay | undefined }) {
  const locale = useSiteLocale();
  const digits = new Intl.NumberFormat(LOCALES[locale].intlLocale);
  const words = VERSION_WORDS[locale];
  const date = (version: LegalDay) => longDate(locale, dayOf(version));
  const note = (text: string, version: LegalDay) => ({
    text: text.replace("{date}", date(version)),
    link: { label: words.read, href: localePath(locale, versionPath(path, version)) },
  });
  const current = {
    label: words.inForce,
    href: localePath(locale, path),
  };
  const shown = day ?? DAY_IN_FORCE;
  const notes =
    day === undefined || day === DAY_IN_FORCE
      ? LEGAL_DAYS.filter((version) => version !== DAY_IN_FORCE).map((version) =>
          note(version > DAY_IN_FORCE ? words.coming : words.earlier, version),
        )
      : [
          {
            text: (day > DAY_IN_FORCE ? words.notYet : words.replaced).replace("{date}", date(day)),
            link: current,
          },
        ];
  return (
    <SitePage>
      <LegalText
        words={legalWords(path, locale, shown)}
        version={date(shown)}
        notes={notes}
        number={(value) => digits.format(value)}
      />
    </SitePage>
  );
}

export const PrivacyPolicyPage = ({ day }: { day?: LegalDay }) => (
  <LegalPage path="/privacy" day={day} />
);

export const TermsPage = ({ day }: { day?: LegalDay }) => <LegalPage path="/terms" day={day} />;
