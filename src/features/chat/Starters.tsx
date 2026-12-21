import { BookMarked, FileUp, GalleryVerticalEnd } from "lucide-react";
import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import { ActionCard } from "../../components/action-card";
import { toast } from "../../components/toast/toast";
import type { MessageId } from "../../lib/i18n/messages";
import { pickerAccept, useAttachmentCapabilities } from "../attachments";
import { useUsage } from "../capabilities";
import { useThreads } from "../conversation";
import { NEW_DRAFT, useDraftActions, useUploads } from "../drafts";
import { useMe } from "../preferences/usePreferences";
import { useRouterAnchor } from "./anchor";
import { useComposerField } from "./focus";

/**
 * Ways to start, on the new chat of a student with no conversation yet (46-courses.md §7): add their last
 * lecture for its three main ideas, have a topic from their major explained, or write three things they
 * remember as flashcards. A starter writes into the new chat's draft (a file and the words) and leaves the
 * sending to the student; nothing is spent until they press Send. What a free answer covers is said
 * plainly where it applies.
 */
export function Starters() {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  const me = useMe().data;
  const threads = useThreads();
  const usage = useUsage().data;
  const registry = useAttachmentCapabilities().data;
  const uploads = useUploads();
  const actions = useDraftActions();
  const field = useComposerField();
  const renderLink = useRouterAnchor();
  const picker = useRef<HTMLInputElement>(null);

  // Decided once, when what they have is known, so the starters never leave while being read.
  const [offered, setOffered] = useState<boolean | null>(null);
  if (offered === null && threads.data !== undefined && usage !== undefined) {
    setOffered(threads.data.pages[0]?.threads.length === 0);
  }
  if (offered !== true || me === undefined || usage === undefined) return null;

  const free = usage.free_allowance;
  // An Idle account whose one free answer is used can still write flashcards; nothing else answers.
  const answers = free === null || !free.session_used;

  /** Puts words into the new chat's draft (only if it holds none) and takes the student to it. */
  const write = (text: string) => {
    actions.update(NEW_DRAFT, (current) =>
      current.text.trim() === "" ? { ...current, text } : current,
    );
    requestAnimationFrame(() => field.current?.focus());
  };

  const major = me.major?.name ?? null;
  const note =
    free === null
      ? null
      : free.session_used
        ? t("chat.starters.freeUsed")
        : t("chat.starters.freeUnused");

  return (
    <section className="eulen-starters" aria-labelledby="eulen-starters-title">
      <h3 className="eulen-visually-hidden" id="eulen-starters-title">
        {t("chat.starters.title")}
      </h3>
      <div className="eulen-starters-cards">
        {answers ? (
          <>
            <ActionCard
              size="sm"
              preview={<FileUp strokeWidth={2} />}
              disabled={registry === undefined}
              onClick={() => picker.current?.click()}
            >
              {t("chat.starters.lecture")}
            </ActionCard>
            <ActionCard
              size="sm"
              preview={<BookMarked strokeWidth={2} />}
              onClick={() =>
                write(
                  major === null
                    ? t("chat.starters.topic.text")
                    : t("chat.starters.topic.textMajor", { major }),
                )
              }
            >
              {major === null ? t("chat.starters.topic") : t("chat.starters.topic.major")}
            </ActionCard>
          </>
        ) : null}
        <ActionCard
          size="sm"
          preview={<GalleryVerticalEnd strokeWidth={2} />}
          href="/cards/new?start=remember"
          render={renderLink}
        >
          {t("chat.starters.remember")}
        </ActionCard>
      </div>
      {note === null ? null : <p className="eulen-starters-note">{note}</p>}
      <input
        ref={picker}
        type="file"
        hidden
        accept={registry === undefined ? undefined : pickerAccept(registry.accepted)}
        onChange={(event) => {
          const chosen = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = "";
          if (chosen.length === 0) return;
          const maximum = uploads.attach(NEW_DRAFT, chosen);
          if (maximum !== null) {
            toast({
              status: "failure",
              title: intl.formatMessage({ id: "attachment.tooMany" }, { count: maximum }),
            });
            return;
          }
          write(t("chat.starters.lecture.text"));
        }}
      />
    </section>
  );
}
