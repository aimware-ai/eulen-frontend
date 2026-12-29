import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import { Announcement } from "../../../src/components/announcement";
import { Button } from "../../../src/components/button";
import "../../../src/features/announcements/announcement-slot.css";
import { TYPING_FIELD_PROPS } from "../../../src/lib/sound/sound";
import { ActForm } from "../components/act-form";
import { useAnnounce } from "../components/announce";
import { PerchedEulen } from "../components/perch";
import { Record, type RecordEntry } from "../components/record";
import { Loading, Problem } from "../components/states";
import { useDates } from "../lib/dates";
import { announcementsQuery, publish, withdraw } from "../lib/queries";
import type { Notice } from "../lib/schemas";
import { useT } from "../lib/t";
import "./announcements.css";

/** The API's bounds on a notice's words (eulen-backend `eulen/retention/admin.py`). */
const TITLE_LIMIT = 120;
const BODY_LIMIT = 300;
/** The count is worth saying once a page is most of the way there. */
const NEAR = 0.8;

const LANGUAGES = ["en", "ar"] as const;
type Language = (typeof LANGUAGES)[number];
type Words = Record<Language, { title: string; body: string }>;
const BLANK: Words = { en: { title: "", body: "" }, ar: { title: "", body: "" } };

/**
 * What everyone sees when they open Eulen (docs/design/56-admin.md §7): what is showing now, then a
 * spread to write the next notice on, English on one page and Arabic on the facing one, then the past.
 */
export function Announcements() {
  const t = useT();
  const announce = useAnnounce();
  const queryClient = useQueryClient();
  const notices = useQuery(announcementsQuery);
  const showing = useRef<HTMLHeadingElement>(null);
  // Each published notice leaves a clean spread behind it.
  const [turn, setTurn] = useState(0);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);

  if (notices.data === undefined) {
    return notices.isError ? (
      <Problem error={notices.error} onRetry={() => void notices.refetch()} />
    ) : (
      <Loading label="notices.loading" />
    );
  }
  const live = notices.data.filter((notice) => notice.withdrawn_at === null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: announcementsQuery.queryKey });
  const settle = (words: string) => {
    announce(words);
    requestAnimationFrame(() => showing.current?.focus({ preventScroll: true }));
  };

  return (
    <div className="admin-notices">
      <Spread
        key={turn}
        onPublished={async (notice) => {
          queryClient.setQueryData(announcementsQuery.queryKey, (known) => [
            notice,
            ...(known ?? []),
          ]);
          await refresh();
        }}
        onClose={() => {
          setTurn((now) => now + 1);
          settle(t("publish.done"));
          showing.current?.scrollIntoView({ block: "nearest" });
        }}
      />

      <section className="admin-showing" aria-labelledby="admin-showing">
        <h2 id="admin-showing" ref={showing} tabIndex={-1}>
          {t("notices.showing", { count: live.length })}
        </h2>
        {live.map((notice) => (
          <Live
            key={notice.announcement_id}
            notice={notice}
            withdrawing={withdrawing === notice.announcement_id}
            onWithdraw={() => setWithdrawing(notice.announcement_id)}
            onClose={async (reason) => {
              await withdraw(notice.announcement_id, reason);
              await refresh();
            }}
            onDone={(done) => {
              setWithdrawing(null);
              if (done) settle(t("withdraw.done", { title: notice.title_en }));
            }}
          />
        ))}
      </section>

      {notices.data.length === 0 ? null : <Past notices={notices.data} />}
    </div>
  );
}

/** The two facing pages, and Eulen at the fold. */
function Spread({
  onPublished,
  onClose,
}: {
  onPublished: (notice: Notice) => Promise<void>;
  onClose: () => void;
}) {
  const t = useT();
  const [words, setWords] = useState(BLANK);
  const [checked, setChecked] = useState(false);
  const pages = useRef<HTMLDivElement>(null);
  const write = (language: Language, part: "title" | "body") => (value: string) =>
    setWords((now) => ({ ...now, [language]: { ...now[language], [part]: value } }));

  const missing = (language: Language, part: "title" | "body"): string | undefined => {
    if (!checked || words[language][part].trim() !== "") return undefined;
    if (part === "title") return t(`publish.${language}.titleMissing`);
    // A description is optional, but nobody gets half of one.
    const other = language === "en" ? "ar" : "en";
    return words[other].body.trim() === "" ? undefined : t(`publish.${language}.bodyMissing`);
  };

  return (
    <ActForm
      title={t("publish.title")}
      headingLevel={2}
      note={t("publish.note")}
      submitLabel={t("publish.submit")}
      pendingLabel={t("publish.pending")}
      resident
      check={() => {
        setChecked(true);
        const { en, ar } = words;
        const ready =
          en.title.trim() !== "" &&
          ar.title.trim() !== "" &&
          (en.body.trim() === "") === (ar.body.trim() === "");
        if (!ready) {
          requestAnimationFrame(() =>
            pages.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
          );
        }
        return ready;
      }}
      act={async (evidence) => {
        const { en, ar } = words;
        const notice = await publish({
          title_en: en.title.trim(),
          title_ar: ar.title.trim(),
          body_en: en.body.trim() || null,
          body_ar: ar.body.trim() || null,
          evidence,
        });
        await onPublished(notice);
      }}
      onClose={onClose}
    >
      <div ref={pages} className="admin-spread">
        <div className="admin-spread-perch">
          <PerchedEulen size="medium" />
        </div>
        {LANGUAGES.map((language) => (
          <div
            key={language}
            className="admin-page"
            lang={language}
            dir={language === "ar" ? "rtl" : "ltr"}
          >
            <PageField
              kind="title"
              label={t(`publish.${language}.title`)}
              placeholder={t(`publish.${language}.titlePlaceholder`)}
              value={words[language].title}
              limit={TITLE_LIMIT}
              error={missing(language, "title")}
              onValueChange={write(language, "title")}
            />
            <PageField
              kind="body"
              label={t(`publish.${language}.body`)}
              placeholder={t(`publish.${language}.bodyPlaceholder`)}
              value={words[language].body}
              limit={BODY_LIMIT}
              error={missing(language, "body")}
              onValueChange={write(language, "body")}
            />
          </div>
        ))}
      </div>
    </ActForm>
  );
}

/** Words written straight on the page, at the size they are read: the page grows with them. */
function PageField({
  kind,
  label,
  placeholder,
  value,
  limit,
  error,
  onValueChange,
}: {
  kind: "title" | "body";
  label: string;
  placeholder: string;
  value: string;
  limit: number;
  error: string | undefined;
  onValueChange: (value: string) => void;
}) {
  const t = useT();
  const noteId = useId();
  const near = value.length >= limit * NEAR;
  return (
    <div className="admin-page-part" data-kind={kind}>
      {/* The same words in the same type, unseen, give the field its height. */}
      <div className="admin-page-grow" data-words={`${value === "" ? placeholder : value} `}>
        <textarea
          aria-label={label}
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={error === undefined && !near ? undefined : noteId}
          placeholder={placeholder}
          rows={1}
          maxLength={limit}
          value={value}
          {...TYPING_FIELD_PROPS}
          // One sentence, never two paragraphs: a line break here would only be a space where it is read.
          onChange={(event) => onValueChange(event.target.value.replaceAll(/\s*\n\s*/g, " "))}
        />
      </div>
      {error === undefined && !near ? null : (
        <p
          id={noteId}
          lang="en"
          dir="ltr"
          className="admin-page-note"
          data-error={error === undefined ? undefined : ""}
        >
          {error ?? t("publish.left", { count: limit - value.length })}
        </p>
      )}
    </div>
  );
}

/** One notice as people see it, in both languages, with who published it and why. */
function Live({
  notice,
  withdrawing,
  onWithdraw,
  onClose,
  onDone,
}: {
  notice: Notice;
  withdrawing: boolean;
  onWithdraw: () => void;
  onClose: (reason: string) => Promise<void>;
  onDone: (done: boolean) => void;
}) {
  const t = useT();
  const dates = useDates();
  const sides = [
    { language: "en", title: notice.title_en, body: notice.body_en },
    { language: "ar", title: notice.title_ar, body: notice.body_ar },
  ] as const;
  return (
    <article className="admin-live">
      <div className="admin-live-cards">
        {sides.map(({ language, title, body }) => {
          const words = (text: string) => (
            <span
              className="eulen-announcement-words"
              lang={language}
              dir={language === "ar" ? "rtl" : "ltr"}
            >
              {text}
            </span>
          );
          return (
            // The whole card in its language's direction, as the people it is written for see it.
            <div key={language} lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
              <Announcement
                title={words(title)}
                {...(body === null ? {} : { description: words(body) })}
                dismissible={false}
              />
            </div>
          );
        })}
      </div>
      <div className="admin-live-foot" hidden={withdrawing}>
        <p>
          {t("notices.since", { who: notice.published_by, day: dates.day(notice.published_at) })}
        </p>
        <Button variant="outline" onClick={onWithdraw}>
          {t("withdraw.open")}
        </Button>
      </div>
      {withdrawing ? (
        <ActForm
          title={t("withdraw.title")}
          note={t("withdraw.note")}
          submitLabel={t("withdraw.submit")}
          pendingLabel={t("withdraw.pending")}
          destructive
          act={onClose}
          onClose={onDone}
        />
      ) : null}
    </article>
  );
}

function Past({ notices }: { notices: readonly Notice[] }) {
  const t = useT();
  const entries: RecordEntry[] = notices.flatMap((notice) => [
    {
      id: notice.announcement_id,
      at: notice.published_at,
      text: t("record.notice.published", { who: notice.published_by, title: notice.title_en }),
      reason: notice.publication_evidence,
    },
    ...(notice.withdrawn_at === null
      ? []
      : [
          {
            id: `${notice.announcement_id}-withdrawn`,
            at: notice.withdrawn_at,
            text: t("record.notice.withdrawn", {
              who: notice.withdrawn_by ?? "",
              title: notice.title_en,
            }),
            reason: notice.withdrawal_evidence,
          },
        ]),
  ]);
  return <Record entries={entries} />;
}
