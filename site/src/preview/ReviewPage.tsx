import { useParams } from "@tanstack/react-router";
import { useEffect, useId, useSyncExternalStore } from "react";
import { localeOf, SITE_LOCALES, type SiteLocale } from "../locales";
import { SiteFooter } from "../components/site-footer/SiteFooter";
import { SiteHero } from "../components/site-hero/SiteHero";
import { Moments } from "../components/moments/Moments";
import { ScrollPathScope } from "../components/scroll-path/ScrollPath";
import { Action } from "../components/action/Action";
import { AfterMoments } from "../components/home/Sections";
import { SiteHeader } from "../components/site-header/SiteHeader";
import { footerWords } from "./footer-words";
import { headerWords } from "./header-words";
import { HOME_WORDS } from "./home-words";
import { MOMENTS_WORDS } from "./moments-words";
import {
  ConversationShowcase,
  type ShowcaseWords,
} from "../components/hero-conversation/ConversationShowcase";
import "./review.css";
import { appLink } from "../app-links";

/*
 * The design review page (development server only; routes/{-$locale}/preview.tsx). Its words are the
 * review's own: the hero's are names of what goes there, since the site's copy is not written yet, and
 * the footer's are the links' working labels (footer-words.ts).
 */

/** Each language by its own name, as a link to it reads in either language. */
const OTHER_LANGUAGE: Record<SiteLocale, string> = { en: "English", ar: "العربية" };

interface Words {
  review: string;
  note: string;
  language: string;
  contrast: string;
  motion: string;
  device: string;
  standard: string;
  more: string;
  reduced: string;
  headline: string;
  sentence: string;
  primary: string;
  secondary: string;
  showcase: ShowcaseWords;
}

const WORDS: Record<SiteLocale, Words> = {
  en: {
    review: "Design review: the hero and the footer",
    note: "The hero's words name what goes there; the site's copy is not written yet.",
    language: "Language",
    contrast: "Contrast",
    motion: "Motion",
    device: "Device",
    standard: "Standard",
    more: "More",
    reduced: "Reduced",
    headline: "Headline, in one or two lines",
    sentence: "A supporting sentence: what Eulen does for a student, in plain words.",
    primary: "Primary action",
    secondary: "Secondary action",
    showcase: {
      label: "Eulen answering a student's question",
      pause: "Pause the conversation",
      play: "Play the conversation",
      replay: "Play the conversation again",
      student: "The student asks:",
      eulen: "Eulen answers:",
    },
  },
  ar: {
    review: "مراجعة التصميم: الواجهة الأولى والتذييل",
    note: "كلمات الواجهة الأولى تسمّي ما يوضع فيها؛ نصوص الموقع لم تُكتب بعد.",
    language: "اللغة",
    contrast: "التباين",
    motion: "الحركة",
    device: "حسب الجهاز",
    standard: "عادي",
    more: "أعلى",
    reduced: "مخفّفة",
    headline: "العنوان، في سطر أو سطرين",
    sentence: "جملة داعمة: ما يقدّمه Eulen للطالب، بكلمات بسيطة.",
    primary: "الإجراء الأساسي",
    secondary: "الإجراء الثانوي",
    showcase: {
      label: "Eulen يجيب عن سؤال طالب",
      pause: "إيقاف المحادثة مؤقتًا",
      play: "تشغيل المحادثة",
      replay: "إعادة تشغيل المحادثة",
      student: "يسأل الطالب:",
      eulen: "يجيب Eulen:",
    },
  },
};

const CONTRASTS = ["standard", "more", "device"] as const;
const MOTIONS = ["device", "reduced"] as const;
type Contrast = (typeof CONTRASTS)[number];
type Motion = (typeof MOTIONS)[number];

/** The review's settings, written on <html> as the app writes its own (tokens-color.css). */
function applySettings(contrast: Contrast, motion: Motion) {
  const root = document.documentElement;
  if (contrast === "device") delete root.dataset.contrast;
  else root.dataset.contrast = contrast;
  if (motion === "reduced") root.dataset.reduceMotion = "";
  else delete root.dataset.reduceMotion;
}

/*
 * The settings live in the address, so a review can be shared and reopened as it was. The server knows
 * no address's query, so it renders the defaults, and the browser takes the address's over after
 * hydration.
 */
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

function readSearch(): string {
  return window.location.search;
}

function setSetting(name: string, value: string) {
  const url = new URL(window.location.href);
  url.searchParams.set(name, value);
  window.history.replaceState(window.history.state, "", url);
  for (const listener of listeners) listener();
}

function setting<T extends string>(
  search: string,
  name: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const value = new URLSearchParams(search).get(name);
  return allowed.find((option) => option === value) ?? fallback;
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="review-choice">
      <legend className="review-choice-label">{label}</legend>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="review-choice-option"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}

export function ReviewPage() {
  const params = useParams({ strict: false });
  const locale = localeOf(params.locale) ?? "en";
  const words = WORDS[locale];
  const heading = useId();
  const search = useSyncExternalStore(subscribe, readSearch, () => "");
  const contrast: Contrast = setting(search, "contrast", CONTRASTS, "standard");
  const motion: Motion = setting(search, "motion", MOTIONS, "device");

  useEffect(() => {
    applySettings(contrast, motion);
  }, [contrast, motion]);

  const other: SiteLocale = locale === "en" ? "ar" : "en";
  const otherHref = `${other === "ar" ? "/ar/preview" : "/preview"}${search}`;
  // Home is drawn here until it has its own page: the header's moments and demonstration lead back here.
  const home = locale === "ar" ? "/ar/preview" : "/preview";

  return (
    <div className="review">
      <div className="review-bar">
        <p className="review-title">{words.review}</p>
        <p className="review-note">{words.note}</p>
        <div className="review-choices">
          <fieldset className="review-choice">
            <legend className="review-choice-label">{words.language}</legend>
            <a className="review-choice-option" href={otherHref} lang={SITE_LOCALES[other].lang}>
              {OTHER_LANGUAGE[other]}
            </a>
          </fieldset>
          <Choice
            label={words.contrast}
            value={contrast}
            onChange={(value) => setSetting("contrast", value)}
            options={[
              { value: "standard", label: words.standard },
              { value: "more", label: words.more },
              { value: "device", label: words.device },
            ]}
          />
          <Choice
            label={words.motion}
            value={motion}
            onChange={(value) => setSetting("motion", value)}
            options={[
              { value: "device", label: words.device },
              { value: "reduced", label: words.reduced },
            ]}
          />
        </div>
      </div>

      <SiteHeader
        locale={locale}
        words={headerWords(locale, home, MOMENTS_WORDS[locale])}
        home={home}
        main="main"
      />

      <main id="main" tabIndex={-1}>
        <ScrollPathScope>
          <SiteHero
            labelledBy={heading}
            showcase={<ConversationShowcase locale={locale} words={words.showcase} />}
          >
            <h1 id={heading} className="review-headline">
              {words.headline}
            </h1>
            <p className="review-sentence">{words.sentence}</p>
            <div className="review-actions">
              <Action variant="primary" href={appLink("/sign-up", locale)}>
                {words.primary}
              </Action>
              <Action variant="outline" href={locale === "ar" ? "/ar/pricing" : "/pricing"}>
                {words.secondary}
              </Action>
            </div>
          </SiteHero>
          <Moments locale={locale} words={MOMENTS_WORDS[locale]} />
        </ScrollPathScope>
        <AfterMoments
          locale={locale}
          words={HOME_WORDS[locale]}
          apiOrigin={import.meta.env.VITE_API_URL}
          links={{
            pricing: locale === "ar" ? "/ar/pricing" : "/pricing",
            privacy: locale === "ar" ? "/ar/privacy-and-security" : "/privacy-and-security",
            institutions: locale === "ar" ? "/ar/institutions" : "/institutions",
            signUp: appLink("/sign-up", locale),
            signIn: appLink("/sign-in", locale),
          }}
        />
      </main>

      <SiteFooter {...footerWords(locale, otherHref)} />
    </div>
  );
}
