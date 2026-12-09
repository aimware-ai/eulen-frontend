import { useState } from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { Button } from "../../components/button";
import type { Thread } from "../conversation";
import { useMe } from "../preferences/usePreferences";
import { useComposerField } from "./focus";
import { useThreadActions } from "./threadActions";

/**
 * An archived thread, opened from search or a link (20-chat.md §15): it reads and works as any thread
 * does, and says that it is not in the list, with Bring back for its creator, the one who may (the
 * backend's `POST /v1/threads/{id}/restore`). Once brought back, the banner leaves with the thread's new
 * record and focus goes to the composer.
 */
export function ArchivedBanner({ thread }: { thread: Thread }) {
  const intl = useIntl();
  const me = useMe().data;
  const field = useComposerField();
  const { bringBack } = useThreadActions(thread.id);
  const mine = me !== undefined && thread.creator_user_id === me.id;
  const [pending, setPending] = useState(false);
  return (
    <div className="eulen-chat-banner">
      <Banner
        tone="info"
        action={
          mine ? (
            <Button
              variant="outline"
              size="sm"
              loading={pending}
              onClick={() => {
                setPending(true);
                void bringBack(thread.id).then((done) => {
                  setPending(false);
                  if (done) field.current?.focus();
                });
              }}
            >
              {intl.formatMessage({ id: "chat.archivedThread.bringBack" })}
            </Button>
          ) : undefined
        }
      >
        {intl.formatMessage({ id: mine ? "chat.archivedThread.mine" : "chat.archivedThread" })}
      </Banner>
    </div>
  );
}
