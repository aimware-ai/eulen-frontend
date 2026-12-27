import type { StillUpWords } from "./words";

export const EN: StillUpWords = {
  header: {
    skip: "Skip to the page",
    home: "Eulen, home",
    menu: "Menu",
    links: { plans: "Plans", questions: "Questions", institutions: "Institutions" },
    signIn: "Sign in",
    start: "Start free",
    language: "العربية",
  },
  pause: { close: "Pause the blinking", open: "Play the blinking" },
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
          "They fill the skull, and a ring of bone holds each one still. Mine are letters, so they can.",
        mark: "still",
      },
      {
        id: "turn",
        ask: "How far can it turn its head?",
        answer:
          "Three quarters of a full circle. It has fourteen neck bones to do it with. You have seven.",
        mark: "turn",
      },
      {
        id: "ear",
        ask: "How does it find a mouse in the dark?",
        answer:
          "It listens. One ear sits higher than the other, so a sound from below is louder on one side. That’s enough to aim by.",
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
    line: "Page {page}, line {from}",
    lines: "Page {page}, lines {from} to {to}",
    nowhere: "Not on page {page}",
  },
  draft: {
    headline: "I’{} read it.|You’ll write it.",
    lead: "Here’s a first draft. There’s a good idea under it, and I have four notes.",
    file: "why we sleep FINAL final (2)",
    paragraph: [
      { note: "opening" },
      " have stayed up late to study, and most of us count those hours as time well spent. But staying up all night is ",
      { note: "very" },
      "bad for learning. ",
      { note: "studies" },
      " that sleep is when the brain makes the day’s work stick, so the hour before bed and the night after it are part of the same lesson. ",
    ],
    notes: {
      opening: {
        was: "Since the dawn of time, students",
        becomes: "Students",
        says: "Nobody was taking notes at the dawn of time. Start with the students.",
        take: "Cut it",
      },
      very: {
        was: "very, very ",
        becomes: "",
        says: "Say it once and it’s stronger. Say it zero times and it’s strongest.",
        take: "Cut it",
      },
      studies: {
        was: "Studies show",
        becomes: "Rasch and Born (2013) show",
        says: "Which studies? Whoever marks this will ask. There’s a good one in your reading: Rasch and Born, 2013.",
        take: "Name it",
      },
    },
    keep: "Keep it",
    kept: "Your call.",
    taken: "Better already.",
    noteOf: "Note {n} of {total}",
    ending: {
      was: "In conclusion, sleep is important.",
      says: "This is where you say what you think. I could write it, and it wouldn’t be yours. So I’ll wait.",
      label: "Your last line",
      placeholder: "What do you think?",
      use: "End on that",
      thanks: "That one’s all you.",
    },
    done: "Four notes, and every decision was yours. That’s how I work on the real thing, too.",
    again: "Start over",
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
    lead: "A group of owls is called a parliament. I keep mine in my head. Give it a question with no easy answer, and you hear every side before you hear the verdict.",
    question: "Should I change my dissertation topic three weeks before it’s due?",
    sides: [
      "Yes. You’ve written two pages in two months. That isn’t laziness. It’s the wrong topic.",
      "No. Three weeks is enough to finish this one. It isn’t enough to start another.",
      "Neither. Keep the reading you’ve done, and ask it a smaller question.",
      "Ask your supervisor before you ask us. One email tonight saves a week of guessing.",
    ],
    verdict: "The verdict",
    verdictText:
      "Keep the topic, shrink the question, and write to your supervisor tonight. One of us still says change it, and you should hear why before you decide.",
    plan: "Council comes with Max.",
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
    took: "You took {taken} of my notes and kept {kept} of your own words.",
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
    max: { says: "All of me, with Council and Tasks.", allowance: "{times}× Plus" },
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
    lightOff: "Turn off the light",
    lightOn: "Turn it back on",
    goodNight: "Good night.",
    still: "Still up?",
  },
};
