import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";

/**
 * The words of finding something again (20-chat.md §15): the search page and the archived
 * conversations, in English and Arabic. Kept apart from the app's catalog, as the Library's are, so they
 * load with these pages and not with the first one (FRONTEND_TECH_STACK.md §8.1 D); the words shown
 * elsewhere (the rail's "Search", the pages' titles in the bar) stay in the app's catalog, and these
 * pages see both, merged at run time by `HistoryI18n`.
 */
const en = {
  "history.search.label": "Search your work",
  "history.search.idle.title": "Find anything you’ve worked on",
  "history.search.idle.body":
    "Search your conversations, archived ones included, along with courses, your Library, documents, flashcards and quizzes.",
  "history.search.idle.body.noCourses":
    "Search your conversations, archived ones included, along with your Library, documents, flashcards and quizzes.",
  "history.search.count":
    "{count, plural, =0 {No conversations match} one {# conversation matches} other {# conversations match}}",
  "history.search.total": "{count, plural, one {# result} other {# results}}",
  "history.search.conversations": "Conversations",
  "history.search.courses": "Courses",
  "history.search.courses.failed": "Couldn’t search courses.",
  "history.search.library": "Library",
  "history.search.library.failed": "Couldn’t search your Library.",
  "history.search.documents": "Documents",
  "history.search.documents.failed": "Couldn’t search your documents.",
  "history.search.sets": "Flashcards and quizzes",
  "history.search.sets.failed": "Couldn’t search your flashcards and quizzes.",
  "history.search.added": "Added {date}",
  "history.search.edited": "Edited {date}",
  "history.search.cards": "{count, plural, one {# card} other {# cards}}",
  "history.search.untitled": "Untitled",
  "history.search.more": "Show more",
  "history.search.none.title": "Nothing matches",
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
  "history.search.label": "ابحث في أعمالك",
  "history.search.idle.title": "اعثر على أي شيء عملت عليه",
  "history.search.idle.body":
    "ابحث في محادثاتك، ومنها المؤرشفة، وفي المقررات ومكتبتك ومستنداتك وبطاقاتك واختباراتك.",
  "history.search.idle.body.noCourses":
    "ابحث في محادثاتك، ومنها المؤرشفة، وفي مكتبتك ومستنداتك وبطاقاتك واختباراتك.",
  "history.search.count":
    "{count, plural, =0 {لا توجد محادثات مطابقة} one {محادثة واحدة مطابقة} two {محادثتان مطابقتان} few {# محادثات مطابقة} many {# محادثة مطابقة} other {# محادثة مطابقة}}",
  "history.search.total":
    "{count, plural, zero {لا نتائج} one {نتيجة واحدة} two {نتيجتان} few {# نتائج} many {# نتيجة} other {# نتيجة}}",
  "history.search.conversations": "المحادثات",
  "history.search.courses": "المقررات",
  "history.search.courses.failed": "تعذّر البحث في المقررات.",
  "history.search.library": "المكتبة",
  "history.search.library.failed": "تعذّر البحث في مكتبتك.",
  "history.search.documents": "المستندات",
  "history.search.documents.failed": "تعذّر البحث في مستنداتك.",
  "history.search.sets": "البطاقات والاختبارات",
  "history.search.sets.failed": "تعذّر البحث في بطاقاتك واختباراتك.",
  "history.search.added": "أُضيف في {date}",
  "history.search.edited": "عُدّل في {date}",
  "history.search.cards":
    "{count, plural, zero {لا بطاقات} one {بطاقة واحدة} two {بطاقتان} few {# بطاقات} many {# بطاقة} other {# بطاقة}}",
  "history.search.untitled": "بلا عنوان",
  "history.search.more": "عرض المزيد",
  "history.search.none.title": "لا شيء يطابق بحثك",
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
