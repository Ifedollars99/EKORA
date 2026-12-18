// Demo communities for EKORA. These are private interest spaces, not a public
// feed: every seeded message belongs to one community and is only visible to
// its members.
export const SEED_COMMUNITIES = [
  {
    key: 'supper-club',
    name: 'The Lagos Supper Club',
    category: 'food-dining',
    visibility: 'public',
    featured: true,
    state: 'Lagos',
    city: 'Lagos',
    daysAgo: 120,
    tags: ['Jollof', 'Sunday brunch', 'Restaurant finds', 'Home cooking'],
    description:
      'A warm table for people who plan their weekends around good food. Share the small kitchens, big Sunday pots and restaurant finds that make Lagos delicious. We trade honest recommendations, recipes and the occasional reservation tip.',
    rules:
      'Keep recommendations honest and specific. No paid promotions without disclosure. Share photos of food you made or bought, never someone else’s plate without permission. Respect every member’s dietary choices.',
    owner: 'kemi',
    admins: ['amara'],
    moderators: ['emeka'],
    members: ['tunde', 'simi', 'yetunde', 'omolara', 'chinedu'],
    messages: [
      {
        from: 'kemi',
        daysAgo: 4,
        text: 'Welcome to the Supper Club. Small rule for the table: when you recommend a place, tell us what to order. I will start — the smoky jollof at a small spot in Yaba is worth the drive, and the plantain is not negotiable.',
      },
      {
        from: 'amara',
        daysAgo: 4,
        text: 'Adding that to my weekend list. I am currently loyal to a tiny kitchen in Lekki that makes the softest pounded yam. The owner remembers everyone’s name, which makes it even better.',
      },
      {
        from: 'emeka',
        daysAgo: 3,
        text: 'I tried a new suya spot near Ikeja last night. Great heat, but ask for the beef well done. The migration from “quick bite” to “full dinner” happened without permission.',
      },
      {
        from: 'simi',
        daysAgo: 3,
        text: 'For anyone cooking this weekend: blend your tomatoes and peppers a day ahead and let them sit. It changes the depth completely. My mother would deny she taught me that.',
      },
      {
        from: 'yetunde',
        daysAgo: 2,
        text: 'I made a small batch of coconut rice with smoked fish and I think I have found my new Sunday signature. I will share the recipe here if anyone wants it.',
      },
      {
        from: 'kemi',
        daysAgo: 1,
        text: 'Yes please, Yetunde. And let us plan a small Supper Club lunch for the last Sunday of the month. Somewhere quiet enough to hear each other.',
      },
      {
        from: 'tunde',
        daysAgo: 0,
        hoursAgo: 5,
        text: 'I am in for the lunch. I can call two places this week and compare private-room options. Send me a budget range and I will do the asking.',
      },
      {
        from: 'omolara',
        daysAgo: 0,
        hoursAgo: 2,
        text: 'A quiet room and a short menu sounds perfect. Please include one vegetarian option — I will bring dessert.',
      },
    ],
  },
  {
    key: 'faith-purpose',
    name: 'Faith & Purpose Circle',
    category: 'faith',
    visibility: 'private',
    featured: true,
    state: 'FCT - Abuja',
    city: 'Abuja',
    daysAgo: 160,
    tags: ['Faith', 'Prayer', 'Purpose', 'Accountability'],
    description:
      'A private circle for members who want to grow in faith and live with intention. We share honest encouragement, prayer points, books and the small disciplines that keep us grounded. This is a gentle space, not a debate stage.',
    rules:
      'What is shared here stays here. No proselytising, judgement or political arguments. Be gentle with personal stories. Prayer requests are confidential. Ask before sharing another member’s situation outside the group.',
    owner: 'ngozi',
    admins: ['fatima'],
    moderators: ['ibrahim'],
    members: ['halima', 'zainab', 'damilare', 'musa'],
    messages: [
      {
        from: 'ngozi',
        daysAgo: 3,
        text: 'Good evening. This week I am practising stillness before I open my phone. It has been harder than expected, which is probably the point. What is one small discipline you are returning to?',
      },
      {
        from: 'fatima',
        daysAgo: 3,
        text: 'Reading one chapter before bed instead of scrolling. I am on day four and already less irritable in the mornings.',
      },
      {
        from: 'ibrahim',
        daysAgo: 2,
        text: 'For me it is gratitude out loud before I leave the house. It changes the tone of the whole day.',
      },
      {
        from: 'halima',
        daysAgo: 1,
        text: 'Please keep my family in your prayers this week. We are waiting on a health result and trying to stay calm. I will update when I can.',
      },
      {
        from: 'zainab',
        daysAgo: 0,
        hoursAgo: 7,
        text: 'Praying with you, Halima. May the result bring peace and clarity. I will check in tomorrow.',
      },
      {
        from: 'damilare',
        daysAgo: 0,
        hoursAgo: 3,
        text: 'A quote I wrote on my desk this morning: “Purpose is mostly what you do when no one is watching.” It has kept me honest today.',
      },
    ],
  },
  {
    key: 'tech-builders',
    name: 'Tech Naija Builders',
    category: 'technology',
    visibility: 'public',
    featured: true,
    state: 'Lagos',
    city: 'Lagos',
    daysAgo: 95,
    tags: ['Engineering', 'Product', 'Startups', 'Career'],
    description:
      'A working room for builders across Nigeria. Product managers, engineers, designers and founders trade notes on shipping useful software, building teams and surviving the messy middle of a startup. Generosity over gatekeeping.',
    rules:
      'No recruiting spam or unsolicited DMs. Give context when you ask for help. Credit people’s work. Keep confidential company information out of the chat. Disagreement is welcome; disrespect is not.',
    owner: 'emeka',
    admins: ['seyi'],
    moderators: ['tunde'],
    members: ['sodiq', 'zainab', 'kemi', 'obinna'],
    messages: [
      {
        from: 'emeka',
        daysAgo: 5,
        text: 'We finally moved our queue processing off a single worker and the difference is embarrassing. What is one small infrastructure change that made a surprising difference for your team?',
      },
      {
        from: 'seyi',
        daysAgo: 5,
        text: 'We added a tiny “what changed this week” note to every product release. Less confusion, fewer support tickets, better internal trust. Not technical at all, but effective.',
      },
      {
        from: 'zainab',
        daysAgo: 4,
        text: 'Design-wise: we stopped writing button labels that describe the system and started describing the outcome. “Continue” became “Save my profile”. Completion went up.',
      },
      {
        from: 'sodiq',
        daysAgo: 2,
        text: 'I am building a small dashboard for a logistics team. They asked for twelve charts. I am trying to convince them that three good decisions are better than twelve numbers. Wish me luck.',
      },
      {
        from: 'tunde',
        daysAgo: 1,
        text: 'Try asking which decision each chart changes. Anything that does not change a decision becomes a report, not a dashboard.',
      },
      {
        from: 'kemi',
        daysAgo: 0,
        hoursAgo: 4,
        text: 'I have two product roles open next month — one fintech, one internal tools. I will share proper descriptions here before I post anywhere else. No DMs yet, let us keep it fair.',
      },
      {
        from: 'obinna',
        daysAgo: 0,
        hoursAgo: 1,
        text: 'Interested in the internal tools role. We moved our dispatch process from WhatsApp to a proper tool this year and I have opinions about what actually works.',
      },
    ],
  },
  {
    key: 'wellness-room',
    name: 'The Wellness Room',
    category: 'wellness',
    visibility: 'private',
    featured: false,
    state: 'Lagos',
    city: 'Lagos',
    daysAgo: 80,
    tags: ['Rest', 'Mental health', 'Movement', 'Nutrition'],
    description:
      'A private room for slower, kinder living. We share practical routines for rest, movement, nutrition and emotional health without turning wellness into another performance. Small steps, honest check-ins, no miracle cures.',
    rules:
      'Confidential by design. No medical diagnoses or supplement sales. Share what has worked for you, not what must work for everyone. Be especially gentle around mental health. If someone is in crisis, encourage professional support.',
    owner: 'adaeze',
    admins: ['ngozi'],
    moderators: ['ifeoma'],
    members: ['yetunde', 'halima'],
    messages: [
      {
        from: 'adaeze',
        daysAgo: 2,
        text: 'A reminder for the weekend: rest is not something you earn after you finish. It is part of the work. What is your version of a genuinely restorative hour?',
      },
      {
        from: 'ifeoma',
        daysAgo: 2,
        text: 'A walk without headphones, then cooking something with my hands. No calls, no screens. I am trying to protect one hour like that every week.',
      },
      {
        from: 'halima',
        daysAgo: 1,
        text: 'I sleep much better when I stop work at a fixed time, even if something is unfinished. The unfinished thing is still there in the morning, but I am kinder to it.',
      },
      {
        from: 'ngozi',
        daysAgo: 0,
        hoursAgo: 8,
        text: 'I want to add a gentle challenge for next week: one proper meal away from your desk, every day. Not a diet, just attention.',
      },
      {
        from: 'yetunde',
        daysAgo: 0,
        hoursAgo: 3,
        text: 'I am in. I ate lunch standing over the sink three times this week, which is probably a sign.',
      },
    ],
  },
  {
    key: 'afrobeats-art',
    name: 'Afrobeats & Art Collective',
    category: 'arts-design',
    visibility: 'public',
    featured: false,
    state: 'Lagos',
    city: 'Lagos',
    daysAgo: 70,
    tags: ['Afrobeats', 'Art', 'Culture', 'Live music'],
    description:
      'For people who plan life around a good exhibition and a better playlist. Discover small galleries, live sets, photographers and cultural events across Nigeria. We celebrate the work and the people making it.',
    rules:
      'Credit artists and photographers. No bootleg downloads or resale of other people’s work. Events should be real and clearly described. Keep the room generous and curious.',
    owner: 'tolu',
    admins: ['yetunde'],
    moderators: ['chinedu'],
    members: ['simi', 'chukwuemeka', 'omolara', 'kemi'],
    messages: [
      {
        from: 'tolu',
        daysAgo: 3,
        text: 'There is a small photography show opening in Ikoyi on Friday. Twenty prints, mostly night scenes in Lagos. I am going after work and would love company.',
      },
      {
        from: 'chinedu',
        daysAgo: 3,
        text: 'I know the photographer. His work on market light is beautiful. I can bring my camera but I promise not to make it about me.',
      },
      {
        from: 'yetunde',
        daysAgo: 2,
        text: 'I am in. Also, the live band at that new spot in Yaba was excellent last weekend. Proper horns, no backing track.',
      },
      {
        from: 'kemi',
        daysAgo: 1,
        text: 'Friday works for me. Shall we meet at the entrance at 6:30 and find food afterwards?',
      },
      {
        from: 'tolu',
        daysAgo: 0,
        hoursAgo: 6,
        text: 'Perfect. I will send the address in this chat on Friday morning. If anyone wants to bring a friend, add them through the invitation button so they join properly.',
      },
    ],
  },
  {
    key: 'books-quiet',
    name: 'Books & Quiet Things',
    category: 'books',
    visibility: 'private',
    featured: false,
    state: 'FCT - Abuja',
    city: 'Abuja',
    daysAgo: 60,
    tags: ['Reading', 'Poetry', 'Libraries', 'Slow living'],
    description:
      'A private reading room for people who love books and the quiet that comes with them. Monthly reading themes, gentle discussion, poetry nights and the occasional library expedition. No pressure to finish.',
    rules:
      'Respect spoiler warnings. Disagreement about a book is welcome; dismissal of a reader is not. Do not upload copyrighted books. Share quotes with the title and author.',
    owner: 'fatima',
    admins: ['ifeoma'],
    moderators: ['zainab'],
    members: ['damilare', 'ibrahim', 'halima'],
    messages: [
      {
        from: 'fatima',
        daysAgo: 4,
        text: 'This month’s theme is “home”. I am reading a collection of essays about return and belonging. What is everyone reading?',
      },
      {
        from: 'zainab',
        daysAgo: 4,
        text: 'A novel about a family across three cities. The prose is quiet but the stakes are enormous. I am taking my time with it.',
      },
      {
        from: 'ibrahim',
        daysAgo: 2,
        text: 'I have been returning to poetry before bed. Ten pages is enough. It fits the theme better than I expected.',
      },
      {
        from: 'damilare',
        daysAgo: 1,
        text: 'I am late to the meeting but I am in. Can we do a small sharing evening at the end of the month? I can host.',
      },
      {
        from: 'ifeoma',
        daysAgo: 0,
        hoursAgo: 5,
        text: 'I will bring a short poem and some dates. Keep it simple. Six people around a table feels right.',
      },
    ],
  },
];

export const SEED_COMMUNITY_INVITATIONS = [
  {
    community: 'wellness-room',
    inviter: 'adaeze',
    invitee: 'kemi',
    daysAgo: 1,
    message:
      'Kemi, I think you would enjoy the pace of this room. We talk about rest and small routines without turning them into rules. Join us if it feels useful.',
    status: 'pending',
  },
  {
    community: 'books-quiet',
    inviter: 'fatima',
    invitee: 'kemi',
    daysAgo: 2,
    message:
      'You mentioned you wanted to read more slowly this year. Our reading room is small and kind, and the door is open.',
    status: 'pending',
  },
];

export const SEED_COMMUNITY_REQUESTS = [
  {
    community: 'supper-club',
    user: 'musa',
    daysAgo: 1,
    message:
      'I heard about the last Sunday lunch and I would love to join. I am in Kano often but travel to Lagos monthly for work.',
    status: 'pending',
  },
  {
    community: 'supper-club',
    user: 'fatima',
    daysAgo: 0,
    hoursAgo: 6,
    message:
      'I am coming to Lagos for a reading event and would appreciate a recommendation thread for quiet places to eat alone.',
    status: 'pending',
  },
  {
    community: 'tech-builders',
    user: 'damilare',
    daysAgo: 2,
    message:
      'I am a lawyer working closely with a product team and would like to understand how builders think. Happy to contribute on policy and contracts.',
    status: 'pending',
  },
];
