import { Play } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import type { LibraryItem, SpokenPassage } from "./api";
import { LibraryI18n } from "./LibraryI18n";
import { useLibraryItem, useTranscript } from "./queries";
import { clock } from "./time";
import { titleOf } from "./words";
import "./library.css";

/** The last passage begun by a moment: the one being said then. */
function passageAt(passages: readonly SpokenPassage[], seconds: number): number {
  let at = -1;
  for (const [index, passage] of passages.entries()) {
    if (passage.starts_at_seconds > seconds) break;
    at = index;
  }
  return at;
}

/**
 * The transcript as a video's own captions, from its player's menu: each passage until the next begins.
 * Added to the element rather than as a file, which the page's policy would have to be opened for.
 */
function useCaptions(
  media: RefObject<HTMLMediaElement | null>,
  passages: readonly SpokenPassage[] | undefined,
  label: string,
) {
  useEffect(() => {
    const video = media.current;
    if (video === null || passages === undefined || typeof VTTCue === "undefined") return undefined;
    const track = video.addTextTrack("captions", label);
    track.mode = "hidden";
    for (const [index, passage] of passages.entries()) {
      const end = passages[index + 1]?.starts_at_seconds ?? Number.MAX_SAFE_INTEGER;
      if (end > passage.starts_at_seconds) {
        track.addCue(new VTTCue(passage.starts_at_seconds, end, passage.text));
      }
    }
    // A track cannot be taken off its element: it is emptied and turned off, and another added.
    return () => {
      track.mode = "disabled";
    };
  }, [media, passages, label]);
}

/** Where the player picks up after its address was renewed. */
interface Resume {
  seconds: number;
  playing: boolean;
}

function Player({ itemId, startAt }: { itemId: string; startAt: number | null }) {
  const intl = useIntl();
  const item = useLibraryItem(itemId);
  if (item.isPending) return <Placeholder variant="lines" count={3} />;
  if (item.data === undefined || item.data.url === null) {
    return (
      <StateMessage
        tone="failure"
        title={intl.formatMessage({ id: "library.recording.failed" })}
        headingLevel={3}
        action={
          <Button variant="outline" size="sm" onClick={() => void item.refetch()}>
            {intl.formatMessage({ id: "library.tryAgain" })}
          </Button>
        }
      />
    );
  }
  return (
    <Playing
      item={item.data}
      address={item.data.url}
      renew={async () => (await item.refetch()).data?.url ?? null}
      startAt={startAt}
    />
  );
}

function Playing({
  item,
  address,
  renew,
  startAt,
}: {
  item: LibraryItem;
  address: string;
  /** Reads the item again for an address that works. */
  renew: () => Promise<string | null>;
  startAt: number | null;
}) {
  const intl = useIntl();
  const itemId = item.id;
  const transcript = useTranscript(itemId);
  const media = useRef<HTMLMediaElement>(null);
  const attach = (element: HTMLMediaElement | null) => {
    media.current = element;
  };
  const isVideo = item.mime?.startsWith("video/") === true;
  // The item is read again before its address lapses, with a new one each time. The player keeps the
  // address it started with, since a new one would start it over, until that one stops working.
  const [source, setSource] = useState(address);
  const resume = useRef<Resume | null>(null);
  const [broken, setBroken] = useState(false);

  const [now, setNow] = useState(startAt ?? 0);
  const passages = transcript.data;
  const current = passages === undefined ? -1 : passageAt(passages, now);
  const list = useRef<HTMLOListElement>(null);

  // Another moment of the same recording was asked for (another citation of it).
  const [asked, setAsked] = useState(startAt);
  if (asked !== startAt) {
    setAsked(startAt);
    if (startAt !== null) setNow(startAt);
  }
  useEffect(() => {
    const element = media.current;
    if (startAt !== null && element !== null && element.readyState > 0) {
      element.currentTime = startAt;
    }
  }, [startAt]);
  // What was cited is in sight as the transcript arrives.
  const shown = passages !== undefined;
  useEffect(() => {
    if (startAt === null || !shown) return;
    list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
  }, [startAt, shown]);

  useCaptions(
    media,
    isVideo ? passages : undefined,
    intl.formatMessage({ id: "library.transcript" }),
  );

  const play = (seconds: number) => {
    const element = media.current;
    if (element === null) return;
    element.currentTime = seconds;
    setNow(seconds);
    // Refused where the browser wants a press on the player itself: it is then at the place, paused.
    void element.play().catch(() => undefined);
  };

  const onError = () => {
    const element = media.current;
    // A second failure with nothing played between: the file itself cannot be played here.
    if (element === null || resume.current !== null) {
      setBroken(true);
      return;
    }
    resume.current = { seconds: element.currentTime || now, playing: !element.paused };
    void renew().then((next) => {
      if (next === null || next === source) setBroken(true);
      else setSource(next);
    });
  };

  const controls = {
    className: "eulen-library-player",
    src: source,
    controls: true,
    preload: "metadata",
    "aria-label": titleOf(item, intl),
    onLoadedMetadata: () => {
      const element = media.current;
      if (element === null) return;
      const from = resume.current;
      resume.current = null;
      element.currentTime = from?.seconds ?? now;
      if (from?.playing === true) void element.play().catch(() => undefined);
    },
    onTimeUpdate: () => setNow(media.current?.currentTime ?? 0),
    onError,
  } as const;

  return (
    <div className="eulen-library-recording">
      {broken ? (
        <p className="eulen-library-muted" role="alert">
          {intl.formatMessage({ id: "library.recording.unplayable" })}
        </p>
      ) : isVideo ? (
        // Its captions are added to the element from the transcript (`useCaptions`).
        // oxlint-disable-next-line jsx-a11y/media-has-caption
        <video ref={attach} playsInline {...controls} />
      ) : (
        // The transcript beside it is the text alternative.
        // oxlint-disable-next-line jsx-a11y/media-has-caption
        <audio ref={attach} {...controls} />
      )}
      <section aria-labelledby={`eulen-transcript-${itemId}`}>
        <h3 className="eulen-library-label" id={`eulen-transcript-${itemId}`}>
          {intl.formatMessage({ id: "library.transcript" })}
        </h3>
        {transcript.isPending ? <Placeholder variant="lines" count={4} /> : null}
        {transcript.isError ? (
          <div className="eulen-library-failed" role="alert">
            <p>{intl.formatMessage({ id: "library.transcript.failed" })}</p>
            <Button variant="outline" size="sm" onClick={() => void transcript.refetch()}>
              {intl.formatMessage({ id: "library.tryAgain" })}
            </Button>
          </div>
        ) : null}
        {passages !== undefined && passages.length === 0 ? (
          <p className="eulen-library-muted">
            {intl.formatMessage({ id: "library.transcript.none" })}
          </p>
        ) : null}
        {passages === undefined || passages.length === 0 ? null : (
          <ol ref={list} className="eulen-library-transcript">
            {passages.map((passage, index) => {
              const time = clock(intl, passage.starts_at_seconds);
              return (
                <li key={passage.starts_at_seconds} aria-current={index === current || undefined}>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={broken}
                    leadingIcon={<Play strokeWidth={2} className="eulen-icon-directional" />}
                    aria-label={intl.formatMessage({ id: "library.transcript.play" }, { time })}
                    onClick={() => play(passage.starts_at_seconds)}
                  >
                    {time}
                  </Button>
                  <p dir="auto">{passage.text}</p>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}

/**
 * A recording from the Library with what is said in it (26-library.md §4.3): any passage plays from where
 * it is said, and the one being said is marked. The same on the item's page and beside an answer that
 * cites it, where it opens at the moment cited.
 */
export function Recording({ itemId, startAt }: { itemId: string; startAt: number | null }) {
  return (
    <LibraryI18n>
      <Player key={itemId} itemId={itemId} startAt={startAt} />
    </LibraryI18n>
  );
}
