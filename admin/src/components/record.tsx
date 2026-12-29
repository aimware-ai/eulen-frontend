import { useState } from "react";
import { Button } from "../../../src/components/button";
import { useDates } from "../lib/dates";
import { useT } from "../lib/t";
import "./record.css";

/** One thing that happened, as a sentence, and the reason someone wrote for it. */
export interface RecordEntry {
  id: string;
  at: string;
  text: string;
  reason?: string | null;
}

const SHOWN_AT_FIRST = 8;

/**
 * What happened, newest first (docs/design/56-admin.md §4): each entry a sentence, with the reason in
 * the words it was given in. The first few are shown, and the rest a press away.
 */
export function Record({ entries }: { entries: readonly RecordEntry[] }) {
  const t = useT();
  const dates = useDates();
  const [all, setAll] = useState(false);
  const sorted = entries.toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const shown = all ? sorted : sorted.slice(0, SHOWN_AT_FIRST);
  return (
    <section className="admin-record" aria-labelledby="admin-record">
      <h2 id="admin-record" className="admin-record-title">
        {t("record.title")}
      </h2>
      <ol className="admin-record-list">
        {shown.map((entry) => (
          <li key={entry.id} className="admin-record-entry">
            <time className="admin-record-day" dateTime={entry.at} title={dates.moment(entry.at)}>
              {dates.short(entry.at)}
            </time>
            <div className="admin-record-words">
              <p>{entry.text}</p>
              {entry.reason ? <blockquote dir="auto">{entry.reason}</blockquote> : null}
            </div>
          </li>
        ))}
      </ol>
      {sorted.length > shown.length ? (
        <Button variant="ghost" className="admin-record-more" onClick={() => setAll(true)}>
          {t("record.all", { count: sorted.length })}
        </Button>
      ) : null}
    </section>
  );
}
