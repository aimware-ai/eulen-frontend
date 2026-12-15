import { useState } from "react";
import { Announcement, type AnnouncementProps } from "../../components/announcement";
import type { Announcement as OpenAnnouncement } from "./api";
import { useDismissAnnouncement, useOpenAnnouncements } from "./useAnnouncements";
import "./announcement-slot.css";

export type AnnouncementSlotProps = Pick<
  AnnouncementProps,
  "size" | "variant" | "floating" | "role" | "className"
>;

/**
 * Where the app shows announcements: the newest one the backend reports open, in an `Announcement`
 * card, until the student closes it (`components/Announcement.md` §Remembering a dismissal, D28).
 *
 * - **Nothing is drawn until the backend has answered**, and then only what it reports open, so a notice
 *   closed on another device never appears here, not even for a frame.
 * - **One notice per visit.** The slot picks the newest when the answer arrives and keeps it; closing
 *   it does not bring the next one in on its heels, so a closed card is never replaced by another
 *   under the student's pointer. The next one shows the next time the slot mounts.
 * - **Closing plays at once and is written in the background** (`useDismissAnnouncement`). Focus moves
 *   as the card's own close does. If the backend later stops reporting the notice open (closed on
 *   another device, or withdrawn), the card closes the same way.
 * - **Appearing.** The notice is simply there when the backend's answer arrives, as an announcement
 *   present when the page loads is (`Announcement.md` §Motion, first render): it has no entrance.
 */
/** Arabic is written right to left; every other language the backend sends, left to right. */
function directionOf(language: OpenAnnouncement["language"]): "rtl" | "ltr" {
  return language === "ar" ? "rtl" : "ltr";
}

/**
 * The notice's words, in the account's language, which can differ from the interface's (an Arabic
 * notice in the English interface, or the reverse). Their direction is set from that language, which
 * the backend states, rather than guessed from the first letter, since a notice may open with a name or
 * a number written the other way; and they are isolated, as a block of their own, so they read and
 * align in their own direction without reordering anything around them (CLAUDE.md §5). The card's close
 * button stays in the interface's language and direction.
 */
function Words({ announcement, children }: { announcement: OpenAnnouncement; children: string }) {
  return (
    <span
      className="eulen-announcement-words"
      lang={announcement.language}
      dir={directionOf(announcement.language)}
    >
      {children}
    </span>
  );
}

export function AnnouncementSlot(props: AnnouncementSlotProps) {
  const open = useOpenAnnouncements();
  const dismiss = useDismissAnnouncement();
  // The notice this visit shows, chosen once: `undefined` until the backend has answered, `null` when
  // nothing was open. Kept as a whole, so its words stay on the card while it closes.
  const [shown, setShown] = useState<OpenAnnouncement | null | undefined>(() =>
    open === undefined ? undefined : (open[0] ?? null),
  );
  if (shown === undefined && open !== undefined) setShown(open[0] ?? null);

  if (shown === undefined || shown === null) return null;
  return (
    <Announcement
      {...props}
      title={<Words announcement={shown}>{shown.title}</Words>}
      {...(shown.body === null
        ? {}
        : { description: <Words announcement={shown}>{shown.body}</Words> })}
      open={open?.some((announcement) => announcement.id === shown.id) ?? false}
      onOpenChange={(next) => {
        if (!next) dismiss(shown.id);
      }}
    />
  );
}
