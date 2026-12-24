import { BookMarked } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { useIntl } from "react-intl";
import { AvatarGroup } from "../../components/avatar";
import { ThreadHeader } from "../../components/thread-header";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { isolate } from "../../lib/i18n/isolate";
import { useFileThread, useThreadDetail } from "../conversation";
import { courseLabel, languageOf } from "../courses/api";
import { useCourse } from "../courses/queries";
import { PersonAvatar } from "../people/PersonAvatar";
import { useMe } from "../preferences/usePreferences";
import { ShareModal, UnshareModal } from "../study-groups/ShareDialogs";
import { useGroupMembers, useStudyGroups } from "../study-groups/useStudyGroups";
import { RouterAnchor } from "./anchor";
import { failureToast } from "./failures";
import { useMissedOffer } from "./missed";
import type { WorkspacePlace } from "./routing";
import { useThreadActions, useThreadHandOffs } from "./threadActions";

const MissedReview = lazy(() => import("../cards/MissedReview"));

/** A shared thread's group, as an avatar group named by the group (20-chat.md §5.3). */
function Members({ groupId }: { groupId: string }) {
  const intl = useIntl();
  const groups = useStudyGroups();
  const members = useGroupMembers(groupId);
  const group = groups.data?.find((each) => each.id === groupId);
  if (members.data === undefined) return null;
  return (
    <AvatarGroup
      size="sm"
      max={4}
      aria-label={
        group === undefined
          ? intl.formatMessage({ id: "chat.members" })
          : intl.formatMessage({ id: "chat.members.named" }, { group: group.name })
      }
    >
      {members.data.map((member) => (
        <PersonAvatar key={member.user_id} person={member} showPresence={false} size="sm" />
      ))}
    </AvatarGroup>
  );
}

/** The course a conversation is filed under, as a link to its page; nothing until its name is read. */
function CourseLink({ label, courseId }: { label: string | undefined; courseId: string }) {
  const intl = useIntl();
  if (label === undefined) return null;
  const named = intl.formatMessage({ id: "chat.course.link" }, { course: isolate(label) });
  return (
    <Tooltip label={named} side="bottom">
      <RouterAnchor
        href={`/courses/${encodeURIComponent(courseId)}`}
        className="eulen-thread-course"
        aria-label={named}
      >
        <BookMarked strokeWidth={2} aria-hidden="true" />
        <span className="eulen-thread-course-name" dir="auto">
          {label}
        </span>
      </RouterAnchor>
    </Tooltip>
  );
}

/** The open thread's header: its title, a shared thread's members, and its menu for its creator. */
export function ThreadTitle({ place }: { place: WorkspacePlace & { threadId: string } }) {
  const intl = useIntl();
  const detail = useThreadDetail(place.threadId, place.branch);
  const me = useMe().data;
  const actions = useThreadActions(place.threadId);
  const handOffs = useThreadHandOffs();
  const groups = useStudyGroups().data;
  const [sharing, setSharing] = useState<"share" | "unshare" | null>(null);
  const filing = useFileThread();
  const missed = useMissedOffer(detail.data);
  const [reviewing, setReviewing] = useState(false);
  const thread = detail.data?.thread;
  const courseId = thread?.course_id ?? null;
  const course = useCourse(courseId).data;
  const label = course === undefined ? undefined : courseLabel(languageOf(intl), course);
  if (thread === undefined) {
    // The conversation says why in place; the header names what is happening meanwhile.
    return (
      <ThreadHeader
        title={intl.formatMessage({
          id: detail.isPending ? "chat.thread.opening" : "chat.thread.unavailable",
        })}
      />
    );
  }

  const creator = me !== undefined && thread.creator_user_id === me.id;
  const group =
    thread.study_group_id === null
      ? undefined
      : groups?.find((each) => each.id === thread.study_group_id);
  // Sharing (24-study-groups.md §4.6): the creator shares a private thread when they are in a group;
  // the creator or the group's owner stops sharing a shared one.
  const mayShare = creator && thread.study_group_id === null && (groups?.length ?? 0) > 0;
  const mayUnshare =
    group !== undefined && (creator || (me !== undefined && group.owner_user_id === me.id));

  // Filing is the creator's, on a conversation that is not shared (as the backend files one).
  const fileUnder = (target: string | null, named: string) => {
    filing.mutateAsync({ threadId: thread.id, course: target }).then(
      () => {
        if (target !== null) return;
        toast({
          id: `course-${thread.id}`,
          title: intl.formatMessage({ id: "chat.course.left" }, { course: isolate(named) }),
          action: {
            label: intl.formatMessage({ id: "chat.undo" }),
            onAction: () => fileUnder(courseId, named),
          },
        });
      },
      (error: unknown) =>
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.course.leaveFailed" }),
            () => fileUnder(target, named),
            `course-${thread.id}`,
          ),
        ),
    );
  };
  const mayLeaveCourse =
    creator && thread.study_group_id === null && courseId !== null && label !== undefined;

  return (
    <>
      <ThreadHeader
        title={thread.title}
        members={
          thread.study_group_id === null ? undefined : <Members groupId={thread.study_group_id} />
        }
        canManage={me !== undefined && thread.creator_user_id === me.id}
        onRename={(title) => actions.renameThread(thread.id, title)}
        onArchive={() => actions.archiveThread(thread.id)}
        onShare={mayShare ? () => setSharing("share") : undefined}
        onUnshare={mayUnshare ? () => setSharing("unshare") : undefined}
        // A task's results go to its conversation, which must be the student's own (POST /v1/tasks).
        onMakeTask={
          handOffs.makeTask === undefined || !creator
            ? undefined
            : () => handOffs.makeTask?.(thread.id)
        }
        onReviewMissed={missed.newest === null ? undefined : () => setReviewing(true)}
        course={courseId === null ? undefined : <CourseLink label={label} courseId={courseId} />}
        onLeaveCourse={
          mayLeaveCourse && label !== undefined ? () => fileUnder(null, label) : undefined
        }
      />
      {reviewing && missed.newest !== null ? (
        <Suspense fallback={null}>
          <MissedReview
            threadId={thread.id}
            newest={missed.newest}
            onClose={() => setReviewing(false)}
          />
        </Suspense>
      ) : null}
      {mayShare && groups !== undefined ? (
        <ShareModal
          open={sharing === "share"}
          onOpenChange={(open) => setSharing(open ? "share" : null)}
          threadId={thread.id}
          groups={groups}
        />
      ) : null}
      {mayUnshare ? (
        <UnshareModal
          open={sharing === "unshare"}
          onOpenChange={(open) => setSharing(open ? "unshare" : null)}
          threadId={thread.id}
          group={group}
        />
      ) : null}
    </>
  );
}
