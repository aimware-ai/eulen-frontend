import type { StillUpWords } from "./words";

export const EN: StillUpWords = {
  header: {
    skip: "Skip to the page",
    home: "Eulen, home",
    menu: "Menu",
    links: { product: "Product", pricing: "Pricing", institutions: "Institutions" },
    signIn: "Sign in",
    start: "Start free",
    language: "العربية",
  },
  hero: {
    night: {
      first: "Sti{}",
      second: "up?",
      reply: "So am I.",
      fit: { line: 3.73, first: 1.73, second: 1.76, reply: 3.74 },
    },
    day: {
      first: "Sti{}",
      second: "stuck?",
      reply: "Show me.",
      fit: { line: 5.08, first: 1.73, second: 3.13, reply: 4.66 },
    },
    lead: "I’m Eulen. Bring me the reading, the draft, or the question you’d rather not ask out loud. I’ll explain it plainly and show you the line it came from.",
    tour: "Watch me read a page",
    note: "Your first answer is free. No card.",
    clock: {
      night: "It’s {time}. I’ve only just got going.",
      dawn: "It’s {time}. Early for you, late for me.",
      day: "It’s {time}. That’s the middle of my night, but I’m up.",
    },
    toNight: "Skip to 2 am",
    toNow: "Back to now",
    pokeLeft: "Poke Eulen in the left eye",
    pokeRight: "Poke Eulen in the right eye",
    pokes: [
      "Ow. That’s my eye.",
      "I can see you doing it, you know.",
      "They both work. You can stop checking.",
      "There’s a perfectly good button down there.",
    ],
    revealed: "Yes, those|were my eyes.",
    revealedText:
      "I’m an owl, more or less. I’m up when you’re up, I read whatever you give me, and I never mind being asked twice.",
  },
  show: {
    headline: "I’{} show|you where.",
    lead: "Here’s a page from a book about birds. Ask it something, and watch my eyes.",
    questions: "Questions about the page",
    page: {
      label: "The page",
      head: "Birds that hunt",
      folio: 41,
      title: "Why an owl turns its head",
      paragraphs: [
        [
          { text: "An owl’s eyes are not balls but long tubes. " },
          {
            text: "They fill so much of the skull that there is no room to turn them, and each is held still by a ring of bone.",
            mark: "still",
          },
          {
            text: " An owl that wants to look aside has to move its whole head. It can move it a long way, ",
          },
          {
            text: "up to 270 degrees, on a neck of fourteen bones, twice as many as yours.",
            mark: "turn",
          },
        ],
        [
          { text: "Nor does it need to see its supper. " },
          {
            text: "In many owls one ear sits higher than the other, so a sound from below is louder on one side,",
            mark: "ear",
          },
          {
            text: " and from that small difference the bird can place a mouse it has never laid eyes on.",
          },
        ],
        [
          {
            text: "Then it arrives without a sound. The front edge of its outer wing feathers is fringed like a comb, which breaks up the air that makes other wings hiss.",
          },
        ],
      ],
    },
    asks: [
      {
        id: "still",
        ask: "Why can’t an owl move its eyes?",
        answer:
          "They fill the skull, and a ring of bone holds each one still [1]. Mine are letters, so they can.",
        mark: "still",
      },
      {
        id: "turn",
        ask: "How far can it turn its head?",
        answer:
          "Three quarters of a full circle. It has fourteen neck bones to do it with [1]. You have seven.",
        mark: "turn",
      },
      {
        id: "ear",
        ask: "How does it find a mouse in the dark?",
        answer:
          "It listens. One ear sits higher than the other, so a sound from below is louder on one side [1]. That’s enough to aim by.",
        mark: "ear",
      },
      {
        id: "age",
        ask: "How long does an owl live?",
        answer:
          "This page doesn’t say, so I won’t guess. Give me one that does, or ask me to look it up on the web.",
        mark: null,
      },
    ],
    app: {
      "chat.status.sources": "Searching sources",
      "answer.citation.one": "{label}, source: {title}",
      "source.list": "Sources",
      "source.count": "{count, plural, one {# source} other {# sources}}",
      "source.hide": "Hide sources",
      "source.page": "Page {page}",
      "followUps.label": "Ask next",
    },
  },
  draft: {
    headline: "I’{} read it.|You’ll write it.",
    lead: "Here’s a first draft with a good idea under it. I’ve suggested three changes, and none of them goes in unless you say so.",
    leadSmall:
      "Here’s a first draft with a good idea under it. I’ve suggested two changes, and neither goes in unless you say so.",
    file: "why we sleep FINAL final (2)",
    asked: "Make it clearer, and say which study.",
    changes: [
      {
        id: "opening",
        before: "",
        was: "Since the dawn of time, students",
        becomes: "Students",
        after:
          " have stayed up late to study, and most of us count those hours as time well spent.",
      },
      {
        id: "very",
        before: "But staying up all night is ",
        was: "very, very ",
        becomes: "",
        after: "bad for learning.",
      },
      {
        id: "studies",
        before: "",
        was: "Studies show",
        becomes: "Rasch and Born (2013) show",
        after:
          " that sleep is when the brain makes the day’s work stick, so the hour before bed and the night after it are part of the same lesson.",
      },
    ],
    ending: { was: "In conclusion, sleep is important.", label: "Your last line" },
    feedback: [
      {
        name: "Clarity",
        level: "developing",
        says: "Nobody was taking notes at the dawn of time. Start with the students.",
        about: "opening",
      },
      {
        name: "Evidence",
        level: "beginning",
        says: "Which studies? Whoever marks this will ask. There’s a good one in your reading: Rasch and Born, 2013.",
        about: "studies",
      },
      {
        name: "Conclusion",
        level: "beginning",
        says: "This is where you say what you think. I could write it, and it wouldn’t be yours.",
        about: "ending",
        next: "Write your own last line. I’ll wait.",
      },
    ],
    yours: "Now the last line. That one’s yours to write.",
    thanks: "That one’s all you.",
    again: "Start over",
    plan: "I suggest changes and give feedback on Plus, Pro and Max. Writing your own documents is on every plan.",
    app: {
      "writer.review.title": "Eulen’s suggestion",
      "writer.review.asked": "You asked: “{instruction}”",
      "writer.review.count": "{count, plural, one {# change} other {# changes}}",
      "writer.review.left":
        "{count, plural, one {# change left to decide} other {# changes left to decide}}",
      "writer.review.change": "Change {n, number} of {total, number}",
      "writer.review.accept": "Accept",
      "writer.review.reject": "Reject",
      "writer.review.accepted": "Accepted",
      "writer.review.rejected": "Rejected",
      "writer.review.acceptAll": "Accept all",
      "writer.review.rejectAll": "Reject all",
      "writer.review.finish": "Finish review",
      "writer.review.applying": "Applying…",
      "writer.review.applied": "Suggestion applied",
      "writer.review.discarded": "Suggestion rejected",
      "writer.review.added": "Added",
      "writer.review.removed": "Removed",
      "writer.feedback.title": "Feedback",
      "writer.feedback.level.beginning": "Beginning",
      "writer.feedback.level.developing": "Developing",
      "writer.feedback.next": "Next step",
      "writer.feedback.show": "Show in document",
      "writer.feedback.quoteGone": "These words aren’t in the document anymore.",
    },
  },
  think: {
    headline: "I’{} think as|hard as you like.",
    lead: "Some questions need a second. Some need a long stare at the ceiling. Choose how much I think before I answer.",
    example: "A question for it: {question}",
    questions: {
      none: "What’s the difference between its and it’s?",
      low: "Explain osmosis in three sentences.",
      high: "Why does my proof fall apart at step four?",
      max: "Read my whole argument and find its weakest point.",
    },
    plan: "Deepest comes with Plus, Pro and Max. The other three are on every plan.",
    app: {
      "composerControls.thinking.title": "How much should Eulen think first?",
      "composerControls.thinking.level.none": "Quick",
      "composerControls.thinking.level.none.description": "Answers right away",
      "composerControls.thinking.level.low": "Light",
      "composerControls.thinking.level.low.description": "Thinks briefly first",
      "composerControls.thinking.level.high": "Deep",
      "composerControls.thinking.level.high.description": "Thinks it through",
      "composerControls.thinking.level.max": "Deepest",
      "composerControls.thinking.level.max.description": "Takes the most time to think",
      "composerControls.research.trigger": "Deep research",
      "composerControls.council.trigger": "Council",
    },
  },
  research: {
    headline: "I’{} go|down the|rabbit hole.",
    lead: "Got a question too big for one answer? I’ll split it up, read the sources and write you a report. Close the tab if you like, I’ll keep going. (I’ve sped this one up.)",
    plan: "Deep research comes with Plus, Pro and Max: once every 5 days on Plus, twice on Pro, and as often as your usage allows on Max.",
    question: "Does an all-nighter before an exam actually help?",
    parts: [
      {
        ask: "What does a night without sleep do to memory?",
        searches: ["sleep deprivation and new memories", "losing sleep after learning"],
        found: "After a night without sleep, people store new things less well.",
      },
      {
        ask: "What does it do to grades?",
        searches: ["all-nighters and grade average", "sleep and exam scores in students"],
        found: "Students who pull all-nighters have lower averages.",
      },
      {
        ask: "Can a nap make up for it?",
        searches: ["nap after a sleepless night", "nap length and memory"],
        found: "One study says a long nap helps. I’d want more than one.",
      },
    ],
    report: [
      "Not much. After a night without sleep, people are worse at forming new memories [1], and what they learned the day before sticks less well too [2].",
      "Students who pull all-nighters have lower averages [3], and longer, steadier sleep goes with better grades [4]. Neither study proves that sleep is the reason.",
      "A 90-minute nap may win some of it back, but I found only one study that says so [5]. Read what you can tonight, then go to bed.",
    ],
    app: {
      "run.research": "Deep research",
      "run.queued": "Waiting to start",
      "answer.citation.one": "{label}, source: {title}",
      "source.list": "Sources",
      "source.count": "{count, plural, one {# source} other {# sources}}",
      "source.hide": "Hide sources",
    },
  },
  library: {
    headline: "I’{} know|where it is.",
    lead: "You’ll name it “final FINAL (2)”. We both know it. So keep everything in your Library, give it a tag, and put it in the course it’s for. Go on, look for something.",
    plan: "Library and Courses are on every plan. On Idle, you can add files until you’ve used your free answer.",
    search: "forget",
    items: [
      {
        kind: "upload",
        title: "Lecture 9 – Why we forget.m4a",
        mime: "audio/mp4",
        bytes: 48_000_000,
        tags: ["lectures"],
        course: 0,
      },
      {
        kind: "upload",
        title: "final FINAL (2).pdf",
        pages: 14,
        tags: ["forgetting", "exam"],
        course: 0,
      },
      { kind: "upload", title: "Problem set 4.pdf", pages: 3, tags: ["homework"], course: 1 },
      {
        kind: "reference",
        title: "The critical importance of retrieval for learning",
        authors: ["Jeffrey D. Karpicke", "Henry L. Roediger III"],
        year: "2008",
        tags: [],
        course: 0,
        extra: true,
      },
      {
        kind: "passage",
        title: "Chapter 4 – Standard deviation",
        page: 96,
        tags: ["exam"],
        course: 1,
        extra: true,
      },
      { kind: "upload", title: "Titration lab report.docx", pages: 6, tags: ["lab"], course: 2 },
    ],
    courses: [
      { name: "Introduction to Psychology", code: "PSYC 101", next: { kind: "exam", count: 6 } },
      { name: "Statistics", code: "STAT 201", next: { kind: "due", count: 12 } },
      { name: "General Chemistry", code: "CHEM 110", next: { kind: "fresh", count: 8 } },
    ],
    app: {
      "library.title": "Library",
      "courses.title": "Courses",
      "searchField.clear": "Clear text",
      "library.search.label": "Search your Library",
      "library.search.count":
        "{count, plural, =0 {No items match} one {# item matches} other {# items match}}",
      "library.kind.label": "Show",
      "library.kind.all": "All",
      "library.kind.files": "Files",
      "library.kind.recordings": "Recordings",
      "library.kind.passages": "Passages",
      "library.kind.references": "References",
      "library.list.label": "Your Library",
      "library.none.title": "No items match.",
      "library.none.body": "Try other words, or show everything again.",
      "library.none.clear": "Clear search and filters",
      "library.kindLine.upload": "File",
      "library.kindLine.passage": "Passage",
      "library.kindLine.reference": "Reference",
      "library.page": "p. {page}",
      "library.pages": "{count, plural, one {# page} other {# pages}}",
      "library.authorsYear": "{authors} ({year})",
      "courses.active.title": "Courses you’re working in",
      "courses.course.back": "All courses",
      "courses.next.title": "Next step",
      "courses.next.exam":
        "{days, plural, =0 {Exam today} =1 {Exam tomorrow} other {Exam in # days}}",
      "courses.dates.cards.review": "Review for this exam",
      "courses.cards.due": "{count, plural, one {# card is due} other {# cards are due}}",
      "courses.cards.review": "Review due cards",
      "courses.cards.fresh":
        "{count, plural, one {# card not studied yet} other {# cards not studied yet}}",
      "courses.cards.start": "Start studying",
      "courses.materials.title": "Your materials",
    },
  },
  groups: {
    headline: "I’{} join|the group chat.",
    lead: "Someone always asks the question everyone else was pretending to understand. Share a conversation with your study group, and you all read the same answer. Go on, ask the next one.",
    plan: "Plus, Pro and Max can join a study group. Starting one comes with Max.",
    name: "Psych, the final week",
    members: [
      { name: "Maya", role: "owner" },
      { name: "Sam", role: "contributor" },
      { role: "contributor" },
      { name: "Lina", role: "reader" },
    ],
    threads: [
      {
        title: "Classical or operant?",
        by: 0,
        turns: [
          {
            by: 0,
            ask: "Classical and operant conditioning. Explain it like it’s my third time asking.",
            answer:
              "Classical: two things keep arriving together, until one brings on the reaction to the other. Operant: what follows something you do makes you do it more, or less.",
          },
          {
            by: 1,
            ask: "So which one is me grabbing my phone when it buzzes?",
            answer:
              "Both. The jump at the buzz is classical: it keeps arriving with messages. Checking again and again is operant: now and then there’s a good one.",
          },
        ],
        next: [
          {
            ask: "And negative reinforcement is punishment, right?",
            answer:
              "No, and that’s the usual trap. Negative reinforcement takes something unpleasant away, so you do a thing more: you buckle up, and the beeping stops. Punishment makes you do it less.",
          },
          {
            ask: "How do I tell them apart in an exam?",
            answer:
              "Look at what comes first. If a signal sets off a reaction, it’s classical. If the person does something and a result follows, it’s operant.",
          },
        ],
      },
      {
        title: "Short-term or working memory?",
        by: 1,
        turns: [
          {
            by: 1,
            ask: "Are short-term memory and working memory the same thing?",
            answer:
              "Close, but no. Short-term memory holds a little for a moment. Working memory holds it and does something with it, like adding two numbers in your head.",
          },
        ],
        next: [
          {
            ask: "How much can it hold?",
            answer:
              "About four things at once, for most people. Grouping helps: a phone number is easier in three pieces than as ten digits.",
          },
        ],
      },
    ],
    cards: { title: "Learning and conditioning", count: 18, by: 1 },
    app: {
      "groups.threads.heading": "Shared conversations",
      "groups.threads.meta": "Started by {name} · {date}",
      "groups.members.heading": "Members",
      "groups.role.owner": "Owner",
      "groups.role.contributor": "Can write",
      "groups.role.reader": "Can read",
      "groups.member.you": "You",
      "chat.members.named": "{group} members",
      "chat.status.preparing": "Working on it",
      "message.author.you": "You",
      "followUps.label": "Ask next",
      "person.unnamed": "Member",
      "avatar.presence.online": "{name}, online",
      "avatar.presence.away": "{name}, away",
      "avatar.presence.offline": "{name}, offline",
      "cards.kind.flashcards": "Flashcards",
      "cards.count": "{count, plural, one {# card} other {# cards}}",
      "cards.group.heading": "Shared cards",
      "cards.group.sharedBy": "Shared by {name} on {date}",
      "cards.group.add": "Add to my cards",
      "cards.group.addLabel": "Add to my cards: {title}",
      "cards.group.added": "Added to your cards",
    },
  },
  quiz: {
    headline: "Your|turn.",
    lead: "You read a page about owls a minute ago. Let’s see what stayed.",
    turn: {
      ask: "How far can an owl turn its head?\nShow me on mine.",
      label: "Turn Eulen’s head",
      value: "{degrees} degrees",
      check: "That far",
      right: "Right. 270 degrees, three quarters of the way round.",
      short: "Further than that. It’s 270 degrees, three quarters of the way round.",
      far: "Careful, that’s attached. It’s 270 degrees, three quarters of the way round.",
    },
    questions: [
      {
        ask: "Why can’t it just move its eyes?",
        choices: [
          {
            text: "It’s saving its strength",
            reply: "Tempting, but no. A ring of bone holds them.",
          },
          {
            text: "A ring of bone holds them",
            reply: "Right. Which is why the head does the work.",
            right: true,
          },
          {
            text: "They’re letters",
            reply: "Those are mine. An owl’s are held by a ring of bone.",
          },
        ],
      },
      {
        ask: "What does it use to find a mouse it can’t see?",
        choices: [
          {
            text: "One ear higher than the other",
            reply: "Right. The louder side tells it which way is down.",
            right: true,
          },
          {
            text: "The comb on its wings",
            reply: "That keeps it quiet. For finding, it has one ear higher than the other.",
          },
          {
            text: "The mouse’s calendar",
            reply: "I’d use that. An owl uses one ear higher than the other.",
          },
        ],
      },
    ],
    next: "Next question",
    finish: "How did I do?",
    score: "{score} out of 3",
    results: [
      "That’s what a second round is for. Ask anyone who ever learned anything.",
      "One stayed. The other two know where to find you.",
      "Two stayed, and you were only here for the pictures.",
      "You just learned three things about owls. On a homepage.",
    ],
    after:
      "Now picture that with your own reading. I write the questions, and the ones you miss come back until you don’t.",
    plan: "I make cards from your files on Plus, Pro and Max. Writing your own is on every plan.",
    again: "Go again",
  },
  council: {
    headline: "I’{} argue|with myself.",
    lead: "A group of owls is called a parliament. I keep mine in my head. Give it a question with no easy answer, and you hear every side before you hear mine. (Sped up, again.)",
    plan: "Council comes with Max.",
    question:
      "I’ve written two pages in two months. Should I change my dissertation topic three weeks before it’s due?",
    views: [
      {
        says: "Three weeks is enough to finish this topic, and not enough to start another.",
        review: "Finishing is safer, as long as the question gets smaller.",
        full: "A new topic means new reading, a new question and a new outline before the first page. That alone can take three weeks. The topic you have already has its reading behind it, so the same three weeks go into writing.",
      },
      {
        says: "The topic may be fine. The question might be too big for it.",
        review: "Keep the reading, and ask it something smaller.",
        full: "Two pages in two months can mean the question has no edges. Try cutting it to one place, one period or one text. If the writing starts moving, it was never the topic.",
      },
      {
        says: "One email to your supervisor tonight will save a week of guessing.",
        review: "Whichever way you lean, your supervisor should hear it first.",
        full: "Send three lines tonight: what you have, where you’re stuck, and the smaller question you’re thinking of. Ask whether a change is even allowed this late. Then write one page tomorrow, whatever the reply says.",
      },
      {
        says: "Two pages in two months is a sign, and it shouldn’t be explained away.",
        review: "Changing is still worth it if a smaller question bores you too.",
        full: "“It’s too late to change” is also what people say when they don’t want to admit it isn’t working. If you can’t name one thing about this topic you’d like to find out, three more weeks of it won’t help.",
      },
    ],
    answer: [
      "Keep the topic and shrink the question. Three weeks is enough to finish something smaller, and your reading still counts.",
      "Write to your supervisor tonight, before you decide. They’ll know whether a change is even possible.",
      "And if the smaller question bores you too, take that seriously. The case for changing is a real one. It’s up there, so read it.",
    ],
    app: {
      "run.council": "Council",
      "run.queued": "Waiting to start",
      "run.council.step": "Step {step, number} of {total, number}",
      "run.council.done": "Finished",
    },
  },
  watch: {
    headline: "I’{} keep|an eye on it.",
    lead: "You close yours. I’ll keep one open. Tell me what to watch and which mornings to check, and I’ll wake you only when it changes.",
    task: "Watch the course page, every morning at 7",
    log: [
      { day: "Monday", says: "Nothing new." },
      { day: "Tuesday", says: "Nothing new." },
      { day: "Wednesday", says: "Nothing new. Lovely sunrise." },
      { day: "Thursday", says: "Nothing new." },
      { day: "Friday", says: "The essay is due a week earlier.", found: true },
    ],
    after: "Five mornings, one message.",
    more: "I can also get you ready for a deadline, seven days, three days and one day before, or look into a question and bring back what I find.",
    plan: "Tasks come with Max.",
  },
  memory: {
    headline: "I’{} remember.|Or I’ll forget.",
    met: "Have we|met?",
    lead: "Here’s what I picked up while you were here. It never left this page.",
    came: "You came by at {time}.",
    skipped: "You skipped to 2 am to check I’d be up.",
    poked: {
      one: "You poked me in the eye. Once.",
      other: "You poked me in the eye {count} times.",
    },
    asked: "You wanted to know this: “{question}”",
    took: "You took {taken} of my suggestions and kept {kept} of your own words.",
    wrote: "You wrote “{ending}”",
    scored: "You got {score} out of 3 on owls.",
    nothing: "You’ve kept to yourself so far. I respect that.",
    forget: "Forget it",
    forgetThis: "Forget it: {what}",
    forgetAll: "Forget everything",
    forgotten: "Forgotten.",
    app: "It works the same way when you study with me. Everything I remember about you is written down where you can read it, change it, or tell me to forget it.",
  },
  no: {
    no: "No.",
    yes: "Yes.",
    title: "Questions, answered shortly",
    items: [
      {
        ask: "Will you write my essay?",
        answer:
          "I’ll read it, question it, and suggest changes you can take or leave. The writing stays yours.",
      },
      {
        ask: "Will my university see what I ask you?",
        answer:
          "If it gave you a seat, it sees how much you use me. It never sees what you write or ask.",
      },
      {
        ask: "Will you pretend it’s in my notes when it isn’t?",
        answer:
          "When your material doesn’t cover something, I say so, and tell you where my answer comes from instead.",
      },
      {
        ask: "Do I need a card to start?",
        answer:
          "Idle is free, and your first answer is on it. Pick another plan when you need more of me.",
      },
      {
        ask: "Is it hard to leave?",
        answer:
          "Take your work with you whenever you like, and delete your account when you’re done. I’ll be fine.",
      },
      { ask: "Do you ever sleep?", answer: "One eye at a time." },
      { ask: "Can I start now?", answer: "I was hoping you’d ask.", yes: true },
    ],
  },
  plans: {
    headline: "I’{} be as awake|as you like.",
    lead: "The taller my eyes, the more you can ask of me. They’re drawn to scale.",
    idle: { price: "Free", says: "One answer, to see if we get on.", allowance: "One free answer" },
    plus: { says: "Me, most evenings.", allowance: "The usual amount" },
    pro: { says: "Me, all through exams.", allowance: "{times}× Plus" },
    max: { says: "All of me, with [Council and Tasks].", allowance: "{times}× Plus" },
    start: "Start free",
    choose: "Choose {plan}",
    perYear: "{price} a year",
    perMonth: "{price} a month",
    monthly: "about {price} a month",
    loading: "Fetching the price",
    failed: "The prices didn’t load.",
    offline: "You’re offline, so the prices didn’t load.",
    noScript: "Prices load with the page’s scripts, which aren’t running here.",
    retry: "Try again",
    compare: "Compare every plan",
  },
  bed: {
    night: "Go to bed.|I’{} be up.",
    day: "I’{} be up.|Whenever you are.",
    nightLead: "Your first answer is free. It’ll keep until morning, and so will I.",
    dayLead: "Your first answer is free. Bring the thing you’ve been putting off.",
  },
};
