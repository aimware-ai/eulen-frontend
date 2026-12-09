import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";

/**
 * The words of finding a conversation again (20-chat.md §15): the search page and the archived
 * conversations, in English and Arabic. Kept apart from the app's catalog, as the Library's are, so they
 * load with these pages and not with the first one (FRONTEND_TECH_STACK.md §8.1 D); the words shown
 * elsewhere (the rail's "Search", the pages' titles in the bar) stay in the app's catalog, and these
 * pages see both, merged at run time by `HistoryI18n`.
 */
const en = {
  "history.search.label": "Search conversations",
  "history.search.idle.title": "Find a conversation",
  "history.search.idle.body":
    "Search by a conversation’s title or by something said in it, archived ones included.",
  "history.search.count":
    "{count, plural, =0 {No conversations match} one {# conversation matches} other {# conversations match}}",
  "history.search.none.title": "No conversations match",
  "history.search.none.body": "Try other words, or fewer of them.",
  "history.search.tooMany": "Search with up to {max, number} words.",
  "history.search.failed": "Couldn’t search your conversations",
  "history.search.offline": "You’re offline. Searching needs a connection.",
  "history.search.results": "Conversations found",
  "history.search.archivedLink": "Archived conversations",
  "history.archived.list": "Archived conversations",
  "history.archived.empty.title": "Nothing archived",
  "history.archived.empty.body":
    "When you archive a conversation, it leaves your list and waits here until you bring it back.",
  "history.archived.failed": "Couldn’t load your archived conversations",
  "history.archived.offline": "You’re offline. What’s shown may not be up to date.",
  "history.archived.bringBack": "Bring back",
  "history.archived.bringBack.label": "Bring back {title}",
  "history.archived.badge": "Archived",
  "history.lastActive": "Last active {date}",
  "history.loadingMore": "Loading more",
  "history.moreFailed": "Couldn’t load more.",
  "history.tryAgain": "Try again",
} as const;

export type HistoryMessageId = keyof typeof en;

const ar: Record<HistoryMessageId, string> = {
  "history.search.label": "البحث في المحادثات",
  "history.search.idle.title": "اعثر على محادثة",
  "history.search.idle.body":
    "ابحث بعنوان المحادثة أو بشيء قيل فيها، بما في ذلك المحادثات المؤرشفة.",
  "history.search.count":
    "{count, plural, =0 {لا توجد محادثات مطابقة} one {محادثة واحدة مطابقة} two {محادثتان مطابقتان} few {# محادثات مطابقة} many {# محادثة مطابقة} other {# محادثة مطابقة}}",
  "history.search.none.title": "لا توجد محادثات مطابقة",
  "history.search.none.body": "جرّب كلمات أخرى، أو كلمات أقل.",
  "history.search.tooMany": "ابحث بما لا يزيد على {max, number} كلمات.",
  "history.search.failed": "تعذّر البحث في محادثاتك",
  "history.search.offline": "أنت غير متصل. يحتاج البحث إلى اتصال.",
  "history.search.results": "المحادثات التي عُثر عليها",
  "history.search.archivedLink": "المحادثات المؤرشفة",
  "history.archived.list": "المحادثات المؤرشفة",
  "history.archived.empty.title": "لا شيء مؤرشف",
  "history.archived.empty.body": "عندما تؤرشف محادثة، تخرج من قائمتك وتبقى هنا إلى أن تعيدها.",
  "history.archived.failed": "تعذّر تحميل محادثاتك المؤرشفة",
  "history.archived.offline": "أنت غير متصل. قد لا يكون المعروض محدَّثًا.",
  "history.archived.bringBack": "إعادة",
  "history.archived.bringBack.label": "إعادة {title}",
  "history.archived.badge": "مؤرشفة",
  "history.lastActive": "آخر نشاط {date}",
  "history.loadingMore": "جارٍ تحميل المزيد",
  "history.moreFailed": "تعذّر تحميل المزيد.",
  "history.tryAgain": "حاول مرة أخرى",
};

/** Every message id these pages can show: the app's and their own. */
export type MessageId = AppMessageId | HistoryMessageId;

export const HISTORY_MESSAGES: Record<Locale, Record<HistoryMessageId, string>> = { en, ar };
