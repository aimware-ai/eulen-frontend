import { useEffect, useState, useSyncExternalStore } from "react";
import { useIntl } from "react-intl";
import { I18nProvider } from "../lib/i18n/I18nProvider";
import { LOCALES, type Locale } from "../lib/i18n/locales";
import {
  deviceSoundsEnabled,
  setDeviceSoundsEnabled,
  subscribeSoundPreference,
} from "../lib/sound/preference";
import { SoundProvider } from "../lib/sound/sound";
import { Toaster } from "../components/toast/Toaster";
import { toast } from "../components/toast/toast";
import "../styles/fonts.css";
import "../styles/tokens.css";
import "./preview.css";

/** How long the preview's simulated work takes, so the pending state can be seen. */
const SIMULATED_WORK_MS = 1600;
/** The repeated failure shares one id, so showing it again updates the same toast (D9). */
const FAILED_EXPORT_TOAST_ID = "preview-failed-export";

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function Scenarios() {
  const intl = useIntl();
  const t = (id: string) => intl.formatMessage({ id });

  // Exports make sound when they finish or fail (15-sound.md §4).
  async function exportSummary() {
    const id = toast.pending(t("demo.export.pending"));
    await wait(SIMULATED_WORK_MS);
    toast.update(id, {
      status: "success",
      title: t("demo.export.success"),
      description: t("demo.export.successDescription"),
    });
  }

  async function exportThatFails() {
    toast.pending({ id: FAILED_EXPORT_TOAST_ID, title: t("demo.export.pending") });
    await wait(SIMULATED_WORK_MS);
    toast.update(FAILED_EXPORT_TOAST_ID, {
      status: "failure",
      title: t("demo.export.failure"),
      description: t("demo.export.failureDescription"),
      referenceId: crypto.randomUUID(),
      action: { label: t("demo.export.retry"), onAction: () => void retryExport() },
    });
  }

  async function retryExport() {
    toast.update(FAILED_EXPORT_TOAST_ID, { status: "pending", title: t("demo.export.pending") });
    await wait(SIMULATED_WORK_MS);
    toast.update(FAILED_EXPORT_TOAST_ID, {
      status: "success",
      title: t("demo.export.success"),
      description: t("demo.export.successDescription"),
    });
  }

  // Saving notes is a quick action the student is watching: silent by the sound budget.
  function saveNotes() {
    void toast.promise(wait(SIMULATED_WORK_MS), {
      pending: { title: t("demo.notes.pending"), sound: "silent" },
      success: () => ({ title: t("demo.notes.success") }),
      failure: () => ({ title: t("demo.notes.failure") }),
    });
  }

  return (
    <section className="preview-group" aria-labelledby="preview-scenarios">
      <h2 id="preview-scenarios">{t("preview.scenarios")}</h2>
      <div className="preview-buttons">
        <button type="button" onClick={() => toast(t("demo.linkCopied"))}>
          {t("preview.idle")}
        </button>
        <button type="button" onClick={() => void exportSummary()}>
          {t("preview.export")}
        </button>
        <button type="button" onClick={() => void exportThatFails()}>
          {t("preview.exportFails")}
        </button>
        <button type="button" onClick={saveNotes}>
          {t("preview.promise")}
        </button>
        <button type="button" onClick={() => toast.dismiss()}>
          {t("preview.dismissAll")}
        </button>
      </div>
      <p className="preview-note">{t("preview.note")}</p>
    </section>
  );
}

/** The four approved appearances (06-color.md): light (Ivory) or dark, each with standard or high contrast. */
type Appearance = "light" | "dark";
type Contrast = "standard" | "more";

interface SettingsProps {
  locale: Locale;
  onLocale: (locale: Locale) => void;
  appearance: Appearance;
  onAppearance: (appearance: Appearance) => void;
  contrast: Contrast;
  onContrast: (contrast: Contrast) => void;
  reduced: boolean;
  onReduced: (reduced: boolean) => void;
}

function Settings({
  locale,
  onLocale,
  appearance,
  onAppearance,
  contrast,
  onContrast,
  reduced,
  onReduced,
}: SettingsProps) {
  const intl = useIntl();
  const t = (id: string) => intl.formatMessage({ id });
  const sounds = useSyncExternalStore(subscribeSoundPreference, deviceSoundsEnabled);
  return (
    <section className="preview-group" aria-labelledby="preview-controls">
      <h2 id="preview-controls">{t("preview.controls")}</h2>
      <div className="preview-settings">
        <fieldset>
          <legend>{t("preview.language")}</legend>
          <button
            type="button"
            aria-pressed={locale === "en"}
            lang="en"
            onClick={() => onLocale("en")}
          >
            {t("preview.language.en")}
          </button>
          <button
            type="button"
            aria-pressed={locale === "ar"}
            lang="ar"
            onClick={() => onLocale("ar")}
          >
            {t("preview.language.ar")}
          </button>
        </fieldset>
        <fieldset>
          <legend>{t("preview.appearance")}</legend>
          <button
            type="button"
            aria-pressed={appearance === "light"}
            onClick={() => onAppearance("light")}
          >
            {t("preview.appearance.light")}
          </button>
          <button
            type="button"
            aria-pressed={appearance === "dark"}
            onClick={() => onAppearance("dark")}
          >
            {t("preview.appearance.dark")}
          </button>
        </fieldset>
        <fieldset>
          <legend>{t("preview.contrast")}</legend>
          <button
            type="button"
            aria-pressed={contrast === "standard"}
            onClick={() => onContrast("standard")}
          >
            {t("preview.contrast.standard")}
          </button>
          <button
            type="button"
            aria-pressed={contrast === "more"}
            onClick={() => onContrast("more")}
          >
            {t("preview.contrast.more")}
          </button>
        </fieldset>
        <fieldset>
          <legend>{t("preview.motion")}</legend>
          <button type="button" aria-pressed={!reduced} onClick={() => onReduced(false)}>
            {t("preview.motion.full")}
          </button>
          <button type="button" aria-pressed={reduced} onClick={() => onReduced(true)}>
            {t("preview.motion.reduced")}
          </button>
        </fieldset>
        <fieldset>
          <legend>{t("preview.sounds")}</legend>
          <button type="button" aria-pressed={sounds} onClick={() => setDeviceSoundsEnabled(true)}>
            {t("preview.sounds.on")}
          </button>
          <button
            type="button"
            aria-pressed={!sounds}
            onClick={() => setDeviceSoundsEnabled(false)}
          >
            {t("preview.sounds.off")}
          </button>
        </fieldset>
      </div>
    </section>
  );
}

function PreviewHeader() {
  const intl = useIntl();
  return (
    <header className="preview-header">
      <h1>{intl.formatMessage({ id: "preview.title" })}</h1>
      <p>{intl.formatMessage({ id: "preview.intro" })}</p>
    </header>
  );
}

/** The design preview for the Toast component (founder instruction, 2026-11-29). */
export function ToastPreview() {
  const [locale, setLocale] = useState<Locale>("en");
  // The preview opens in light (Ivory) whatever the device prefers, so it always starts from the
  // approved identity; the controls switch it explicitly.
  const [appearance, setAppearance] = useState<Appearance>("light");
  const [contrast, setContrast] = useState<Contrast>("standard");
  const [reduced, setReduced] = useState(false);

  // The toast stack renders in a portal on <body>, so language, direction, appearance, contrast and
  // the reduce-motion setting are set on <html>, as the app will do (FRONTEND_TECH_STACK.md §5.1,
  // 06-color.md, 09-motion.md §5).
  useEffect(() => {
    const root = document.documentElement;
    root.lang = LOCALES[locale].lang;
    root.dir = LOCALES[locale].dir;
    root.dataset.appearance = appearance;
    root.dataset.contrast = contrast;
    root.toggleAttribute("data-reduce-motion", reduced);
    return () => {
      root.lang = LOCALES.en.lang;
      root.dir = LOCALES.en.dir;
      delete root.dataset.appearance;
      delete root.dataset.contrast;
      root.removeAttribute("data-reduce-motion");
    };
  }, [locale, appearance, contrast, reduced]);

  return (
    <SoundProvider>
      <I18nProvider locale={locale}>
        <main className="preview">
          <PreviewHeader />
          <Settings
            locale={locale}
            onLocale={setLocale}
            appearance={appearance}
            onAppearance={setAppearance}
            contrast={contrast}
            onContrast={setContrast}
            reduced={reduced}
            onReduced={setReduced}
          />
          <Scenarios />
        </main>
        <Toaster />
      </I18nProvider>
    </SoundProvider>
  );
}
