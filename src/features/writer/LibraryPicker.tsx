import { useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { Checkbox } from "../../components/checkbox";
import { Placeholder } from "../../components/placeholder";
import { Radio, RadioGroup } from "../../components/radio";
import { SearchField } from "../../components/search-field";
import { useRouterAnchor } from "../chat/anchor";
import { useSettledQuery } from "../courses/queries";
import { type LibraryItem } from "../library/api";
import { useLibraryItems } from "../library/queries";
import { flatten } from "./queries";
import { useT } from "./words";

/** An item chosen from the Library: what is sent, and what it is called here. */
export interface LibraryChoice {
  id: string;
  title: string;
}

/**
 * Whether there is text in it to write from or be judged against: a file read, or a passage or source
 * that was kept with its text. A reference is only its details.
 */
const readable = (item: LibraryItem) =>
  item.kind !== "reference_import" &&
  (item.ingest_status === null || item.ingest_status === "ready");

function details(item: LibraryItem, retracted: string): string | undefined {
  const reference = item.reference;
  const parts = [
    item.source_retracted ? retracted : "",
    reference?.authors.slice(0, 3).join(", ") ?? "",
    reference?.year ?? "",
  ];
  return parts.filter((part) => part !== "").join(" · ") || undefined;
}

/**
 * Choosing from the Library where the Writer needs something of the student's (32-writer.md §4.10, §4.8):
 * a reference to cite, the rubric to be read against, the files a suggestion is written from. One, or
 * up to `max`; what is chosen stays listed while the search changes.
 */
export function LibraryPicker({
  from,
  label,
  searchLabel,
  value,
  onChange,
  max = 1,
  disabled = false,
  error,
}: {
  /** The student's references, or whatever in the Library has text to read. */
  from: "references" | "readable";
  /** What the list is, said to assistive technology. */
  label: string;
  searchLabel: string;
  value: readonly LibraryChoice[];
  onChange: (value: LibraryChoice[]) => void;
  max?: number;
  disabled?: boolean;
  error?: string | undefined;
}) {
  const t = useT();
  const retracted = useIntl().formatMessage({ id: "source.retracted" });
  const renderLink = useRouterAnchor();
  const [typed, setTyped] = useState("");
  const q = useSettledQuery(typed);
  const items = useLibraryItems({
    q,
    kind: from === "references" ? "references" : null,
    tag: null,
    course: null,
  });
  const found = flatten(items.data).filter((item) => from === "references" || readable(item));
  const chosen = new Set(value.map((each) => each.id));
  const rows = [
    ...value.map((each) => ({ ...each, description: undefined as string | undefined })),
    ...found
      .filter((item) => !chosen.has(item.id))
      .map((item) => ({ id: item.id, title: item.title, description: details(item, retracted) })),
  ];
  const full = value.length >= max;

  let list;
  if (items.isPending) list = <Placeholder variant="rows" count={3} />;
  else if (items.isError && items.data === undefined) {
    list = (
      <div className="eulen-writer-pick-state" role="alert">
        <p>{t("writer.pick.failed")}</p>
        <Button variant="outline" size="sm" onClick={() => void items.refetch()}>
          {t("writer.tryAgain")}
        </Button>
      </div>
    );
  } else if (rows.length === 0) {
    list = (
      <div className="eulen-writer-pick-state">
        <p>{t(q === "" ? `writer.pick.empty.${from}` : "writer.pick.none")}</p>
        {q === "" ? (
          <ButtonLink href="/library" render={renderLink} variant="outline" size="sm">
            {t("writer.pick.library")}
          </ButtonLink>
        ) : null}
      </div>
    );
  } else if (max === 1) {
    list = (
      <RadioGroup
        aria-label={label}
        value={value[0]?.id ?? null}
        disabled={disabled}
        onValueChange={(id) => {
          const row = rows.find((each) => each.id === id);
          if (row !== undefined) onChange([{ id: row.id, title: row.title }]);
        }}
      >
        {rows.map((row) => (
          <Radio
            key={row.id}
            value={row.id}
            label={<bdi>{row.title}</bdi>}
            {...(row.description === undefined
              ? {}
              : { description: <bdi>{row.description}</bdi> })}
          />
        ))}
      </RadioGroup>
    );
  } else {
    list = (
      <ul className="eulen-writer-pick-list" aria-label={label}>
        {rows.map((row) => (
          <li key={row.id}>
            <Checkbox
              label={<bdi>{row.title}</bdi>}
              checked={chosen.has(row.id)}
              disabled={disabled || (full && !chosen.has(row.id))}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...value, { id: row.id, title: row.title }]
                    : value.filter((each) => each.id !== row.id),
                )
              }
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="eulen-writer-pick">
      <SearchField
        aria-label={searchLabel}
        placeholder={searchLabel}
        value={typed}
        onValueChange={setTyped}
        disabled={disabled}
        {...(error === undefined ? {} : { error })}
      />
      <div className="eulen-writer-pick-scroll">
        {list}
        {items.isFetchNextPageError ? (
          <div className="eulen-writer-more" role="alert">
            <span>{t("writer.moreFailed")}</span>
            <Button variant="outline" size="sm" onClick={() => void items.fetchNextPage()}>
              {t("writer.tryAgain")}
            </Button>
          </div>
        ) : items.hasNextPage ? (
          <Button
            variant="ghost"
            size="sm"
            loading={items.isFetchingNextPage}
            onClick={() => void items.fetchNextPage()}
          >
            {t("writer.more")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
