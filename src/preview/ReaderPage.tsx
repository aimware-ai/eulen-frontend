import { useEffect, useState } from "react";
import { Toaster } from "../components/toast/Toaster";
import ReaderView, { type PassageTarget, type ReaderFailure } from "../features/reader/ReaderView";
import type { Locale } from "../lib/i18n/locales";
import arabic from "../../e2e/fixtures/reader/arabic.pdf?url";
import damaged from "../../e2e/fixtures/reader/damaged.pdf?url";
import lecture from "../../e2e/fixtures/reader/lecture.pdf?url";
import long from "../../e2e/fixtures/reader/long.pdf?url";
import protectedFile from "../../e2e/fixtures/reader/protected.pdf?url";
import scan from "../../e2e/fixtures/reader/scan.pdf?url";
import { PreviewI18nProvider } from "./PreviewI18n";
import "../styles/fonts.css";
import "../styles/tokens.css";
import "./playground.css";

/*
 * Demo page for the playground only: compiled out of production builds (vite.config.ts).
 */

const FILES = { lecture, arabic, long, scan, damaged, protected: protectedFile } as const;
type FileName = keyof typeof FILES;

/** The sentence the lecture's third page holds (e2e/fixtures/reader/make.ts, `CITED`). */
const CITED =
  "The efficiency of a Carnot engine depends only on the temperatures of its two reservoirs.";

function isFileName(value: string | null): value is FileName {
  return value !== null && Object.hasOwn(FILES, value);
}

interface Options {
  file: FileName;
  locale: Locale;
  mode: "page" | "panel";
  page: number;
  cite: "sentence" | "area" | null;
}

function readOptions(): Options {
  const search = new URLSearchParams(window.location.search);
  const file = search.get("file");
  const cite = search.get("cite");
  return {
    file: isFileName(file) ? file : "lecture",
    locale: search.get("lang") === "ar" ? "ar" : "en",
    mode: search.get("mode") === "panel" ? "panel" : "page",
    page: Math.max(1, Number(search.get("page") ?? "1") || 1),
    cite: cite === "sentence" || cite === "area" ? cite : null,
  };
}

function Page({ options }: { options: Options }) {
  const [data, setData] = useState<ArrayBuffer | null>(null);
  const [failure, setFailure] = useState<ReaderFailure | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  useEffect(() => {
    void fetch(FILES[options.file])
      .then((response) => response.arrayBuffer())
      .then(setData);
  }, [options.file]);
  const target: PassageTarget | null =
    options.cite === null
      ? null
      : {
          page: 3,
          // An area only: a quote the page does not hold, so the backend's rectangle is drawn.
          quote: options.cite === "sentence" ? CITED : "Words this page does not hold at all.",
          bbox: { top: 0.12, left: 0.08, width: 0.84, height: 0.1 },
        };
  return (
    <main className="pg-reader-page" data-mode={options.mode}>
      {failure === null ? null : <p data-testid="reader-failure">{failure}</p>}
      {asked === null ? null : <p data-testid="reader-asked">{asked}</p>}
      {data === null || failure !== null ? null : (
        <ReaderView
          data={data}
          title={`${options.file}.pdf`}
          mode={options.mode}
          initialPage={target?.page ?? options.page}
          target={target}
          onAsk={(passage) => setAsked(`${passage.page}: ${passage.text}`)}
          onSave={(passage) => {
            setAsked(`saved ${passage.page}: ${passage.text}`);
            return Promise.resolve(true);
          }}
          onMakeCard={(passage) => setAsked(`card ${passage.page}: ${passage.text}`)}
          quizHref={(section) => `/cards/new?pages=${section.from}-${section.to}`}
          fullHref={(at) => `/preview/reader?file=${options.file}&page=${at}`}
          newTabHref={FILES[options.file]}
          onFailed={setFailure}
        />
      )}
    </main>
  );
}

/**
 * The reader alone on a page, with the test files (e2e/fixtures/reader), for its end-to-end and visual
 * checks without a backend: `?file=`, `?lang=ar`, `?mode=panel`, `?page=`, `?cite=sentence|area`.
 */
export function ReaderPage() {
  const [options] = useState(readOptions);
  useEffect(() => {
    document.documentElement.lang = options.locale;
    document.documentElement.dir = options.locale === "ar" ? "rtl" : "ltr";
  }, [options.locale]);
  return (
    <PreviewI18nProvider locale={options.locale}>
      <Page options={options} />
      <Toaster />
    </PreviewI18nProvider>
  );
}
