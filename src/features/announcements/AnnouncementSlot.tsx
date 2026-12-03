import { useEffect, useState } from "react";
import { Announcement, type AnnouncementProps } from "../../components/announcement";
import type { Announcement as OpenAnnouncement } from "./api";
import { useDismissAnnouncement, useOpenAnnouncements } from "./useAnnouncements";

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
 * - **First render.** A notice already known when the slot mounts is simply there; one that arrives
 *   after the page has drawn opens with the card's opening motion, so the content below moves rather
 *   than jumps.
 */
export function AnnouncementSlot(props: AnnouncementSlotProps) {
  const open = useOpenAnnouncements();
  const dismiss = useDismissAnnouncement();
  // The notice this visit shows, chosen once: `undefined` until the backend has answered, `null` when
  // nothing was open. Kept as a whole, so its words stay on the card while it closes.
  const [shown, setShown] = useState<OpenAnnouncement | null | undefined>(() =>
    open === undefined ? undefined : (open[0] ?? null),
  );
  const [arrivedAfterMount] = useState(open === undefined);
  if (shown === undefined && open !== undefined) setShown(open[0] ?? null);

  if (shown === undefined || shown === null) return null;
  return (
    <ShownAnnouncement
      {...props}
      announcement={shown}
      isOpen={open?.some((announcement) => announcement.id === shown.id) ?? false}
      entering={arrivedAfterMount}
      onClose={() => dismiss(shown.id)}
    />
  );
}

function ShownAnnouncement({
  announcement,
  isOpen,
  entering,
  onClose,
  ...props
}: AnnouncementSlotProps & {
  announcement: OpenAnnouncement;
  isOpen: boolean;
  entering: boolean;
  onClose: () => void;
}) {
  // A notice that arrives after the page has drawn starts from its closed drawing for a frame, so the
  // card has somewhere to open from (`Announcement`'s opening motion).
  const [revealed, setRevealed] = useState(!entering);
  useEffect(() => {
    if (revealed) return undefined;
    const frame = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(frame);
  }, [revealed]);

  return (
    <Announcement
      {...props}
      // The words are in the account's language, which can differ from the interface's; the card's own
      // close button stays in the interface's.
      title={<span lang={announcement.language}>{announcement.title}</span>}
      {...(announcement.body === null
        ? {}
        : { description: <span lang={announcement.language}>{announcement.body}</span> })}
      open={revealed && isOpen}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    />
  );
}
